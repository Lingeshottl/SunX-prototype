import { MONTHS, formatDate } from './date'

// shortcut: a seeded demo generator stands in for the inverter API; swap dayReadings() for real data when the backend exists.

export type Period = 'day' | 'week' | 'month' | 'year' | 'lifetime'

// shortcut: one demo install date for every plant; use the plant's commissioning date once the API sends it.
export const INSTALLED = new Date(2024, 2, 12)
export type Series = 'solar' | 'home' | 'grid' | 'battery'
/** One 5-minute reading in kW. grid: + import / − export. battery: + discharge / − charge. null = missing. */
export type Reading = Record<Series, number | null>
export type Bucket = { label: string; short: string; generated: number; consumed: number; imported: number; exported: number; batteryIn: number; batteryOut: number; partial: boolean }
const FLOWS = ['generated', 'consumed', 'imported', 'exported', 'batteryIn', 'batteryOut'] as const
export type Totals = { generated: number; consumed: number; exported: number; imported: number; batteryIn: number; batteryOut: number; partial: boolean }

export const POINTS = 288 // 5-min readings per day
const KWH = 5 / 60
const MS_DAY = 86_400_000
export const SHORT = MONTHS.map((m) => m.slice(0, 3))

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const sameDay = (a: Date, b: Date) => startOfDay(a).getTime() === startOfDay(b).getTime()
export const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / MS_DAY)

export function rng(seed: number) { // mulberry32
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const seedOf = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()

/** Demo readings for one day. Every third day loses 12:00–12:30 (a logger dropout); today stops at `now`,
    and `forecast` (today only) predicts the rest of the day from the last reading on, null before it. */
export function dayReadings(date: Date, battery: boolean, now = new Date()): { points: Reading[]; forecast: Reading[] | null; partial: boolean } {
  const r = rng(seedOf(date))
  const cloud = 0.6 + r() * 0.4
  const gap = seedOf(date) % 3 === 0
  const cutoff = sameDay(date, now) ? Math.floor((now.getHours() * 60 + now.getMinutes()) / 5) : POINTS
  let soc = 4 // kWh in a 10 kWh battery at midnight
  const points: Reading[] = []
  const forecast: Reading[] | null = cutoff < POINTS ? [] : null
  const empty: Reading = { solar: null, home: null, grid: null, battery: null }
  for (let i = 0; i < POINTS; i++) {
    const h = i / 12
    if (i <= cutoff && gap && i >= 144 && i < 150) { points.push(empty); forecast?.push(empty); continue }
    const sun = h > 6 && h < 18.5 ? Math.sin((Math.PI * (h - 6)) / 12.5) ** 1.5 : 0
    const solar = 8 * sun * cloud * (0.9 + r() * 0.1)
    const home = 0.6 + 1.4 * Math.exp(-((h - 8) ** 2) / 1.5) + 2.4 * Math.exp(-((h - 20) ** 2) / 3) + r() * 0.3
    let batt = 0
    if (battery) {
      const surplus = solar - home
      batt = surplus > 0 ? -Math.min(surplus, 3, (10 - soc) / KWH) : Math.min(-surplus, 3, soc / KWH)
      soc -= batt * KWH
    }
    // shortcut: the forecast is the same demo model run past now; use the backend's prediction once it sends one.
    const v: Reading = { solar, home, grid: home - solar - batt, battery: battery ? batt : null }
    points.push(i > cutoff ? empty : v)
    forecast?.push(i >= cutoff ? v : empty) // starts on the last reading so the dotted line joins the solid one
  }
  return { points, forecast, partial: gap && cutoff >= 144 }
}

export function dayTotals(points: Reading[], partial: boolean): Totals {
  const t: Totals = { generated: 0, consumed: 0, exported: 0, imported: 0, batteryIn: 0, batteryOut: 0, partial }
  for (const p of points) {
    if (p.solar === null) continue
    t.generated += p.solar * KWH
    t.consumed += p.home! * KWH
    t.imported += Math.max(p.grid!, 0) * KWH
    t.exported += Math.max(-p.grid!, 0) * KWH
    if (p.battery !== null) { t.batteryOut += Math.max(p.battery, 0) * KWH; t.batteryIn += Math.max(-p.battery, 0) * KWH }
  }
  return t
}

const sumTotals = (list: Totals[]): Totals => list.reduce((a, b) => ({
  generated: a.generated + b.generated, consumed: a.consumed + b.consumed, exported: a.exported + b.exported, imported: a.imported + b.imported,
  batteryIn: a.batteryIn + b.batteryIn, batteryOut: a.batteryOut + b.batteryOut, partial: a.partial || b.partial,
}), dayTotals([], false))

export type Range = { start: Date; end: Date; label: string }

/** The window a period covers around `anchor`, clipped to today. Weeks run Monday → Sunday. */
export function periodRange(period: Period, anchor: Date, today = new Date()): Range {
  const a = startOfDay(anchor), t = startOfDay(today)
  const clip = (d: Date) => (d > t ? t : d)
  switch (period) {
    case 'day': return { start: a, end: a, label: `${formatDate(a)}${sameDay(a, t) ? ' (Today)' : ''}` }
    case 'week': {
      const start = addDays(a, -((a.getDay() + 6) % 7)), end = addDays(start, 6)
      const sm = start.getMonth() === end.getMonth() ? '' : ` ${SHORT[start.getMonth()]}`
      return { start, end: clip(end), label: `${start.getDate()}${sm} – ${end.getDate()} ${SHORT[end.getMonth()]} ${end.getFullYear()}` }
    }
    case 'month': return { start: new Date(a.getFullYear(), a.getMonth(), 1), end: clip(new Date(a.getFullYear(), a.getMonth() + 1, 0)), label: `${MONTHS[a.getMonth()]} ${a.getFullYear()}` }
    case 'year': return { start: new Date(a.getFullYear(), 0, 1), end: clip(new Date(a.getFullYear(), 11, 31)), label: String(a.getFullYear()) }
    case 'lifetime': return { start: startOfDay(INSTALLED), end: t, label: `Since ${SHORT[INSTALLED.getMonth()]} ${INSTALLED.getFullYear()}` }
  }
}

/** Move the anchor one period back (−1) or forward (+1); null when forward would start after today. */
export function step(period: Exclude<Period, 'lifetime'>, anchor: Date, dir: -1 | 1, today = new Date()): Date | null {
  const a = startOfDay(anchor)
  const next = period === 'day' ? addDays(a, dir) : period === 'week' ? addDays(a, 7 * dir)
    : period === 'month' ? new Date(a.getFullYear(), a.getMonth() + dir, 1) : new Date(a.getFullYear() + dir, 0, 1)
  return dir === 1 && periodRange(period, next, today).start > startOfDay(today) ? null : next
}

/** Everything the screen needs for one window: totals, chart buckets (or 5-min points for a day). */
export function energyFor(range: Range, battery: boolean, now = new Date()) {
  const n = daysBetween(range.start, range.end) + 1
  const days = Array.from({ length: n }, (_, i) => {
    const date = addDays(range.start, i)
    const { points, forecast, partial } = dayReadings(date, battery, now)
    return { date, points, forecast, totals: dayTotals(points, partial) }
  })
  const totals = sumTotals(days.map((d) => d.totals))
  const byYear = n > 366, byMonth = n > 62 // a year or less: months; longer (lifetime): one bar per year
  const buckets: Bucket[] = []
  for (const d of days) {
    const y = String(d.date.getFullYear())
    const label = byYear ? y : byMonth ? `${MONTHS[d.date.getMonth()]} ${y}` : `${d.date.getDate()} ${SHORT[d.date.getMonth()]}`
    const short = byYear ? y : byMonth ? SHORT[d.date.getMonth()] : String(d.date.getDate())
    const last = buckets[buckets.length - 1]
    const { partial, ...t } = d.totals
    if ((byYear || byMonth) && last?.label === label) {
      for (const k of FLOWS) last[k] += t[k]
      last.partial ||= partial
    } else buckets.push({ label, short, ...t, partial })
  }
  return { points: n === 1 ? days[0].points : null, forecast: n === 1 ? days[0].forecast : null, buckets, totals }
}

export function breakdown(t: Totals) {
  const self = Math.max(t.generated - t.exported - t.batteryIn, 0)
  return {
    solarUsed: { self, battery: t.batteryIn, exported: t.exported },
    homeSupply: { solar: self, battery: t.batteryOut, grid: t.imported },
    selfSufficiency: t.consumed > 0 ? Math.min(1, (self + t.batteryOut) / t.consumed) : 0,
  }
}

type Rate = { buy: number; sell: number } | null // from rateOf (lib/tariff)
/** Estimated ₹ saved: self-used solar at the buy rate + exports at the feed-in rate. null with no tariff. */
export function savings(t: Totals, r?: Rate) {
  return r ? (t.generated - t.exported) * r.buy + t.exported * r.sell : null
}

/** Signed value of a series in a 5-min reading or a bucket: + flows into the home, − flows out (export, charge). */
export function flow(k: Series, v: Bucket | Totals): { in: number; out: number } {
  switch (k) {
    case 'solar': return { in: v.generated, out: 0 }
    case 'home': return { in: v.consumed, out: 0 }
    case 'grid': return { in: v.imported, out: v.exported }
    case 'battery': return { in: v.batteryOut, out: v.batteryIn }
  }
}

/** Nice y-ticks for the whole window, from every series (visible or not), so toggling never rescales. */
export function niceTicks(values: number[]): number[] {
  const lo = Math.min(0, ...values), hi = Math.max(1, ...values)
  const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw))
  const stepSize = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw)!
  const out: number[] = []
  for (let v = Math.floor(lo / stepSize) * stepSize; v <= Math.ceil(hi / stepSize) * stepSize + 1e-9; v += stepSize) out.push(+v.toFixed(6))
  return out
}
export const niceDomain = (values: number[]): [number, number] => { const t = niceTicks(values); return [t[0], t[t.length - 1]] }

