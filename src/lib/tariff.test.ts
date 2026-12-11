import { expect, test } from 'vitest'
import { rateOf } from './tariff'

test('table tariffs use the slab rate; bill tariffs add taxes and ignore the fixed charge', () => {
  expect(rateOf({ source: 'table', state: 'Karnataka', discom: 'BESCOM', category: 'Domestic', slab: 'Above 100 units', tou: 'None' })?.buy).toBe(7.5)
  expect(rateOf({ source: 'bill', unitRate: 8, fixedCharge: 120, taxes: 5 })?.buy).toBeCloseTo(8.4)
  expect(rateOf({ source: 'table', state: 'Karnataka', discom: 'BESCOM', category: 'Domestic', slab: 'nope', tou: 'None' })).toBeNull()
  expect(rateOf('BESCOM Domestic' as never)).toBeNull()
})
