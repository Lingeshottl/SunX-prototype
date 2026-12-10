import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { TreeIcon, WindIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { Meadow } from './Meadow'
import { energyFor, INSTALLED, periodRange } from '../../lib/energy'
import '../onboarding/onboarding.css'
import '../home/home.css'
import './garden.css'

// Home's demo ratios (500 kWh ≈ 45 trees, 50.5 kg CO2).
const TREES_PER_KWH = 45 / 500
const CO2_PER_KWH = 50.5 / 500
const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' })
const MONTH_LONG = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
// The dial's curve: a chip dx px from centre drops dx²/2R and tilts with the slope, like beads on a big wheel.
const ARCH_R = 560
// Reduced motion: jump to a month instead of gliding there.
const still = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/** Bends a sideways-scrolling row onto an arch and keeps the chip at the top of the arch selected. */
function useArch(row: React.RefObject<HTMLDivElement | null>, onCentre: (i: number) => void) {
  const centre = useRef(onCentre)
  centre.current = onCentre
  useEffect(() => {
    const el = row.current!
    let raf = 0, last = -1
    const layout = () => {
      const mid = el.scrollLeft + el.clientWidth / 2
      let best = 0, bestD = Infinity
      ;[...el.children].forEach((c, i) => {
        const chip = c as HTMLElement
        const dx = chip.offsetLeft + chip.offsetWidth / 2 - mid
        const a = Math.asin(Math.max(-1, Math.min(1, dx / ARCH_R)))
        // Grows as it nears the top of the arch, so the selected month reads first without a box around it.
        const lift = Math.max(0, 1 - Math.abs(dx) / 90)
        chip.style.transform = `translateY(${(dx * dx) / (2 * ARCH_R)}px) rotate(${a}rad) scale(${1 + lift * 0.22})`
        chip.style.opacity = String(Math.max(0.3, 1 - Math.abs(dx) / 420))
        if (Math.abs(dx) < bestD) { bestD = Math.abs(dx); best = i }
      })
      if (best !== last) { if (last !== -1) haptic(); last = best; centre.current(best) } // a tick per month, like a dial
    }
    // Settles on the nearest month once scrolling stops. Done here, not with CSS scroll-snap: the browser snaps to the
    // chips' tilted boxes, which lands a month off.
    let idle = 0
    const settle = () => {
      const c = el.children[last] as HTMLElement | undefined
      if (!c) return
      const left = c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2
      if (Math.abs(left - el.scrollLeft) > 1) el.scrollTo({ left, behavior: still() })
    }
    const onScroll = () => {
      cancelAnimationFrame(raf); raf = requestAnimationFrame(layout)
      clearTimeout(idle); idle = window.setTimeout(settle, 140)
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    const ro = new ResizeObserver(layout)
    ro.observe(el)
    layout()
    return () => { cancelAnimationFrame(raf); clearTimeout(idle); el.removeEventListener('scroll', onScroll); ro.disconnect() }
  }, [row])
}

/** The user's garden: what their plant generated each month since install, newest first, over a field of grass. */
export function Garden() {
  const nav = useNavigate()
  const { user } = useSession()
  const battery = !!user?.plants?.[0]?.battery
  const months = useMemo(() => {
    const now = new Date(), out: Date[] = []
    for (let d = new Date(now.getFullYear(), now.getMonth(), 1); d >= new Date(INSTALLED.getFullYear(), INSTALLED.getMonth(), 1); d = new Date(d.getFullYear(), d.getMonth() - 1, 1)) out.unshift(d) // oldest first: past months are to the left
    return out
  }, [])
  const now = months.length - 1
  const [i, setI] = useState(now)
  const row = useRef<HTMLDivElement>(null)
  useArch(row, setI)
  // Open on this month (the right end), centred at the top of the arch.
  useLayoutEffect(() => { const c = row.current?.children[now] as HTMLElement | undefined; if (c) row.current!.scrollLeft = c.offsetLeft + c.offsetWidth / 2 - row.current!.clientWidth / 2 }, [])
  const month = months[i]
  const kwh = useMemo(() => Math.round(energyFor(periodRange('month', month), battery).totals.generated), [month, battery])
  if (!user) return <Navigate to="/sign-in" replace />

  return (
    <div className="screen garden">
      <Header center title="Your Garden" onBack={() => nav(-1)} />
      <div className="garden__body">
        <p className="t-19-medium">Your plant generated {kwh.toLocaleString('en-IN')} kWh of energy {i === now ? 'so far this month' : `in ${MONTH_LONG.format(month)}`}, which is equivalent to…</p>
        <div className="home-impact__stats">
          <div className="impact impact--trees">
            <span className="impact__icon"><TreeIcon size={24} /></span>
            <span className="t-23-semibold">{Math.round(kwh * TREES_PER_KWH)}</span>
            <span className="t-14-regular text-secondary">Trees Planted</span>
          </div>
          <div className="impact impact--co2">
            <span className="impact__icon"><WindIcon size={24} /></span>
            <span className="stat"><span className="t-23-semibold">{(kwh * CO2_PER_KWH).toFixed(1)}</span><span className="t-14-regular">kg</span></span>
            <span className="t-14-regular text-secondary">CO2 Reduced</span>
          </div>
        </div>
      </div>
      <div className="garden__meadow"><Meadow /></div>
      <div className="garden__dial">
      <div ref={row} className="garden__months" role="radiogroup" aria-label="Month">
        {months.map((m, j) => (
          <button key={m.getTime()} type="button" role="radio" aria-checked={j === i} className="garden__month t-14-medium"
            onClick={(e) => { const c = e.currentTarget; row.current!.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - row.current!.clientWidth / 2, behavior: still() }) }}>
            {j === now ? 'This Month' : MONTH.format(m)}
          </button>
        ))}
      </div>
      </div>
    </div>
  )
}
