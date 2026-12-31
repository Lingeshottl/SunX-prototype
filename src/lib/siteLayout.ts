/** Panel layout of a site: a grid like a spreadsheet, where each cell holds a panel or is empty. */
export type SitePanel = { flat?: boolean; serial?: string; string?: number } // flat: placed horizontally; string: the inverter input it's wired to, from 1
export type Grid = (SitePanel | null)[][] // rows, then columns; null = empty
export type Cell = { r: number; c: number }
export type Span = { r0: number; c0: number; r1: number; c1: number }
export type View = { x: number; y: number; z: number } // scroll in px, and zoom

export const MAX_SIDE = 100 // rows or columns
export const W = 52, H = 52 // a cell at zoom 1, px: square, so a panel fits either way
const LONG = 46, SHORT = 34 // a panel's sides
export const HEAD_W = 26, HEAD_H = 22 // the row numbers and column letters; these don't zoom
const MIN_ZOOM = 0.35, MAX_ZOOM = 2
const CLEAR = 116 // room to scroll the last rows out from under the minimap

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

export const newGrid = (rows = 14, cols = 16): Grid => Array.from({ length: rows }, () => Array<SitePanel | null>(cols).fill(null))
export const countPanels = (g: Grid) => g.reduce((n, row) => n + row.filter(Boolean).length, 0)
export const colName = (c: number): string => (c >= 26 ? colName(Math.floor(c / 26) - 1) : '') + String.fromCharCode(65 + (c % 26))

/** The selection with its corners in order, whichever way it was dragged. */
export const spanOf = (s: Span): Span => ({ r0: Math.min(s.r0, s.r1), c0: Math.min(s.c0, s.c1), r1: Math.max(s.r0, s.r1), c1: Math.max(s.c0, s.c1) })
const inside = (s: Span, r: number, c: number) => r >= s.r0 && r <= s.r1 && c >= s.c0 && c <= s.c1
export const setPanels = (g: Grid, s: Span, on: boolean): Grid => g.map((row, r) => row.map((v, c) => (inside(s, r, c) ? (on ? v ?? {} : null) : v)))
/** Turns the selected panels horizontal, or vertical if they all are horizontal already. */
export function turnPanels(g: Grid, s: Span): Grid {
  const flat = g.some((row, r) => row.some((v, c) => v && !v.flat && inside(s, r, c)))
  return g.map((row, r) => row.map((v, c) => (v && inside(s, r, c) ? { ...v, flat } : v)))
}
export const setSerial = (g: Grid, at: Cell, serial: string | undefined): Grid => g.map((row, r) => row.map((v, c) => (r === at.r && c === at.c ? { ...v, serial } : v)))
/** Puts the selected panels in a string, or in none. */
export const setString = (g: Grid, s: Span, string: number | undefined): Grid => g.map((row, r) => row.map((v, c) => (v && inside(s, r, c) ? { ...v, string } : v)))
/** The strings marked on the layout, in order. */
export const stringsOf = (g: Grid) => [...new Set(g.flat().flatMap((p) => p?.string ?? []))].sort((a, b) => a - b)
export const withoutString = (g: Grid) => g.flat().filter((p) => p && !p.string).length
/** The Panel Layout step in Solar Panel Details, hidden for now (user decision, 2026-12-31): the strings are counted instead. */
export const SHOW_LAYOUT: boolean = false
/** A layout saved earlier, while it can't be edited: kept as long as it fits the panels and strings now entered, without the serials since removed. */
export function fitLayout(g: Grid | undefined, count: number | undefined, parallel: number | undefined, serials: string[]): Grid | undefined {
  if (!g || countPanels(g) !== count) return undefined
  const marked = stringsOf(g).length
  if (marked && parallel && marked !== parallel) return undefined
  return g.map((row) => row.map((p) => p && { ...p, serial: p.serial && serials.includes(p.serial) ? p.serial : undefined }))
}
/** Said where the layout is opened from; nothing until a string is marked. */
export function stringsNote(g: Grid) {
  const n = stringsOf(g).length, left = withoutString(g)
  return n ? ` · ${n} ${n === 1 ? 'string' : 'strings'}${left ? `, ${left} not marked` : ''}` : ''
}
/** What a string is called, as on the inverter's own inputs. */
export const stringName = (n: number) => `PV${n}`
const FILLS = ['#1f4a8a', '#00806a', '#9340c0', '#6b6a12'] // a fifth string starts over; its number still tells it apart
/** A panel's colour, by its string. */
export const stringFill = (string = 1) => FILLS[(string - 1) % FILLS.length]!
export const serialsOf = (g: Grid) => g.flat().flatMap((p) => p?.serial ?? [])
/** Where a panel is drawn in its cell, at zoom 1. */
export const panelBox = (p: SitePanel) => { const w = p.flat ? LONG : SHORT, h = p.flat ? SHORT : LONG; return { x: (W - w) / 2, y: (H - h) / 2, w, h } }
export const allPanels = (g: Grid, s: Span) => g.every((row, r) => row.every((v, c) => v || !inside(s, r, c)))

