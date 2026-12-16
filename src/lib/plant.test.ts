import { expect, test } from 'vitest'
import { cleanSerial, infoError, serialError } from './plant'

test('infoError: plant details on General Information', () => {
  expect(infoError('name', '  ')).toMatch(/plant name/)
  expect(infoError('investment', '')).toBeUndefined() // optional fields can be cleared
  expect(infoError('investment', '3,20,000')).toBeUndefined()
  expect(infoError('investment', '3.2 lakh')).toMatch(/numbers only/)
  expect(infoError('integratorPhone', '98450 12345')).toBeUndefined()
  expect(infoError('integratorPhone', '12345')).toMatch(/10-digit/)
  expect(infoError('thirdPartyId', 'abcde1234')).toBeUndefined()
  expect(infoError('thirdPartyId', 'ABC123')).toMatch(/ABCDE1234/)
  expect(infoError('integratorId', 'SI-2024-88')).toBeUndefined()
  expect(infoError('integratorId', 'has space')).toMatch(/20 letters/)
})

test('serialError', () => {
  expect(serialError('12abcdef123456', 'inverter')).toBeUndefined()
  expect(serialError(' 12ab cdef 123456 ', 'inverter')).toBeUndefined() // spaces from the label are dropped
  expect(serialError('', 'inverter')).toMatch(/14-character/)
  expect(serialError('12ABCDEF12345!', 'inverter')).toMatch(/letters and numbers/)
  expect(serialError('12ABC', 'inverter')).toMatch(/you entered 5/)
  expect(serialError('12ABCDEF123456', 'datalogger')).toMatch(/20 characters/)
  expect(serialError('12abcdef123456', 'inverter', ['12ABCDEF123456'])).toMatch(/already added/)
  expect(cleanSerial(' ab 1 ')).toBe('AB1')
})
