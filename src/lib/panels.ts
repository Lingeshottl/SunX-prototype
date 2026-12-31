// Solar Panels page: what each panel makes, and how much of the day's energy dust and shade took.
import { panelWorks, solarsOf } from './onboarding'
import type { Plant } from './plant'
import { colName, countPanels, cropToPanels, stringName, stringsOf, type Grid } from './siteLayout'

export type PanelStatus = 'Normal Output' | 'Low Output' | 'Not Working' | 'Not Producing' // Not Producing: night, or the inverter is off
export type PanelReading = { name: string; flat: boolean; serial?: string; string?: number; watts: number; todayKwh: number; status: PanelStatus }
export type PanelGrid = (PanelReading | null)[][]

/** What the panels should have made and did, in kW every half hour from 6 AM; `made` stops at the last reading. */
export type PanelDay = { expected: number[]; made: number[]; expectedKwh: number; belowPct: number }
export type Dust = { pct: number; trend: number[]; events: { daysAgo: number; label: string }[] }
/** `hours`: the share of output shade takes in each hour from 6 AM, on most clear days, in %. */
export type Shade = { pct: number; from: number; to: number; panels: string[]; hours: number[] } | null
/** Panels wired one after another into one inverter input: the smallest part of the roof an inverter measures by itself. */
export type PanelString = { no: number; name: string; panels: string[]; watts: number; todayKwh: number; avgKwh: number; volts: number; amps: number; status: PanelStatus; day: PanelDay; shade: Shade }
/** `avgKwh`: what a day gives on average, over the last 30 days. `mapped`: we know which panels are in which string, so the roof can show it. Without that the strings only have their readings. */
export type PanelSet = { strings: PanelString[]; mapped: boolean; grid: PanelGrid; arranged: boolean; avgKwh: number; day: PanelDay; dust: Dust; shade: Shade }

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
const AVG = 1.7 // an average full day against the demo's day so far: about 4.5 kWh for each kWp
const SHADE_AT: Record<number, number> = { 10: 0.5, 11: 1.5, 12: 1 } // how strong each shaded hour is against their average
const SHADED = 2, FROM = 10, TO = 13, READ_AT = 12.5 // the demo's day so far ends at 12:30 PM, which fits its power and energy

export function demoPanelSet({ layout, serials, count, parallel, powerKw, todayKwh, night }: { layout?: Grid; parallel?: number; serials?: (n: number) => string | undefined; count: number | null; powerKw: number; todayKwh: number; night: boolean }): PanelSet {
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
    return { name: `Panel ${i + 1}`, flat: !!p.flat, serial: p.serial, string: p.string, watts: Math.round(now[i]! * powerKw * 1000), todayKwh: Math.round(today[i]! * todayKwh * 10) / 10,
      status: broken[i] ? 'Not Working' : !powerKw ? 'Not Producing' : shaded.has(i) ? 'Low Output' : 'Normal Output' }
  }))

  const belowPct = Math.min(100, DUST.pct + shadePct + brokenPct), kept = 1 - belowPct / 100, expectedKwh = kept ? todayKwh / kept : 0, readAt = night ? DAY_END : READ_AT
  /** The day and shade of some of the panels: all of them, or a string's. */
  const partOf = (ks: number[]): Pick<PanelString, 'day' | 'shade'> => {
    const inShade = ks.filter((k) => shaded.has(k)), shade = inShade.length ? Math.max(1, Math.round((inShade.length * 25) / ks.length)) : 0
    const day = dayOf(n ? (expectedKwh * ks.length) / n : 0, shade, Math.round((ks.filter((k) => broken[k]).length / ks.length) * 100) || 0, readAt)
    const hours = Array.from({ length: DAY_END - DAY_START }, (_h, k) => { const could = day.expected[k * 2 + 1]!; return could ? Math.round((shadeKw(day.expectedKwh, shade, readAt, DAY_START + k) / could) * 100) : 0 })
    return { day, shade: inShade.length ? { pct: shade, from: FROM, to: TO, panels: inShade.map((k) => `Panel ${k + 1}`), hours } : null }
  }

  const marked = stringsOf(cells).length > 0
  return { strings: demoStrings(grid, marked, parallel).map((g) => ({ ...g, ...partOf(g.panels.map((x) => all.findIndex((_p, k) => x === `Panel ${k + 1}`))) })), mapped: marked || count === null, grid, arranged, avgKwh: todayKwh * AVG, dust: DUST, ...partOf(all.map((_p, k) => k)) }
}

