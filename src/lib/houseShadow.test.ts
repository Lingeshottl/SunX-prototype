import { expect, test } from 'vitest'
import { houseShadow, roofLight } from './houseShadow'

const span = (hour: number) => { const xs = houseShadow(hour).flat().map(([x]) => x); return [Math.min(...xs), Math.max(...xs)] }
const LEFT = 80, RIGHT = 1011 // the house's own base

test('the shadow falls away from the sun and is shortest at midday', () => {
  const [morningL, morningR] = span(8), [noonL, noonR] = span(12.25), [eveningL, eveningR] = span(16.5)
  expect(morningR - RIGHT).toBeGreaterThan(200)
  expect(morningL).toBeGreaterThan(LEFT - 60)
  expect(LEFT - eveningL).toBeGreaterThan(200)
  expect(eveningR).toBeLessThan(RIGHT + 60)
  expect(noonR - noonL).toBeLessThan(Math.min(morningR - morningL, eveningR - eveningL))
})

test('the roof light is neutral at noon, warm before sunset, blue at night, and never jumps', () => {
  expect(roofLight(12)).toEqual([1, 1, 1])
  const [r, , b] = roofLight(17.5), [nr, , nb] = roofLight(23)
  expect(r).toBeGreaterThan(b)
  expect(nb).toBeGreaterThan(nr)
  for (let h = 0; h < 24; h += 0.1) roofLight(h).forEach((v, c) => expect(Math.abs(v - roofLight(h + 0.1)[c])).toBeLessThan(0.04))
})
