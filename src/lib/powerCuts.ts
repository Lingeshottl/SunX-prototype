import { MONTHS, daysInMonth } from './date'
import { RECENT_CUT_DAYS, cutMin, recentCuts, type Cut } from './devices'
import { INSTALLED, SHORT, addDays, daysBetween, rng, seedOf, startOfDay, type Period, type Range } from './energy'

/** Power cuts that started on one day, earliest first. */
export function dayCuts(date: Date, now: Date): Cut[] {
  const ago = daysBetween(date, now)
  if (ago < 0) return []
  if (ago < RECENT_CUT_DAYS) return recentCuts(now).filter((c) => daysBetween(date, c.start) === 0).reverse()
  // shortcut: older days are seeded demo data (about one day in three has a cut); use the inverter's grid log once the API sends it.
  const r = rng(seedOf(date) + 7)
  const n = r() < 0.65 ? 0 : r() < 0.75 ? 1 : 2
  return Array.from({ length: n }, (_, i) => {
    const from = 60 * 5 + i * 60 * 9 + Math.floor(r() * 72) * 5, len = 15 + Math.floor(r() ** 2 * 24) * 5 // 5 AM on; the second is 9 h later, so they never overlap or pass midnight
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, from)
    return { start, end: new Date(start.getTime() + len * 60_000), coveredMin: null }
  })
}

export type CutBar = { label: string; short: string; cuts: Cut[]; min: number; future: boolean }

/** One bar per day (day, week, month), per month (year) or per year (lifetime). Days and months still to come keep their slot, empty. */
export function cutBars(period: Period, range: Range, now: Date): CutBar[] {
  const bar = (label: string, short: string, from: Date, days: number): CutBar => {
    const cuts = Array.from({ length: days }, (_, i) => dayCuts(addDays(from, i), now)).flat()
    return { label, short, cuts, min: cuts.reduce((s, c) => s + cutMin(c, now), 0), future: from > startOfDay(now) }
  }
  const y = range.start.getFullYear()
  if (period === 'year') return MONTHS.map((m, i) => bar(`${m} ${y}`, SHORT[i], new Date(y, i, 1), daysInMonth(y, i)))
  if (period === 'lifetime') return Array.from({ length: range.end.getFullYear() - y + 1 }, (_, i) => {
    const from = i ? new Date(y + i, 0, 1) : startOfDay(INSTALLED)
    return bar(String(y + i), String(y + i), from, daysBetween(from, new Date(y + i + 1, 0, 1)))
  })
  const n = period === 'day' ? 1 : period === 'week' ? 7 : daysInMonth(y, range.start.getMonth())
  return Array.from({ length: n }, (_, i) => {
    const d = addDays(range.start, i)
    return bar(`${d.getDate()} ${SHORT[d.getMonth()]}`, period === 'week' ? d.toLocaleDateString('en-IN', { weekday: 'short' }) : String(d.getDate()), d, 1)
  })
}
