import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { InfoCircleIcon } from '@solar-icons/react/linear'
import { Header, Banner, MenuItem } from '../../components/Display'
import { useSession } from '../../app/session'
import { SUPPORT, ago, clock, na, type Device, type Logger, type Panels } from '../../lib/devices'
import { DeviceHero, type Leg } from './DeviceHero'
import { IMAGE, Section, Skeleton, StateBanners, useDevices } from './Devices'
import { BatteryBody } from './BatteryBody'
import '../onboarding/onboarding.css'
import '../home/home.css'
import './devices.css'

const C = { solar: 'var(--energy-solar)', home: 'var(--energy-home)', grid: 'var(--energy-grid)', battery: 'var(--energy-battery)', data: 'var(--icon-brand)' }
const OFFLINE = new Set(['Offline', 'Not Connected'])

function legsFor(d: Device): Leg[] {
  switch (d.kind) {
    case 'inverter': return [
      { side: 'left', label: 'Solar', value: na(d.powerKw, 'kW'), color: C.solar, flow: 'toward', kw: d.powerKw },
      { side: 'right', label: 'Home', value: na(d.toHomeKw, 'kW'), color: C.home, flow: 'away', kw: d.toHomeKw },
      ...(d.toGridKw ? [{ side: 'right', label: 'Grid', value: na(d.toGridKw, 'kW'), color: C.grid, flow: 'away', kw: d.toGridKw } as const] : []),
    ]
    case 'panels': return [{ side: 'right', label: 'Inverter', color: C.solar, flow: 'away', kw: d.powerKw }]
    case 'battery': return d.status === 'Charging'
      ? [{ side: 'left', label: 'Solar', color: C.battery, flow: 'toward', kw: d.kw }]
      : [{ side: 'right', label: 'Home', color: C.battery, flow: 'away', kw: d.status === 'Discharging' ? d.kw : 0 }]
    case 'logger': return [{ side: 'top', label: 'Cloud', color: C.data, flow: 'away', kw: 2 }]
  }
}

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
  const offline = OFFLINE.has(d.status)

  return (
    <div className="screen devices-detail">
      <Header center title={d.name} onBack={back} actions={[{ icon: InfoCircleIcon, label: 'Device info', onClick: () => nav(`/devices/${d.kind}/info${loc.search}`, { state: { fromDetail: true } }) }]} />
      <div className="screen__body dev__body">
        {d.status === 'Fault' && (
          <Banner tone="error" title={`Your ${d.name.toLowerCase()} has a problem`} action={{ label: `Call support · ${SUPPORT.phone}`, onClick: call }}>{d.reason}</Banner>
        )}
        <StateBanners updated={data.updated} phoneOffline={data.phoneOffline} plantOffline={data.state === 'offline'} />

        {data.loading ? <Skeleton heights={[180, 72, 120, 200]} /> : <>
          <p className="dev-updated t-12-regular text-secondary">Updated {clock(data.updated)}</p>
          <DeviceHero image={IMAGE[d.kind]} legs={legsFor(d)} offline={offline} />

          {d.kind !== 'logger' && (
            <div className="dev-status">
              <div className="dev-status__row">
                <span className="t-32-semibold">{live(d)[0]}</span>
                <span className="t-14-regular text-secondary">{live(d)[1]}</span>
              </div>
              {note(d, data.now) && <p className="t-14-regular text-secondary">{note(d, data.now)}</p>}
            </div>
          )}

          {d.kind === 'panels' && <PanelsBody d={d} />}
          {d.kind === 'battery' && <BatteryBody d={d} data={data} />}
          {d.kind === 'logger' && <LoggerBody d={d} />}
        </>}
      </div>

    </div>
  )
}

/** The big value under the image, and the words after it. */
function live(d: Device): [string, string] {
  switch (d.kind) {
    case 'inverter': case 'panels': return [na(d.powerKw, 'kW'), 'being produced now']
    case 'battery': return [d.pct === null ? 'Not available' : `${d.pct}%`, d.status === 'Charging' || d.status === 'Discharging' ? `${d.status.toLowerCase()} at ${na(d.kw, 'kW')}` : d.status.toLowerCase()]
    case 'logger': return [d.status, '']
  }
}

/** A plain-language line under it. Carries the status now that the pill is gone. */
function note(d: Device, now: Date) {
  switch (d.kind) {
    case 'inverter': return [d.status !== 'Working' && d.status !== 'Fault' && d.status, `${na(d.todayKwh, 'kWh')} produced today`, d.grid === 'Power cut' && 'Grid is off'].filter(Boolean).join(' · ')
    case 'panels': case 'battery': return undefined
    case 'logger': return `Last data arrived ${ago(d.lastData, now)}. This small device sends your system's data to the app.`
  }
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
    <Section title="Connection" failed={!!d.failed}>
      <MenuItem label="Connection Type" value={d.type} />
      <MenuItem label="Signal Strength" value={na(d.signal)} />
      {d.type === 'Wi-Fi' && <MenuItem label="Wi-Fi Network" value={na(d.ssid)} />}
    </Section>
  </>
}
