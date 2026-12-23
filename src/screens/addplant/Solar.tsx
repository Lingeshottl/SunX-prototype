import { useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Header, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { Select } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import type { SolarInfo } from '../../lib/plant'
import { capacityWarning, luminousPanel, otherSerials, serialListError, solarErrors, solarsOf, wrongKindError, type SolarField } from '../../lib/onboarding'
import { useCreatePlant, useDeviceDone, useLeave } from './finish'
import { Attachments, SerialList, SetupProgress, demoSerial } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'

const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }))
// Q-18 lists (user decision, Phase 5). Tracking: one picker for "tracking system" and its type.
const PICKERS = {
  tech: { label: 'Technology', options: opts(['Mono PERC', 'TOPCon', 'Bifacial', 'Polycrystalline', 'Thin Film', 'Other']) },
  orientation: { label: 'Orientation', options: opts(['South', 'South-East', 'South-West', 'East', 'West', 'East-West', 'Other']) },
  installation: { label: 'Installation', options: opts(['Rooftop (RCC)', 'Rooftop (Metal Sheet)', 'Ground Mounted', 'Carport', 'Other']) },
  earthing: { label: 'Earthing System Installed', options: opts(['Yes', 'No']) },
  arresters: { label: 'Lightning Arrester Installed', options: opts(['Yes', 'No']) },
  tracking: { label: 'Solar Tracking', options: opts(['None', 'Single-Axis', 'Dual-Axis']) },
}
type Picker = keyof typeof PICKERS
const TRACKING = { None: 'none', 'Single-Axis': 'single', 'Dual-Axis': 'dual' } as const
const yesNo = (b?: boolean) => (b === undefined ? '' : b ? 'Yes' : 'No')

// Add Plant, solar panel step (plan 2026-12-18-add-plant-onboarding, Phase 5). Panel count and total kWp are required to complete it.
export function Solar() {
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />
  return <SolarForm />
}

