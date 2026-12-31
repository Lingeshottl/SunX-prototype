import { useId, useState, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { BoltIcon, HistoryIcon, InfoCircleIcon, PlugCircleIcon, SunIcon } from '@solar-icons/react/linear'
import { type IconType } from '../../components/Button'
import { Header, Banner, MenuItem } from '../../components/Display'
import { useSession } from '../../app/session'
import { SUPPORT, na, type Logger, type Panels } from '../../lib/devices'
import { solarsOf } from '../../lib/onboarding'
import { cleaningDraft } from '../../lib/service'
import { SiteLayoutView } from '../../components/SiteLayoutView'
import { AverageCard, NowCard, PanelLosses, partOf, StringRoof, TodayCard } from '../../components/PanelsView'
import { PanelRoof, PickedFacts } from '../../components/PanelsViewByPanel'
import { Heartbeat } from '../../components/Heartbeat'
import { DeviceHero } from './DeviceHero'
import { IMAGE, NearbyNote, Section, Skeleton, StateBanners, useDevices } from './Devices'
import { NoLiveData } from '../../components/PlantSwitcher'
import { usePanelSerial } from './usePanelSerial'
import { PanelSerial } from '../addplant/parts'
import { BatteryBody } from './BatteryBody'
import '../onboarding/onboarding.css'
import { Stat } from '../home/Home'
import '../home/home.css'
import './devices.css'

const call = () => { location.href = `tel:${SUPPORT.phone.replace(/\s/g, '')}` }

/** Device page (spec §2–§5): status header → right now → today → device-specific → history. Details open on their own page. View only. */
export function DeviceDetail() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = useSession()
  const { kind } = useParams()
  const data = useDevices()
  if (!s.user) return <Navigate to="/sign-in" replace />
  const d = data.list.find((x) => x.id === kind) // the route param is the device id (`battery`, `battery-2`, …)
  if (!d) return <Navigate to="/devices" replace />

  const live = data.live || (d.kind === 'logger' && !data.plant?.deactivated) || (d.kind === 'battery' && !!d.readAt) // a Helios battery has its own readings

  const layout = d.kind === 'panels' && data.plant ? solarsOf(data.plant)[d.entry ?? 0]?.layout : undefined

  const back = () => (loc.state?.fromList ? nav(-1) : nav(`/devices${loc.search}`, { replace: true })) // the plant stays selected: it lives in the session

  const info = () => nav(`/devices/${d.id}/info${loc.search}`, { state: { fromDetail: true } })

  const PanelsView = new URLSearchParams(loc.search).get('by') === 'panel' ? PanelsBodyByPanel : PanelsBody

  return (
    <div className="screen screen--wide">
      <Header title={d.name} onBack={back} />
      <div className="screen__body dev__body">
        {d.status === 'Fault' && (
          <Banner tone="error" title={`Your ${d.name.toLowerCase()} has a problem`} action={{ label: `Call support · ${SUPPORT.phone}`, onClick: call }}>{d.reason}</Banner>
        )}
        <StateBanners updated={data.updated} phoneOffline={data.live && data.phoneOffline} plantOffline={data.state === 'offline'} />

        {data.loading ? <Skeleton heights={[180, 72, 120, 200]} /> : d.kind === 'panels' && live ? (
          <PanelsView d={d} data={data} onService={data.own >= 0 ? () => nav('/report-issue', { state: { draft: cleaningDraft(d.panels.dust.pct) } }) : undefined}><MenuItem icon={InfoCircleIcon} label="Device Information" onClick={() => info()} /></PanelsView>
        ) : <div className="dev-split">
          <div className="dev-split__side">
            {d.kind !== 'panels' && <div className="home-card"><DeviceHero image={IMAGE[d.kind]} charge={live && d.kind === 'battery' && d.pct !== null ? d.pct / 100 : null} tempC={data.live && d.kind === 'battery' ? d.tempC : null} /></div>}
            <div className="menu-list">
              {data.live && d.kind === 'battery' && <MenuItem icon={HistoryIcon} label="Power Cut History" onClick={() => nav(`/devices/battery/power-cuts${loc.search}`, { state: { fromDetail: true } })} />}
              <MenuItem icon={InfoCircleIcon} label="Device Information" onClick={() => info()} />
            </div>
          </div>
          <div className="dev-split__main">
          {!live && <NoLiveData own={data.own} />}
          {!data.live && d.kind === 'battery' && d.readAt && <NearbyNote readAt={d.readAt} data={data} />}
          {live && <>
          {d.kind === 'inverter' && <InverterPower dc={d.dcKw} ac={d.powerKw} today={d.efficiencyToday} />}
          {d.kind === 'inverter' && (d.status === 'Standby' || d.grid === 'Power cut') && (
            <p className="t-14-regular text-secondary dev-extra">{[d.status === 'Standby' && 'Standby', d.grid === 'Power cut' && 'Grid Is Off'].filter(Boolean).join(' · ')}</p>
          )}
          {d.kind === 'battery' && <BatteryBody d={d} data={data} />}
          {d.kind === 'logger' && <LoggerBody d={d} data={data} />}
          </>}
          {layout && !live && <Section title="Panel Layout"><SiteLayoutView grid={layout} /></Section>}
          </div>
        </div>}
      </div>
    </div>
  )
}

