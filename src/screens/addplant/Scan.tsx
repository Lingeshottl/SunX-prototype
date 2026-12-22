import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { BatteryChargeIcon, CpuBoltIcon, QuestionCircleIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { cleanSerial, DEMO_MODEL, serialError, type InverterCategory } from '../../lib/plant'
import { ScanArea, ScanControls, useCamera } from './ScanArea'
import { hasInverter, inverterCategoryOf, loggerTypeOf, nextStep, readScan, type ScanTarget } from '../../lib/onboarding'
import { useDeviceDone, useInverterDone, useKeep, useLeave } from './finish'
import { SetupProgress, demoSerial } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'
import inverterImg from '../../assets/device-inverter.png'

const COPY: Record<ScanTarget, { title: string; hint: string; manual: string; where: string }> = {
  devices: { title: 'Scan Inverter or Battery', hint: 'Scan the QR code on the inverter or battery (or) enter the serial number manually by selecting input button near capture button', manual: 'Enter Serial Number',
    where: 'Find the serial number on the label on the side of your inverter or battery.' },
  inverter: { title: 'Scan Inverter', hint: 'Scan the QR code on the inverter (or) enter the serial number manually by selecting input button near capture button', manual: 'Enter Inverter Serial Number',
    where: 'Find the 14-character serial number on the label on the right side of the inverter.' },
  datalogger: { title: 'Scan Datalogger', hint: 'Scan the QR code on the datalogger (or) enter the serial number manually by selecting input button near capture button.', manual: 'Add Datalogger Manually',
    where: 'Find the 20-character serial number on the label on the back or right side of the datalogger.' },
  'battery-scan': { title: 'Scan Battery', hint: 'Scan the QR code on the battery (or) enter the serial number manually by selecting input button near capture button', manual: 'Enter Battery Serial Number',
    where: 'Find the serial number on the label of the battery.' },
}
const SCAN_MS = 900 // simulated decode time after capture
const CATEGORY: Record<InverterCategory, string> = { 'on-grid': 'On-Grid', 'off-grid': 'Off-Grid', hybrid: 'Hybrid', 'non-solar': 'Non-Solar' }

type Overlay = 'manual' | 'other' | 'unknown' | 'ask' | null

// Add Plant, step 2 of 3 (flow v3): one scanner for the inverter or the battery; the serial says which it is. A Luminous inverter's data logger is scanned after it. The camera and gallery are
// real, but QR reading is simulated: capture "reads" a demo serial (an inverter, or a battery when that's what is asked for) and a
// picked photo never contains a valid QR (Figma 1904:24382). Type LMB + 10 characters to add a battery first;
// `?scan=other` (page list) opens on the popup for another brand's code.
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
  const leave = useLeave()
  const copy = COPY[target]
  // The first scanner can't be skipped. Coming back to it with a device already added, Next goes on without scanning again.
  const added = target === 'devices' && nextStep(setup) !== '/add/devices'
  const skippable = (!adding && target !== 'devices') || (target === 'datalogger' && setup.sections?.logger !== 'none') // adding an inverter to a plant: it can be saved without its logger
  const { camera, stream } = useCamera()
  const otherBrand = useSearchParams()[0].get('scan') === 'other'
  // After a battery, the inverter scan is a question first, opened over the scanner.
  const asks = !adding && target === 'inverter' && !hasInverter(setup)
  const [overlay, setOverlay] = useState<Overlay>(otherBrand ? 'unknown' : asks ? 'ask' : null)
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
    return kind ? { ...r, error: serialError(value, kind, (s.user!.plants ?? []).map((p) => p[kind])) } : r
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
    else nav('/add/battery', { state: { serial: v } })
  }

  const capture = () => {
    if (busy) return
    setBusy(true)
    timer.current = window.setTimeout(() => { setBusy(false); accept(demoSerial(target === 'battery-scan' ? 'LMB' : target === 'datalogger' ? 'SXDL' : '12A')()) }, SCAN_MS)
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
    // Its data logger is scanned next, so a logger from an inverter scanned before this one is dropped.
    inverter.add({ ...setup, model: DEMO_MODEL, inverter: v, category: inverterCategoryOf(v) ?? undefined, inverterBrand: undefined, inverterKva: undefined,
      datalogger: undefined, loggerType: undefined, ssid: undefined, sections: { ...setup.sections, logger: undefined } })
  }

  const form = (to: '/add/inverter-details' | '/add/battery', withSerial = unknown) => { haptic('tap'); setOverlay(null); nav(to, { state: { serial: withSerial } }) }
  /** Another brand can't be scanned: straight to its form, or ask which device it is when either could be scanned. */
  const notLuminous = (withSerial: string) => {
    setUnknown(withSerial)
    if (target === 'devices') { haptic('tap'); setOverlay('other') } else form(target === 'inverter' ? '/add/inverter-details' : '/add/battery', withSerial)
  }
  const skip = () => {
    haptic('tap'); setOverlay(null)
    if (target === 'datalogger') { done({ ...setup, datalogger: undefined, loggerType: undefined, ssid: undefined, sections: { ...setup.sections, logger: 'none' } }, 'Inverter added'); return }
    nav(added ? nextStep(setup) : '/add/solar')
  }
  const category = found ? inverterCategoryOf(found) : null

  return (
    <div className="screen scan">
      <Header center title={copy.title} onBack={leave.back}
        actions={adding && !skippable ? [{ icon: QuestionCircleIcon, label: 'Where Is the QR Code?', filled: false, onClick: () => toast({ tone: 'info', message: copy.where }) }] : []}
        end={(skippable || added) && <Button variant="tertiary" size={40} onClick={skip}>{added ? 'Next' : 'Skip'}</Button>} />
      <SetupProgress step="devices" />
      <ScanArea stream={stream} active={camera === 'on' && !busy}
        status={camera === 'off' ? 'Camera access is off. Allow it in your browser settings, or enter the serial number manually.' : busy ? 'Reading QR code…' : undefined}>
        {copy.hint}
      </ScanArea>
      <ScanControls disabled={camera !== 'on' || busy} onCapture={capture} onType={() => { setSerial(''); setError(undefined); setOverlay('manual') }} />

      <Dialog open={overlay === 'ask'} onClose={() => setOverlay(null)} center title="Is This Battery Connected to an Inverter?"
        actions={<><Button block size={40} onClick={() => setOverlay(null)}>Scan Inverter</Button>
          <Button block size={40} variant="tertiary" onClick={skip}>Add Only the Battery</Button></>}>
        <p>Your inverter sends live data to the app. Without one, you won’t see live data for this plant.</p>
      </Dialog>

      <Dialog open={overlay === 'unknown'} onClose={() => setOverlay(null)} center title="Not Recognised as a Luminous Device"
        actions={<><Button block size={40} onClick={() => notLuminous(unknown)}>Add Manually</Button>
          <Button block size={40} variant="tertiary" onClick={() => setOverlay(null)}>Scan Again</Button></>}>
        <p>If it’s another brand, add it manually.</p>
      </Dialog>

      <BottomSheet open={overlay === 'other'} onClose={() => setOverlay(null)} title="What Are You Adding?">
        <MenuList>
          <MenuItem icon={CpuBoltIcon} label="Inverter" onClick={() => form('/add/inverter-details')} />
          <MenuItem icon={BatteryChargeIcon} label="Battery" onClick={() => form('/add/battery')} />
        </MenuList>
      </BottomSheet>

      <BottomSheet open={overlay === 'manual'} onClose={() => setOverlay(null)} title={copy.manual}
        footer={<Button block onClick={submitManual}>Continue</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); submitManual() }} noValidate>
          <p className="t-14-regular text-secondary">{copy.where}</p>
          <Input aria-label="Serial Number" placeholder="Enter Serial Number" autoCapitalize="characters" autoComplete="off" spellCheck={false}
            maxLength={40} value={serial} error={error} onChange={(e) => { setSerial(e.target.value.toUpperCase()); setError(undefined) }} />
          {target !== 'datalogger' && <p className="t-14-regular text-secondary">Have another brand’s device?{' '}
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
