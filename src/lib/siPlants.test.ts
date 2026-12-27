import { describe, expect, it } from 'vitest'
import { SI_ID, SI_PLANTS, batteryPack, searchPlants, siIdError, sortPlants, type SiPlant } from './siPlants'

const base: SiPlant = { id: 'a', name: 'Maple Court', address: '12 MG Road, Bengaluru 560001', created: new Date(2025, 10, 30), status: 'Normal', shared: false,
  capacityKwp: 5.4, inverterKw: 5, batteryKwh: 10, powerKw: 3.2, todayKwh: 14, inverterModel: 'Solarverter Pro Eco 5 kW', batteryModels: ['Helios 10 kWh'], lat: 12.97, lng: 77.6, customer: 'Rohan Sharma', phone: '9845012345', email: 'rohan.sharma@example.com' }
const list: SiPlant[] = [
  base,
  { ...base, id: 'b', name: 'Riverside Farm', customer: 'Priya Arora', address: '4 Indiranagar, Bengaluru', created: new Date(2026, 2, 1), status: 'Fault', shared: true, powerKw: 1.1 },
  { ...base, id: 'c', name: 'Hilltop Villa', customer: 'Vikram Mehta', address: 'Koramangala, Bengaluru', created: new Date(2024, 0, 5), status: 'Offline', powerKw: null, todayKwh: null },
  { ...base, id: 'd', name: 'Bright Smile Dental', customer: 'Anjali Iyer', created: new Date(2025, 5, 2), powerKw: 6.8, shared: true },
]

describe('searchPlants', () => {
  it('trims and ignores case', () => expect(searchPlants(list, '  MAPLE ').map((p) => p.id)).toEqual(['a']))
  it('matches the customer', () => expect(searchPlants(list, 'mehta').map((p) => p.id)).toEqual(['c']))
  it('matches the address', () => expect(searchPlants(list, 'indiranagar').map((p) => p.id)).toEqual(['b']))
  it('returns everything for a blank query', () => expect(searchPlants(list, '   ')).toEqual(list))
})

describe('sortPlants', () => {
  it('puts the highest power first and missing data last', () => expect(sortPlants(list, 'power').map((p) => p.id)).toEqual(['d', 'a', 'b', 'c']))
  it('sorts names A–Z', () => expect(sortPlants(list, 'name').map((p) => p.name)).toEqual(['Bright Smile Dental', 'Hilltop Villa', 'Maple Court', 'Riverside Farm']))
  it('starts with the newest', () => expect(sortPlants(list, 'newest')[0].id).toBe('b'))
  it('does not change the input', () => { const ids = list.map((p) => p.id); sortPlants(list, 'name'); expect(list.map((p) => p.id)).toEqual(ids) })
})

describe('SI_PLANTS', () => {
  it('gives every plant a map position in Bengaluru', () => {
    for (const p of SI_PLANTS) { expect(p.lat).toBeGreaterThan(12.7); expect(p.lat).toBeLessThan(13.2); expect(p.lng).toBeGreaterThan(77.3); expect(p.lng).toBeLessThan(77.8) }
  })
  it('names battery models only for plants with a battery', () => {
    for (const p of SI_PLANTS) expect(p.batteryModels.length === 0).toBe(p.batteryKwh === null)
  })
  it('has 24 plants with unique ids', () => {
    expect(SI_PLANTS).toHaveLength(24)
    expect(new Set(SI_PLANTS.map((p) => p.id)).size).toBe(24)
  })
  it('gives only some plants an insight', () => {
    const n = SI_PLANTS.filter((p) => p.insight).length
    expect(n).toBeGreaterThan(0)
    expect(n).toBeLessThan(SI_PLANTS.length / 2)
  })
})

describe('batteryPack', () => {
  it('is empty without a battery', () => expect(batteryPack(null)).toEqual([]))
  it('is one pack below 20 kWh', () => expect(batteryPack(10)).toEqual(['Helios 10 kWh']))
  it('splits 20 kWh and up into 10 kWh packs', () => expect(batteryPack(30)).toEqual(['Helios 10 kWh', 'Helios 10 kWh', 'Helios 10 kWh']))
  it('keeps the remainder as its own pack', () => expect(batteryPack(25)).toEqual(['Helios 5 kWh', 'Helios 10 kWh', 'Helios 10 kWh']))
})

describe('siIdError', () => {
  it('accepts the ID however it is typed', () => expect([SI_ID, ` ${SI_ID.toLowerCase()} `].map(siIdError)).toEqual([undefined, undefined]))
  it('says what is wrong: empty, not an SI ID, or nobody has it', () => expect(['  ', '20481', 'SI-KA-99999'].map(siIdError)).toEqual([
    'Enter the System Integrator ID', 'Enter a valid ID, like SI-KA-12345', 'We couldn\'t find this ID. Check it with your System Integrator.']))
})
