export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const daysInMonth = (year: number, month0: number) => new Date(year, month0 + 1, 0).getDate()

// Keep the day valid when month/year change (31 Jan -> Feb 1988 = 29 Feb).
export const setPart = (d: Date, part: 'day' | 'month' | 'year', v: number) => {
  const y = part === 'year' ? v : d.getFullYear()
  const m = part === 'month' ? v : d.getMonth()
  const day = Math.min(part === 'day' ? v : d.getDate(), daysInMonth(y, m))
  return new Date(y, m, day)
}

// Figma shows dates as DD-MM-YYYY (e.g. 14-08-1988).
export const formatDate = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`

// Relative time for notifications (Figma: "2h ago").
export const ago = (at: number, now = Date.now()) => {
  const m = Math.floor((now - at) / 60000)
  return m < 1 ? 'Just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`
}

// Custom report range: whole days, nothing after today, end on or after start.
const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
export const rangeErrors = (start: Date | null, end: Date | null, now = new Date()) => ({
  start: start && day(start) > day(now) ? "Start date can't be in the future" : undefined,
  end: end && day(end) > day(now) ? "End date can't be in the future"
    : start && end && day(end) < day(start) ? 'End date must be on or after the start date' : undefined,
})
