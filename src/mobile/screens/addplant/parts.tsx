import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { createPortal } from 'react-dom'
import { AddCircleIcon, CloseIcon, DocumentTextIcon, QrCodeIcon, TrashBinMinimalisticIcon } from '@solar-icons/react/linear'
import { Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button, IconButton } from '../../../components/Button'
import { BottomSheet, useToast } from '../../components/Overlay'
import { ScanArea, ScanControls, useCamera } from './ScanArea'
import { haptic } from '../../../lib/haptics'
import { useSession } from '../../../app/session'
import { cleanSerial } from '../../../lib/plant'
import type { PanelAsk } from '../../../components/SiteLayoutEditor'
import { addSerials, fileError, luminousPanel, panelWorks } from '../../../lib/onboarding'
import '../onboarding/onboarding.css'
import './addplant.css'
import '../service/service.css'

const STEPS = ['plant', 'devices', 'solar'] as const // flow v3: Plant Details, inverter and battery, solar panels

/** Thin progress bar under the header on each Add Plant step. Hidden when adding a device to an existing plant. */
export function SetupProgress({ step }: { step: (typeof STEPS)[number] }) {
  const s = useSession()
  if (s.setup?.edit !== undefined) return null
  const n = STEPS.indexOf(step) + 1
  return <div className="setup-progress" role="progressbar" aria-label="Setup Progress" aria-valuemin={1} aria-valuemax={STEPS.length}
    aria-valuenow={n} aria-valuetext={`Step ${n} of ${STEPS.length}`}><span style={{ width: `${(n / STEPS.length) * 100}%` }} /></div>
}

type Check = (serial: string, list: string[]) => string | undefined

/** Optional serial numbers for a battery bank or a solar array: scan one, or type one or several separated by commas. */
export function SerialList({ title, device, hint, serials, onChange, check, onAdded, error, demo }: {
  title: string; device: 'Battery' | 'Solar Panel'; hint: string; serials: string[]; onChange: (list: string[]) => void
  check: Check; onAdded?: (added: string[]) => void; error?: string
  demo: () => string // what the simulated QR scan "reads"
}) {
  const [sheet, setSheet] = useState<'one' | 'scan' | null>(null)
  const toast = useToast()
  const scanned = (value: string) => {
    const err = check(value, serials)
    if (err) { haptic('error'); toast({ tone: 'error', message: err }); return }
    const serial = cleanSerial(value)
    onChange([...serials, serial]); onAdded?.([serial]); setSheet(null); haptic('success')
  }
  const [draft, setDraft] = useState(''), [draftErr, setDraftErr] = useState<string>()
  const open = () => { setDraft(''); setDraftErr(undefined); setSheet('one') }

  // One box for one serial or several separated by commas (or new lines): good ones are added, failed ones stay with why.
  const add = () => {
    const { list, rejected } = addSerials(draft, serials, check)
    if (list.length === serials.length && !rejected.length) { setDraftErr('Enter a serial number'); haptic('error'); return }
    onChange(list); onAdded?.(list.slice(serials.length))
    if (!rejected.length) { setSheet(null); haptic('success'); return }
    setDraft(rejected.map((x) => x.serial).join(', '))
    setDraftErr(rejected.length === 1 && list.length === serials.length ? rejected[0]!.error
      : `${list.length - serials.length} added. Not added: ${rejected.map((x) => `${x.serial}: ${x.error.replace(/\.$/, '')}`).join('. ')}.`)
    haptic('error')
  }

  return <>
    <MenuList title={title}>
      {serials.map((x) => <MenuItem key={x} label={x} trailing={<IconButton icon={TrashBinMinimalisticIcon} label={`Remove ${x}`} variant="destructive-ghost" size={32}
        onClick={() => onChange(serials.filter((y) => y !== x))} />} />)}
      <MenuItem icon={QrCodeIcon} label="Scan Serial Number" tone="brand" onClick={() => setSheet('scan')} />
      <MenuItem icon={AddCircleIcon} label="Add Serial Number" tone="brand" onClick={open} />
    </MenuList>
    {error && <p className="terms__error t-12-regular" role="alert" tabIndex={-1}>{error}</p>}

    {sheet === 'scan' && <SerialScanner device={device} onType={open} demo={demo} onScan={scanned} onClose={() => setSheet(null)} />}
    <BottomSheet open={sheet === 'one'} onClose={() => setSheet(null)} title={`Enter ${device} Serial Number`} footer={<Button block onClick={add}>Add</Button>}>
      <form className="onb__form" onSubmit={(e) => { e.preventDefault(); add() }} noValidate>
        <p className="t-14-regular text-secondary">{hint} Add several at once by separating them with commas.</p>
        <Input aria-label="Serial Numbers" placeholder="e.g. SN0001, SN0002" autoCapitalize="characters" autoComplete="off" spellCheck={false}
          value={draft} error={draftErr} onChange={(e) => { setDraft(e.target.value.toUpperCase()); setDraftErr(undefined) }} />
      </form>
    </BottomSheet>
  </>
}

