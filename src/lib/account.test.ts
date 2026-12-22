import { describe, expect, it } from 'vitest'
import { graceDaysLeft } from './account'

describe('graceDaysLeft', () => {
  const at = Date.UTC(2026, 11, 1)
  it('counts whole days up', () => {
    expect(graceDaysLeft(at, at)).toBe(15)
    expect(graceDaysLeft(at, at + 1)).toBe(15)
    expect(graceDaysLeft(at, at + 14.5 * 86_400_000)).toBe(1)
  })
  it('is 0 once 15 days have passed', () => {
    expect(graceDaysLeft(at, at + 15 * 86_400_000)).toBe(0)
    expect(graceDaysLeft(at, at + 40 * 86_400_000)).toBe(0)
  })
})
