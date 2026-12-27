// Solar Panels page: what each panel makes, and how much of the day's energy dust and shade took.
import { panelWorks, solarsOf } from './onboarding'
import type { Plant } from './plant'
import { colName, countPanels, cropToPanels, type Grid } from './siteLayout'

export type PanelStatus = 'Normal Output' | 'Low Output' | 'Not Working' | 'Not Producing' // Not Producing: night, or the inverter is off
export type PanelReading = { name: string; flat: boolean; serial?: string; watts: number; todayKwh: number; status: PanelStatus }
export type PanelGrid = (PanelReading | null)[][]

/** What the panels should have made and did, in kW every half hour from 6 AM; `made` stops at the last reading. */
export type PanelDay = { expected: number[]; made: number[]; expectedKwh: number; belowPct: number }
export type Dust = { pct: number; trend: number[]; events: { daysAgo: number; label: string }[] }
export type Shade = { pct: number; from: number; to: number; panels: string[] } | null
export type PanelSet = { grid: PanelGrid; arranged: boolean; day: PanelDay; dust: Dust; shade: Shade }

/** Dust loss above this is worth a cleaning. */
export const DUST_LIMIT = 5
export const DAY_START = 6, DAY_END = 18
export const hourLabel = (h: number) => { const m = h % 1 ? ':30' : '', n = Math.floor(h); return `${n % 12 || 12}${m} ${n < 12 ? 'AM' : 'PM'}` }

const X = {}, F = { flat: true }, _ = null
const DEMO_GRID: Grid = [[X, X, F, _, X], [X, F, _, F, X], [_, X, X, _, _]]
/** No saved layout: the panels in order, five to a row. */
const inOrder = (n: number): Grid => Array.from({ length: Math.ceil(n / 5) }, (_r, r) => Array.from({ length: 5 }, (_c, c) => (r * 5 + c < n ? {} : null)))

// shortcut: everything below is made up to add up to the plant's own figures. Per-panel watts need a microinverter or optimiser on
// every panel, and dust and shade need weeks of hourly output against local sunlight; read them from the API once it has them.
const DUST: Dust = { pct: 7, events: [{ daysAgo: 25, label: 'Cleaned' }, { daysAgo: 13, label: 'Rain' }],
  trend: [6.5, 7, 7.4, 7.8, 1, 1.3, 1.8, 2.2, 2.6, 3, 3.5, 3.9, 4.4, 4.8, 5.3, 5.7, 2, 2.4, 2.8, 3.2, 3.6, 3.9, 4.3, 4.7, 5.1, 5.5, 5.9, 6.3, 6.6, 7] }
const SHADED = 2, FROM = 10, TO = 13, READ_AT = 12.5 // the demo's day so far ends at 12:30 PM, which fits its power and energy

