import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { HamburgerMenuIcon, Home2Icon, PiggyBankIcon, BatteryChargeIcon, ArrowRightUpIcon, ArrowLeftDownIcon, TreeIcon, WindIcon, CloudCheckIcon, CloudCrossIcon } from '@solar-icons/react/linear'
import { AltArrowDownIcon } from '@solar-icons/react/bold'
import { Avatar, HeaderAction } from '../../components/Display'
import { BottomNav } from '../../components/BottomNav'
import { NoPlant } from '../../components/NoPlant'
import { NoLiveData, PlantSheet, usePlants } from '../../components/PlantSheet'
import { partnerView, useSession } from '../../../app/session'
import { hasHeliosReadings, hasLiveData } from '../../../lib/onboarding'
import { backup, clock, na, type Battery } from '../../../lib/devices'
import { NearbyNote, useDevices } from '../devices/Devices'
import { haptic } from '../../../lib/haptics'
import { skyAt, useDayHour } from '../../../lib/daylight'
import { brokenParts } from '../../../lib/houseFaults'
import { HomeSky } from './HomeSky'
import { House } from '../../../screens/home/House'
import { ISO_VIEW, IsoHouse } from '../../../screens/home/IsoHouse'
import { MODERN_VIEW, ModernHouse } from '../../../screens/home/ModernHouse'
import { Slides } from '../../../screens/home/Slides'
import { HouseReadings, type Power } from './HouseReadings'
import { WeatherPill, WeatherSheet } from './Weather'
import { demoForecast } from '../../../lib/weather'
import { MonthDial } from './MonthDial'
import { energyFor, INSTALLED, periodRange } from '../../../lib/energy'
import goalFlag from '../../../assets/goal-flag.svg'
import sprout from '../../../assets/sprout.svg'
import inverterImg from '../../../assets/device-inverter.png'
import '../onboarding/onboarding.css'
import '../addplant/addplant.css'
import './home.css'
import './house.css'

