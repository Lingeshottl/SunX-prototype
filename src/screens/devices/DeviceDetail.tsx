import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { BoltIcon, InfoCircleIcon, SunIcon } from '@solar-icons/react/linear'
import type { IconType } from '../../components/Button'
import { Header, Banner, MenuItem } from '../../components/Display'
import { useSession } from '../../app/session'
import { SUPPORT, na, type Logger, type Panels } from '../../lib/devices'
import { DeviceHero } from './DeviceHero'
import { IMAGE, Section, Skeleton, StateBanners, useDevices } from './Devices'
import { BatteryBody } from './BatteryBody'
import '../onboarding/onboarding.css'
import '../home/home.css'
import './devices.css'

const call = () => { location.href = `tel:${SUPPORT.phone.replace(/\s/g, '')}` }

/** Device page (spec §2–§5): status header → right now → today → device-specific → history. Details and settings open on their own page from the info button. View only. */
export function DeviceDetail() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = useSession()
  const { kind } = useParams()
  const data = useDevices()
  if (!s.user) return <Navigate to="/sign-in" replace />
  const d = data.list.find((x) => x.kind === kind)
  if (!d) return <Navigate to="/devices" replace />

  const back = () => (loc.state?.fromList ? nav(-1) : nav(`/devices${loc.search}`, { replace: true })) // the plant stays selected: it lives in the session

  return (
    <div className="screen devices-detail">
      <Header center title={d.name} onBack={back} actions={[{ icon: InfoCircleIcon, label: 'Device Info', onClick: () => nav(`/devices/${d.kind}/info${loc.search}`, { state: { fromDetail: true } }) }]} />
      <div className="screen__body dev__body">
        {d.status === 'Fault' && (
          <Banner tone="error" title={`Your ${d.name.toLowerCase()} has a problem`} action={{ label: `Call support · ${SUPPORT.phone}`, onClick: call }}>{d.reason}</Banner>
        )}
        <StateBanners updated={data.updated} phoneOffline={data.phoneOffline} plantOffline={data.state === 'offline'} />

        {data.loading ? <Skeleton heights={[180, 72, 120, 200]} /> : <>
          <DeviceHero image={IMAGE[d.kind]} />

          {(d.kind === 'inverter' || d.kind === 'panels') && <>
            {/* Same pair of cards as the battery page: power now, energy today. */}
            <div className="dev-pair">
              <StatCard icon={BoltIcon} value={d.powerKw} unit="kW" label="Being Produced Now" />
              <StatCard icon={SunIcon} value={d.todayKwh} unit="kWh" label="Produced Today" />
            </div>
            {d.kind === 'inverter' && (d.status === 'Standby' || d.grid === 'Power cut') && (
              <p className="t-14-regular text-secondary dev-extra">{[d.status === 'Standby' && 'Standby', d.grid === 'Power cut' && 'Grid Is Off'].filter(Boolean).join(' · ')}</p>
            )}
          </>}

          {d.kind === 'panels' && <PanelsBody d={d} />}
          {d.kind === 'battery' && <BatteryBody d={d} data={data} />}
          {d.kind === 'logger' && <LoggerBody d={d} />}
        </>}
      </div>

    </div>
  )
}

/** A card in the pair: icon on top, a big figure with a small unit, and what it means. */
function StatCard({ icon: Icon, value, unit, label }: { icon: IconType; value: number | null; unit: string; label: string }) {
  return (
    <div className="menu-list dev-card">
      <Icon className="dev-card__icon" aria-hidden />
      <div className="dev-card__body">
        {value === null ? <span className="t-17-semibold">Not available</span>
          : <span className="dev-backup__time"><span className="dev-backup__num">{value.toFixed(1)}</span><span className="t-17-medium dev-backup__sub">{unit}</span></span>}
        <span className="t-14-regular text-secondary">{label}</span>
      </div>
    </div>
  )
}

function DustTrend({ trend }: { trend: number[] }) {
  const max = Math.max(15, ...trend), w = 300, h = 72
  const pts = trend.map((v, i) => `${(i / (trend.length - 1)) * w},${h - (v / max) * h}`).join(' ')
  return (
    <div className="dev-trend">
      <span className="t-14-medium">Dust Trend</span>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`Output lost to dust went from ${trend[0]}% to ${trend.at(-1)}% over the last ${trend.length} days`}>
        <polyline points={`0,${h} ${pts} ${w},${h}`} fill="var(--energy-solar-tint)" stroke="none" />
        <polyline points={pts} fill="none" stroke="var(--energy-solar)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <span className="dev-trend__labels t-12-regular text-secondary"><span>{trend.length} days ago · {trend[0]}% lost</span><span>Today · {trend.at(-1)}% lost</span></span>
    </div>
  )
}

function PanelsBody({ d }: { d: Panels }) {
  return <>
    {d.groups && (
      <Section title="Panel Groups" note="Panels are wired in groups. If one group makes much less than the others, it may be shaded or dirty.">
        {d.groups.map((g) => <MenuItem key={g.name} label={`${g.name} · ${g.panels} panels`} subtext={`${na(g.v, 'V', 0)} · ${na(g.a, 'A')}`} value={na(g.kw, 'kW')} />)}
      </Section>
    )}
    <Section title="Panel Health" note="How well your panels perform for the sunlight they got." failed={!!d.failed}>
      {d.health ? <>
        <MenuItem label="Health" subtext={`Based on the last ${d.health.days} days`} value={`${d.health.score}%`} />
        {d.health.belowPct !== null && d.health.belowPct >= 10 && (
          <div className="dev-pad"><Banner tone="warning" title="Cleaning May Help">Your panels produced {d.health.belowPct}% less than expected for today's sunlight.</Banner></div>
        )}
        <DustTrend trend={d.health.trend} />
      </> : <MenuItem label="Health" value="Not available" />}
    </Section>
  </>
}

function LoggerBody({ d }: { d: Logger }) {
  return <>
    <Section failed={!!d.failed}>
      <MenuItem label="Connection Type" value={d.type} />
      <MenuItem label="Signal Strength" value={na(d.signal)} />
      {d.type === 'Wi-Fi' && <MenuItem label="Wi-Fi Network" value={na(d.ssid)} />}
    </Section>
  </>
}