// shortcut: a fixed demo split of home usage by appliance (labelled "AI estimate" in the UI); replace with smart-plug or
// disaggregation data once a source exists.
export const DEVICES = [
  { id: 'ac', label: 'Air Conditioners', share: 0.37 },
  { id: 'geyser', label: 'Geyser', share: 0.14 },
  { id: 'lights', label: 'Lights & Fans', share: 0.13 },
  { id: 'fridge', label: 'Refrigerator', share: 0.11 },
  { id: 'pump', label: 'Water Pump', share: 0.08 },
  { id: 'other', label: 'Everything Else', share: 0.17 },
] as const
export type DeviceId = (typeof DEVICES)[number]['id']

/** ₹ paid for grid electricity in the window (imports at the buy rate). null with no tariff. */
export function gridCost(t: Totals, r?: Rate) {
  return r ? t.imported * r.buy : null
}

/** Splits an amount across appliances by their demo share, in whole rupees that always add up to the rounded total (largest remainder). */
export const deviceSplit = (total: number) => {
  const parts = DEVICES.map((d) => ({ ...d, value: Math.floor(total * d.share) }))
  const left = Math.round(total) - parts.reduce((a, p) => a + p.value, 0)
  const byRemainder = [...parts].sort((a, b) => (total * b.share - b.value) - (total * a.share - a.value))
  byRemainder.slice(0, left).forEach((p) => p.value++)
  return parts
}
