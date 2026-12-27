import { expect, test } from 'vitest'
import { recentCuts } from './devices'
import { periodRange } from './energy'
import { cutBars, dayCuts } from './powerCuts'

const NOW = new Date(2026, 11, 10, 15, 0) // Thu 10 Dec 2026, 3pm
const bars = (p: Parameters<typeof cutBars>[0], anchor = NOW) => cutBars(p, periodRange(p, anchor, NOW), NOW)
const total = (b: ReturnType<typeof bars>) => b.reduce((s, x) => s + x.min, 0)

test('recent days show the same cuts as the Battery page', () => {
  expect(dayCuts(new Date(2026, 11, 9), NOW)).toEqual([recentCuts(NOW)[1]]) // yesterday, 6:05 – 7:50 PM
  expect(bars('day', new Date(2026, 11, 9))[0].min).toBe(105)
})

test('nothing in the future: later days keep an empty slot, and a cut later today is not listed yet', () => {
  expect(bars('week').map((b) => b.future)).toEqual([false, false, false, false, true, true, true])
  expect(bars('month')).toHaveLength(31)
  expect(bars('month').filter((b) => b.future).every((b) => b.cuts.length === 0)).toBe(true)
  expect(dayCuts(NOW, new Date(2026, 11, 10, 5, 50))).toEqual([])
})

test('a year adds up to its months, and lifetime to its years', () => {
  const year = bars('year', new Date(2025, 5, 1))
  expect(year).toHaveLength(12)
  expect(total(bars('month', new Date(2025, 5, 1)))).toBe(year[5].min)
  const life = bars('lifetime')
  expect(life.map((b) => b.short)).toEqual(['2024', '2025', '2026'])
  expect(life[1].min).toBe(total(year))
  expect(life[2].min).toBe(total(bars('year')))
})

test('cuts in a day are in order, never overlap and never pass midnight', () => {
  for (const b of bars('month', new Date(2026, 9, 1))) b.cuts.forEach((c, i) => {
    expect(c.end!.getDate()).toBe(c.start.getDate())
    if (i) expect(c.start.getTime()).toBeGreaterThan(b.cuts[i - 1].end!.getTime())
  })
})