/** One panel of the site layout: scan or type its serial number, then see what it says about the panel. */
export function PanelSerial({ name, serial, onSave, onClose, check }: PanelAsk & { check: (serial: string) => string | undefined }) {
  const [step, setStep] = useState<'info' | 'scan' | 'type'>(serial ? 'info' : 'scan')
  const [draft, setDraft] = useState(''), [draftErr, setDraftErr] = useState<string>()
  const toast = useToast()
  const save = (value: string) => {
    const err = check(value)
    if (err) { haptic('error'); return err }
    onSave(cleanSerial(value)); setStep('info'); haptic('success')
  }
  const add = () => setDraftErr(save(draft))
  const specs = serial ? luminousPanel(serial) : null, works = serial ? panelWorks(serial) : undefined
  const demo = () => { const x = demoSerial('LMP')(); return Math.random() < 0.25 ? x.slice(0, -1) + '0' : x } // some come out as not working
  if (step === 'scan') return <SerialScanner device="Solar Panel" demo={demo} onClose={onClose} onType={() => setStep('type')}
    onScan={(x) => { const err = save(x); if (err) toast({ tone: 'error', message: err }) }} />
  return step === 'type' ? (
    <BottomSheet key="type" open onClose={onClose} title={`Panel ${name} Serial Number`} footer={<Button block onClick={add}>Add</Button>}>
      <form className="onb__form" onSubmit={(e) => { e.preventDefault(); add() }} noValidate>
        <p className="t-14-regular text-secondary">Find it on the label on the back of the panel.</p>
        <Input aria-label="Serial Number" placeholder="e.g. LMP1234567890123" autoCapitalize="characters" autoComplete="off" spellCheck={false}
          value={draft} error={draftErr} onChange={(e) => { setDraft(e.target.value.toUpperCase()); setDraftErr(undefined) }} />
      </form>
    </BottomSheet>
  ) : (
    <BottomSheet key="info" open onClose={onClose} title={`Panel ${name}`} footer={<>
      <IconButton icon={TrashBinMinimalisticIcon} label="Remove Serial Number" variant="destructive-secondary" size={48} onClick={() => { onSave(undefined); onClose() }} />
      <Button variant="secondary" onClick={() => setStep('scan')}>Scan Again</Button>
      <Button onClick={onClose}>Done</Button>
    </>}>
      <div className="menu-list">
        <MenuItem label={serial ?? ''} subtext="Serial Number" />
        {works !== undefined && <MenuItem label="Status" badge={<Badge tone={works ? 'success' : 'error'} showIcon={false}>{works ? 'Working' : 'Not Working'}</Badge>} />}
        {specs && <>
          <MenuItem label="Brand" value={specs.brand} />
          <MenuItem label="Model" value={specs.model} />
          <MenuItem label="Panel Wattage" value={`${specs.wp} Wp`} />
          <MenuItem label="Technology" value={specs.tech} />
        </>}
      </div>
      {!specs && <p className="t-14-regular text-secondary">We can only show details for Luminous panels. The serial number is saved.</p>}
    </BottomSheet>
  )
}

const MAX_PHOTOS = 5

type Bill = { name: string; url: string | undefined } | undefined
/** Optional purchase bill (image or PDF) and up to 5 photos, 10 MB each (Q-12). shortcut: nothing is uploaded; images keep a local
 *  preview URL, and a PDF bill only its file name, until there is a backend. */
