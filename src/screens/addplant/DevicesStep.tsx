import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import type { DeviceKind } from '../../lib/devices'
import type { InverterCategory } from '../../lib/plant'
import { batteriesOf, loggerReady, solarsOf, type PlantSetup } from '../../lib/onboarding'
import { AddMenu } from './AddMenu'
import inverterImg from '../../assets/device-inverter-3d.png'
import batteryImg from '../../assets/device-battery.png'
import { useCreatePlant, useKeep, useLeave } from './finish'
import { SetupProgress } from './parts'
import '../onboarding/onboarding.css'
import './addplant.css'
import '../devices/devices.css' // .dev-grid, .dev-tile

// shortcut: same images as the Devices page (only the inverter and battery have one); swap in each device's own when they arrive.
const IMAGE: Record<DeviceKind, string> = { inverter: inverterImg, panels: inverterImg, battery: batteryImg, logger: inverterImg }

const CATEGORY: Record<InverterCategory, string> = { 'on-grid': 'On-Grid', 'off-grid': 'Off-Grid', hybrid: 'Hybrid', 'non-solar': 'Non-Solar' }
const historyIdx = () => (window.history.state?.idx as number | undefined) ?? 0
export const ROUTE: Record<DeviceKind, string> = { inverter: '/add/inverter', logger: '/add/datalogger', battery: '/add/battery', panels: '/add/solar' }

type Card = { key: string; kind: DeviceKind; label: string; detail: string; rows: [string, string][]; edit: string; remove: (s: PlantSetup) => PlantSetup }

/** Every device on the draft as a card: tap opens its details page, which edits (scan or form) or removes it. */
export function deviceCards(s: PlantSetup): Card[] {
  const bats = batteriesOf(s), sols = solarsOf(s), n = (name: string, i: number, all: unknown[]) => (all.length > 1 ? `${name} ${i + 1}` : name)
  const list = (x: string[]) => (x.length ? x.join(', ') : 'Not added')
  return [
    ...(s.inverter ? [{ key: 'inverter', kind: 'inverter' as const, label: s.model || 'Inverter', detail: `Inverter · ${s.inverter}`, edit: ROUTE.inverter,
      rows: [['Model', s.model || 'Not available'], ['Serial Number', s.inverter], ['Category', s.category ? CATEGORY[s.category] : 'Not identified']] as [string, string][],
      remove: (x: PlantSetup) => ({ ...x, inverter: undefined, model: undefined, category: undefined }) }] : []),
    ...(loggerReady(s) ? [{ key: 'logger', kind: 'logger' as const, label: 'Data Logger', detail: s.loggerType === 'lte' ? 'Mobile Network' : `Wi-Fi · ${s.ssid}`, edit: ROUTE.logger,
      rows: [['Serial Number', s.datalogger!], ['Connection', s.loggerType === 'lte' ? 'Mobile Network' : 'Wi-Fi'], ...(s.loggerType === 'lte' ? [] : [['Wi-Fi Network', s.ssid ?? '']])] as [string, string][],
      remove: (x: PlantSetup) => ({ ...x, datalogger: undefined, loggerType: undefined, ssid: undefined, sections: { ...x.sections, logger: undefined } }) }] : []),
    ...sols.map((p, i) => ({ key: `panels-${i}`, kind: 'panels' as const, label: n('Solar Panels', i, sols), detail: `${p.count} Panels · ${p.capacityKwp} kWp`,
      edit: `${ROUTE.panels}?i=${i}`, rows: [['Number of Panels', String(p.count)], ['Installed Capacity', `${p.capacityKwp} kWp`],
        ['Panel', [p.specs?.brand, p.specs?.model, p.specs?.wp && `${p.specs.wp} Wp`].filter(Boolean).join(' · ') || 'Not added'], ['Serial Numbers', list(p.serials)]] as [string, string][],
      remove: (x: PlantSetup) => ({ ...x, solar: undefined, solars: solarsOf(x).filter((_, j) => j !== i) }) })),
    ...bats.map((b, i) => ({ key: `battery-${i}`, kind: 'battery' as const, label: n('Battery', i, bats), detail: `${b.brand} ${b.type} · ${b.capacity} kWh`,
      edit: `${ROUTE.battery}?i=${i}`, rows: [['Brand', b.brand], ['Type', b.type], ['Number of Batteries', String(b.count)], ['Total Capacity', `${b.capacity} kWh`],
        ['Serial Numbers', list(b.serials)]] as [string, string][],
      remove: (x: PlantSetup) => ({ ...x, batteryInfo: undefined, batteries: batteriesOf(x).filter((_, j) => j !== i) }) })),
  ]
}

