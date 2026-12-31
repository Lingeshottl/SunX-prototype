import { expect, test } from 'vitest'
import { ago, backup, chargeRuns, coverage, covered, demoDevices, fullInMin, healthRating, hm, DEFAULT_SETTINGS, loadKw, na, reserveFor, sortDevices } from './devices'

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

test("the battery's day: charging hours in a row join up, and the levels match the energy in and out", () => {
  const up = { pct: 50, charging: true }, down = { pct: 40, charging: false }
  expect(chargeRuns([up, up, down, up])).toEqual([{ from: 0, to: 2 }, { from: 3, to: 4 }])
  expect(chargeRuns([down])).toEqual([])
  for (const [state, start] of [['normal', 42], ['night', 40]] as const) {
    const b = demoDevices(plant, state, NOW).list.find((d) => d.kind === 'battery')!, steps = b.levels.map((l, i) => l.pct - (b.levels[i - 1]?.pct ?? start))
    const kwh = (s: number[]) => Math.abs(s.reduce((x, y) => x + y, 0)) / 100 * b.capacityKwh!
    expect(b.levels.at(-1)!.pct).toBe(b.pct)
    expect(kwh(steps.filter((_, i) => b.levels[i]!.charging))).toBeCloseTo(b.chargedKwh!)
    expect(kwh(steps.filter((_, i) => !b.levels[i]!.charging))).toBeCloseTo(b.dischargedKwh!)
  }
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

test('a plant added through Add Plant shows only the devices it has, with the entered details', () => {
  const kinds = (p: Parameters<typeof demoDevices>[0]) => demoDevices(p, 'normal', NOW).list.map((d) => d.kind)
  expect(kinds({ ...plant, inverter: '', battery: false, sections: { inverter: 'none', logger: 'done' } })).toEqual(['logger'])
  expect(kinds({ ...plant, inverter: '', datalogger: '', battery: false, sections: { inverter: 'none', logger: 'none' } })).toEqual([]) // no devices added
  const { list } = demoDevices({ ...plant, sections: { inverter: 'done', logger: 'done' },
    batteries: [{ brand: 'Exide', type: 'Tubular', count: 2, capacity: 7.2, serials: [], images: [] }],
    solars: [{ count: 6, capacityKwp: 3.3, serials: [], specs: { brand: 'Luminous', wp: '550' }, images: [] }] }, 'normal', NOW)
  const panels = list.find((d) => d.kind === 'panels'), battery = list.find((d) => d.kind === 'battery')
  expect(panels).toMatchObject({ id: 'panels', entry: 0, model: 'Luminous 550 Wp', count: 6, capacityKwp: 3.3, powerKw: 2, todayKwh: 8.7 }) // the demo's figures, scaled to its size
  expect(battery).toMatchObject({ id: 'battery', model: 'Exide Tubular', capacityKwh: 7.2 })
})

test('every battery and solar entry is its own device, numbered when there are several', () => {
  const bank = { brand: 'Exide', type: 'Tubular', count: 2, capacity: 5, serials: [], images: [] }
  const { list } = demoDevices({ ...plant, sections: { inverter: 'done', logger: 'done' }, batteries: [bank, bank],
    deviceNames: { 'battery-2': 'Garage Battery' } }, 'normal', NOW)
  const bats = list.filter((d) => d.kind === 'battery')
  expect(bats.map((d) => d.id)).toEqual(['battery', 'battery-2'])
  expect(bats.map((d) => d.title)).toEqual(['Battery 1', 'Garage Battery'])
  expect(list.filter((d) => d.kind === 'panels')).toEqual([]) // no solar entries
})

test('a plant without a data logger shows no live status, and another brand\'s inverter its own details', () => {
  const { list, live } = demoDevices({ ...plant, inverter: '', datalogger: '', inverterBrand: 'Microtek', model: 'E2+', inverterKva: 2,
    sections: { inverter: 'done', logger: 'none' } }, 'normal', NOW)
  expect(live).toBe(false)
  expect(list).toHaveLength(1)
  expect(list[0]).toMatchObject({ kind: 'inverter', title: 'Microtek E2+', status: 'No Live Data', capacityKva: 2, serial: '' })
  expect(demoDevices(plant, 'normal', NOW).live).toBe(true)
})

test('a Helios battery is read by a phone nearby, with or without a data logger; other batteries are not', () => {
  const helios = { brand: 'Luminous', type: 'Lithium-ion', count: 1, capacity: 5, serials: ['LMB1234567890'], images: [] }
  const alone = { ...plant, inverter: '', datalogger: '', sections: { solar: 'done' as const }, solars: [{ count: 6, capacityKwp: 3.3, serials: [], images: [] }], batteries: [helios, { ...helios, type: 'Tubular' }] }
  const { list, live } = demoDevices(alone, 'normal', NOW), bats = list.filter((d) => d.kind === 'battery')
  expect(live).toBe(false) // no data logger: nothing else has readings
  expect(bats.map((d) => d.status)).toEqual(['Charging', 'No Live Data'])
  expect(list.find((d) => d.kind === 'panels')!.status).toBe('No Live Data')
  expect(bats[0]).toMatchObject({ readAt: NOW })
  expect(bats[1]).toMatchObject({ readAt: null })
  // Away from it: the last reading stays, with its time.
  const away = demoDevices(alone, 'away', NOW).list.find((d) => d.kind === 'battery')!
  expect(away.status).toBe('Not Nearby'); expect(away).toMatchObject({ pct: 78 })
  expect(ago((away as typeof bats[0]).readAt!, NOW)).toBe('3 h ago')
  // Its own data logger keeps it live from anywhere; the panels still have no readings.
  const logged = demoDevices({ ...alone, datalogger: 'SXDL2026A1B2C3D4E5F6' }, 'away', NOW).list
  expect(logged.map((d) => [d.kind, d.status])).toEqual([['panels', 'No Live Data'], ['battery', 'Charging'], ['battery', 'No Live Data'], ['logger', 'Connected']])
  // With a data logger the battery stays live when the phone is away.
  expect(demoDevices({ ...plant, sections: {}, batteries: [helios] }, 'away', NOW).list.find((d) => d.kind === 'battery')!.status).toBe('Charging')
})

test('battery health in a word', () => {
  expect([100, 90, 89, 80, 79].map((v) => healthRating(v).label)).toEqual(['Excellent', 'Excellent', 'Good', 'Good', 'Check Needed'])
})
