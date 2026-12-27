import { useEffect, useLayoutEffect, useRef } from 'react'
import { haptic } from '../../../lib/haptics'

const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' })
// The dial's wheel: months sit on one circle of this radius, spaced by arc length, each turned to the curve.
const ARCH_R = 560
// Reduced motion: jump to a month instead of gliding there.
const still = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

/**
 * Months as plain text on an arch, oldest on the left, then Overall (index = months.length). The row scrolls sideways; the month at the top of the arch
 * (marked by a dot) is the selected one. Positions follow the scroll directly, never eased: it's direct manipulation.
 */
export function MonthDial({ months, value, onChange }: { months: Date[]; value: number; onChange: (i: number) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const change = useRef(onChange)
  change.current = onChange
  const last = months.length - 1

  useEffect(() => {
    const el = row.current!
    let raf = 0, idle = 0, centred = -1
    const centre = (c: HTMLElement) => c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2
    const layout = () => {
      const mid = el.scrollLeft + el.clientWidth / 2
      let best = 0, bestD = Infinity
      ;[...el.children].forEach((c, i) => {
        const m = c as HTMLElement
        const dx = m.offsetLeft + m.offsetWidth / 2 - mid
        const t = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, dx / ARCH_R)) // arc length → angle on one circle
        m.style.transform = `translate(${ARCH_R * Math.sin(t) - dx}px, ${ARCH_R * (1 - Math.cos(t))}px) rotate(${t}rad)`
        m.style.opacity = String(Math.max(0.3, 1 - Math.abs(dx) / 420))
        if (Math.abs(dx) < bestD) { bestD = Math.abs(dx); best = i }
      })
      if (best !== centred) { if (centred !== -1) haptic(); centred = best; change.current(best) } // a tick per month
    }
    // Settles on the nearest month once scrolling stops. Not CSS scroll-snap: it snaps to the tilted boxes, a month off.
    const settle = () => {
      const c = el.children[centred] as HTMLElement | undefined
      if (c && Math.abs(centre(c) - el.scrollLeft) > 1) el.scrollTo({ left: centre(c), behavior: still() })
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
  }, [])

  // Opens on the selected month (normally this one, at the right end), centred at the top of the arch.
  useLayoutEffect(() => {
    const el = row.current!, c = el.children[value] as HTMLElement | undefined
    if (c) el.scrollLeft = c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="month-dial">
      <div ref={row} className="month-dial__row" role="radiogroup" aria-label="Month">
        {[...months.map((m, j) => (j === last ? 'This Month' : MONTH.format(m))), 'Overall'].map((label, j) => (
          <button key={label} type="button" role="radio" aria-checked={j === value} className="month-dial__month t-14-medium"
            onClick={(e) => { const c = e.currentTarget; row.current!.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - row.current!.clientWidth / 2, behavior: still() }) }}>
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