// shortcut: demo figures from Figma 1931:29614; swap for plant data once there is a backend.
const DEMO = { generated: 25.34, goal: 50, used: 2.76, saved: 223.9, battery: 70, backupHours: 10.5, exported: 19.22, purchased: 1.7 }
// The same figures around the house, so they add up: by day the battery takes what the home and grid leave, at night it gives what the grid doesn't
const POWER: Record<'day' | 'night' | 'out', Power> = {
  day: { produced: DEMO.generated, consuming: DEMO.used, grid: DEMO.exported, battery: DEMO.generated - DEMO.used - DEMO.exported, charging: true },
  night: { produced: 0, consuming: DEMO.used, grid: DEMO.purchased, battery: DEMO.used - DEMO.purchased, charging: false },
  out: { produced: 0, consuming: 0, grid: 0, battery: 0, charging: false },
}
// Demo equivalences (500 kWh ≈ 45 trees planted, 50.5 kg CO2 avoided).
const TREES_PER_KWH = 45 / 500
const CO2_PER_KWH = 50.5 / 500
const MONTH_LONG = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
// Every month since the plant was installed, oldest first.
const MONTHS = (() => {
  const now = new Date(), out: Date[] = []
  for (let d = new Date(INSTALLED.getFullYear(), INSTALLED.getMonth(), 1); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out.push(d)
  return out
})()

// The story ring draws itself once per app launch (first Home visit), then stays still.
let ringPlayed = false

/** Avatar in a gradient story ring (Figma header 2003:36429). On launch a dashed lead races round and the solid ring fills in behind it. */
function StoryRing({ name, photo }: { name: string; photo?: string }) {
  const [play] = useState(() => !ringPlayed)
  useEffect(() => { ringPlayed = true }, [])
  const id = useId(), grad = `${id}g`, lead = `${id}m`
  return (
    <span className="story-ring" data-play={play || undefined}>
      <svg className="story-ring__svg" viewBox="0 0 40 40" aria-hidden>
        <defs>
          {/* Drawn mirrored (starts at 3 o'clock, runs anticlockwise), so these coordinates are flipped: yellow bottom-left, orange top-right on screen. */}
          <linearGradient id={grad} gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="38" y2="38">
            {/* Brand yellow into brand orange (the LumiAI orb's colours). */}
            <stop offset="0" stopColor="var(--energy-solar)" /><stop offset="0.5" stopColor="#ffc21f" /><stop offset="1" stopColor="var(--energy-home)" />
          </linearGradient>
          <mask id={lead}><circle className="story-ring__lead-mask" cx="20" cy="20" r="19" pathLength="100" /></mask>
        </defs>
        <g transform="translate(0 40) scale(1 -1)">
          {play && <circle className="story-ring__lead" cx="20" cy="20" r="19" pathLength="100" stroke={`url(#${grad})`} mask={`url(#${lead})`} />}
          <circle className="story-ring__arc" cx="20" cy="20" r="19" pathLength="100" stroke={`url(#${grad})`} />
        </g>
      </svg>
      <Avatar name={name} src={photo} size={32} />
    </span>
  )
}
const SunSolarIcon = () => <span className="sun-solar-icon" />

export function Stat({ value, unit, size = 't-27-semibold', unitSize = 't-14-regular' }: { value: string; unit?: string; size?: string; unitSize?: string }) {
  return <span className="stat"><span className={size}>{value}</span>{unit && <span className={`${unitSize} text-secondary`}>{unit}</span>}</span>
}

// Particles streaming along the fill (after the flow lines in umitceliks' funnel), spread over the bar's height at the
// start and converging on the middle of its leading edge: start offset px, size px, seconds, delay. Fixed, not random,
// so renders match; negative delays mean the flow is already running when Home opens.
const FLOW = Array.from({ length: 24 }, (_, i) => {
  const t = 0.9 + ((i * 5) % 8) * 0.1
  return [((i * 7) % 13 - 6) * 2, [1.5, 2, 2.5][i % 3], t, -((i * 0.37) % t)] as const
})

// Gold stars thrown once up from the bottom of the Generated card, fanning out and falling back out of it:
// sideways travel px, peak height px (negative is up), size px, delay ms, spin deg.
const STARS = [
  [-170, -150, 7, 0, -260], [-140, -210, 6, 50, 200], [-110, -120, 8, 20, -180], [-85, -230, 5, 90, 240], [-60, -170, 7, 30, -220],
  [-35, -200, 6, 110, 160], [-150, -95, 5, 70, 200], [-20, -130, 8, 140, -140], [-120, -185, 5, 120, 260],
  [170, -160, 7, 10, 260], [140, -215, 6, 60, -200], [110, -125, 8, 30, 180], [85, -235, 5, 100, -240], [60, -175, 7, 40, 220],
  [35, -205, 6, 130, -160], [150, -100, 5, 80, -200], [20, -135, 8, 150, 140], [120, -190, 5, 0, -260],
] as const

function GoalBar({ generated, goal }: { generated: number; goal: number }) {
  const reached = generated >= goal
  return (
    <div className="goal">
      {/* The flag (goal) sits at 80% of the track, as in Figma, leaving room past the goal. */}
      <div className="goal__track" role="img" aria-label={`${generated} of ${goal} kW goal`}>
        <div className="goal__fill" style={{ width: `calc(${Math.min(1, generated / goal) * 80}% - 4px)` }}>
          {FLOW.map(([y, size, t, d], i) => <i key={i} className="goal__p" style={{ '--y': `${y}px`, '--s': `${size}px`, '--t': `${t}s`, '--d': `${d}s` } as CSSProperties} />)}
        </div>
        <div className="goal__ticks" />
        <img className="goal__flag" src={goalFlag} alt="" />
      </div>
      {reached
        ? <p className="goal__note t-12-medium text-secondary">
            {STARS.map(([x, y, size, d, r], i) => <i key={i} className="goal__star" aria-hidden style={{ '--x': `${x}px`, '--y': `${y}px`, '--s': `${size}px`, '--d': `${d}ms`, '--r': `${r}deg` } as CSSProperties} />)}
            <span className="goal__strong">Goal Reached</span> · {(generated - goal).toFixed(2)} kW over
          </p>
        : <p className="goal__note t-12-medium text-secondary"><span className="goal__strong">{(goal - generated).toFixed(2)} kW</span> remaining to reach the goal</p>}
    </div>
  )
}

function BatteryRing({ pct }: { pct: number }) {
  return (
    <svg className="ring" viewBox="0 0 140 140" aria-hidden>
      <defs>
        {/* Figma Ellipse 3 gradient, shifted by its 9.31px inset into the 140 box. */}
        <linearGradient id="ring-grad" gradientUnits="userSpaceOnUse" x1="70" y1="0" x2="14" y2="105">
          <stop stopColor="#25D967" /><stop offset="1" stopColor="#17A939" />
        </linearGradient>
        {/* The pump's light stays on the charged arc, never on the track. */}
        <mask id="ring-mask"><circle className="ring__mask" cx="70" cy="70" r="64.75" pathLength={100} strokeDasharray={`${pct} 100`} transform="rotate(-90 70 70)" /></mask>
        <filter id="ring-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3" /></filter>
      </defs>
      <circle className="ring__track" cx="70" cy="70" r="64.75" />
      <circle className="ring__arc" cx="70" cy="70" r="64.75" pathLength={100} strokeDasharray={`${pct} 100`} transform="rotate(-90 70 70)" />
      <g mask="url(#ring-mask)">
        <circle className="ring__pump" cx="70" cy="70" r="64.75" pathLength={100} filter="url(#ring-soft)" transform="rotate(-90 70 70)" style={{ '--end': `${-pct}px` } as CSSProperties} />
      </g>
    </svg>
  )
}

/** Home and Energy on a plant read only from its Helios batteries: those batteries, and nothing about solar, the home or the grid. */
export function BatteryReadings() {
  const data = useDevices()
  const list = data.list.filter((d): d is Battery => d.kind === 'battery' && !!d.readAt)
  return <>
    {list[0] && <NearbyNote readAt={list[0].readAt!} data={data} />}
    {list.map((d) => {
      const est = backup(d.capacityKwh, d.pct, d.loadKw)
      return (
        <div key={d.id} className="home__row">
          <section className="home-card home-battery">
            {list.length > 1 && <span className="t-12-medium">{d.name}</span>}
            <div className="home-battery__ring">
              <BatteryRing pct={d.pct ?? 0} />
              <div className="home-battery__center">
                <BatteryChargeIcon size={24} />
                <span className="t-19-semibold">{na(d.pct, '', 0)}{d.pct !== null && '%'}</span>
                <span className="t-12-regular text-secondary">Charged</span>
              </div>
            </div>
            <span className="t-12-regular text-secondary">{'time' in est ? `${est.time} Backup Available` : est.note}</span>
          </section>
          <div className="home__col">
            <section className="home-card home-flow">
              <div className="home-card__text"><span className="t-12-regular text-secondary">Charged Today</span><Stat value={na(d.chargedKwh)} unit={d.chargedKwh === null ? undefined : 'kWh'} size="t-23-semibold" unitSize="t-12-regular" /></div>
            </section>
            <section className="home-card home-flow">
              <div className="home-card__text"><span className="t-12-regular text-secondary">Discharged Today</span><Stat value={na(d.dischargedKwh)} unit={d.dischargedKwh === null ? undefined : 'kWh'} size="t-23-semibold" unitSize="t-12-regular" /></div>
            </section>
          </div>
        </div>
      )
    })}
  </>
}

/** `header`: in place of the customer's own, on the partner's page of this plant (si/CustomerPlant); the weather then sits beside Last Sync. */
export function Home({ header }: { header?: ReactNode }) {
  const nav = useNavigate()
  const s = useSession()
  const { hour, live } = useDayHour()
  // Dev sidebar's "Goal Reached" state (#/home?goal=reached): demo generation just past the goal.
  const params = useSearchParams()[0]
  const generated = params.get('goal') === 'reached' ? DEMO.goal + 2.4 : DEMO.generated
  // Dev sidebar's "No Power" state (#/home?power=out): no sun, no grid and an empty battery. ?solar=out has panels that make nothing by day; ?state=fault stops the inverter.
  const out = params.get('power') === 'out'
  const modern = params.get('house') === 'modern' // the contemporary house, to compare with the current one
  const level = out ? 0 : DEMO.battery
  // Weather: the pill on the sky opens the forecast sheet.
  const forecast = useMemo(() => demoForecast(new Date()), [Math.floor(hour)]) // eslint-disable-line react-hooks/exhaustive-deps
  const [weather, setWeather] = useState(false)
  const [picking, setPicking] = useState(false)
  const { list, current } = usePlants()
  const [monthIdx, setMonthIdx] = useState(MONTHS.length - 1)
  const own = s.user?.current?.startsWith('own:') ? Number(s.user.current.slice(4)) : 0 // same plant lookup as Energy
  const battery = !s.user?.current?.startsWith('guest:') && !!s.user?.plants?.[own]?.battery
  const readings = !!s.user?.current?.startsWith('guest:') || hasLiveData(s.user?.plants?.[own])
  const helios = !readings && hasHeliosReadings(s.user!.plants![own]!)
  const devices = useDevices()
  const stale = devices.phoneOffline || devices.state === 'offline'
  const nearby = devices.list.find((d) => d.kind === 'battery' && !!d.readAt)
  const charge = readings ? level : helios && nearby?.kind === 'battery' ? nearby.pct : null // the same figure as the battery card below; none without data
  const inverterDown = devices.list.some((d) => d.kind === 'inverter' && d.status === 'Fault')
  const power = POWER[out || inverterDown ? 'out' : skyAt(hour).sun && params.get('solar') !== 'out' ? 'day' : 'night']
  const powered = !readings || power.consuming > 0 // the lights are on while anything reaches the home; without data we can't say it's out
  const broken = brokenParts(readings ? power : undefined, skyAt(hour).sun?.opacity === 1, devices.list) // full sun only: at dawn and dusk panels may well make nothing
  const overall = monthIdx === MONTHS.length // the dial's last stop, after This Month
  const monthKwh = useMemo(() => Math.round(energyFor(overall ? periodRange('lifetime', new Date()) : periodRange('month', MONTHS[monthIdx]), battery).totals.generated), [overall, monthIdx, battery])
  const thisMonth = monthIdx === MONTHS.length - 1
  const [pastSky, setPastSky] = useState(false) // status bar goes back to dark text once the sky has scrolled off
  const user = s.user
  if (!user) return <Navigate to="/sign-in" replace />
  if (!list.length) return <NoPlant menu>Add your solar plant to see the power it makes and the money it saves.</NoPlant>

  const weatherPill = <WeatherPill now={forecast[0]} onClick={() => setWeather(true)} />
  return (
    <div className="screen home" data-night={(skyAt(hour).night > 0.5 && !pastSky) || undefined}>
      {/* Header scrolls away with the sky; the sky fades as it goes (CSS scroll timeline). */}
      <div className="home__scroll" onScroll={(e) => setPastSky(e.currentTarget.scrollTop > 300)}>
      <HomeSky hour={hour} live={live} />
      {header ?? <header className="header header--home">
        <button type="button" className="home__plant" aria-haspopup="dialog" onClick={() => { haptic('tap'); setPicking(true) }}>
          <StoryRing name={current?.name ?? `${user.firstName}'s Home`} photo={current?.photo ?? inverterImg} /> {/* the plant photo from General Information; the inverter until one is added */}
          <span className="header__title t-19-semibold">{current?.name ?? `${user.firstName}'s Home`}</span><AltArrowDownIcon />
        </button>
        <div className="header__actions">
          {weatherPill}
          <HeaderAction filled icon={HamburgerMenuIcon} label="Menu" onClick={() => nav('/profile')} />
        </div>
      </header>}

      <div className="home__body" data-no-data={!readings || undefined}>
        {readings && <div className="home-sync t-12-regular">
          {stale ? <CloudCrossIcon role="img" aria-label="Not Syncing" aria-hidden={false} /> : <CloudCheckIcon role="img" aria-label="Synced" aria-hidden={false} />}
          Last Sync {clock(devices.updated)}
        </div>}
        {header && <div className="home-sky-weather">{weatherPill}</div>}
        <Slides>
          {modern
            ? <ModernHouse hour={hour} charge={charge} powered={powered} broken={broken}>{readings && <HouseReadings view={MODERN_VIEW} power={power} />}</ModernHouse>
            : <House hour={hour} charge={charge} powered={powered} broken={broken}>{readings && <HouseReadings power={power} />}</House>}
          {readings && <IsoHouse hour={hour} charge={charge} powered={powered} broken={broken}><HouseReadings view={ISO_VIEW} power={power} /></IsoHouse>}
        </Slides>
        {!readings && (helios ? <BatteryReadings /> : <NoLiveData own={own} />)}
        {readings && <>
        <section className="home-card home-gen">
          <div className="home-gen__head">
            <div className="home-card__text">
              <Stat value={generated.toFixed(2)} unit="kW" size="t-27-semibold" unitSize="t-14-regular" />
              <span className="t-14-regular text-secondary">Solar Made</span>
            </div>
            <SunSolarIcon />
          </div>
          <GoalBar generated={generated} goal={DEMO.goal} />
        </section>

        <div className="home__row">
          <section className="home-card home-tile">
            <Home2Icon size={24} />
            <div className="home-card__text"><Stat value={DEMO.used.toFixed(2)} unit="kW" size="t-23-semibold" unitSize="t-12-regular" /><span className="t-12-regular text-secondary">Home Used</span></div>
          </section>
          <section className="home-card home-tile">
            <PiggyBankIcon size={24} />
            <div className="home-card__text"><Stat value={DEMO.saved.toFixed(2)} unit="INR" size="t-23-semibold" unitSize="t-12-regular" /><span className="t-12-regular text-secondary">You Saved</span></div>
          </section>
        </div>

        <div className="home__row">
          <section className="home-card home-battery">
            <div className="home-battery__ring">
              <BatteryRing pct={level} />
              <div className="home-battery__center">
                <BatteryChargeIcon size={24} />
                <span className="t-19-semibold">{level}%</span>
                <span className="t-12-regular text-secondary">Charged</span>
              </div>
            </div>
            <span className="t-12-regular text-secondary">~{out ? 0 : DEMO.backupHours}h Backup Available</span>
          </section>
          <div className="home__col">
            <section className="home-card home-flow">
              <div className="home-card__text"><span className="t-12-regular text-secondary">Given to Grid</span><Stat value={DEMO.exported.toFixed(2)} unit="kW" size="t-23-semibold" unitSize="t-12-regular" /></div>
              <ArrowRightUpIcon size={24} />
            </section>
            <section className="home-card home-flow">
              <div className="home-card__text"><span className="t-12-regular text-secondary">Taken from Grid</span><Stat value={DEMO.purchased.toFixed(2)} unit="kW" size="t-23-semibold" unitSize="t-12-regular" /></div>
              <ArrowLeftDownIcon size={24} />
            </section>
          </div>
        </div>

        {!partnerView(s.user) && <section className="home-impact">
          <img className="home-impact__sprout" src={sprout} alt="" />
          <div className="home-impact__hill" aria-hidden />
          <div className="home-impact__content">
            <p className="t-19-medium">Your plant generated {monthKwh.toLocaleString('en-IN')} kWh of energy {overall ? 'overall' : thisMonth ? 'so far this month' : `in ${MONTH_LONG.format(MONTHS[monthIdx])}`}, which is equivalent to…</p>
            <div className="home-impact__stats">
              <div className="impact impact--trees">
                <span className="impact__icon"><TreeIcon size={24} /></span>
                <Stat value={String(Math.round(monthKwh * TREES_PER_KWH))} size="t-19-semibold" />
                <span className="t-12-regular text-secondary">Trees Planted</span>
              </div>
              <div className="impact impact--co2">
                <span className="impact__icon"><WindIcon size={24} /></span>
                <Stat value={(monthKwh * CO2_PER_KWH).toFixed(1)} unit="kg" size="t-19-semibold" unitSize="t-12-regular" />
                <span className="t-12-regular text-secondary">CO2 Reduced</span>
              </div>
            </div>
          </div>
          <MonthDial months={MONTHS} value={monthIdx} onChange={setMonthIdx} />
        </section>}
        </>}
      </div>
      </div>

      <BottomNav />

      <PlantSheet open={picking} onClose={() => setPicking(false)} />
      <WeatherSheet open={weather} onClose={() => setWeather(false)} list={forecast} />
    </div>
  )
}