function SolarForm() {
  const s = useSession()
  const done = useDeviceDone()
  const create = useCreatePlant()
  const leave = useLeave()
  const setup = s.setup!, list = solarsOf(setup)
  const setupStep = setup.edit === undefined // the last step of Add Plant; on the Devices page the form adds another entry
  const idx = setupStep ? 0 : list.length, p = list[idx]
  const scanned: string | undefined = useLocation().state?.serial || undefined // from the scanner
  const read = scanned && !p?.specs ? luminousPanel(scanned) : null
  const form = useRef<HTMLFormElement>(null)
  const [v, setV] = useState({ count: p ? String(p.count) : '', capacity: p ? String(p.capacityKwp) : '',
    brand: p?.specs?.brand ?? read?.brand ?? '', model: p?.specs?.model ?? read?.model ?? '', wp: p?.specs?.wp ?? read?.wp ?? '' })
  const [pick, setPick] = useState<Record<Picker, string>>({ tech: p?.specs?.tech ?? read?.tech ?? '', orientation: p?.orientation ?? '', installation: p?.installation ?? '',
    earthing: yesNo(p?.earthing), arresters: yesNo(p?.arresters),
    tracking: (Object.keys(TRACKING) as (keyof typeof TRACKING)[]).find((k) => TRACKING[k] === p?.tracking) ?? '' })
  const [serials, setSerials] = useState<string[]>(() => { const own = p?.serials ?? []; return scanned && !own.includes(scanned) ? [...own, scanned] : own })
  const [bill, setBill] = useState(p?.bill ?? '')
  const [photos, setPhotos] = useState<string[]>(p?.images ?? [])
  const [errors, setErrors] = useState<Partial<Record<SolarField, string>>>({})
  const clear = (k: SolarField) => setErrors((e) => ({ ...e, [k]: undefined }))
  const set = (k: keyof typeof v, val: string) => { setV((x) => ({ ...x, [k]: val })); if (k === 'count' || k === 'capacity' || k === 'wp') clear(k) }
  const num = (x: string) => (x.trim() ? Number(x.replace(/,/g, '')) : undefined)
  const bool = (x: string) => (x ? x === 'Yes' : undefined)
  const text = (x: string) => x.trim() || undefined

  const specs = { brand: text(v.brand), model: text(v.model), wp: text(v.wp), tech: text(pick.tech) }
  const info: Partial<SolarInfo> = { count: num(v.count), capacityKwp: num(v.capacity), serials,
    specs: Object.values(specs).some(Boolean) ? specs : undefined, orientation: text(pick.orientation), installation: text(pick.installation),
    earthing: bool(pick.earthing), arresters: bool(pick.arresters), tracking: pick.tracking ? TRACKING[pick.tracking as keyof typeof TRACKING] : undefined,
    bill: bill || undefined, images: photos }
  const warning = capacityWarning(info.count, num(v.wp), info.capacityKwp)

  const save = () => {
    const errs = solarErrors(info)
    if (Object.keys(errs).length) {
      setErrors(errs); haptic('error')
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus())
      return
    }
    haptic('tap')
    const next = { ...setup, solar: undefined, solars: list.map((x, i) => (i === idx ? info as SolarInfo : x)).concat(p ? [] : [info as SolarInfo]) }
    if (setupStep) create(next); else done(next, 'Solar panels added')
  }

  const check = (serial: string, list: string[]) => {
    const n = num(v.count)
    const others = otherSerials(setup, 'solar', idx)
    return wrongKindError(serial, 'panel') ?? serialListError(serial, list, others)
      ?? (n && Number.isInteger(n) && list.length >= n ? `You've added a serial number for each of the ${n} panels` : undefined)
  }
  // A recognised Luminous panel fills in its specs, unless some are already typed.
  const onAdded = (added: string[]) => {
    const lum = added.map(luminousPanel).find(Boolean)
    if (lum && !v.brand && !v.model && !v.wp && !pick.tech) { setV((x) => ({ ...x, brand: lum.brand, model: lum.model, wp: lum.wp })); setPick((x) => ({ ...x, tech: lum.tech })) }
    clear('serials')
  }
  // Filled in from a serial number, so not editable; removing that serial unlocks them.
  const lum = serials.map(luminousPanel).find(Boolean)
  const locked = !!lum && v.brand === lum.brand && v.model === lum.model && v.wp === lum.wp && pick.tech === lum.tech
  const picker = (k: Picker) => (
    <Select disabled={k === 'tech' && locked} label={`${PICKERS[k].label} (Optional)`} placeholder="Choose" options={PICKERS[k].options} value={pick[k] || null}
      onChange={(x: string) => setPick((p) => ({ ...p, [k]: x }))} />
  )

  return (
    <div className="screen">
      <Header center title="Solar Panel Details" onBack={leave.back} />
      <SetupProgress step="solar" />
      <form ref={form} className="screen__body" id="solar-form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
        <div className="onb__content">
          <div className="onb__form">
            <Input label="Number of Panels" placeholder="e.g. 10" inputMode="numeric" value={v.count} error={errors.count} onChange={(e) => set('count', e.target.value)} />
            <Input label="Total Installed Capacity" placeholder="e.g. 5.4" inputMode="decimal" value={v.capacity} error={errors.capacity} helper={warning}
              trailing={<span className="t-14-regular text-secondary">kWp</span>} onChange={(e) => set('capacity', e.target.value)} />
          </div>
          <MenuList title="Panel Specifications (Optional)">
            <div className="onb__form solar__specs">
              <Input label="Brand" disabled={locked} placeholder="e.g. Luminous" value={v.brand} onChange={(e) => set('brand', e.target.value)} />
              <Input label="Model" disabled={locked} placeholder="e.g. Mono PERC 540 Wp" value={v.model} onChange={(e) => set('model', e.target.value)} />
              <Input label="Panel Wattage" disabled={locked} placeholder="e.g. 540" inputMode="numeric" value={v.wp} error={errors.wp}
                trailing={<span className="t-14-regular text-secondary">Wp</span>} onChange={(e) => set('wp', e.target.value)} />
              {picker('tech')}
            </div>
          </MenuList>
          <div className="onb__form">
            {picker('orientation')}
            {picker('installation')}
            {picker('earthing')}
            {picker('arresters')}
            {picker('tracking')}
          </div>
          <SerialList title="Serial Numbers (Optional)" device="Solar Panel" serials={serials} onChange={setSerials}
            hint="Find the serial number on the label on the back of each panel. Luminous panels fill in their specifications." check={check} onAdded={onAdded} error={errors.serials} demo={demoSerial('LMP')} />
          <Attachments bill={bill} photos={photos} onBill={setBill} onPhotos={setPhotos} photosTitle="Panel Photos" />
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="solar-form" block>Continue</Button>
      </div>
      {leave.dialog}
    </div>
  )
}
