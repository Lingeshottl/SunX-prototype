import { useRef, useState, type KeyboardEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { AltArrowDownIcon, CalendarIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { BottomSheet } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { OptionSheet } from '../settings/OptionSheet'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { formatDate } from '../../lib/date'
import type { BatteryInfo } from '../../lib/plant'
import { batteriesOf, batteryErrors, isoDay, luminousBattery, otherSerials, serialListError, wrongKindError, type BatteryField } from '../../lib/onboarding'
import { useDeviceDone } from './finish'
import { Attachments, SerialList, SetupProgress, demoSerial } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'

const BRANDS = ['Luminous', 'Exide', 'Amaron', 'Livguard', 'Microtek', 'Other'].map((b) => ({ id: b, label: b }))
const TYPES = ['Lithium-ion', 'Tubular', 'Flat Plate', 'SMF', 'Other'].map((t) => ({ id: t, label: t }))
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
  // ?i= edits that entry (a device card); without it the form adds a new one.
  const at = Number(useSearchParams()[0].get('i') ?? NaN), idx = Number.isInteger(at) && list[at] ? at : list.length, b = list[idx]
  const form = useRef<HTMLFormElement>(null)
  const known = !b || BRANDS.some((x) => x.id === b.brand)
  const [brandPick, setBrandPick] = useState(b ? (known ? b.brand : 'Other') : '')
  const [otherBrand, setOtherBrand] = useState(b && !known ? b.brand : '')
  const [type, setType] = useState(b?.type ?? '')
  const [v, setV] = useState({ count: b ? String(b.count) : '', capacity: b ? String(b.capacity) : '', backup: b?.backupCapacity?.toString() ?? '' })
  const [purchased, setPurchased] = useState<Date | null>(b?.purchased ? new Date(`${b.purchased}T00:00`) : null)
  const [wheel, setWheel] = useState(() => purchased ?? new Date())
  const [serials, setSerials] = useState<string[]>(b?.serials ?? [])
  const [bill, setBill] = useState(b?.bill ?? '')
  const [photos, setPhotos] = useState<string[]>(b?.images ?? [])
  const [sheet, setSheet] = useState<'brand' | 'type' | 'date' | null>(null)
  const [errors, setErrors] = useState<Err>({})
  const clear = (k: keyof Err) => setErrors((e) => ({ ...e, [k]: undefined }))
  const set = (k: keyof typeof v, val: string) => { setV((p) => ({ ...p, [k]: val })); clear(k === 'backup' ? 'backup' : k) }
  const num = (x: string) => (x.trim() ? Number(x.replace(/,/g, '')) : undefined)

  const info: Partial<BatteryInfo> = { brand: brandPick === 'Other' ? otherBrand.trim() : brandPick, type, count: num(v.count), capacity: num(v.capacity),
    backupCapacity: num(v.backup), serials, purchased: purchased ? isoDay(purchased) : undefined, bill: bill || undefined, images: photos }

  const save = () => {
    const errs = batteryErrors(info)
    if (Object.keys(errs).length) {
      setErrors(errs); haptic('error')
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus())
      return
    }
    haptic('tap')
    done({ ...setup, batteryInfo: undefined, batteries: list.map((x, i) => (i === idx ? info as BatteryInfo : x)).concat(b ? [] : [info as BatteryInfo]) }, b ? 'Battery updated' : 'Battery added')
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
  const opener = (k: 'brand' | 'type' | 'date') => ({ readOnly: true, 'aria-haspopup': 'dialog' as const, onClick: () => setSheet(k),
    onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet(k) } } })

  return (
    <div className="screen">
      <Header center title="Battery Details" onBack={() => nav(-1)} />
      <SetupProgress step="devices" />
      <form ref={form} className="screen__body" id="battery-form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
        <div className="onb__content">
          <div className="onb__form">
            <Input label="Brand" placeholder="Choose Brand" value={brandPick} error={brandPick === 'Other' ? undefined : errors.brand} trailing={<AltArrowDownIcon />} {...opener('brand')} />
            {brandPick === 'Other' && <Input label="Brand Name" placeholder="e.g. Okaya" value={otherBrand} error={errors.brand}
              onChange={(e) => { setOtherBrand(e.target.value); clear('brand') }} />}
            <Input label="Battery Type" placeholder="Choose Battery Type" value={type} error={errors.type} trailing={<AltArrowDownIcon />} {...opener('type')} />
            <Input label="Number of Batteries" placeholder="e.g. 2" inputMode="numeric" value={v.count} error={errors.count} onChange={(e) => set('count', e.target.value)} />
            <Input label="Total Capacity" placeholder="e.g. 5" inputMode="decimal" value={v.capacity} error={errors.capacity}
              trailing={<span className="t-14-regular text-secondary">kWh</span>} onChange={(e) => set('capacity', e.target.value)} />
            <Input label="Backup Capacity (Optional)" placeholder="e.g. 4" inputMode="decimal" value={v.backup} error={errors.backup}
              trailing={<span className="t-14-regular text-secondary">kWh</span>} onChange={(e) => set('backup', e.target.value)} />
            <Input label="Purchase Date (Optional)" placeholder="Select a Date" value={purchased ? formatDate(purchased) : ''} error={errors.purchased}
              trailing={<CalendarIcon />} {...opener('date')} />
          </div>
          <SerialList title="Serial Numbers (Optional)" sheetTitle="Add Battery Serial Number" serials={serials} onChange={setSerials}
            hint="Find the serial number on the label of each battery. Luminous batteries fill in their brand and type." check={check} onAdded={onAdded} error={errors.serials} demo={demoSerial('LMB')} />
          <Attachments bill={bill} photos={photos} onBill={setBill} onPhotos={setPhotos} photosTitle="Battery Photos" />
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="battery-form" block>Continue</Button>
      </div>

      <OptionSheet open={sheet === 'brand'} onClose={() => setSheet(null)} title="Brand" options={BRANDS} value={brandPick}
        onPick={(x) => { setBrandPick(x); clear('brand'); setSheet(null) }} />
      <OptionSheet open={sheet === 'type'} onClose={() => setSheet(null)} title="Battery Type" options={TYPES} value={type}
        onPick={(x) => { setType(x); clear('type'); setSheet(null) }} />
      <BottomSheet open={sheet === 'date'} onClose={() => setSheet(null)} title="" label="Choose Purchase Date" className="sheet--picker"
        footer={<Button block onClick={() => { setPurchased(wheel); clear('purchased'); setSheet(null) }}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
      </BottomSheet>
    </div>
  )
}