/** Only the part with panels: empty rows and columns around them are cut, the gaps between them stay. */
export function cropToPanels(g: Grid): Grid {
  const rows = g.flatMap((row, r) => (row.some(Boolean) ? r : [])), cols = (g[0] ?? []).flatMap((_, c) => (g.some((row) => row[c]) ? c : []))
  return rows.length ? g.slice(rows[0], rows.at(-1)! + 1).map((row) => row.slice(cols[0], cols.at(-1)! + 1)) : []
}

// Like a spreadsheet: as many new ones as are selected, right after the selection.
const blanks = (have: number, want: number) => Math.min(want, MAX_SIDE - have)
export const addRows = (g: Grid, s: Span): Grid => [...g.slice(0, s.r1 + 1), ...newGrid(blanks(g.length, s.r1 - s.r0 + 1), g[0]!.length), ...g.slice(s.r1 + 1)]
export const addCols = (g: Grid, s: Span): Grid => g.map((row) => [...row.slice(0, s.c1 + 1), ...Array<null>(blanks(row.length, s.c1 - s.c0 + 1)).fill(null), ...row.slice(s.c1 + 1)])
export function deleteRows(g: Grid, s: Span): Grid {
  const left = g.filter((_, r) => r < s.r0 || r > s.r1)
  return left.length ? left : newGrid(1, g[0]!.length)
}
export const deleteCols = (g: Grid, s: Span): Grid => g.map((row) => { const left = row.filter((_, c) => c < s.c0 || c > s.c1); return left.length ? left : [null] })

/** The cell under a point of the canvas. -1 = the row numbers or column letters; null = past the last row or column. */
export function cellAt(px: number, py: number, v: View, g: Grid): Cell | null {
  const c = px < HEAD_W ? -1 : Math.floor((px - HEAD_W + v.x) / (W * v.z)), r = py < HEAD_H ? -1 : Math.floor((py - HEAD_H + v.y) / (H * v.z))
  return r < g.length && c < g[0]!.length ? { r, c } : null
}

/** Keeps the view on the grid. `w`, `h`: the canvas. */
export function clampView(v: View, g: Grid, w: number, h: number): View {
  const z = clamp(v.z, MIN_ZOOM, MAX_ZOOM), over = (cells: number, room: number, extra: number) => (cells > room ? cells + extra - room : 0)
  return { z, x: clamp(v.x, 0, over(g[0]!.length * W * z, w - HEAD_W, 24)), y: clamp(v.y, 0, Math.max(0, g.length * H * z + CLEAR - (h - HEAD_H))) }
}

/** Zooms around a point of the canvas, so what's under it stays there. */
export function zoomAt(v: View, z: number, px: number, py: number): View {
  const to = clamp(z, MIN_ZOOM, MAX_ZOOM), k = to / v.z
  return { z: to, x: (px - HEAD_W + v.x) * k - (px - HEAD_W), y: (py - HEAD_H + v.y) * k - (py - HEAD_H) }
}
