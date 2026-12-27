import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { QuestionCircleIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../../components/Button'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { cleanSerial, DEMO_MODEL, serialError, type InverterCategory } from '../../../lib/plant'
import { ScanArea, ScanControls, useCamera } from './ScanArea'
import { hasInverter, hasLuminous, inverterCategoryOf, loggerTypeOf, nextStep, readScan, withoutLogger, type ScanTarget } from '../../../lib/onboarding'
import { ownerPlants, useCreatePlant, useDeviceDone, useInverterDone, useKeep, useLeave } from './finish'
import { SetupProgress, demoSerial } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'
import inverterImg from '../../../assets/device-inverter.png'

const B = ({ children }: { children: ReactNode }) => <strong className="t-14-semibold">{children}</strong>
type Copy = { title: string; hint: ReactNode; manual: string; where: string }
const INVERTER: Copy = { title: 'Scan Inverter', hint: <>Scan the QR code on the <B>inverter</B> (or) enter the serial number manually by selecting input button near capture button</>, manual: 'Enter Inverter Serial Number',
    where: 'Find the 14-character serial number on the label on the right side of the inverter.' }
/** A Helios battery with no inverter, from the link on the first scanner. */
const HELIOS: Copy = { title: 'Scan Helios Battery', hint: <>Scan the QR code on the <B>Helios battery</B> (or) enter the serial number manually by selecting input button near capture button</>, manual: 'Enter Battery Serial Number',
    where: 'Find the serial number on the label of your Helios battery.' }
const COPY: Record<ScanTarget, Copy> = {
  devices: INVERTER, inverter: INVERTER,
  datalogger: { title: 'Scan Datalogger', hint: <>Scan the QR code on the <B>datalogger</B> (or) enter the serial number manually by selecting input button near capture button</>, manual: 'Add Datalogger Manually',
    where: 'Find the 20-character serial number on the label on the back or right side of the datalogger.' },
  'battery-scan': { title: 'Scan Battery', hint: <>Scan the QR code on the <B>inverter battery</B> or <B>Helios battery</B> (or) enter the serial number manually by selecting input button near capture button</>, manual: 'Enter Battery Serial Number',
    where: 'Find the serial number on the label of your battery.' },
  'solar-scan': { title: 'Scan Solar Panel', hint: <>Scan the QR code on any <B>solar panel</B> (or) enter the serial number manually by selecting input button near capture button</>, manual: 'Enter Solar Panel Serial Number',
    where: 'Find the serial number on the label on the back of the panel.' },
}
const DEVICE = { devices: 'inverter', inverter: 'inverter', datalogger: 'data logger', 'battery-scan': 'battery', 'solar-scan': 'solar panel' } as const
const DEMO = { devices: '12A', inverter: '12A', datalogger: 'SXDL', 'battery-scan': 'LMB', 'solar-scan': 'LMP' } as const
const SCAN_MS = 900 // simulated decode time after capture
const CATEGORY: Record<InverterCategory, string> = { 'on-grid': 'On-Grid', 'off-grid': 'Off-Grid', hybrid: 'Hybrid', 'non-solar': 'Non-Solar' }

type Overlay = 'manual' | 'unknown' | null

// Add Plant, steps 2 and 3 (flow v3): the inverter first, then its data logger and battery, then a solar panel. A Helios battery on its own is
// scanned from the link on the first scanner, then its data logger and a panel. The camera and gallery are real, but QR reading is simulated: capture "reads" a demo serial of the device asked for, and a
// picked photo never contains a valid QR (Figma 1904:24382). `?scan=other` (page list) opens on the popup for another brand's code.
export function Scan() {
  const target = useParams().device as ScanTarget
  const { key } = useLocation() // a fresh scanner per visit, so the page list entry reopens its popup
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup || !(target in COPY)) return <Navigate to="/home" replace />
  if (s.setup.edit === undefined && !s.setup.name) return <Navigate to="/add/plant" replace />
  return <ScanScreen key={key} target={target} />
}