/** Inverter and data logger: one each. Battery and solar: any number. */
export const atLimit = (s: Partial<PlantSetup>): DeviceKind[] => [...(s.inverter ? ['inverter' as const] : []), ...(loggerReady(s) ? ['logger' as const] : [])]

// Add Plant, step 2 of 2 (flow v2): add devices in any combination; every device is optional.
export function DevicesStep() {
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup?.name) return <Navigate to={s.setup ? '/add/plant' : '/home'} replace />
  return <DeviceList />
}

function DeviceList() {
  const nav = useNavigate()
  const s = useSession()
  const keep = useKeep()
  const create = useCreatePlant()
  const setup = s.setup!
  const cards = deviceCards(setup)
  const leave = useLeave(true)
  // Device screens return here by history index (useDeviceDone). A Wi-Fi logger left before its Wi-Fi setup finished isn't added.
  useEffect(() => {
    const unfinished = !!setup.datalogger && !loggerReady(setup)
    if (setup.listIdx !== historyIdx() || unfinished)
      keep({ ...setup, listIdx: historyIdx(), ...(unfinished && { datalogger: undefined, loggerType: undefined, ssid: undefined }) })
  }, []) // once, on arrival

  const add = (k: DeviceKind) => nav(ROUTE[k])

  return (
    <div className="screen">
      <Header center title="Add Devices" onBack={leave.back} />
      <SetupProgress step="devices" />
      <div className="screen__body devstep__body">
        {cards.length
          ? <div className="onb__content">
              <div className="dev-grid">
                {cards.map((c) => (
                  <button key={c.key} type="button" className="dev-tile devstep__card" onClick={() => { haptic('tap'); nav(`/add/devices/${c.key}`) }}>
                    <img className="devstep__img" src={IMAGE[c.kind]} alt="" />
                    <span className="dev-tile__body">
                      <span className="t-17-semibold dev-tile__name">{c.label}</span>
                      <span className="t-12-regular text-secondary">{c.detail}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          : <div className="devstep__empty">
              <h2 className="t-19-semibold">Add Your Devices</h2>
              <p className="t-14-regular text-secondary">Add your inverter, data logger, battery and solar panels.</p>
              <AddMenu hero added={atLimit(setup)} onPick={add} />
            </div>}
      </div>
      {cards.length > 0 && (
        <div className="screen__footer devstep__footer">
          <AddMenu added={atLimit(setup)} onPick={add} />
          <Button block onClick={() => { haptic('tap'); create(setup) }}>Continue</Button>
        </div>
      )}
      {leave.dialog}
    </div>
  )
}

/** One added device (Add Plant): its details, Edit (its scan or form) and Remove. */
export function DeviceDetails() {
  const nav = useNavigate()
  const s = useSession()
  const keep = useKeep()
  const { key } = useParams()
  const [removing, setRemoving] = useState(false)
  const c = s.setup && deviceCards(s.setup).find((x) => x.key === key)
  if (!c) return <Navigate to={s.setup ? '/add/devices' : '/home'} replace />
  const remove = () => { haptic('tap'); setRemoving(false); keep(c.remove(s.setup!)); nav(-1) }
  return (
    <div className="screen">
      <Header center title={c.label} onBack={() => nav(-1)} />
      <div className="screen__body onb__content">
        <img className="devstep__hero" src={IMAGE[c.kind]} alt="" />
        <MenuList>{c.rows.map(([label, value]) => <MenuItem key={label} label={label} value={value} />)}</MenuList>
      </div>
      <div className="screen__footer devstep__actions">
        <Button block variant="destructive-secondary" onClick={() => setRemoving(true)}>Remove</Button>
        <Button block onClick={() => nav(c.edit, { replace: true })}>Edit</Button>
      </div>
      <Dialog open={removing} onClose={() => setRemoving(false)} center title={`Remove ${c.label}?`}
        actions={<div className="dialog__row">
          <Button block size={40} variant="tertiary" onClick={() => setRemoving(false)}>Cancel</Button>
          <Button block size={40} variant="destructive-primary" onClick={remove}>Remove</Button>
        </div>}>
        <p>Its details will be removed from this plant.</p>
      </Dialog>
    </div>
  )
}
