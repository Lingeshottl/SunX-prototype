import { useRef, useState, type KeyboardEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { CalendarIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../../components/Button'
import { BottomSheet, Select } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { formatDate } from '../../../lib/date'
import type { BatteryInfo } from '../../../lib/plant'
import { batteriesOf, batteryErrors, hasInverter, hasLuminous, isLuminous, isoDay, luminousBattery, otherSerials, serialListError, wrongKindError, type BatteryField } from '../../../lib/onboarding'
import { useDeviceDone } from './finish'
import { Attachments, SerialList, SetupProgress, demoSerial } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'

const BRANDS = ['Luminous', 'Exide', 'Amaron', 'Livguard', 'Microtek', 'Other'].map((b) => ({ value: b, label: b }))
const TYPES = ['Lithium-ion', 'Tubular', 'Flat Plate', 'SMF', 'Other'].map((t) => ({ value: t, label: t }))
type Err = Partial<Record<BatteryField, string>>

// Add Plant, battery step (plan 2026-12-18-add-plant-onboarding, Phase 4). Brand, type, count and capacity (kWh) are required
// to complete it; or the customer says they have none, or adds it later.
export function Battery() {
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />
  return <BatteryForm />
}

function BatteryForm() {
  const s = useSession()
  const nav = useNavigate()
  const done = useDeviceDone()
  const setup = s.setup!, list = batteriesOf(setup)
  // Setup has one battery entry, so coming back to this step edits it; from the Devices page the form always adds another, from Device Information (`entry`) it fills in one.
  const scanned: string | undefined = useLocation().state?.serial || undefined, lum = scanned ? luminousBattery(scanned) : null // from the scanner
  // A Luminous battery scanned after another brand's replaces it, so it starts from an empty form.
  const idx = setup.edit === undefined ? 0 : setup.entry ?? list.length, b = lum && list[idx] && !isLuminous(list[idx].brand) ? undefined : list[idx]
  const form = useRef<HTMLFormElement>(null)
  const known = !b || BRANDS.some((x) => x.value === b.brand)
  const [brandPick, setBrandPick] = useState(b ? (known ? b.brand : 'Other') : lum?.brand ?? '')
  const [otherBrand, setOtherBrand] = useState(b && !known ? b.brand : '')
  const [type, setType] = useState(b?.type ?? lum?.type ?? '')
  const [v, setV] = useState({ count: b ? String(b.count) : '', capacity: b ? String(b.capacity) : '', backup: b?.backupCapacity?.toString() ?? '' })
  const [purchased, setPurchased] = useState<Date | null>(b?.purchased ? new Date(`${b.purchased}T00:00`) : null)
  const [wheel, setWheel] = useState(() => purchased ?? new Date())
  const [serials, setSerials] = useState<string[]>(() => { const own = b?.serials ?? []; return scanned && !own.includes(scanned) ? [...own, scanned] : own })
  const [bill, setBill] = useState(b?.bill ? { name: b.bill, url: b.billUrl } : undefined)
  const [photos, setPhotos] = useState<string[]>(b?.images ?? [])
  const [sheet, setSheet] = useState(false) // the purchase date wheel
  const [errors, setErrors] = useState<Err>({})
  const clear = (k: keyof Err) => setErrors((e) => ({ ...e, [k]: undefined }))
  const set = (k: keyof typeof v, val: string) => { setV((p) => ({ ...p, [k]: val })); clear(k === 'backup' ? 'backup' : k) }
  const num = (x: string) => (x.trim() ? Number(x.replace(/,/g, '')) : undefined)

  const info: Partial<BatteryInfo> = { brand: brandPick === 'Other' ? otherBrand.trim() : brandPick, type, count: num(v.count), capacity: num(v.capacity),
    backupCapacity: num(v.backup), serials, purchased: purchased ? isoDay(purchased) : undefined, bill: bill?.name, billUrl: bill?.url, images: photos }

  const save = () => {
    const errs = batteryErrors(info), next = { ...setup, batteryInfo: undefined, batteries: [...list.slice(0, idx), info as BatteryInfo, ...list.slice(idx + 1)] }
    // A plant needs one Luminous device: this battery, unless the inverter is Luminous or still to come.
    if ((setup.edit === undefined || setup.entry !== undefined) && !hasLuminous(next)) {
      if (isLuminous(info.brand)) errs.serials ??= 'Add the serial number of at least one Luminous battery'
      else if (hasInverter(setup)) errs.brand ??= 'Make sure your battery is a Luminous one. You’ll need it to go with your inverter.'
      else if (setup.entry !== undefined) errs.brand ??= 'This plant needs a Luminous battery or inverter'
    }
    if (Object.keys(errs).length) {
      setErrors(errs); haptic('error')
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus())
      return
    }
    haptic('tap')
    done(next, b ? 'Battery updated' : 'Battery added')
  }

  const check = (serial: string, list: string[]) => {
    const n = num(v.count)
    return wrongKindError(serial, 'battery') ?? serialListError(serial, list, otherSerials(setup, 'battery', idx))
      ?? (n && Number.isInteger(n) && list.length >= n ? `You've added a serial number for each of the ${n} batteries` : undefined)
  }
  // A recognised Luminous serial fills in what we know, unless a brand is already chosen (Q-7: mixed banks are an open question).
  const onAdded = (added: string[]) => {
    const lum = added.map(luminousBattery).find(Boolean)
    if (lum && !brandPick) { setBrandPick(lum.brand); setType(lum.type); clear('brand'); clear('type') }
    clear('serials')
  }

  // Filled in from a serial number, so not editable; removing that serial unlocks them.
  const fromSerial = serials.map(luminousBattery).find(Boolean), locked = !!fromSerial && brandPick === fromSerial.brand && type === fromSerial.type

  return (
    <div className="screen">
      <Header center title="Battery Details" onBack={() => nav(-1)} />
      <SetupProgress step="devices" />
      <form ref={form} className="screen__body" id="battery-form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
        <div className="onb__content">
          <div className="onb__form">
            <Select label="Brand" disabled={locked} placeholder="Choose Brand" options={BRANDS} value={brandPick || null} error={brandPick === 'Other' ? undefined : errors.brand}
              onChange={(x: string) => { setBrandPick(x); clear('brand') }} />
            {brandPick === 'Other' && <Input label="Brand Name" placeholder="e.g. Okaya" value={otherBrand} error={errors.brand}
              onChange={(e) => { setOtherBrand(e.target.value); clear('brand') }} />}
            <Select label="Battery Type" disabled={locked} placeholder="Choose Battery Type" options={TYPES} value={type || null} error={errors.type}
              onChange={(x: string) => { setType(x); clear('type') }} />
            <Input label="Number of Batteries" placeholder="e.g. 2" inputMode="numeric" value={v.count} error={errors.count} onChange={(e) => set('count', e.target.value)} />
            <Input label="Total Capacity" placeholder="e.g. 5" inputMode="decimal" value={v.capacity} error={errors.capacity}
              trailing={<span className="t-14-regular text-secondary">kWh</span>} onChange={(e) => set('capacity', e.target.value)} />
            <Input label="Backup Capacity (Optional)" placeholder="e.g. 4" inputMode="decimal" value={v.backup} error={errors.backup}
              trailing={<span className="t-14-regular text-secondary">kWh</span>} onChange={(e) => set('backup', e.target.value)} />
            <Input label="Purchase Date (Optional)" placeholder="Select a Date" value={purchased ? formatDate(purchased) : ''} error={errors.purchased}
              trailing={<CalendarIcon />} readOnly aria-haspopup="dialog" onClick={() => setSheet(true)}
              onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet(true) } }} />
          </div>
          <SerialList title="Serial Numbers (Optional)" device="Battery" serials={serials} onChange={setSerials}
            hint="Find the serial number on the label of each battery. Luminous batteries fill in their brand and type." check={check} onAdded={onAdded} error={errors.serials} demo={demoSerial('LMB')} />
          <Attachments bill={bill} photos={photos} onBill={setBill} onPhotos={setPhotos} photosTitle="Battery Photos" />
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="battery-form" block>{setup.entry === undefined ? 'Continue' : 'Save'}</Button>
      </div>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="" label="Choose Purchase Date" className="sheet--picker"
        footer={<Button block onClick={() => { setPurchased(wheel); clear('purchased'); setSheet(false) }}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
      </BottomSheet>
    </div>
  )
}
