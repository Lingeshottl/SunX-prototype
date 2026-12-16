// Energy reports: the shared option lists and scheduled reports (emailed daily, weekly or monthly).
// shortcut: no backend, schedules are only stored on the user; a server job would send them.

// shortcut: plants have no names yet, so these are demo plants; list the user's own plants once plants are named.
export const PLANTS = [{ value: 'arjun', label: 'Arjun Home' }, { value: 'farm', label: 'Farm House' }]
export const FORMATS = [{ value: 'pdf', label: 'PDF' }, { value: 'csv', label: 'CSV' }, { value: 'xls', label: 'XLS' }] as const
export type Format = typeof FORMATS[number]['value']

export type Frequency = 'daily' | 'weekly' | 'monthly'
export type Schedule = { id: number; plants: string[]; frequency: Frequency; weekday: number /* 0 = Sunday */; monthDay: number /* 1–31; shorter months use their last day */; hour: number /* 0–23, local */; minute: number; format: Format; active: boolean }

export const MONTH_DAYS = 31


/** The next send time strictly after `now`. */
export function nextRun(s: Schedule, now: Date): Date {
  const at = (y: number, m: number, d: number) => new Date(y, m, d, s.hour, s.minute)
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate()
  if (s.frequency === 'monthly') {
    const day = (mm: number) => Math.min(s.monthDay, new Date(y, mm + 1, 0).getDate()) // the 31st falls back to the 30th, 28th…
    const t = at(y, m, day(m))
    return t > now ? t : at(y, m + 1, day(m + 1))
  }
  const ahead = s.frequency === 'weekly' ? (s.weekday - now.getDay() + 7) % 7 : 0
  const t = at(y, m, d + ahead)
  return t > now ? t : at(y, m, d + ahead + (s.frequency === 'weekly' ? 7 : 1))
}

/** The period a run reports on: the day, 7 days or calendar month that ended just before it. */
export function covers(s: Schedule, run: Date): { start: Date; end: Date } {
  const y = run.getFullYear(), m = run.getMonth(), d = run.getDate()
  if (s.frequency === 'monthly') return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0) }
  return { start: new Date(y, m, d - (s.frequency === 'weekly' ? 7 : 1)), end: new Date(y, m, d - 1) }
}