/** What shade takes at this time, adding up to its share of the energy so far. */
const shadeKw = (expectedKwh: number, shadePct: number, readAt: number, h: number) => (((shadePct / 100) * expectedKwh) / (Math.min(TO, readAt) - FROM)) * (SHADE_AT[Math.floor(h)] ?? 0)

/** The curves for this much expected energy so far, less what dust, shade and panels that don't work took. */
function dayOf(expectedKwh: number, shadePct: number, brokenPct: number, readAt: number): PanelDay {
  const turn = (h: number) => (Math.PI * (h - DAY_START)) / (DAY_END - DAY_START)
  const peak = expectedKwh / (((DAY_END - DAY_START) / Math.PI) * (1 - Math.cos(turn(readAt)))) // so the curve adds up to expectedKwh by now
  const hours = Array.from({ length: (DAY_END - DAY_START) * 2 + 1 }, (_h, k) => DAY_START + k / 2)
  const expected = hours.map((h) => Math.max(0, peak * Math.sin(turn(h))))
  const made = hours.filter((h) => h <= readAt).map((h, k) => Math.max(0, expected[k]! * (1 - (DUST.pct + brokenPct) / 100) - shadeKw(expectedKwh, shadePct, readAt, h)))
  return { expected, made, expectedKwh, belowPct: Math.min(100, DUST.pct + shadePct + brokenPct) }
}

/** A string this far below the best one, panel for panel, is low (KPI SOL-006 alerts at 10%). */
const LOW_STRING = 0.9
const PANEL_VOLTS = 41.5 // a 540 Wp panel at work
/** The strings marked in Add Plant; else the panels split in order into as many strings as were entered, or into strings of up to 12, two at least from 8 panels up. */
// shortcut: a string's readings are its panels' made-up ones, so panels left unmarked are in none; use the inverter's own once the API sends them.
function demoStrings(grid: PanelGrid, marked: boolean, parallel?: number): Omit<PanelString, 'day' | 'shade'>[] {
  const all = panelsIn(grid, {}), n = parallel ? Math.min(parallel, all.length) : Math.max(all.length >= 8 ? 2 : 1, Math.ceil(all.length / 12))
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
  const parts = marked ? stringsOf(grid).map((no) => ({ no, ps: all.filter((p) => p.string === no) }))
    : Array.from({ length: all.length ? n : 0 }, (_s, i) => ({ no: i + 1, ps: all.slice(Math.ceil((i * all.length) / n), Math.ceil(((i + 1) * all.length) / n)) }))
  const each = parts.map(({ ps }) => sum(ps.map((p) => p.watts)) / ps.length), best = Math.max(...each)
  return parts.map(({ no, ps }, i) => {
    const watts = sum(ps.map((p) => p.watts)), todayKwh = sum(ps.map((p) => p.todayKwh)), volts = watts ? Math.round(ps.length * PANEL_VOLTS) : 0
    return { no, name: stringName(no), panels: ps.map((p) => p.name), watts, todayKwh, avgKwh: todayKwh * AVG, volts, amps: volts ? watts / volts : 0,
      status: !best ? 'Not Producing' : !watts ? 'Not Working' : each[i]! < best * LOW_STRING ? 'Low Output' : 'Normal Output' }
  })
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
