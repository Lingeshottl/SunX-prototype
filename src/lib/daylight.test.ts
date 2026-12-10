import { expect, test } from 'vitest'
import { skyAt } from './daylight'

test('midday is the Figma day sky with the sun up', () => {
  const s = skyAt(12)
  expect(s.sky).toEqual([0.5379220843315125, 0.7343665361404419, 0.9588727355003357])
  expect(s.night).toBe(0)
  expect(s.sun).not.toBeNull()
  expect(s.moon).toBeNull()
})

test('a sun or moon is always on screen and clearly visible', () => {
  for (let h = 0; h < 24; h += 0.25) {
    const { sun, moon } = skyAt(h)
    const shown = [sun, moon].filter((b) => b && b.opacity > 0.3 && b.x > 0 && b.x < 412)
    expect(shown.length, `at ${h}h`).toBeGreaterThan(0)
  }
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

test('the sun is white at noon and cools (never warms) through the evening', () => {
  expect(skyAt(12).sunColor).toEqual([1, 1, 1])
  expect(skyAt(15.5).sunColor).toEqual([1, 1, 1])
  const [r4, , b4] = skyAt(16.5).sunColor, [r6, , b6] = skyAt(18).sunColor
  expect(r4).toBeLessThan(1)
  expect(r6).toBeLessThan(r4)
  expect(b4).toBe(1); expect(b6).toBe(1)
})

test('the sun glow dims from midday into the evening', () => {
  expect(skyAt(12).sunGlow).toBe(1)
  expect(skyAt(17.5).sunGlow).toBeLessThan(skyAt(16.5).sunGlow)
  expect(skyAt(16.5).sunGlow).toBeLessThan(1)
})
