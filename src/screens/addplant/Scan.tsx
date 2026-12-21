import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { GalleryIcon, KeyboardIcon, QuestionCircleIcon } from '@solar-icons/react/linear'
import { CameraIcon } from '@solar-icons/react/bold'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { cleanSerial, DEMO_MODEL, DEMO_SERIAL, SERIAL_LENGTH, serialError, type Device } from '../../lib/plant'
import { ScanArea, useCamera } from './ScanArea'
import { inverterCategoryOf, loggerTypeOf, wrongKindError } from '../../lib/onboarding'
import { useDeviceDone, useKeep } from './finish'
import type { InverterCategory } from '../../lib/plant'
import { SetupProgress } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'
import inverterImg from '../../assets/device-inverter.png'

const COPY: Record<Device, { title: string; hint: string; manual: string; where: string }> = {
  inverter: { title: 'Scan Inverter', hint: 'Scan the QR code on the inverter (or) enter the serial number manually by selecting input button near capture button',
    manual: 'Add Inverter Manually', where: 'Find the 14-character serial number on the label on the right side of the inverter.' },
  datalogger: { title: 'Scan Datalogger', hint: 'Scan the QR code on the datalogger (or) enter the serial number manually by selecting input button near capture button.',
    manual: 'Add Datalogger Manually', where: 'Find the 20-character serial number on the label on the back or right side of the datalogger.' },
}
const SCAN_MS = 900 // simulated decode time after capture
const CATEGORY: Record<InverterCategory, string> = { 'on-grid': 'On-Grid', 'off-grid': 'Off-Grid', hybrid: 'Hybrid', 'non-solar': 'Non-Solar' }

type Overlay = 'manual' | 'no-qr' | null

// Scan inverter / datalogger (Figma 1904:24310, 24455). The camera and gallery are real (the browser shows the phone's own
// permission prompt and photo picker), but QR reading is simulated: capture "reads" the demo serial, a picked photo never
// contains a valid QR (Figma 1904:24382), and manual entry validates length and characters.
export function Scan() {
  const device = useParams().device as Device
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />
  if (device !== 'inverter' && device !== 'datalogger') return <Navigate to="/home" replace />
  return <ScanScreen key={device} device={device} />
}

function ScanScreen({ device }: { device: Device }) {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const done = useDeviceDone()
  const keep = useKeep()
  const copy = COPY[device]
  const { camera, stream } = useCamera()
  const [overlay, setOverlay] = useState<Overlay>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<string | null>(null) // inverter serial waiting for "Is this your inverter?"
  const [serial, setSerial] = useState('')
  const [error, setError] = useState<string>()
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])


  const taken = (s.user!.plants ?? []).map((p) => (device === 'inverter' ? p.inverter : p.datalogger))
  // A serial from another device gets told so before any length error (a logger serial on the inverter step, say).
  const check = (value: string) => wrongKindError(value, device) ?? serialError(value, device, taken)
  const accept = (value: string) => {
    const err = check(value)
    if (err) { haptic('error'); toast({ tone: 'error', message: err }); return false }
    haptic('success')
    if (device === 'inverter') { setFound(cleanSerial(value)); return true }
    // A new logger starts without Wi-Fi: its setup (Wi-Fi screens) marks `sections.logger` done.
    const next = { ...s.setup!, datalogger: cleanSerial(value), loggerType: loggerTypeOf(value), ssid: undefined, sections: { ...s.setup!.sections, logger: undefined } }
    if (next.loggerType === 'wifi') { keep(next); nav('/add/wifi', { replace: true }); return true } // Wi-Fi returns to the device list
    done(next, 'Data logger added') // LTE uses the mobile network: no Wi-Fi to set up
    return true
  }

  const capture = () => {
    if (busy) return
    setBusy(true)
    timer.current = window.setTimeout(() => { setBusy(false); accept(DEMO_SERIAL[device]) }, SCAN_MS)
  }

  const submitManual = () => {
    const err = check(serial)
    if (err) { setError(err); haptic('error'); return }
    setOverlay(null)
    accept(serial)
  }

  const confirmInverter = () => {
    setFound(null)
    done({ ...s.setup!, model: DEMO_MODEL, inverter: found!, category: inverterCategoryOf(found!) ?? undefined }, 'Inverter added')
  }
  const category = found ? inverterCategoryOf(found) : null

  return (
    <div className="screen scan">
      <Header center title={copy.title} onBack={() => nav(-1)}
        actions={[{ icon: QuestionCircleIcon, label: 'Where Is the QR Code?', filled: false, onClick: () => toast({ tone: 'info', message: copy.where }) }]} />
      <SetupProgress step="devices" />
      <ScanArea stream={stream} active={camera === 'on' && !busy}
        status={camera === 'off' ? 'Camera access is off. Allow it in your browser settings, or enter the serial number manually.' : busy ? 'Reading QR code…' : undefined}>
        {copy.hint}
      </ScanArea>
      <div className="scan__controls">
        <button type="button" className="scan__tool scan__tool--round" aria-label="Scan from Gallery"
          onClick={() => { haptic('tap'); gallery.current?.click() }}><GalleryIcon /></button>
        {/* Opens the phone's own photo picker. shortcut: no QR decoding, so any photo shows "No valid QR"; add a decoder library to read real codes. */}
        <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => { if (e.target.files?.length) setOverlay('no-qr'); e.target.value = '' }} />
        <button type="button" className="scan__capture" aria-label="Capture" disabled={camera !== 'on' || busy} onClick={() => { haptic('tap'); capture() }}>
          <span><CameraIcon /></span>
        </button>
        <button type="button" className="scan__tool" aria-label="Enter Serial Number"
          onClick={() => { haptic('tap'); setSerial(''); setError(undefined); setOverlay('manual') }}><KeyboardIcon /></button>
      </div>

      <Dialog open={overlay === 'no-qr'} onClose={() => setOverlay(null)} center title="No Valid QR Detected. Please Try Again"
        actions={<Button block size={40} onClick={() => setOverlay(null)}>Ok</Button>} />

      <BottomSheet open={overlay === 'manual'} onClose={() => setOverlay(null)} title={copy.manual}
        footer={<Button block onClick={submitManual}>Continue</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); submitManual() }} noValidate>
          <p className="t-14-regular text-secondary">{copy.where}</p>
          <Input aria-label="Serial Number" placeholder="Enter Serial Number" autoCapitalize="characters" autoComplete="off" spellCheck={false}
            maxLength={SERIAL_LENGTH[device] + 8} value={serial} error={error} onChange={(e) => { setSerial(e.target.value.toUpperCase()); setError(undefined) }} />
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
    </div>
  )
}