export function Attachments({ bill, photos, onBill, onPhotos, photosTitle }: {
  bill: Bill; photos: string[]; onBill: (bill: Bill) => void; onPhotos: (urls: string[]) => void; photosTitle: string
}) {
  const billInput = useRef<HTMLInputElement>(null), photoInput = useRef<HTMLInputElement>(null)
  const [errors, setErrors] = useState<{ bill?: string; photos?: string }>({})
  const pickBill = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    const err = fileError(f, 'bill')
    setErrors((x) => ({ ...x, bill: err })); if (!err) onBill({ name: f.name, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined })
  }
  const pickPhotos = (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]; e.target.value = ''
    const err = files.map((f) => fileError(f, 'image')).find(Boolean)
      ?? (photos.length + files.length > MAX_PHOTOS ? `Add up to ${MAX_PHOTOS} photos` : undefined)
    setErrors((x) => ({ ...x, photos: err }))
    if (!err) onPhotos([...photos, ...files.map((f) => URL.createObjectURL(f))])
  }
  const removePhoto = (url: string) => onPhotos(photos.filter((p) => p !== url)) // not revoked: a saved device shows it until this form is saved

  // Same tiles as Report an Issue's photos (service.css).
  return <>
    <fieldset className="issue__group">
      <legend className="t-14-semibold">Purchase Bill <span className="text-secondary">(Optional)</span></legend>
      <div className="issue__photos">
        {bill
          ? <span className={`issue__photo ${bill.url ? '' : 'attach__file'}`}>{bill.url ? <img src={bill.url} alt="Purchase Bill" /> : <><DocumentTextIcon /><span className="t-12-medium attach__name">{bill.name}</span></>}
              <button type="button" className="issue__remove" aria-label="Remove Bill" onClick={() => onBill(undefined)}><CloseIcon /></button></span>
          : <button type="button" className="issue__add t-12-medium" onClick={() => billInput.current?.click()}><AddCircleIcon />Add Bill</button>}
      </div>
      <p className={`t-12-regular ${errors.bill ? 'issue__error' : 'text-secondary'}`} role={errors.bill ? 'alert' : undefined}>{errors.bill ?? 'Image or PDF, up to 10 MB.'}</p>
    </fieldset>
    <fieldset className="issue__group">
      <legend className="t-14-semibold">{photosTitle} <span className="text-secondary">(Optional)</span></legend>
      <div className="issue__photos">
        {photos.map((p, i) => (
          <span key={p} className="issue__photo"><img src={p} alt={`Photo ${i + 1}`} />
            <button type="button" className="issue__remove" aria-label={`Remove Photo ${i + 1}`} onClick={() => removePhoto(p)}><CloseIcon /></button></span>))}
        {photos.length < MAX_PHOTOS && <button type="button" className="issue__add t-12-medium" onClick={() => photoInput.current?.click()}><AddCircleIcon />Add Photo</button>}
      </div>
      <p className={`t-12-regular ${errors.photos ? 'issue__error' : 'text-secondary'}`} role={errors.photos ? 'alert' : undefined}>{errors.photos ?? `Up to ${MAX_PHOTOS} photos, 10 MB each.`}</p>
    </fieldset>
    <input ref={billInput} type="file" accept="image/*,application/pdf" hidden onChange={pickBill} />
    <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={pickPhotos} />
  </>
}

const SCAN_MS = 900 // simulated decode time after capture
/** A made-up Luminous serial (prefix + random characters) for the simulated scan: LMB + 10 for a battery, LMP + 13 for a panel, 12A + 11 for a hybrid inverter,
 *  SXDL + 16 for a Wi-Fi data logger. */
export const demoSerial = (prefix: 'LMB' | 'LMP' | '12A' | 'SXDL') => () =>
  prefix + Array.from({ length: { LMB: 10, LMP: 13, '12A': 11, SXDL: 16 }[prefix] }, () => '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 34)]).join('')

/** Full-screen QR scanner for one serial on the Battery and Solar forms. shortcut: capture "reads" `demo()` (no QR decoding);
 *  add a decoder library to read real codes. */
function SerialScanner({ device, demo, onScan, onType, onClose }: { device: 'Battery' | 'Solar Panel'; demo: () => string; onScan: (serial: string) => void; onType: () => void; onClose: () => void }) {
  const { camera, stream } = useCamera()
  const [busy, setBusy] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.dialog')) onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  const capture = () => { setBusy(true); timer.current = window.setTimeout(() => { setBusy(false); onScan(demo()) }, SCAN_MS) }
  const root = document.getElementById('overlay-root')
  return root && createPortal(
    <div className="screen scan serial-scan" role="dialog" aria-modal="true" aria-label="Scan Serial Number">
      <Header center title="Scan Serial Number" onClose={onClose} /> {/* closes back to the form: not a setup step, so no Back or progress bar */}
      <ScanArea stream={stream} active={camera === 'on' && !busy}
        status={camera === 'off' ? 'Camera access is off. Allow it in your browser settings, or enter the serial number manually.' : busy ? 'Reading QR code…' : undefined}>
        Scan the QR code on the {device.toLowerCase()} (or) enter the serial number manually by selecting input button near capture button
      </ScanArea>
      <ScanControls disabled={camera !== 'on' || busy} onCapture={capture} onType={onType} />
    </div>, root)
}
