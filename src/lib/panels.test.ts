import { expect, test } from 'vitest'
import { demoPanelSet, hourLabel, isActive, panelsIn, pickedTitle, setPanelSerial, togglePicked } from './panels'
import type { Grid } from './siteLayout'
import type { Plant, SolarInfo } from './plant'
import { demoDevices } from './devices'

const base = { count: null, powerKw: 3.2, todayKwh: 14.2, night: false }
const flat = (s: ReturnType<typeof demoPanelSet>) => s.grid.flat().filter((p) => p !== null)
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)

test("the panels add up to the plant's own power and energy", () => {
  const all = flat(demoPanelSet(base))
  expect(all).toHaveLength(10)
  expect(Math.abs(sum(all.map((p) => p.watts)) - 3200)).toBeLessThanOrEqual(5)
  expect(Math.abs(sum(all.map((p) => p.todayKwh)) - 14.2)).toBeLessThanOrEqual(0.5) // each is rounded to 0.1
})

test('dust and shade add up to the gap, and the curves to the energy', () => {
  const { day, dust, shade } = demoPanelSet(base)
  expect(day.belowPct).toBe(12)
  expect(dust.pct + shade!.pct).toBe(12)
  expect(dust.trend).toHaveLength(30)
  expect(dust.trend.at(-1)).toBe(dust.pct)
  expect(day.expectedKwh).toBeCloseTo(16.1, 1)
  expect(Math.abs(sum(day.made) / 2 - 14.2)).toBeLessThan(1.5) // half-hour steps, so roughly
  expect(day.made.at(-1)).toBeCloseTo(3.2, 0)
})

test('each event sits on the day its loss dropped', () => {
  const { trend, events } = demoPanelSet(base).dust
  for (const e of events) { const i = trend.length - 1 - e.daysAgo; expect(trend[i]!).toBeLessThan(trend[i - 1]!) }
})

test('a saved layout is kept, and a panel marked not working makes nothing', () => {
  const layout: Grid = [[null, null, null], [null, { serial: 'LMP1234567890120' }, { flat: true }], [null, {}, {}], [null, {}, {}]]
  const set = demoPanelSet({ ...base, layout, count: 6 }), all = flat(set)
  expect(set).toMatchObject({ arranged: true })
  expect([set.grid.length, set.grid[0]!.length]).toEqual([3, 2]) // empty edges cut
  expect(all[1]!.flat).toBe(true)
  expect(all[0]).toMatchObject({ status: 'Not Working', watts: 0, todayKwh: 0 })
})

test('without a layout the panels are shown in order; very small sets have no shade', () => {
  const set = demoPanelSet({ ...base, count: 7 })
  expect(set.arranged).toBe(false)
  expect(set.grid.map((r) => r.filter(Boolean).length)).toEqual([5, 2])
  expect(demoPanelSet({ ...base, count: 2 })).toMatchObject({ shade: null, day: { belowPct: 7 } })
  expect(flat(demoPanelSet({ ...base, count: 0 }))).toEqual([])
})

test('at night nothing is produced and the whole day is drawn', () => {
  const set = demoPanelSet({ ...base, powerKw: 0, night: true })
  expect(flat(set).every((p) => p.watts === 0 && p.status === 'Not Producing')).toBe(true)
  expect(set.day.made).toHaveLength(set.day.expected.length)
  expect(flat(set).some(isActive)).toBe(false)
})

test('a row, a column or one panel can be picked', () => {
  const { grid } = demoPanelSet(base), names = (pick: { r?: number; c?: number }) => panelsIn(grid, pick).map((p) => p.name)
  expect(names({ r: 0 })).toEqual(['Panel 1', 'Panel 2', 'Panel 3', 'Panel 4'])
  expect(names({ c: 0 })).toEqual(['Panel 1', 'Panel 5'])
  expect(names({ r: 1, c: 1 })).toEqual(['Panel 6'])
  expect(names({ r: 1, c: 2 })).toEqual([]) // an empty spot
  expect(grid.some((row) => row.some((p) => p?.flat) && row.some((p) => p && !p.flat))).toBe(true) // the demo mixes both ways round in a row
})

test('several panels can be picked, one at a time or a line at once', () => {
  const { grid } = demoPanelSet(base), row1 = ['Panel 1', 'Panel 2', 'Panel 3', 'Panel 4']
  expect(togglePicked(['Panel 1'], ['Panel 7'])).toEqual(['Panel 1', 'Panel 7'])
  expect(togglePicked(['Panel 1', 'Panel 7'], ['Panel 1'])).toEqual(['Panel 7'])
  expect(togglePicked(['Panel 2', 'Panel 7'], row1)).toEqual(['Panel 2', 'Panel 7', 'Panel 1', 'Panel 3', 'Panel 4']) // the rest of the row joins
  expect(togglePicked([...row1, 'Panel 7'], row1)).toEqual(['Panel 7'])
  expect([['Panel 3'], row1, ['Panel 5', 'Panel 1'], ['Panel 1', 'Panel 7']].map((p) => pickedTitle(grid, p))).toEqual(['Panel 3', 'Row 1', 'Column A', '2 Panels'])
})

test('hours read as on a clock', () => {
  expect([hourLabel(6), hourLabel(12), hourLabel(12.5), hourLabel(18)]).toEqual(['6 AM', '12 PM', '12:30 PM', '6 PM'])
})

test("a panel's serial number is saved, replaced and removed", () => {
  const plant = { model: '', inverter: 'X', datalogger: '', ssid: '' } as Plant, at = new Date(2026, 11, 27, 12)
  const serialsOn = (p: Plant) => { const d = demoDevices(p, 'normal', at).list.find((x) => x.kind === 'panels')!; return d.kind === 'panels' ? panelsIn(d.panels.grid, {}).map((x) => x.serial) : [] }
  const saved = setPanelSerial(plant, 0, 9, 'LMP1') // no solar details: the demo set
  expect([serialsOn(plant)[9], serialsOn(saved)[9], serialsOn(saved)[0]]).toEqual([undefined, 'LMP1', undefined])
  expect(serialsOn(setPanelSerial(saved, 0, 9, undefined))[9]).toBeUndefined()

  const sol: SolarInfo = { count: 2, capacityKwp: 1, serials: ['LMP5'], images: [], layout: [[null, {}], [{ flat: true }, null]] }
  const drawn = setPanelSerial(setPanelSerial({ ...plant, solars: [sol] }, 0, 1, 'LMP2'), 0, 1, 'LMP3')
  expect(drawn.solars![0]).toMatchObject({ serials: ['LMP5', 'LMP3'], layout: [[null, {}], [{ flat: true, serial: 'LMP3' }, null]] })
})