/** Inverter: DC in from the panels, AC out, and how much survives the conversion. Home's tile cards and Stat sizes. */
function InverterPower({ dc, ac, today }: { dc: number | null; ac: number | null; today: number[] }) {
  const kw = (v: number | null) => v === null ? <span className="t-17-semibold">Not available</span> : <Stat value={v.toFixed(2)} unit="kW" />
  const eff = dc && ac !== null ? Math.round((ac / dc) * 100) : null // no input (night, fault): nothing to divide
  return (
    <div className="dev-stack">
      <div className="home__row">
        <section className="home-card home-tile">
          <div className="home-tile__head"><span className="t-14-regular text-secondary">DC Input Power</span><SunIcon size={20} aria-hidden /></div>{kw(dc)}
        </section>
        <section className="home-card home-tile">
          <div className="home-tile__head"><span className="t-14-regular text-secondary">AC Output Power</span><PlugCircleIcon size={20} aria-hidden /></div>{kw(ac)}
        </section>
      </div>
      <section className="home-card dev-eff">
        <div className="home-card__text">{eff === null ? <span className="t-17-semibold">Not available</span> : <Stat value={String(eff)} unit="%" />}
          <span className="t-14-regular text-secondary">Conversion Efficiency</span></div>
        {today.length > 1 && <EfficiencyChart today={today} />}
      </section>
    </div>
  )
}

/** Today's conversion efficiency as an area under a line, fading down to clear. 90–100% so small changes show. */
function EfficiencyChart({ today }: { today: number[] }) {
  const id = useId().replace(/[^\w-]/g, ''), w = 300, h = 72, lo = 90
  const pts = today.map((v, i) => `${(i / (today.length - 1)) * w},${h - ((Math.max(v, lo) - lo) / (100 - lo)) * h}`).join(' ')
  const last = today.length - 1 + 6 // hour of the last reading
  return (
    <div className="dev-eff__chart">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`Conversion efficiency today, from ${today[0]}% at 6 AM to ${today.at(-1)}% at ${last % 12 || 12} ${last < 12 ? 'AM' : 'PM'}, lowest ${Math.min(...today)}%`}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{/* a soft tint of the line mixed into the card itself (OKLCH, eased), so it never greys out or turns vivid */}
          {[[0, 18], [0.25, 11], [0.5, 6], [0.75, 2], [1, 0]].map(([o, pct]) => <stop key={o} offset={o} style={{ stopColor: `color-mix(in oklch, var(--icon-brand) ${pct}%, var(--bg-surface))` }} />)}
        </linearGradient></defs>
        <polyline points={`0,${h} ${pts} ${w},${h}`} fill={`url(#${id})`} stroke="none" />
        <polyline points={pts} fill="none" stroke="var(--icon-brand)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <span className="dev-trend__labels t-12-regular text-secondary"><span>6 AM</span><span>{last >= 18 ? '6 PM' : 'Now'}</span></span>
    </div>
  )
}

/** A card: icon on top, a big figure with a small unit, and what it means. */
function StatCard({ icon: Icon, value, unit, label }: { icon: IconType; value: number | null; unit: string; label: string }) {
  return (
    <div className="menu-list dev-card">
      <Icon className="dev-card__icon" aria-hidden />
      <div className="dev-card__body">
        {value === null ? <span className="t-17-semibold">Not available</span>
          : <Stat value={value.toFixed(1)} unit={unit} size="t-32-semibold" unitSize="t-17-regular" />}
        <span className="t-14-regular text-secondary">{label}</span>
      </div>
    </div>
  )
}

/** The roof, string by string, with the figures, dust and shade beside it (below it on a narrow window). */
function PanelsBody({ d, onService, children }: { d: Panels; onService?: () => void; children: ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null), { set, todayKwh } = partOf(d, picked), losses = <PanelLosses set={set} onService={onService} />
  return (
    <div className="dev-split dev-split--roof">
      <StringRoof set={d.panels} picked={picked} onPick={setPicked} />
      <div className="dev-stack" aria-live="polite">
        <div className="pv-pair">
          <NowCard set={d.panels} powerKw={d.powerKw} picked={picked} />
          <AverageCard avgKwh={d.todayKwh === null ? null : set.avgKwh} />
        </div>
        <TodayCard day={set.day} todayKwh={todayKwh} />
        {d.failed ? <Section failed>{losses}</Section> : losses}
        <div className="menu-list">{children}</div>
      </div>
    </div>
  )
}

/** The per-panel copy of PanelsBody (?by=panel), left as it was while the page moves on with strings: the roof with the figures, dust and shade beside it (below it on a narrow window). */
function PanelsBodyByPanel({ d, data, children }: { d: Panels; data: ReturnType<typeof useDevices>; children: ReactNode }) {
  const [picked, setPicked] = useState<string[]>([]), losses = <PanelLosses set={d.panels} byPanel />
  const { onAdd, ask } = usePanelSerial(d, data)
  return (
    <div className="dev-split dev-split--roof">
      <PanelRoof set={d.panels} picked={picked} onPick={setPicked} />
      <div className="dev-stack" aria-live="polite">
        {picked.length > 0 && <PickedFacts set={d.panels} picked={picked} onAdd={onAdd} />}
        <StatCard icon={BoltIcon} value={d.powerKw} unit="kW" label="Being Produced Now" />
        <TodayCard day={d.panels.day} todayKwh={d.todayKwh} />
        {d.failed ? <Section failed>{losses}</Section> : losses}
        <div className="menu-list">{children}</div>
      </div>
      {ask && <PanelSerial {...ask} />}
    </div>
  )
}

function LoggerBody({ d, data }: { d: Logger; data: ReturnType<typeof useDevices> }) {
  return <>
    <Heartbeat d={d} from={data.now} paused={data.phoneOffline} fast={data.state === 'fast-signals'} />
    <Section failed={!!d.failed}>
      <MenuItem label="Connection Type" value={d.type} />
      <MenuItem label="Signal Strength" value={na(d.signal)} />
      {d.type === 'Wi-Fi' && <MenuItem label="Wi-Fi Network" value={na(d.ssid)} />}
    </Section>
  </>
}
