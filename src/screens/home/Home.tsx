import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { HamburgerMenuIcon, AddCircleIcon, CheckIcon, Home2Icon, PiggyBankIcon, BatteryChargeIcon, ArrowRightUpIcon, ArrowLeftDownIcon, TreeIcon, WindIcon } from '@solar-icons/react/linear'
import { AltArrowDownIcon } from '@solar-icons/react/bold'
import { Badge, HeaderAction } from '../../components/Display'
import { Button } from '../../components/Button'
import { BottomNav } from '../../components/BottomNav'
import { BottomSheet, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { skyAt, useDayHour } from '../../lib/daylight'
import { HomeSky } from './HomeSky'
import lumiOutline from '../../assets/lumi-header-outline.svg'
import goalFlag from '../../assets/goal-flag.svg'
import sprout from '../../assets/sprout.png'
import '../onboarding/onboarding.css'
import '../addplant/addplant.css'
import '../profile/profile.css' // .option__check, shared with the Language sheet
import './home.css'

// shortcut: demo figures from Figma 1931:29614; swap for plant data once there is a backend.
const DEMO = { generated: 25.34, goal: 50, used: 2.76, saved: 223.9, battery: 70, backupHours: 10.5, exported: 19.22, purchased: 1.7, month: 'November 2026', monthKwh: 500, trees: 45, co2: 50.5 }

// Figma "Home Icon" for LumiAI: radial-gradient core + gradient arcs.
const LumiIcon = () => <span className="lumi-icon"><img src={lumiOutline} alt="" /></span>
const SunSolarIcon = () => <span className="sun-solar-icon" />

function Stat({ value, unit, size = 't-27-semibold', unitSize = 't-14-regular' }: { value: string; unit?: string; size?: string; unitSize?: string }) {
  return <span className="stat"><span className={size}>{value}</span>{unit && <span className={`${unitSize} text-secondary`}>{unit}</span>}</span>
}

function GoalBar({ generated, goal }: { generated: number; goal: number }) {
  return (
    <div className="goal">
      {/* The flag (goal) sits at 80% of the track, as in Figma, leaving room past the goal. */}
      <div className="goal__track" role="img" aria-label={`${generated} of ${goal} kW goal`}>
        <div className="goal__fill" style={{ width: `calc(${Math.min(1, generated / goal) * 80}% - 4px)` }} />
        <div className="goal__ticks" />
        <img className="goal__flag" src={goalFlag} alt="" />
      </div>
      <p className="goal__note t-12-medium text-secondary"><span className="goal__strong">{(goal - generated).toFixed(2)} kW</span> remaining to reach the goal</p>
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
      </defs>
      <circle className="ring__track" cx="70" cy="70" r="64.75" />
      <circle className="ring__arc" cx="70" cy="70" r="64.75" pathLength={100} strokeDasharray={`${pct} 100`} transform="rotate(-90 70 70)" />
    </svg>
  )
}

export function Home() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const { hour, live } = useDayHour()
  const [adding, setAdding] = useState(false)
  const [picking, setPicking] = useState(false)
  const user = s.user
  if (!user) return <Navigate to="/sign-in" replace />
  const plants = user.plants ?? []
  const list = [
    ...plants.map((p, i) => ({ key: `own:${i}`, name: p.name ?? p.model, sub: `Inverter ${p.inverter}`, guest: false })),
    ...(user.guestOf ?? []).map((g, i) => ({ key: `guest:${i}`, name: g.name, sub: `Shared by ${g.owner}`, guest: true })),
  ]
  const current = list.find((x) => x.key === user.current) ?? list[0]
  const choose = (key: string) => { haptic('tap'); s.update(saveUser(s, { ...user, current: key })); setPicking(false) }
  const soon = (what: string) => toast({ tone: 'info', message: `${what} is coming soon` })

  const addInverter = () => {
    // Remember where the flow started so finishing it can pop every setup screen off the history.
    s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0 } })
    setAdding(false)
    nav('/add/inverter')
  }

  return (
    <div className="screen home" data-night={skyAt(hour).night > 0.5 || undefined}>
      <HomeSky hour={hour} live={live} />
      <header className="header header--home">
        <button type="button" className="home__plant" aria-haspopup="dialog" onClick={() => { haptic('tap'); if (list.length) setPicking(true); else setAdding(true) }}>
          <span className="header__title t-19-semibold">{current?.name ?? `${user.firstName}'s Home`}</span><AltArrowDownIcon />
        </button>
        <div className="header__actions">
          <HeaderAction filled icon={LumiIcon} label="Ask LumiAI" onClick={() => soon('LumiAI')} />
          <HeaderAction filled icon={HamburgerMenuIcon} label="Menu" onClick={() => nav('/profile')} />
        </div>
      </header>

      <div className="screen__body home__body">
        <section className="home-card home-gen">
          <div className="home-gen__head">
            <div className="home-card__text">
              <Stat value={DEMO.generated.toFixed(2)} unit="kW" size="t-32-semibold" unitSize="t-17-regular" />
              <span className="t-17-regular text-secondary">Generated</span>
            </div>
            <SunSolarIcon />
          </div>
          <GoalBar generated={DEMO.generated} goal={DEMO.goal} />
        </section>

        <div className="home__row">
          <section className="home-card home-tile">
            <Home2Icon size={24} />
            <div className="home-card__text"><Stat value={DEMO.used.toFixed(2)} unit="kW" /><span className="t-14-regular text-secondary">Used</span></div>
          </section>
          <section className="home-card home-tile">
            <PiggyBankIcon size={24} />
            <div className="home-card__text"><Stat value={DEMO.saved.toFixed(2)} unit="INR" /><span className="t-14-regular text-secondary">Saved</span></div>
          </section>
        </div>

        <div className="home__row">
          <section className="home-card home-battery">
            <div className="home-battery__ring">
              <BatteryRing pct={DEMO.battery} />
              <div className="home-battery__center">
                <BatteryChargeIcon size={24} />
                <span className="t-23-semibold">{DEMO.battery}%</span>
                <span className="t-14-regular text-secondary">Charged</span>
              </div>
            </div>
            <span className="t-12-regular text-secondary">~{DEMO.backupHours}h backup available</span>
          </section>
          <div className="home__col">
            <section className="home-card home-flow">
              <div className="home-card__text"><span className="t-14-regular text-secondary">Exported</span><Stat value={DEMO.exported.toFixed(2)} unit="kW" /></div>
              <ArrowRightUpIcon size={24} />
            </section>
            <section className="home-card home-flow">
              <div className="home-card__text"><span className="t-14-regular text-secondary">Purchased</span><Stat value={DEMO.purchased.toFixed(2)} unit="kW" /></div>
              <ArrowLeftDownIcon size={24} />
            </section>
          </div>
        </div>

        <section className="home-impact">
          <img className="home-impact__sprout" src={sprout} alt="" />
          <div className="home-impact__hill" aria-hidden />
          <div className="home-impact__content">
            <p className="t-19-medium">Your plant generated {DEMO.monthKwh} kWh of energy in {DEMO.month} which is equivalent to…</p>
            <Button variant="tertiary" size={28} trailingIcon={ArrowRightUpIcon} onClick={() => nav('/report')}>View previous months report</Button>
            <div className="home-impact__stats">
              <div className="impact impact--trees">
                <span className="impact__icon"><TreeIcon size={24} /></span>
                <Stat value={String(DEMO.trees)} size="t-23-semibold" />
                <span className="t-14-regular text-secondary">Trees planted</span>
              </div>
              <div className="impact impact--co2">
                <span className="impact__icon"><WindIcon size={24} /></span>
                <Stat value={String(DEMO.co2)} unit="kg" size="t-23-semibold" />
                <span className="t-14-regular text-secondary">CO2 reduced</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      <BottomNav />

      <BottomSheet open={picking} onClose={() => setPicking(false)} title="Your plants"
        footer={<Button block variant="secondary" leadingIcon={AddCircleIcon} onClick={() => { setPicking(false); setAdding(true) }}>Add Plant</Button>}>
        <ul className="plant-pick" role="radiogroup" aria-label="Your plants">
          {list.map((x) => (
            <li key={x.key}>
              <button type="button" role="radio" aria-checked={x.key === current?.key} className="plant-pick__item" onClick={() => choose(x.key)}>
                <span className="placeholder-img plant-pick__img" aria-hidden />
                <span className="menu-item__text">
                  <span className="plant-pick__name"><span className="t-14-semibold">{x.name}</span>
                    <Badge tone={x.guest ? 'neutral' : 'info'} showIcon={false}>{x.guest ? 'Guest' : 'Owner'}</Badge></span>
                  <span className="t-12-regular menu-item__subtext">{x.sub}</span>
                </span>
                {x.key === current?.key && <span className="option__check" aria-hidden><CheckIcon /></span>}
              </button>
            </li>
          ))}
        </ul>
      </BottomSheet>

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add plant">
        <div className="device-pick">
          <button type="button" className="device-pick__item" onClick={() => { haptic('tap'); addInverter() }}>
            <span className="device-pick__img" aria-hidden /><span className="t-17-medium">Inverter</span>
          </button>
          {/* shortcut: Helios battery has no setup designs; a toast stands in until they exist. */}
          <button type="button" className="device-pick__item" onClick={() => toast({ tone: 'info', message: 'Helios battery setup is coming soon' })}>
            <span className="device-pick__img" aria-hidden /><span className="t-17-medium">Helios battery</span>
          </button>
        </div>
      </BottomSheet>
    </div>
  )
}
