import { useRef, useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { CheckIcon, Widget4Icon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Toggle } from '../../components/Controls'
import { Button } from '../../../components/Button'
import { Select } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import type { SolarInfo } from '../../../lib/plant'
import { capacityWarning, luminousPanel, otherSerials, serialListError, solarErrors, solarsOf, stringsWarning, wrongKindError, type SolarField } from '../../../lib/onboarding'
import { SHOW_LAYOUT, countPanels, fitLayout, newGrid, serialsOf, stringsNote, type Grid } from '../../../lib/siteLayout'
import { SiteLayoutEditor } from '../../../components/SiteLayoutEditor'
import { Counter } from '../../../components/Counter'
import { useCreatePlant, useDeviceDone, useLeave } from './finish'
import { Attachments, PanelSerial, SerialList, SetupProgress, demoSerial } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'

const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }))
// Q-18 lists (user decision, Phase 5). Tracking: one picker for "tracking system" and its type.
const PICKERS = {
  tech: { label: 'Technology', options: opts(['Mono PERC', 'TOPCon', 'Bifacial', 'Polycrystalline', 'Thin Film', 'Other']) },
  orientation: { label: 'Orientation', options: opts(['South', 'South-East', 'South-West', 'East', 'West', 'East-West', 'Other']) },
  installation: { label: 'Installation Place', options: opts(['Rooftop (RCC)', 'Rooftop (Metal Sheet)', 'Ground Mounted', 'Carport', 'Other']) },
  tracking: { label: 'Solar Tracking', options: opts(['None', 'Single-Axis', 'Dual-Axis']) },
}
type Picker = keyof typeof PICKERS
const TRACKING = { None: 'none', 'Single-Axis': 'single', 'Dual-Axis': 'dual' } as const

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
  const setupStep = setup.edit === undefined // the last step of Add Plant; from the Devices page the form adds another entry, from Device Information (`entry`) it fills in one
  const idx = setupStep ? 0 : setup.entry ?? list.length, p = list[idx]
  const scanned: string | undefined = useLocation().state?.serial || undefined // from the scanner
  const read = scanned && !p?.specs ? luminousPanel(scanned) : null
  const form = useRef<HTMLFormElement>(null)
  const [v, setV] = useState({ count: p ? String(p.count) : '', capacity: p ? String(p.capacityKwp) : '', tilt: String(p?.tilt ?? ''),
    brand: p?.specs?.brand ?? read?.brand ?? '', model: p?.specs?.model ?? read?.model ?? '', wp: p?.specs?.wp ?? read?.wp ?? '' })
  const [pick, setPick] = useState<Record<Picker, string>>({ tech: p?.specs?.tech ?? read?.tech ?? '', orientation: p?.orientation ?? '', installation: p?.installation ?? '',
    tracking: (Object.keys(TRACKING) as (keyof typeof TRACKING)[]).find((k) => TRACKING[k] === p?.tracking) ?? '' })
  const [has, setHas] = useState({ earthing: p?.earthing, arresters: p?.arresters }) // undefined until switched: not answered, rather than a No
  const [layout, setLayout] = useState<Grid | undefined>(p?.layout)
  const [strings, setStrings] = useState({ series: p?.series, parallel: p?.parallel })
  const inLayout = layout && SHOW_LAYOUT ? serialsOf(layout) : [] // scanned from a cell
  const [serials, setSerials] = useState<string[]>(() => { const own = (p?.serials ?? []).filter((x) => !inLayout.includes(x)); return scanned && !own.includes(scanned) ? [...own, scanned] : own })
  const [bill, setBill] = useState(p?.bill ? { name: p.bill, url: p.billUrl } : undefined)
  const [photos, setPhotos] = useState<string[]>(p?.images ?? [])
  const allSerials = [...new Set([...serials, ...inLayout])]
  const [drawing, setDrawing] = useState(false)
  const [counted, setCounted] = useState(false) // Number of Panels came from the layout, so it keeps following it
  const [errors, setErrors] = useState<Partial<Record<SolarField, string>>>({})
  const clear = (k: SolarField) => setErrors((e) => ({ ...e, [k]: undefined }))
  const set = (k: keyof typeof v, val: string) => { setV((x) => ({ ...x, [k]: val })); if (k === 'count' || k === 'capacity' || k === 'wp' || k === 'tilt') clear(k) }
  const draw = (g: Grid) => {
    setLayout(g)
    if (!counted && v.count.trim()) return // typed by hand: left alone, a mismatch is pointed out under the field
    setCounted(true); set('count', String(countPanels(g) || ''))
  }
  const num = (x: string) => (x.trim() ? Number(x.replace(/,/g, '')) : undefined)
  const text = (x: string) => x.trim() || undefined

  const placed = layout ? countPanels(layout) : 0
  const specs = { brand: text(v.brand), model: text(v.model), wp: text(v.wp), tech: text(pick.tech) }
  const info: Partial<SolarInfo> = { count: num(v.count), capacityKwp: num(v.capacity), ...strings, serials: allSerials,
    specs: Object.values(specs).some(Boolean) ? specs : undefined, orientation: text(pick.orientation), tilt: num(v.tilt), installation: text(pick.installation),
    ...has, tracking: pick.tracking ? TRACKING[pick.tracking as keyof typeof TRACKING] : undefined,
    layout: SHOW_LAYOUT ? (placed ? layout : undefined) : fitLayout(layout, num(v.count), strings.parallel, allSerials), bill: bill?.name, billUrl: bill?.url, images: photos }
  const warning = capacityWarning(info.count, num(v.wp), info.capacityKwp)

  const mismatch = SHOW_LAYOUT && placed && info.count && placed !== info.count ? `Your site layout has ${placed} ${placed === 1 ? 'panel' : 'panels'}, not ${info.count}. Check the numbers.` : undefined

  const wiring = stringsWarning(info.count, strings.series, strings.parallel)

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

  const check = (serial: string, typed: string[]) => {
    const list = [...new Set([...typed, ...inLayout])]
    const n = num(v.count)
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
  const lum = allSerials.map(luminousPanel).find(Boolean)
  const locked = !!lum && v.brand === lum.brand && v.model === lum.model && v.wp === lum.wp && pick.tech === lum.tech
  const others = otherSerials(setup, 'solar', idx)
  const editor = (
    <SiteLayoutEditor grid={layout ?? newGrid()} onChange={draw} target={counted ? undefined : info.count} ask={(a) => (
      <PanelSerial {...a} check={(x) => wrongKindError(x, 'panel') ?? serialListError(x, inLayout.filter((y) => y !== a.serial), others)}
        onSave={(x) => { a.onSave(x); if (x) onAdded([x]) }} />
    )} />
  )
  const picker = (k: Picker) => (
    <Select disabled={k === 'tech' && locked} label={`${PICKERS[k].label} (Optional)`} placeholder="Choose" options={PICKERS[k].options} value={pick[k] || null}
      onChange={(x: string) => setPick((p) => ({ ...p, [k]: x }))} />
  )

  // In place of the form, which keeps what was typed. Changes apply as they're made, so leaving never loses any.
  if (drawing) return (
    <div className="screen">
      <Header center title="Panel Layout" onBack={() => setDrawing(false)} actions={[{ icon: CheckIcon, label: 'Done', onClick: () => setDrawing(false) }]} />
      <div className="screen__body solar__layout">{editor}</div>
    </div>
  )

  return (
    <div className="screen">
      <Header center title="Solar Panel Details" onBack={leave.back} />
      <SetupProgress step="solar" />
      <form ref={form} className="screen__body" id="solar-form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
        <div className="onb__content">
          <div className="onb__form">
            <Input label="Number of Panels" placeholder="e.g. 10" inputMode="numeric" value={v.count} error={errors.count} helper={mismatch} onChange={(e) => { setCounted(false); set('count', e.target.value) }} />
            <Input label="Total Installed Capacity" placeholder="e.g. 5.4" inputMode="decimal" value={v.capacity} error={errors.capacity} helper={warning}
              trailing={<span className="t-14-regular text-secondary">kWp</span>} onChange={(e) => set('capacity', e.target.value)} />
          </div>
          <MenuList title="Panel Connections (Optional)">
            <Counter label="Panels in Series" value={strings.series} onChange={(series) => setStrings((x) => ({ ...x, series }))} />
            <Counter label="Strings in Parallel" value={strings.parallel} onChange={(parallel) => setStrings((x) => ({ ...x, parallel }))} note={wiring} />
          </MenuList>
          {SHOW_LAYOUT && <MenuList title="Site Layout (Optional)">
            <MenuItem icon={Widget4Icon} label="Panel Layout" value={placed ? undefined : 'Add'} onClick={() => setDrawing(true)}
              subtext={placed ? `${placed} ${placed === 1 ? 'panel' : 'panels'} placed${stringsNote(layout!)}${inLayout.length ? ` · ${inLayout.length} scanned` : ''}` : 'Mark where each panel sits and which string it is in'} />
          </MenuList>}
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
            <Input label="Tilt Angle (Optional)" placeholder="e.g. 15" inputMode="decimal" value={v.tilt} error={errors.tilt}
              trailing={<span className="t-14-regular text-secondary">°</span>} onChange={(e) => set('tilt', e.target.value)} />
            {picker('installation')}
            {picker('tracking')}
            <Toggle label="Earthing System Installed" checked={!!has.earthing} onChange={(x) => setHas((h) => ({ ...h, earthing: x }))} />
            <Toggle label="Lightning Arrester Installed" checked={!!has.arresters} onChange={(x) => setHas((h) => ({ ...h, arresters: x }))} />
          </div>
          <SerialList title="Serial Numbers (Optional)" device="Solar Panel" serials={serials} onChange={setSerials}
            hint="Find the serial number on the label on the back of each panel. Luminous panels fill in their specifications." check={check} onAdded={onAdded} error={errors.serials} demo={demoSerial('LMP')} />
          <Attachments bill={bill} photos={photos} onBill={setBill} onPhotos={setPhotos} photosTitle="Panel Photos" />
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="solar-form" block>{setup.entry === undefined ? 'Continue' : 'Save'}</Button>
      </div>
      {leave.dialog}
    </div>
  )
}
