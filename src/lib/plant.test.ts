import { expect, test } from 'vitest'
import { addNetwork, cleanSerial, forgetNetwork, infoError, savedNetworks, serialError } from './plant'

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

test('saved Wi-Fi networks: up to 3, no duplicates', () => {
  expect(savedNetworks({ ssid: 'Home' })).toEqual(['Home', 'John Hotspot'])
  const home = { ssid: 'Home', networks: undefined as string[] | undefined }
  const three = addNetwork(addNetwork(home, 'Office'), 'Home')
  expect(three.networks).toEqual(['Home', 'John Hotspot', 'Office'])
  expect(addNetwork(three, 'Fourth').networks).toEqual(three.networks) // a 4th is refused
  expect(forgetNetwork(three, 'Home')).toMatchObject({ ssid: 'John Hotspot', networks: ['John Hotspot', 'Office'] }) // in use: switch
  expect(forgetNetwork(three, 'Office')).toMatchObject({ ssid: 'Home', networks: ['Home', 'John Hotspot'] })
  const one = { ssid: 'Only', networks: ['Only'] }
  expect(forgetNetwork(one, 'Only')).toBe(one) // never the last
})
