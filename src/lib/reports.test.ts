import { describe, expect, it } from 'vitest'
import { covers, nextRun, type Schedule } from './reports'

const base: Schedule = { id: 1, plants: ['arjun'], frequency: 'daily', weekday: 1, monthDay: 1, hour: 8, minute: 0, format: 'pdf', active: true }
const d = (y: number, m: number, day: number, h = 0) => new Date(y, m - 1, day, h)

describe('nextRun', () => {
  it('daily: today at 8 before 8 AM, tomorrow after', () => {
    expect(nextRun(base, d(2026, 12, 16, 7))).toEqual(d(2026, 12, 16, 8))
    expect(nextRun(base, d(2026, 12, 16, 9))).toEqual(d(2026, 12, 17, 8))
  })
  it('weekly: the next matching weekday; same weekday after 8 AM rolls a week', () => {
    const mon = { ...base, frequency: 'weekly' as const, weekday: 1 }
    expect(nextRun(mon, d(2026, 12, 16, 9))).toEqual(d(2026, 12, 21, 8)) // Wed → Mon
    expect(nextRun(mon, d(2026, 12, 21, 9))).toEqual(d(2026, 12, 28, 8)) // Mon after 8 → next Mon
  })
  it('uses the chosen hour', () => {
    expect(nextRun({ ...base, hour: 18, minute: 30 }, d(2026, 12, 16, 9))).toEqual(new Date(2026, 11, 16, 18, 30))
  })
  it('monthly: the 31st falls back to the last day of shorter months', () => {
    const m31 = { ...base, frequency: 'monthly' as const, monthDay: 31 }
    expect(nextRun(m31, d(2027, 2, 10))).toEqual(d(2027, 2, 28, 8))
    expect(nextRun(m31, d(2027, 3, 1))).toEqual(d(2027, 3, 31, 8))
    expect(nextRun(m31, d(2026, 12, 31, 9))).toEqual(d(2027, 1, 31, 8))
  })
  it('monthly: day 28 still runs in February', () => {
    const m28 = { ...base, frequency: 'monthly' as const, monthDay: 28 }
    expect(nextRun(m28, d(2027, 2, 10))).toEqual(d(2027, 2, 28, 8))
    expect(nextRun(m28, d(2027, 1, 29))).toEqual(d(2027, 2, 28, 8))
  })
})

describe('covers', () => {
  const run = d(2027, 3, 1, 8)
  it('daily covers yesterday', () => expect(covers(base, run)).toEqual({ start: d(2027, 2, 28), end: d(2027, 2, 28) }))
  it('weekly covers the 7 days before', () => expect(covers({ ...base, frequency: 'weekly' }, run)).toEqual({ start: d(2027, 2, 22), end: d(2027, 2, 28) }))
  it('monthly covers last calendar month', () => expect(covers({ ...base, frequency: 'monthly' }, run)).toEqual({ start: d(2027, 2, 1), end: d(2027, 2, 28) }))
})
