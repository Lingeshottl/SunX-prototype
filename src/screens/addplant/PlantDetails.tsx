import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AltArrowDownIcon, GpsIcon, MapPointIcon, PenIcon } from '@solar-icons/react/linear'
import { Header, MenuItem } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button, IconButton } from '../../components/Button'
import { OptionSheet } from '../settings/OptionSheet'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { plantDetailsErrors, type PlantField } from '../../lib/onboarding'
import { useKeep, useLeave } from './finish'
import type { PlantType } from '../../lib/plant'
import { SetupProgress } from './parts'
import { currentPosition } from './Location'
import '../onboarding/onboarding.css'

const TYPES: { id: PlantType; label: string }[] = [
  { id: 'residential', label: 'Residential' }, { id: 'commercial', label: 'Commercial' }, { id: 'industrial', label: 'Industrial' },
]

// Add Plant, step 1 (plan 2026-12-18-add-plant-onboarding, Phase 2). Every field is required; the name must be new for this user.
// The address is set on its own screens: the map (PlantMap) then the full address (PlantAddress), both in Location.tsx.
export function PlantDetails() {
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />
  return <PlantForm />
}

function PlantForm() {
  const nav = useNavigate()
  const s = useSession()
  const setup = s.setup!, a = setup.address
  const form = useRef<HTMLFormElement>(null)
  const [name, setName] = useState(setup.name ?? '')
  const [type, setType] = useState<PlantType | undefined>(setup.type)
  const [locating, setLocating] = useState(false)
  const [picking, setPicking] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<PlantField, string>>>({})
  const keep = useKeep()
  const leave = useLeave(!!name.trim() || !!type || !!a)
  const clear = (k: PlantField) => setErrors((e) => ({ ...e, [k]: undefined }))
  // Keeps what's typed here while the location screens are open; `back` is this screen's history index, for their Save.
  const go = (path: string, at?: { lat: number; lng: number }) => {
    s.update({ setup: { ...setup, name, type } })
    nav(path, { state: { ...at, back: (window.history.state?.idx as number | undefined) ?? 0 } })
  }

  const locate = () => {
    if (locating) return
    haptic('tap'); setLocating(true)
    currentPosition().then((p) => { setLocating(false); clear('location'); go('/add/plant/map', p) },
      (e: Error) => { setLocating(false); setErrors((x) => ({ ...x, location: e.message })) })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const taken = (s.user!.plants ?? []).map((p) => p.name ?? p.model)
    const { name: nameErr, type: typeErr, ...rest } = plantDetailsErrors({ name, type, address: a }, taken)
    const errs = { name: nameErr, type: typeErr, location: Object.keys(rest).length ? "Add your plant's location" : undefined }
    if (nameErr || typeErr || errs.location) {
      setErrors(errs); haptic('error')
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    keep({ ...setup, name: name.trim(), type })
    nav('/add/devices')
  }
  const sheetKey = (open: () => void) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } }

  return (
    <div className="screen">
      <Header center title="Plant Details" onBack={leave.back} />
      <SetupProgress step="plant" />
      <form ref={form} className="screen__body" id="plant-form" onSubmit={submit} noValidate>
        <div className="onb__content">
          <div className="onb__form">
            <Input label="Plant Name" placeholder="e.g. Arjun Home" autoComplete="off" maxLength={40} value={name} error={errors.name} onChange={(e) => { setName(e.target.value); clear('name') }} />
            <Input label="Plant Type" placeholder="Choose Plant Type" readOnly value={TYPES.find((t) => t.id === type)?.label ?? ''} error={errors.type}
              trailing={<AltArrowDownIcon />} aria-haspopup="dialog" onClick={() => setPicking(true)} onKeyDown={sheetKey(() => setPicking(true))} />
            <div className="field" data-error={!!errors.location || undefined}>
              <span className="field__label t-14-semibold">Location</span>
              <div className="menu-list">
              {a
                ? <MenuItem icon={MapPointIcon} label={[a.house, a.line].filter(Boolean).join(', ')} subtext={`${a.city}, ${a.state} ${a.pin}`}
                    trailing={<IconButton icon={PenIcon} label="Edit Address" variant="tertiary" size={32} onClick={() => { haptic('tap'); go('/add/plant/address') }} />} />
                : <>
                  <MenuItem icon={GpsIcon} label={locating ? 'Finding Your Location…' : 'Use Current Location'} tone="brand" trailing={null} onClick={locate} />
                  <MenuItem icon={MapPointIcon} label="Enter Location Manually" tone="brand" trailing={null} onClick={() => { haptic('tap'); go('/add/plant/map') }} />
                </>}
              </div>
              {errors.location && <p className="field__note t-12-regular" role="alert">{errors.location}</p>}
            </div>
          </div>
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="plant-form" block>Continue</Button>
      </div>
      <OptionSheet open={picking} onClose={() => setPicking(false)} title="Plant Type" options={TYPES} value={type ?? ('' as PlantType)}
        onPick={(t) => { setType(t); clear('type'); setPicking(false) }} />
      {leave.dialog}
    </div>
  )
}
