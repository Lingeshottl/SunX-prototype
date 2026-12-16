import { useState, type CSSProperties } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ConditionerIcon, FridgeIcon, HourglassIcon, LightbulbIcon, ShieldCheckIcon, SunIcon, TransmissionIcon, WaterdropIcon, WiFiRouterMinimalisticIcon } from '@solar-icons/react/linear'
import type { IconType } from '../../components/Button'
import { Badge, Header, MenuItem } from '../../components/Display'
import { SegmentedControl, Toggle } from '../../components/Controls'
import { BottomSheet, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import {
  DEFAULT_SETTINGS, LOADS, MODES, backup, clock, coverage, covered, cutMin, day, fullInMin, hm, loadKw, na,
  type Battery, type BatterySettings, type LoadId,
} from '../../lib/devices'
import { Section, StateBanners, useDevices } from './Devices'
import './devices.css'

const MODE_ICON = { solar: SunIcon, grid: TransmissionIcon, backup: ShieldCheckIcon }
const LOAD_ICON: Record<LoadId, IconType> = { fridge: FridgeIcon, lights: LightbulbIcon, wifi: WiFiRouterMinimalisticIcon, pump: WaterdropIcon, ac: ConditionerIcon }

/**
 * Battery page body. View-only by default; `?variant=controls` adds mode, reserve and outage-planner controls
 * (a design variation, applied at once and kept on the plant for the session).
 */
export function BatteryBody({ d, data }: { d: Battery; data: ReturnType<typeof useDevices> }) {
  const nav = useNavigate()
  const loc = useLocation()
  const [params] = useSearchParams()
  const s = useSession()
  const toast = useToast()
  const [about, setAbout] = useState(false)
  const controls = params.get('variant') === 'controls'
  const set = data.plant?.batterySettings ?? DEFAULT_SETTINGS
  const lock = data.guest || data.own < 0 ? 'Only the plant owner can change this.'
    : data.state === 'offline' || data.phoneOffline ? "Your system is offline. Changes can't be sent right now." : null

  const save = (next: Partial<BatterySettings>, message: string) => {
    const user = s.user!
    s.update(saveUser(s, { ...user, plants: user.plants!.map((p, i) => (i === data.own ? { ...p, batterySettings: { ...set, ...next } } : p)) }))
    toast({ tone: 'success', message })
  }

  const kw = controls ? loadKw(set.loads) : d.loadKw
  const est = backup(d.capacityKwh, d.pct, kw)
  const mode = MODES.find((m) => m.value === set.mode)!
  const full = fullInMin(d.capacityKwh, d.pct, d.kw)
  const powerCuts = <div className="menu-list">
    <MenuItem label="Power Cut History" onClick={() => nav(`/devices/battery/power-cuts${loc.search}`, { state: { fromDetail: true } })} />
  </div>

  return <>
    {/* The cards sit 8px apart every way, like Home's. */}
    <div className="dev-stack">
    {/* Side by side: how long the battery lasts, and energy in and out of it today. */}
    <div className="dev-pair">
    <div className="menu-list dev-card">
      <HourglassIcon className="dev-card__icon" aria-hidden />
      <div className="dev-card__body">
        {'time' in est
          // "~5h 40m" shows as "05 h 40 m": two-digit numbers large, units small on the baseline, no ~.
          ? <span className="dev-backup__time">{est.time.replace('~', '').split(/(\d+)/).filter(Boolean).map((t, i) =>
              /\d/.test(t) ? <span key={i} className="dev-backup__num">{t.padStart(2, '0')}</span>
                : <span key={i} className="t-17-medium dev-backup__sub">{t.trim()}</span>)}</span>
          : <span className="t-17-semibold">{est.note}</span>}
        <span className="t-14-regular text-secondary">Backup Available</span>
      </div>
    </div>
    <div className="menu-list dev-io">
      <span className="dev-io__cell"><span className="t-14-regular text-secondary">Charged Today</span><span className="t-23-semibold">{na(d.chargedKwh, 'kWh')}</span></span>
      <span className="dev-io__cell"><span className="t-14-regular text-secondary">Discharged Today</span><span className="t-23-semibold">{na(d.dischargedKwh, 'kWh')}</span></span>
    </div>
    </div>

    <div className="menu-list dev-backup" style={{ '--charge': (d.pct ?? 0) / 100 } as CSSProperties}>
      <span className="dev-backup__head">
        <span className="t-17-semibold">{d.status === 'Charging' || d.status === 'Discharging' ? `${d.status} at ${na(d.kw, 'kW')}` : d.status}</span>
        {d.status === 'Charging' && <span className="t-14-regular text-secondary">{full === null ? "Can't tell yet when it'll be full" : full === 0 ? 'Fully charged' : `${hm(full)} to full charge`}</span>}
      </span>
      {/* The battery in one-point perspective, the charge glowing inside and its percentage lying flat on the top face. */}
      <span className="dev-cell" aria-hidden>
        <i className="dev-cell__top" /><i className="dev-cell__front" />
        <span className="dev-cell__fill"><i className="dev-cell__top" /><i className="dev-cell__front" /><i className="dev-cell__end" /></span>
        {d.pct !== null && <span className="dev-cell__pct"><span>{d.pct}%</span></span>}
      </span>
    </div>
    {!controls && powerCuts}
    </div>

    {controls && <>
      {lock && <p className="dev-lock t-12-regular text-secondary">{lock}</p>}
      <section className="dev-group" aria-labelledby="mode-title">
        <h2 id="mode-title" className="t-19-semibold">Battery Mode</h2>
      <div className="menu-list dev-ctrl">
        <SegmentedControl label="Battery Mode" disabled={!!lock} value={set.mode}
          options={MODES.map((m) => ({ value: m.value, label: m.label, icon: MODE_ICON[m.value] }))}
          onChange={(v) => save({ mode: v }, `Switched to ${MODES.find((m) => m.value === v)!.label}`)} />
        <span className="dev-ctrl__mode">
          <span className="t-17-semibold">{mode.label}</span>
          <span className="t-14-regular text-secondary">{mode.desc}</span>
        </span>
      </div>
      </section>

      <section className="dev-group" aria-labelledby="loads-title">
        <span className="dev-ctrl__head">
          <h2 id="loads-title" className="t-19-semibold">Outage Planner</h2>
          <button type="button" className="dev-link t-12-semibold" onClick={() => setAbout(true)}>What Runs on Battery?</button>
        </span>
        <div className="menu-list">
          {LOADS.map((l) => {
            const on = set.loads.includes(l.id)
            return <MenuItem key={l.id} icon={LOAD_ICON[l.id]} label={l.label} subtext={`${l.kw.toFixed(2)} kW`}
              trailing={<Toggle hideLabel label={`${l.label} on battery`} checked={on} disabled={!!lock}
                onChange={(v) => save({ loads: v ? [...set.loads, l.id] : set.loads.filter((x) => x !== l.id) }, `${l.label} ${v ? 'will' : "won't"} run on battery`)} />} />
          })}
        </div>
      </section>

      <BottomSheet open={about} onClose={() => setAbout(false)} title="What Runs on Battery?">
        <div className="dev-about t-14-regular">
          <p>During a power cut, your battery keeps the switched-on items running. Switched-off items stay off until the grid is back.</p>
          <p>Fewer items on means your battery lasts longer. The backup time at the top updates as you switch.</p>
        </div>
      </BottomSheet>
    </>}

    {controls && powerCuts}
  </>
}

/** Top of the history: just the total time the battery ran the home through cuts, centred, no card. */
function CoverSummary({ cuts, now }: { cuts: Battery['cuts']; now: Date }) {
  return (
    <div className="dev-cover">
      <span className="t-32-semibold">{hm(coverage(cuts, now).covered)}</span>
      <span className="t-14-regular text-secondary">Battery Covered</span>
    </div>
  )
}

/** Every recent power cut, opened from the battery page. */
export function PowerCutHistory() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = useSession()
  const data = useDevices()
  if (!s.user) return <Navigate to="/sign-in" replace />
  const d = data.list.find((x) => x.kind === 'battery')
  if (!d || d.kind !== 'battery') return <Navigate to="/devices" replace />
  return (
    <div className="screen devices-detail">
      <Header center title="Power Cut History" onBack={() => (loc.state?.fromDetail ? nav(-1) : nav(`/devices/battery${loc.search}`, { replace: true }))} />
      <div className="screen__body dev__body">
        <StateBanners updated={data.updated} phoneOffline={data.phoneOffline} plantOffline={data.state === 'offline'} />
        {!d.failed && d.cuts.length > 0 && <CoverSummary cuts={d.cuts} now={data.now} />}
        <Section failed={!!d.failed}>
          {d.cuts.length ? d.cuts.map((c) => {
            const cov = covered(c, data.now)
            const when = c.end ? `${day(c.start)}, ${clock(c.start)} – ${clock(c.end)}` : day(c.start)
            return <MenuItem key={c.start.getTime()} label={c.end ? hm(cutMin(c, data.now)) : `Ongoing since ${clock(c.start)}`}
              subtext={when}
              badge={<Badge tone={cov === 'Covered' ? 'success' : cov === 'Partly Covered' ? 'warning' : cov ? 'error' : 'neutral'} showIcon={false}>{cov === 'Partly Covered' ? `${hm(c.coveredMin!)} Covered` : cov ?? 'Not available'}</Badge>} />
          }) : <MenuItem label="No Recent Power Cuts" />}
        </Section>
      </div>
    </div>
  )
}
