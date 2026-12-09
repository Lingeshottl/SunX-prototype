import { expect, test } from 'vitest'
import { cleanSerial, serialError } from './plant'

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
