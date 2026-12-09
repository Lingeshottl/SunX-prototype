import { expect, test } from 'vitest'
import { ago, daysInMonth, formatDate, rangeErrors, setPart } from './date'

test('daysInMonth handles leap years', () => {
  expect(daysInMonth(1988, 1)).toBe(29)
  expect(daysInMonth(1900, 1)).toBe(28)
  expect(daysInMonth(2000, 1)).toBe(29)
  expect(daysInMonth(2025, 3)).toBe(30)
})

test('setPart clamps the day instead of overflowing into the next month', () => {
  const d = new Date(1988, 0, 31)
  expect(formatDate(setPart(d, 'month', 1))).toBe('29-02-1988')
  expect(formatDate(setPart(new Date(1988, 1, 29), 'year', 1989))).toBe('28-02-1989')
  expect(formatDate(setPart(d, 'day', 5))).toBe('05-01-1988')
})

test('ago', () => {
  const now = 1_000_000_000_000
  expect(ago(now - 30_000, now)).toBe('Just now')
  expect(ago(now - 5 * 60_000, now)).toBe('5m ago')
  expect(ago(now - 2 * 3_600_000, now)).toBe('2h ago')
  expect(ago(now - 3 * 86_400_000, now)).toBe('3d ago')
})

test('rangeErrors', () => {
  const now = new Date(2026, 11, 8, 15)
  expect(rangeErrors(new Date(2026, 11, 1), new Date(2026, 11, 8, 9), now)).toEqual({ start: undefined, end: undefined })
  expect(rangeErrors(new Date(2026, 11, 5, 18), new Date(2026, 11, 5, 9), now).end).toBeUndefined() // same day is fine
  expect(rangeErrors(new Date(2026, 11, 5), new Date(2026, 11, 4), now).end).toMatch(/on or after/)
  expect(rangeErrors(new Date(2026, 11, 9), null, now).start).toMatch(/future/)
  expect(rangeErrors(null, new Date(2026, 11, 9), now).end).toMatch(/future/)
})
