import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../../components/Button'
import { Select } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { cleanSerial, type InverterCategory } from '../../../lib/plant'
import { batteriesOf, hasLuminous, inverterErrors, solarsOf, type InverterField, withoutLogger } from '../../../lib/onboarding'
import { ownerPlants, useInverterDone } from './finish'
import { SetupProgress } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'

const BRANDS = ['Microtek', 'Livguard', 'Exide', 'V-Guard', 'Growatt', 'Other'].map((b) => ({ value: b, label: b }))
type Type = InverterCategory | 'unknown'
const TYPES: { value: Type; label: string }[] = [{ value: 'hybrid', label: 'Hybrid' }, { value: 'off-grid', label: 'Off-Grid' }, { value: 'on-grid', label: 'On-Grid' },
  { value: 'non-solar', label: 'Non-Solar' }, { value: 'unknown', label: 'Not Sure' }]

/** Another brand's inverter (flow v3), typed in: it can't be scanned and has no Luminous data logger, so there's no Wi-Fi step or live data. */
export function InverterForm() {
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />
  if (s.setup.edit === undefined && !s.setup.name) return <Navigate to="/add/plant" replace />
  return <Form />
}

function Form() {
  const s = useSession()
  const nav = useNavigate()
  const from = useLocation().state, scanned: string = from?.serial ?? '' // a serial the scanner read but didn't recognise, or one typed there
  const done = useInverterDone()
  const setup = s.setup!, old = setup.inverterBrand // coming back to this step shows what was entered
  const known = !old || BRANDS.some((b) => b.value === old)
  const form = useRef<HTMLFormElement>(null)
  const [brandPick, setBrandPick] = useState(old ? (known ? old : 'Other') : '')
  const [type, setType] = useState<Type | ''>(old ? setup.category ?? 'unknown' : '')
  const [v, setV] = useState({ brand: old && !known ? old : '', model: old ? setup.model ?? '' : '', kva: old ? String(setup.inverterKva ?? '') : '', serial: scanned || (old ? setup.inverter ?? '' : '') })
  const [errors, setErrors] = useState<Partial<Record<InverterField, string>>>({})
  const set = (k: keyof typeof v, val: string) => { setV((x) => ({ ...x, [k]: val })); setErrors((e) => ({ ...e, [k]: undefined })) }
  // A plant needs one Luminous device, so another brand's inverter can't replace the Luminous one when the battery isn't Luminous.
  const needsLuminous = setup.edit === undefined && batteriesOf(setup).length > 0 && !hasLuminous({ batteries: batteriesOf(setup) })
  const brand = brandPick === 'Other' ? v.brand.trim() : brandPick

  const save = () => {
    const kva = v.kva.trim() ? Number(v.kva.replace(/,/g, '')) : undefined
    const others = [...ownerPlants(s).filter((_p, i) => i !== setup.edit).map((p) => p.inverter), ...batteriesOf(setup).flatMap((b) => b.serials), ...solarsOf(setup).flatMap((p) => p.serials)]
    const errs = inverterErrors({ brand, model: v.model, type, kva, serial: v.serial }, others)
    if (needsLuminous) errs.brand ??= 'Make sure your inverter is a Luminous one. You’ll need it to go with your battery.'
    if (Object.keys(errs).length) {
      setErrors(errs); haptic('error')
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    haptic('tap')
    done.add({ ...setup, inverterBrand: brand, model: v.model.trim(), inverterKva: kva, inverter: cleanSerial(v.serial), category: type === 'unknown' || !type ? undefined : type,
      ...withoutLogger(setup) })
  }

  return (
    <div className="screen">
      <Header center title="Inverter Details" onBack={() => nav(-1)} />
      <SetupProgress step="devices" />
      <form ref={form} className="screen__body" id="inverter-form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
        <div className="onb__content">
          <div className="onb__form">
            <Select label="Brand" placeholder="Choose Brand" options={BRANDS} value={brandPick || null} error={brandPick === 'Other' ? undefined : errors.brand}
              onChange={(x: string) => { setBrandPick(x); setErrors((e) => ({ ...e, brand: undefined })) }} />
            {brandPick === 'Other' && <Input label="Brand Name" placeholder="e.g. Su-Kam" value={v.brand} error={errors.brand} onChange={(e) => set('brand', e.target.value)} />}
            <Input label="Model" placeholder="e.g. E2+ 2525" value={v.model} error={errors.model} onChange={(e) => set('model', e.target.value)} />
            <Select label="Inverter Type" placeholder="Choose Inverter Type" options={TYPES} value={type || null} error={errors.type}
              onChange={(x: Type) => { setType(x); setErrors((e) => ({ ...e, type: undefined })) }} />
            <Input label="Capacity" placeholder="e.g. 2" inputMode="decimal" value={v.kva} error={errors.kva}
              trailing={<span className="t-14-regular text-secondary">kVA</span>} onChange={(e) => set('kva', e.target.value)} />
            <Input label="Serial Number (Optional)" placeholder="Enter Serial Number" autoCapitalize="characters" autoComplete="off" spellCheck={false}
              disabled={!!from?.scanned} value={v.serial} error={errors.serial} onChange={(e) => set('serial', e.target.value.toUpperCase())} />
          </div>
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="inverter-form" block>{setup.entry === undefined ? 'Continue' : 'Save'}</Button>
      </div>
      {done.dialog}
    </div>
  )
}
