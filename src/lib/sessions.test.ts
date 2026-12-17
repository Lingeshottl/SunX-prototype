import { expect, test } from 'vitest'
import { demoSessions, fullSessions, lastActiveLabel, leastRecent, signedInLabel, sortSessions, DEVICE_LIMIT } from './sessions'

const NOW = new Date(2026, 11, 17, 14, 0)
const at = (lastActive: Date | null) => ({ ...demoSessions(NOW)[1], lastActive })

test('last active reads as now, minutes, hours, then a date', () => {
  expect(lastActiveLabel(at(null), NOW)).toBe('Active Now')
  expect(lastActiveLabel(at(new Date(2026, 11, 17, 13, 55)), NOW)).toBe('5 min ago')
  expect(lastActiveLabel(at(new Date(2026, 11, 17, 12, 0)), NOW)).toBe('2 h ago')
  expect(lastActiveLabel(at(new Date(2026, 11, 2, 15, 49)), NOW)).toBe('2 Dec')
  expect(lastActiveLabel(at(new Date(2025, 10, 2, 15, 49)), NOW)).toBe('2 Nov 2025')
})

test('this phone sorts first, then the most recently active', () => {
  const sorted = sortSessions([...demoSessions(NOW)].reverse())
  expect(sorted.map((s) => s.name)).toEqual(['Pixel 8', 'iPad Air'])
})

test('the limit demo is full, has no current device, and preselects the stalest one', () => {
  const full = fullSessions(NOW)
  expect(full).toHaveLength(DEVICE_LIMIT)
  expect(full.some((s) => s.current)).toBe(false)
  expect(leastRecent(full)?.name).toBe('Galaxy S23')
  expect(leastRecent(demoSessions(NOW))?.name).toBe('iPad Air') // never this phone
})

test('signed-in time', () => {
  expect(signedInLabel(new Date(2026, 11, 2, 15, 49))).toBe('3:49 PM, 2 Dec 2026')
})
