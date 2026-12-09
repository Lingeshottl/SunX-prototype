import { expect, test } from 'vitest'
import { skyAt } from './daylight'

test('midday is the Figma day sky with the sun up', () => {
  const s = skyAt(12)
  expect(s.sky).toEqual([0.5379220843315125, 0.7343665361404419, 0.9588727355003357])
  expect(s.night).toBe(0)
  expect(s.sun).not.toBeNull()
  expect(s.moon).toBeNull()
})

test('8:30am puts the sun where Figma draws it', () => {
  const sun = skyAt(8.5).sun!
  expect(sun.x).toBeCloseTo(26.5, 0)
  expect(sun.y).toBeCloseTo(112, 0)
})

test('midnight is full night with the moon up, and 24 wraps to 0', () => {
  const s = skyAt(0)
  expect(s.night).toBe(1)
  expect(s.sun).toBeNull()
  expect(s.moon).not.toBeNull()
  expect(skyAt(24)).toEqual(s)
})

test('dusk sits between day and night', () => {
  const n = skyAt(19).night
  expect(n).toBeGreaterThan(0)
  expect(n).toBeLessThan(1)
})
