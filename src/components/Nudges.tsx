import { useEffect, useRef } from 'react'
import { CalendarMarkIcon, ClipboardCheckIcon, ClockCircleIcon, CupStarIcon, PenNewSquareIcon } from '@solar-icons/react/linear'
import { useSession } from '../app/session'
import { nudgesFor, type Insight, type SiPlant } from '../lib/siPlants'
import { useNow } from '../lib/useNow'
import '../styles/nudges.css'

const ICON = { service: CalendarMarkIcon, amc: ClipboardCheckIcon, goal: CupStarIcon, asked: ClockCircleIcon, allowed: PenNewSquareIcon } satisfies Record<Insight['kind'], unknown>
const TURN_MS = 4000

/** A plant's heads-ups on the partner's dashboard: nothing, one line, or several that take turns and can be swiped. */
export function Nudges({ p, flat }: { p: SiPlant; flat?: boolean }) {
  const list = nudgesFor(p, useSession().user?.managed?.[p.id]?.askedAt, useNow())
  const strip = useRef<HTMLSpanElement>(null)
  const many = list.length > 1
  useEffect(() => {
    if (!many) return
    const id = setInterval(() => {
      const el = strip.current!
      if (el.matches(':hover')) return // someone is reading it
      const next = Math.round(el.scrollLeft / el.clientWidth) + 1
      el.scrollTo({ left: next * el.clientWidth >= el.scrollWidth - 1 ? 0 : next * el.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }, TURN_MS)
    return () => clearInterval(id)
  }, [many])
  const items = list.map(({ kind, text }) => {
    const I = ICON[kind]
    return <span key={kind} className={`si-nudge ${flat ? 'si-nudge--flat ' : ''}t-12-medium`} data-kind={kind}><I aria-hidden />{text}</span>
  })
  return many ? <span ref={strip} className="si-nudges" tabIndex={-1}>{items}</span> : items
}
