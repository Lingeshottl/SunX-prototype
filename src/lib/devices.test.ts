import { expect, test } from 'vitest'
import { backup, coverage, covered, demoDevices, fullInMin, hm, DEFAULT_SETTINGS, loadKw, na, reserveFor, sortDevices } from './devices'

const NOW = new Date(2026, 11, 10, 11, 0)
const plant = { inverter: 'INV', datalogger: 'DL', ssid: 'Home Wifi', battery: true }

test('missing values read "Not available", never 0', () => {
  expect(na(null, 'kW')).toBe('Not available')
  expect(na(undefined)).toBe('Not available')
  expect(na(0, 'kW')).toBe('0.0 kW') // a real reported zero stays zero
  expect(na(3.2, 'kW')).toBe('3.2 kW')
})

test('a plant without a battery has no battery card', () => {
  expect(demoDevices({ ...plant, battery: false }, 'normal', NOW).list.map((d) => d.kind)).toEqual(['inverter', 'panels', 'logger'])
  expect(demoDevices(plant, 'normal', NOW).list.map((d) => d.kind)).toEqual(['inverter', 'panels', 'battery', 'logger'])
})

test('custom names replace the defaults; blank names fall back', () => {
  const { list } = demoDevices({ ...plant, deviceNames: { inverter: 'Rooftop inverter', logger: '  ' } }, 'normal', NOW)
  expect(list[0]!.name).toBe('Rooftop inverter')
  expect(list.at(-1)!.name).toBe('Data Logger')
})

test('issue devices move to the top', () => {
  const ok = demoDevices(plant, 'normal', NOW).list
  expect(sortDevices(ok).map((d) => d.kind)).toEqual(['inverter', 'panels', 'battery', 'logger'])
  expect(sortDevices(demoDevices(plant, 'fault', NOW).list)[0]!.status).toBe('Fault')
  const mixed = sortDevices([ok[0]!, ok[1]!, { ...ok[3]!, status: 'Weak Signal' } as typeof ok[3]])
  expect(mixed.map((d) => d.kind)).toEqual(['logger', 'inverter', 'panels'])
})

test('backup time runs down to the floor, to the nearest 5 minutes', () => {
  expect(backup(5, 70, 0.6)).toEqual({ time: '~5h' }) // 60% of 5 kWh at 0.6 kW
  expect(backup(5, 78, 0.6)).toEqual({ time: '~5h 40m' })
  expect(backup(5, 12, 1)).toEqual({ time: '~5m' }) // never "~0m"
  expect(backup(5, 20, 1)).toEqual({ time: '~30m' })
  expect(backup(5, 80, 0)).toEqual({ note: "Can't estimate while nothing is running." })
  expect(backup(5, 8, 1)).toEqual({ note: 'The battery is nearly empty.' }) // never a negative time
  expect(backup(null, 80, 0.6)).toEqual({ note: 'Not available' })
})

test('power cuts: whether the battery covered each, and the total it covered', () => {
  const at = (h: number, m: number) => new Date(2026, 11, 10, h, m)
  const full = { start: at(9, 0), end: at(10, 0), coveredMin: 60 }, part = { start: at(9, 0), end: at(9, 40), coveredMin: 25 }
  const none = { start: at(9, 0), end: at(9, 20), coveredMin: 0 }, unknown = { start: at(9, 0), end: at(9, 30), coveredMin: null }
  expect([full, part, none, unknown].map((c) => covered(c, NOW))).toEqual(['Covered', 'Partly Covered', 'Not Covered', null])
  expect(coverage([full, part, none, unknown], NOW)).toEqual({ covered: 85, total: 150 })
  expect(covered({ start: at(10, 30), end: null, coveredMin: 30 }, NOW)).toBe('Covered') // ongoing, battery still running
  expect([hm(145), hm(40), hm(120)]).toEqual(['2h 25m', '40m', '2h'])
})

test('battery controls: chosen loads add up, Full backup holds 95%', () => {
  expect(loadKw(DEFAULT_SETTINGS.loads)).toBe(0.62)
  expect(loadKw([])).toBe(0)
  expect(reserveFor(DEFAULT_SETTINGS)).toBe(20)
  expect(reserveFor({ ...DEFAULT_SETTINGS, mode: 'backup' })).toBe(95)
})

test('time to full: straight-line, rounded to 5 min, unknown without data', () => {
  expect(fullInMin(5, 78, 1.1)).toBe(60) // 1.1 kWh left at 1.1 kW
  expect(fullInMin(5, 99, 3)).toBe(5) // never "0 min" before it's full
  expect(fullInMin(5, 100, 1)).toBe(0)
  expect(fullInMin(null, 50, 1)).toBeNull()
  expect(fullInMin(5, 50, 0)).toBeNull()
})