function ScanScreen({ target }: { target: ScanTarget }) {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const setup = s.setup!, adding = setup.edit !== undefined // adding to an existing plant from the Devices page
  const inverter = useInverterDone()
  const done = useDeviceDone()
  const keep = useKeep()
  const create = useCreatePlant()
  const leave = useLeave()
  const helios = target === 'battery-scan' && !adding && !hasInverter(setup) // a Helios battery on its own
  const device = DEVICE[target]
  const copy = helios ? HELIOS : COPY[target]
  // The first device can't be skipped. Coming back to its scanner once it's added, Next goes on without scanning again.
  const added = (target === 'devices' || helios) && nextStep(setup) !== '/add/devices'
  // A plant needs one Luminous device. When the first one isn't, the second scan can't be skipped or typed in as another brand.
  const lacks = !adding && !hasLuminous(setup)
  const required = lacks && (target === 'inverter' || target === 'battery-scan') ? (target === 'inverter' ? 'inverter' : 'battery') : null
  const skippable = (!adding && target !== 'devices' && !required) || (target === 'datalogger' && setup.sections?.logger !== 'none') // adding an inverter to a plant: it can be saved without its logger
  const { camera, stream } = useCamera()
  const otherBrand = useSearchParams()[0].get('scan') === 'other'
  const [overlay, setOverlay] = useState<Overlay>(otherBrand ? 'unknown' : null)
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<string | null>(null) // inverter serial waiting for "Is this your inverter?"
  const [unknown, setUnknown] = useState(otherBrand ? 'EX12345' : '') // a serial we don't recognise, carried to the form it's entered on
  const [serial, setSerial] = useState('')
  const [error, setError] = useState<string>()
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const read = (value: string) => {
    const r = readScan(value, target)
    const kind = r.kind === 'inverter' || r.kind === 'datalogger' ? r.kind : null
    return kind ? { ...r, error: serialError(value, kind, ownerPlants(s).map((p) => p[kind])) } : r
  }
  const accept = (value: string) => {
    const r = read(value), v = cleanSerial(value)
    if (r.error) { haptic('error'); toast({ tone: 'error', message: r.error }); return }
    if (r.kind === null) { haptic('error'); setUnknown(v); setOverlay('unknown'); return }
    haptic('success')
    if (r.kind === 'inverter') setFound(v)
    // Wi-Fi setup comes next for a Wi-Fi logger; an LTE one uses the mobile network.
    else if (r.kind === 'datalogger') {
      const next = { ...setup, datalogger: v, loggerType: loggerTypeOf(v), ssid: undefined, sections: { ...setup.sections, logger: undefined } }
      if (next.loggerType === 'wifi') { keep(next); nav('/add/wifi') } else done(next, 'Data logger added')
    }
    else nav(r.kind === 'panel' ? '/add/solar' : '/add/battery', { state: { serial: v } })
  }

  const capture = () => {
    if (busy) return
    setBusy(true)
    timer.current = window.setTimeout(() => { setBusy(false); accept(demoSerial(DEMO[target])()) }, SCAN_MS)
  }

  const submitManual = () => {
    const r = read(serial)
    const err = r.error ?? (r.kind === null ? 'Enter a valid Luminous serial number' : undefined)
    if (err) { setError(err); haptic('error'); return }
    setOverlay(null)
    accept(serial)
  }

  const confirmInverter = () => {
    const v = found!
    setFound(null)
    inverter.add({ ...setup, model: DEMO_MODEL, inverter: v, category: inverterCategoryOf(v) ?? undefined, inverterBrand: undefined, inverterKva: undefined,
      ...withoutLogger(setup) })
  }

  /** Another brand can't be scanned: straight to its form. From the first scanner that's always the inverter's. */
  const notLuminous = (withSerial: string, scanned = false) => { haptic('tap'); setOverlay(null); nav(target === 'solar-scan' ? '/add/solar' : target === 'battery-scan' ? '/add/battery' : '/add/inverter-details', { state: { serial: withSerial, scanned } }) }
  const skip = () => {
    haptic('tap'); setOverlay(null)
    if (target === 'datalogger') { done({ ...setup, datalogger: undefined, loggerType: undefined, ssid: undefined, sections: { ...setup.sections, logger: 'none' } }, 'Inverter added'); return }
    if (target === 'solar-scan') { create({ ...setup, solar: undefined, solars: [] }); return }
    nav(added ? nextStep(setup) : '/add/solar-scan')
  }
  const category = found ? inverterCategoryOf(found) : null

  return (
    <div className="screen scan">
      <Header center title={copy.title} onBack={leave.back}
        actions={adding && !skippable ? [{ icon: QuestionCircleIcon, label: 'Where Is the QR Code?', filled: false, onClick: () => toast({ tone: 'info', message: copy.where }) }] : []}
        end={(skippable || added) && <Button variant="tertiary" size={40} onClick={skip}>{added ? 'Next' : 'Skip'}</Button>} />
      <SetupProgress step={target === 'solar-scan' ? 'solar' : 'devices'} />
      <ScanArea stream={stream} active={camera === 'on' && !busy}
        status={camera === 'off' ? 'Camera access is off. Allow it in your browser settings, or enter the serial number manually.' : busy ? 'Reading QR code…' : undefined}>
        {copy.hint}
        {target === 'devices' && <>. Having a Helios battery?{' '}
          <button type="button" className="link t-14-semibold" onClick={() => { haptic('tap'); nav('/add/battery-scan') }}>Scan Here</button></>}
      </ScanArea>
      <ScanControls disabled={camera !== 'on' || busy} onCapture={capture} onType={() => { setSerial(''); setError(undefined); setOverlay('manual') }} />

      <Dialog open={overlay === 'unknown'} onClose={() => setOverlay(null)} center title="Not Recognised as a Luminous Device"
        actions={target === 'datalogger' || required // never suggest changing the first device: it's hardware they have already bought
          ? <Button block size={40} onClick={() => setOverlay(null)}>Scan Again</Button>
          : <><Button block size={40} onClick={() => notLuminous(unknown, true)}>Add Manually</Button>
              <Button block size={40} variant="tertiary" onClick={() => setOverlay(null)}>Scan Again</Button></>}>
        <p>{target === 'datalogger' ? `Your ${hasInverter(setup) ? 'inverter' : 'Helios battery'} only works with a Luminous data logger.` : required ? `Make sure you’re scanning a Luminous ${helios ? 'Helios battery' : required}.` : `If it’s another brand’s ${device}, add it manually.`}</p>
      </Dialog>

      <BottomSheet open={overlay === 'manual'} onClose={() => setOverlay(null)} title={copy.manual}
        footer={<Button block onClick={submitManual}>Continue</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); submitManual() }} noValidate>
          <p className="t-14-regular text-secondary">{copy.where}</p>
          <Input aria-label="Serial Number" placeholder="Enter Serial Number" autoCapitalize="characters" autoComplete="off" spellCheck={false}
            maxLength={40} value={serial} error={error} onChange={(e) => { setSerial(e.target.value.toUpperCase()); setError(undefined) }} />
          {target !== 'datalogger' && !required && !helios && <p className="t-14-regular text-secondary">Have another brand’s {device}?{' '}
            <button type="button" className="link t-14-semibold" onClick={() => notLuminous(cleanSerial(serial))}>Add It Manually</button></p>}
        </form>
      </BottomSheet>

      <Dialog open={!!found} onClose={() => setFound(null)} center title="Is This Your Inverter?"
        actions={<div className="dialog__row">
          <Button block size={40} variant="tertiary" onClick={() => setFound(null)}>No, Scan Again</Button>
          <Button block size={40} onClick={confirmInverter}>Yes, Continue</Button>
        </div>}>
        <p>Check that the model and serial number match the label on your inverter.</p>
        <div className="device-card">
          <img src={inverterImg} alt="" className="device-pick__img" />
          <dl className="device-card__facts">
            <div><dt className="t-12-regular text-secondary">Model</dt><dd className="t-14-medium">{DEMO_MODEL}</dd></div>
            <div><dt className="t-12-regular text-secondary">Serial Number</dt><dd className="t-14-medium">{found}</dd></div>
            <div><dt className="t-12-regular text-secondary">Category</dt><dd className="t-14-medium">{category ? CATEGORY[category] : 'Not Identified'}</dd></div>
          </dl>
        </div>
      </Dialog>
      {inverter.dialog}
      {leave.dialog}
    </div>
  )
}