export function demoPanelSet({ layout, serials, count, powerKw, todayKwh, night }: { layout?: Grid; serials?: (n: number) => string | undefined; count: number | null; powerKw: number; todayKwh: number; night: boolean }): PanelSet {
  const arranged = count === null || !!layout && countPanels(layout) > 0
  let k = -1
  const cells = layout && countPanels(layout) ? cropToPanels(layout) : (count === null ? DEMO_GRID : inOrder(count)).map((row) => row.map((p) => p && { ...p, serial: serials?.(++k) }))
  const all = cells.flat().filter((p) => p !== null), n = all.length
  const broken = all.map((p) => !!p.serial && panelWorks(p.serial) === false), works = broken.flatMap((b, i) => (b ? [] : i))
  const shaded = new Set(works.length >= 4 ? works.slice(-SHADED) : [])

  const shadePct = shaded.size ? Math.max(1, Math.round((shaded.size * 25) / n)) : 0, brokenPct = n ? Math.round(((n - works.length) / n) * 100) : 0
  const share = (low: number) => { const w = all.map((_p, i) => (broken[i] ? 0 : shaded.has(i) ? low : 1)), sum = w.reduce((a, b) => a + b, 0); return w.map((v) => (sum ? v / sum : 0)) }
  const now = share(0.65), today = share(0.73)
  let i = -1
  const grid: PanelGrid = cells.map((row) => row.map((p) => {
    if (!p) return null
    i++
    return { name: `Panel ${i + 1}`, flat: !!p.flat, serial: p.serial, watts: Math.round(now[i]! * powerKw * 1000), todayKwh: Math.round(today[i]! * todayKwh * 10) / 10,
      status: broken[i] ? 'Not Working' : !powerKw ? 'Not Producing' : shaded.has(i) ? 'Low Output' : 'Normal Output' }
  }))

  const belowPct = Math.min(100, DUST.pct + shadePct + brokenPct), kept = 1 - belowPct / 100, expectedKwh = kept ? todayKwh / kept : 0
  const readAt = night ? DAY_END : READ_AT, turn = (h: number) => (Math.PI * (h - DAY_START)) / (DAY_END - DAY_START)
  const peak = expectedKwh / (((DAY_END - DAY_START) / Math.PI) * (1 - Math.cos(turn(readAt)))) // so the curve adds up to expectedKwh by now
  const hours = Array.from({ length: (DAY_END - DAY_START) * 2 + 1 }, (_h, k) => DAY_START + k / 2)
  const expected = hours.map((h) => Math.max(0, peak * Math.sin(turn(h)))), shadeKw = ((shadePct / 100) * expectedKwh) / (Math.min(TO, readAt) - FROM)
  const made = hours.filter((h) => h <= readAt).map((h, k) => Math.max(0, expected[k]! * (1 - (DUST.pct + brokenPct) / 100) - (h >= FROM && h < TO ? shadeKw : 0)))

  return { grid, arranged, day: { expected, made, expectedKwh, belowPct }, dust: DUST,
    shade: shaded.size ? { pct: shadePct, from: FROM, to: TO, panels: [...shaded].map((k) => `Panel ${k + 1}`) } : null }
}

/** Part of the roof: a row (r), a column (c), the one panel where they meet, or all of it. */
export type Spot = { r?: number; c?: number }
export const panelsIn = (grid: PanelGrid, { r, c }: Spot) => grid.flatMap((row, i) => row.filter((p, k) => p !== null && (r ?? i) === i && (c ?? k) === k)).filter((p) => p !== null)
/** The picked panels, by name, after tapping some: a panel, or a whole row or column. They're added, or taken out if all of them were already in. */
export const togglePicked = (picked: string[], tapped: string[]) => (tapped.every((x) => picked.includes(x)) ? picked.filter((x) => !tapped.includes(x)) : [...new Set([...picked, ...tapped])])
/** What to call the picked panels: the one panel's name, the row or column they fill, or how many. */
export function pickedTitle(grid: PanelGrid, picked: string[]) {
  if (picked.length === 1) return picked[0]!
  const fills = (s: Spot) => { const line = panelsIn(grid, s); return line.length === picked.length && line.every((p) => picked.includes(p.name)) }
  const r = grid.findIndex((_row, i) => fills({ r: i })), c = grid[0]!.findIndex((_col, i) => fills({ c: i }))
  return r >= 0 ? `Row ${r + 1}` : c >= 0 ? `Column ${colName(c)}` : `${picked.length} Panels`
}
/** Sending power, even if less than it should. */
export const isActive = (p: PanelReading) => p.status === 'Normal Output' || p.status === 'Low Output'

/** The plant with one panel's serial number set, or removed. It goes on the saved layout if there is one. `n`: the panel's place, row by row. */
export function setPanelSerial(p: Plant, entry: number, n: number, serial: string | undefined): Plant {
  const sols = solarsOf(p), sol = sols[entry], key = `${entry}:${n}`, onLayout = !!sol?.layout && countPanels(sol.layout) > 0
  let i = -1
  const was = onLayout ? sol.layout!.flat().filter((x) => x !== null)[n]?.serial : p.panelSerials?.[key]
  const layout = onLayout ? sol.layout!.map((row) => row.map((x) => (x && ++i === n ? { ...x, serial } : x))) : sol?.layout
  return { ...p, panelSerials: onLayout ? p.panelSerials : { ...p.panelSerials, [key]: serial },
    ...(sol && { solar: undefined, solars: sols.map((x, k) => (k === entry ? { ...x, layout, serials: [...new Set([...x.serials.filter((y) => y !== was), ...(serial ? [serial] : [])])] } : x)) }) }
}
