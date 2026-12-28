import { expect, test } from 'vitest'
import { deviceInfo, editForm } from './deviceInfo'
import { demoDevices, type DeviceKind } from './devices'
import { saveEntry } from './onboarding'
import type { Plant } from './plant'

const NOW = new Date(2026, 11, 27, 12)
const old: Plant = { model: 'Solarverter Pro Eco', inverter: '12ABCDEF123456', datalogger: 'SXDL2026A1B2C3D4E5F6', ssid: 'Home', battery: true } // from before Add Plant
const added: Plant = { ...old, sections: { inverter: 'done', logger: 'done' }, category: 'hybrid',
  solars: [{ count: 4, capacityKwp: 2, serials: [], images: [] }, { count: 2, capacityKwp: 1, serials: ['LMP1'], images: ['blob:a'], specs: { brand: 'Tata', wp: '540' }, orientation: 'South', earthing: false, tracking: 'none', bill: 'bill.pdf' }],
  batteries: [{ brand: 'Exide', type: 'Tubular', count: 2, capacity: 3, serials: [], images: [], purchased: '2026-03-09' }] }
const devices = (p: Plant) => demoDevices(p, 'normal', NOW).list
const device = (p: Plant, id: string) => devices(p).find((d) => d.id === id)!
const rows = (p: Plant, id: string) => deviceInfo(device(p, id), p).flatMap((g) => g.rows)
const value = (p: Plant, id: string, label: string) => rows(p, id).find((r) => r.label === label)?.value
const missing = (p: Plant, id: string) => rows(p, id).filter((r) => r.value === 'Not added' && !r.photos?.length).map((r) => r.label)

test("what was entered is shown, from the device's own entry, and a No is not a gap", () => {
  expect(['Brand', 'Panel Wattage', 'Orientation', 'Solar Tracking', 'Earthing System', 'Purchase Bill'].map((l) => value(added, 'panels-2', l)))
    .toEqual(['Tata', '540 Wp', 'South', 'None', 'Not Installed', 'bill.pdf'])
  expect(missing(added, 'panels-2')).toEqual(['Panel Model', 'Panel Technology', 'Panel Layout', 'Installation', 'Lightning Arrester'])
  expect(value(added, 'battery', 'Purchase Date')).toBe('09-03-2026')
  expect(missing(added, 'battery')).toEqual(['Backup Capacity', 'Serial Numbers', 'Purchase Bill', 'Battery Photos'])
})

test('a purchase bill that is an image shows as a photo; a PDF shows its file name', () => {
  const bill = (x: object) => rows({ ...added, batteries: [{ ...added.batteries![0]!, ...x }] }, 'battery').find((r) => r.label === 'Purchase Bill')!
  expect(bill({ bill: 'a.png', billUrl: 'blob:b' }).photos).toEqual(['blob:b'])
  expect(bill({ bill: 'a.pdf' })).toMatchObject({ value: 'a.pdf', photos: undefined })
})

test("only another brand's inverter can be edited; a Luminous one is known by its serial number", () => {
  expect(missing(old, 'inverter')).toEqual([])
  expect(value(old, 'inverter', 'Inverter Type')).toBe('Hybrid')
  const other: Plant = { ...added, inverterBrand: 'Microtek', model: 'E2+', inverterKva: 2, inverter: '', category: undefined }
  expect(missing(other, 'inverter')).toEqual(['Inverter Type', 'Serial Number'])
  expect(editForm(device(old, 'inverter'), old)).toBeUndefined()
  expect(editForm(device(other, 'inverter'), other)?.route).toBe('/add/inverter-details')
})

test('family members see no gaps the owner left', () => {
  for (const d of devices(added)) expect(deviceInfo(d).flatMap((g) => g.rows).filter((r) => r.value === 'Not added')).toEqual([])
})

test('adding a detail to an older plant keeps its other devices, its roof and its strings', () => {
  const { setup } = editForm(device(old, 'panels'), old)!
  const saved = saveEntry(old, { ...old, ...setup, startIdx: 0, edit: 0, solars: [{ ...setup.solars![0]!, orientation: 'South' }] })
  const kinds = (p: Plant): DeviceKind[] => devices(p).map((d) => d.kind)
  expect(kinds(saved)).toEqual(kinds(old))
  expect(value(saved, 'panels', 'Orientation')).toBe('South')
  const strings = (p: Plant) => { const d = device(p, 'panels'); return d.kind === 'panels' ? [d.panels.mapped, d.panels.strings.map((g) => [g.name, g.panels, g.watts])] : null }
  expect(strings(saved)).toEqual(strings(old))
  expect(saved).not.toHaveProperty('entry')

  const battery = editForm(device(old, 'battery'), old)!.setup
  const both = saveEntry(saved, { ...saved, ...battery, startIdx: 0, edit: 0, batteries: [{ ...battery.batteries![0]!, backupCapacity: 4 }] })
  expect(devices(both).map((d) => d.title)).toEqual(devices(old).map((d) => d.title))
  expect([value(both, 'battery', 'Backup Capacity'), value(both, 'panels', 'Orientation')]).toEqual(['4.0 kWh', 'South'])
})
