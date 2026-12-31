import { expect, test } from 'vitest'
import { deviceInfo, editForm, serialEditError, withSerial } from './deviceInfo'
import { demoDevices, type DeviceKind } from './devices'
import { saveEntry } from './onboarding'
import type { Plant } from './plant'

const NOW = new Date(2026, 11, 27, 12)
const old: Plant = { model: 'Solarverter Pro Eco', inverter: '12ABCDEF123456', datalogger: 'SXDL2026A1B2C3D4E5F6', ssid: 'Home', battery: true } // from before Add Plant
const added: Plant = { ...old, sections: { inverter: 'done', logger: 'done' }, category: 'hybrid',
  solars: [{ count: 4, capacityKwp: 2, serials: [], images: [] }, { count: 2, capacityKwp: 1, serials: ['LMP1'], images: ['blob:a'], specs: { brand: 'Tata', wp: '540' }, orientation: 'South', tilt: 0, earthing: false, tracking: 'none', bill: 'bill.pdf' }],
  batteries: [{ brand: 'Exide', type: 'Tubular', count: 2, capacity: 3, serials: [], images: [], purchased: '2026-03-09' }] }
const devices = (p: Plant) => demoDevices(p, 'normal', NOW).list
const device = (p: Plant, id: string) => devices(p).find((d) => d.id === id)!
const rows = (p: Plant, id: string) => deviceInfo(device(p, id), p).flatMap((g) => g.rows)
const value = (p: Plant, id: string, label: string) => rows(p, id).find((r) => r.label === label)?.value
const missing = (p: Plant, id: string) => rows(p, id).filter((r) => r.value === 'Not added' && !r.photos?.length).map((r) => r.label)

test("what was entered is shown, from the device's own entry, and a No is not a gap", () => {
  expect(['Brand', 'Panel Wattage', 'Orientation', 'Tilt Angle', 'Solar Tracking', 'Earthing System', 'Purchase Bill'].map((l) => value(added, 'panels-2', l)))
    .toEqual(['Tata', '540 Wp', 'South', '0°', 'None', 'Not Installed', 'bill.pdf'])
  expect(missing(added, 'panels-2')).toEqual(['Panel Model', 'Panel Technology', 'Panels in Series', 'Strings in Parallel', 'Installation Place', 'Lightning Arrester'])
  expect(value(added, 'battery', 'Purchase Date')).toBe('09-03-2026')
  expect(missing(added, 'battery')).toEqual(['Backup Capacity', 'Serial Numbers', 'Purchase Bill', 'Battery Photos'])
})

test('a purchase bill that is an image shows as a photo; a PDF shows its file name', () => {
  const bill = (x: object) => rows({ ...added, batteries: [{ ...added.batteries![0]!, ...x }] }, 'battery').find((r) => r.label === 'Purchase Bill')!
  expect(bill({ bill: 'a.png', billUrl: 'blob:b' }).photos).toEqual(['blob:b'])
  expect(bill({ bill: 'a.pdf' })).toMatchObject({ value: 'a.pdf', photos: undefined })
})

test('every device can be edited: a form for most, the serial number for a Luminous inverter and the data logger', () => {
  expect(missing(old, 'inverter')).toEqual([])
  expect(value(old, 'inverter', 'Inverter Type')).toBe('Hybrid')
  const other: Plant = { ...added, inverterBrand: 'Microtek', model: 'E2+', inverterKva: 2, inverter: '', category: undefined }
  expect(missing(other, 'inverter')).toEqual(['Inverter Type', 'Serial Number'])
  expect(editForm(device(old, 'inverter'), old)).toEqual({ serial: 'inverter' })
  expect(editForm(device(old, 'logger'), old)).toEqual({ serial: 'datalogger' })
  expect(editForm(device(other, 'inverter'), other)).toMatchObject({ route: '/add/inverter-details' })
})

test('family members see no gaps the owner left', () => {
  for (const d of devices(added)) expect(deviceInfo(d).flatMap((g) => g.rows).filter((r) => r.value === 'Not added')).toEqual([])
})

test('adding a detail to an older plant keeps its other devices, its roof and its strings', () => {
  const formOf = (id: string) => { const f = editForm(device(old, id), old); if ('serial' in f) throw new Error('expected a form'); return f.setup }
  const setup = formOf('panels')
  const saved = saveEntry(old, { ...old, ...setup, startIdx: 0, edit: 0, solars: [{ ...setup.solars![0]!, orientation: 'South' }] })
  const kinds = (p: Plant): DeviceKind[] => devices(p).map((d) => d.kind)
  expect(kinds(saved)).toEqual(kinds(old))
  expect(value(saved, 'panels', 'Orientation')).toBe('South')
  const strings = (p: Plant) => { const d = device(p, 'panels'); return d.kind === 'panels' ? [d.panels.mapped, d.panels.strings.map((g) => [g.name, g.panels, g.watts])] : null }
  expect(strings(saved)).toEqual(strings(old))
  expect(saved).not.toHaveProperty('entry')

  const battery = formOf('battery')
  const both = saveEntry(saved, { ...saved, ...battery, startIdx: 0, edit: 0, batteries: [{ ...battery.batteries![0]!, backupCapacity: 4 }] })
  expect(devices(both).map((d) => d.title)).toEqual(devices(old).map((d) => d.title))
  expect([value(both, 'battery', 'Backup Capacity'), value(both, 'panels', 'Orientation')]).toEqual(['4.0 kWh', 'South'])
})

test('a changed serial number must be a free Luminous one of the same kind', () => {
  expect(serialEditError('inverter', '', [])).toMatch(/enter/i)
  expect(serialEditError('inverter', '34GHIJKL78901', [])).toMatch(/14 characters/)
  expect(serialEditError('inverter', '34ZHIJKL789012', [])).toBe('Enter a valid Luminous serial number')
  expect(serialEditError('inverter', 'SXDL2026A1B2C3D4E5F6', [])).toMatch(/data logger serial/)
  expect(serialEditError('datalogger', 'SXDL2026A1B2C3D4E5F6', ['SXDL2026A1B2C3D4E5F6'])).toMatch(/already added/)
  expect(serialEditError('inverter', '34CHIJKL789012', [])).toBeUndefined()
  expect(serialEditError('datalogger', 'SXDL2026G7H8J9K0L1M2', [])).toBeUndefined()
})

test('what a serial number says about the device changes with it', () => {
  const inv = withSerial(added, 'inverter', '34chijkl789012')
  expect([inv.inverter, inv.category]).toEqual(['34CHIJKL789012', 'off-grid'])
  expect(withSerial(added, 'datalogger', 'SXDL2026G7H8J9K0L1M2')).toMatchObject({ datalogger: 'SXDL2026G7H8J9K0L1M2', loggerType: 'wifi', ssid: 'Home' })
})

test('a panel layout is shown only when one is saved', () => {
  expect(rows(added, 'panels').some((r) => r.label === 'Panel Layout')).toBe(false)
  expect(value({ ...added, solars: [{ ...added.solars![0]!, series: 2, parallel: 2 }] }, 'panels', 'Panels in Series')).toBe('2')
})
