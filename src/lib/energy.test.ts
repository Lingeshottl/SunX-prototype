import { expect, test } from 'vitest'
import { breakdown, dayReadings, dayTotals, deviceSplit, energyFor, flow, niceDomain, periodRange, savings, step } from './energy'

const TODAY = new Date(2026, 11, 7, 15, 0) // Mon 7 Dec 2026, 3pm
const gapDay = new Date(2026, 11, 5) // seed 20261205 % 3 === 0 → 12:00–12:30 missing
const fullDay = new Date(2026, 11, 4)

test('totals sum the 5-minute readings', () => {
  const { points } = dayReadings(fullDay, true, TODAY)
  const t = dayTotals(points, false)
  const solar = points.reduce((s, p) => s + (p.solar ?? 0), 0) * 5 / 60
  expect(t.generated).toBeCloseTo(solar, 6)
  expect(t.generated).toBeGreaterThan(0)
  expect(t.consumed).toBeGreaterThan(0)
})

test('a dropout leaves nulls (never zeros) and marks the totals partial', () => {
  const { points, partial } = dayReadings(gapDay, true, TODAY)
  expect(partial).toBe(true)
  expect(points.slice(144, 150).every((p) => p.solar === null)).toBe(true)
  expect(points[143].solar).not.toBeNull()
  expect(dayReadings(fullDay, true, TODAY).partial).toBe(false)
})

test('a plant without a battery has no battery energy at all', () => {
  const t = energyFor(periodRange('day', fullDay, TODAY), false, TODAY).totals
  expect(t.batteryIn).toBe(0)
  expect(t.batteryOut).toBe(0)
  expect(dayReadings(fullDay, false, TODAY).points.every((p) => p.battery === null)).toBe(true)
})

test('lifetime runs from install to today, one bar per year, and adds up to the years inside it', () => {
  const life = energyFor(periodRange('lifetime', TODAY, TODAY), true, TODAY)
  expect(life.buckets.map((b) => b.short)).toEqual(['2024', '2025', '2026'])
  const y2025 = energyFor(periodRange('year', new Date(2025, 0, 1), TODAY), true, TODAY).totals
  expect(life.buckets[1].generated).toBeCloseTo(y2025.generated, 6)
})

test('stepping never lands in the future, and ranges stop at today', () => {
  expect(step('day', TODAY, 1, TODAY)).toBeNull()
  expect(step('week', TODAY, 1, TODAY)).toBeNull()
  expect(step('month', TODAY, -1, TODAY)).toEqual(new Date(2026, 10, 1))
  expect(periodRange('month', TODAY, TODAY).end).toEqual(new Date(2026, 11, 7))
  expect(periodRange('week', TODAY, TODAY).label).toBe('7 – 13 Dec 2026')
})

test('breakdown shares add up and savings need a tariff', () => {
  const t = energyFor(periodRange('week', fullDay, TODAY), true, TODAY).totals
  const b = breakdown(t)
  expect(b.solarUsed.self + b.solarUsed.battery + b.solarUsed.exported).toBeCloseTo(t.generated, 6)
  expect(b.selfSufficiency).toBeGreaterThan(0)
  expect(b.selfSufficiency).toBeLessThanOrEqual(1)
  expect(savings(t)).toBeNull()
  expect(savings(t, { buy: 7.5, sell: 3.82 })).toBeGreaterThan(0)
})

test('bucket flows add up to the period totals, and the domain covers every series', () => {
  const { buckets, totals } = energyFor(periodRange('month', new Date(2026, 10, 15), TODAY), true, TODAY)
  for (const k of ['imported', 'exported', 'batteryIn', 'batteryOut'] as const)
    expect(buckets.reduce((s, b) => s + b[k], 0)).toBeCloseTo(totals[k], 6)
  expect(flow('grid', totals)).toEqual({ in: totals.imported, out: totals.exported })
  const vals = buckets.flatMap((b) => [b.generated, b.consumed, -b.exported, -b.batteryIn])
  const [lo, hi] = niceDomain(vals)
  expect(lo).toBeLessThanOrEqual(Math.min(...vals))
  expect(hi).toBeGreaterThanOrEqual(Math.max(...vals))
})

test('today predicts the rest of the day from the last reading; past days have no forecast', () => {
  const { points, forecast } = dayReadings(TODAY, true, TODAY)
  const now = 15 * 12 // 3pm
  expect(forecast![now - 1].solar).toBeNull()
  expect(forecast![now]).toEqual(points[now]) // joins the measured line
  expect(forecast!.slice(now + 1).every((p) => p.solar !== null)).toBe(true)
  expect(points.slice(now + 1).every((p) => p.solar === null)).toBe(true)
  expect(dayReadings(fullDay, true, TODAY).forecast).toBeNull()
})

test('deviceSplit gives whole rupees that add up to the shown total', () => {
  for (const total of [0, 0.4, 12.6, 210.4, 99999.5]) {
    const values = deviceSplit(total).map((p) => p.value)
    expect(values.every((v) => Number.isInteger(v) && v >= 0)).toBe(true)
    expect(values.reduce((a, v) => a + v, 0)).toBe(Math.round(total))
  }
})
