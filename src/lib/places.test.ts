import { expect, test } from 'vitest'
import { fromWorld, toArea, toWorld } from './places'

test('toArea turns a Nominatim result into an area with street, city, state and PIN', () => {
  expect(toArea({ lat: '12.9352', lon: '77.6245', name: 'Koramangala',
    address: { road: '80 Feet Road', suburb: 'Koramangala', city: 'Bengaluru', state: 'Karnataka', postcode: '560 034' } }))
    .toEqual({ name: 'Koramangala', street: '80 Feet Road, Koramangala', city: 'Bengaluru', state: 'Karnataka', pin: '560034', lat: 12.9352, lng: 77.6245 })
})

test('toArea falls back to town or district for the city, and road for the name', () => {
  const a = toArea({ lat: '11', lon: '77', address: { road: 'Main Road', town: 'Pollachi', state_district: 'Coimbatore', state: 'Tamil Nadu' } })
  expect(a).toMatchObject({ name: 'Main Road', street: 'Main Road', city: 'Pollachi', pin: '' })
  expect(toArea({ lat: '11', lon: '77', address: { village: 'Kinathukadavu', state: 'Tamil Nadu' } }).city).toBe('Kinathukadavu')
  expect(toArea({ lat: '11', lon: '77', address: { county: 'Coimbatore South', state_district: 'Coimbatore' } }).city).toBe('Coimbatore')
})

test('toWorld and fromWorld map lat/lng to OpenStreetMap pixels and back', () => {
  expect(toWorld(0, 0, 0)).toEqual({ x: 128, y: 128 })
  const w = toWorld(12.9719, 77.6412, 17), back = fromWorld(w.x, w.y, 17)
  expect(back.lat).toBeCloseTo(12.9719, 6)
  expect(back.lng).toBeCloseTo(77.6412, 6)
})
