import { expect, test } from 'vitest'
import { withoutLogger, hasLuminous, loggerTypeOf, hasInverter, hasLiveData, inverterErrors, nextStep, readScan, supportsBattery, batteriesOf, batteryErrors, canCreate, fileError, luminousBattery, inverterCategoryOf, otherSerials, plantDetailsErrors, plantFrom, classifySerial, serialListError, solarErrors, solarsOf, solarTotals, capacityWarning, stringsWarning, luminousPanel, panelWorks, addSerials, wrongKindError } from './onboarding'
import { DEMO_SERIAL, type BatteryInfo, type SolarInfo } from './plant'

const BAT: BatteryInfo = { brand: 'Luminous', type: 'Lithium', count: 2, capacity: 150, serials: [], images: [] }
const SOL: SolarInfo = { count: 10, capacityKwp: 5.4, serials: [], images: [] }

test('classifySerial: kind from the serial alone', () => {
  expect(classifySerial(DEMO_SERIAL.inverter)).toMatchObject({ kind: 'inverter', luminous: true })
  expect(classifySerial(DEMO_SERIAL.datalogger)).toMatchObject({ kind: 'datalogger', loggerType: 'wifi' })
  expect(classifySerial(' sxdl 2026a1b2c3d4e5f6 ').kind).toBe('datalogger') // label spaces and lower case are fine
  expect(classifySerial('ABC123XYZ')).toEqual({ kind: null, luminous: false }) // unknown: another brand, or a typo
  expect(classifySerial('').kind).toBeNull()
})

test('classifySerial: inverter category from the access code (placeholder table)', () => {
  expect(classifySerial('12ABCDEF123456').category).toBe('hybrid')
  expect(classifySerial('12BBCDEF123456').category).toBe('on-grid')
  expect(classifySerial('12CBCDEF123456').category).toBe('off-grid')
  expect(classifySerial('12DBCDEF123456').category).toBe('non-solar')
  expect(classifySerial('12ZBCDEF123456')).toEqual({ kind: null, luminous: false }) // code not in the table: not recognised
})

test('classifySerial: logger type, Luminous battery and panel (placeholder formats)', () => {
  expect(classifySerial('SXLT2026A1B2C3D4E5F6').loggerType).toBe('lte')
  expect(classifySerial('LMB1234567890')).toEqual({ kind: 'battery', luminous: true })
  expect(classifySerial('LMP1234567890123')).toEqual({ kind: 'panel', luminous: true })
})

test('wrongKindError names the device the serial looks like', () => {
  expect(wrongKindError(DEMO_SERIAL.datalogger, 'inverter')).toMatch(/data logger/)
  expect(wrongKindError(DEMO_SERIAL.inverter, 'datalogger')).toMatch(/looks like an inverter serial/)
  expect(wrongKindError(DEMO_SERIAL.inverter, 'inverter')).toBeUndefined()
  expect(wrongKindError('ABC123XYZ', 'battery')).toBeUndefined() // unknown serials are another check's job
})

const BANK = { brand: 'Exide', type: 'Tubular', count: 2, capacity: 5, serials: [] as string[] }

test('batteryErrors: brand, type, count and capacity are required; the rest is optional', () => {
  expect(batteryErrors(BANK)).toEqual({})
  expect(batteryErrors({ serials: [] })).toEqual({ brand: 'Choose the battery brand', type: 'Choose the battery type',
    count: 'Enter the number of batteries', capacity: 'Enter the total capacity in kWh' })
  expect(batteryErrors({ ...BANK, brand: '  ' }).brand).toBe('Choose the battery brand')
  expect(batteryErrors({ ...BANK, count: 1.5 }).count).toBe('Enter the number of batteries')
  expect(batteryErrors({ ...BANK, capacity: 0 }).capacity).toBe('Enter the total capacity in kWh')
})

test('batteryErrors: serials never outnumber batteries', () => {
  expect(batteryErrors({ ...BANK, serials: ['A', 'B', 'C'] }).serials).toMatch(/more serial numbers than batteries/i)
  expect(batteryErrors({ ...BANK, serials: ['A', 'B'] })).toEqual({})
})

test('batteryErrors: backup capacity, when given, is above 0 and not more than the total', () => {
  expect(batteryErrors({ ...BANK, backupCapacity: 4 })).toEqual({})
  expect(batteryErrors({ ...BANK, backupCapacity: 6 }).backup).toMatch(/more than the total/)
  expect(batteryErrors({ ...BANK, backupCapacity: 0 }).backup).toMatch(/above 0/)
})

test('batteryErrors: purchase date cannot be in the future', () => {
  const now = new Date(2026, 11, 18)
  expect(batteryErrors({ ...BANK, purchased: '2026-12-19' }, now).purchased).toMatch(/future/)
  expect(batteryErrors({ ...BANK, purchased: '2026-12-18' }, now)).toEqual({})
})

test('fileError: bill is an image or PDF, photos are images, 10 MB each', () => {
  const MB = 1024 * 1024
  expect(fileError({ type: 'application/pdf', size: 2 * MB }, 'bill')).toBeUndefined()
  expect(fileError({ type: 'image/jpeg', size: 2 * MB }, 'bill')).toBeUndefined()
  expect(fileError({ type: 'application/pdf', size: 2 * MB }, 'image')).toMatch(/photo/i)
  expect(fileError({ type: 'text/plain', size: 10 }, 'bill')).toMatch(/image or PDF/)
  expect(fileError({ type: 'image/png', size: 10 * MB + 1 }, 'image')).toMatch(/10 MB/)
  expect(fileError({ type: 'image/png', size: 10 * MB }, 'image')).toBeUndefined()
})

test('luminousBattery: a recognised Luminous serial fills in brand and type', () => {
  expect(luminousBattery('LMB1234567890')).toEqual({ brand: 'Luminous', type: 'Lithium-ion' })
  expect(luminousBattery('EX12345')).toBeNull()
})

test('solarErrors: count and capacity required; more than 20 panels is fine', () => {
  expect(solarErrors({ count: 24, capacityKwp: 13, serials: [] })).toEqual({})
  expect(solarErrors({ serials: [] })).toEqual({ count: 'Enter the number of panels', capacity: 'Enter the total installed capacity in kWp' })
  expect(solarErrors({ count: 1, capacityKwp: 0.5, serials: ['A', 'B'] }).serials).toMatch(/more serial numbers than panels/i)
  expect(solarErrors({ count: 10, capacityKwp: 5.4, serials: [], specs: { wp: '0' } }).wp).toMatch(/above 0/)
  expect(solarErrors({ count: 10, capacityKwp: 5.4, serials: [], specs: { wp: '540' } })).toEqual({})
  const tilt = (x?: number) => solarErrors({ count: 10, capacityKwp: 5.4, serials: [], tilt: x }).tilt
  expect([undefined, 0, 12.5, 90].map(tilt)).toEqual([undefined, undefined, undefined, undefined]) // optional; 0 lies flat
  for (const x of [-1, 91, NaN]) expect(tilt(x)).toBe('Enter a tilt angle from 0 to 90 degrees')
})

test('capacityWarning: count x Wp more than 10% off the total kWp', () => {
  expect(capacityWarning(10, 540, 5.4)).toBeUndefined()
  expect(capacityWarning(10, 540, 5.9)).toBeUndefined() // within 10%
  expect(capacityWarning(10, 540, 7)).toMatch(/10 panels of 540 Wp make 5.4 kWp/)
  expect(capacityWarning(10, undefined, 7)).toBeUndefined() // nothing to compare
})

test('panelWorks: a Luminous panel works or not; other brands are unknown', () => {
  expect(['LMP1234567890123', 'lmp1234567890120', 'WR12340'].map(panelWorks)).toEqual([true, false, undefined])
})

test('luminousPanel: a recognised Luminous panel serial fills in its specs', () => {
  expect(luminousPanel('LMP1234567890123')).toEqual({ brand: 'Luminous', model: 'Mono PERC 540 Wp', wp: '540', tech: 'Mono PERC' })
  expect(luminousPanel('WR12345')).toBeNull()
})

test('addSerials: a pasted list, one per line or comma-separated; bad ones are reported, not added', () => {
  const check = (v: string, list: string[]) => serialListError(v, list, ['INV'])
  expect(addSerials('P1, p2\n\nP3 ;P1\nINV', ['P0'], check)).toEqual({
    list: ['P0', 'P1', 'P2', 'P3'],
    rejected: [{ serial: 'P1', error: 'This serial number is already added' }, { serial: 'INV', error: 'This serial number is already added' }] })
  expect(addSerials('   ', [], check)).toEqual({ list: [], rejected: [] })
})

test('serialListError: no duplicates in the list or across devices', () => {
  expect(serialListError('X1', ['X1'], [])).toMatch(/already added/)
  expect(serialListError(' x1 ', ['X1'], [])).toMatch(/already added/) // label spaces and case don't hide a duplicate
  expect(serialListError('INV', [], ['INV'])).toMatch(/already added/)
  expect(serialListError('X2', ['X1'], ['INV'])).toBeUndefined()
  expect(serialListError('  ', [], [])).toMatch(/enter/i)
  expect(serialListError('AB-12!', [], [])).toMatch(/letters and numbers/)
})

test('another brand\'s serial that only shares a length is not called an inverter or logger', () => {
  expect(classifySerial('ABXD1234567890')).toEqual({ kind: null, luminous: false }) // 14 chars, 3rd char not an access code
  expect(classifySerial('PANEL123456789012345')).toEqual({ kind: null, luminous: false }) // 20 chars, unknown prefix
  expect(wrongKindError('ABXD1234567890', 'battery')).toBeUndefined()
})

const DETAILS = { name: 'Arjun Home', type: 'residential' as const,
  address: { house: '12', pin: '560038', city: 'Bengaluru', state: 'Karnataka', line: '4th Cross, Indiranagar', lat: 12.97, lng: 77.64 } }

test('plantDetailsErrors: every field is required', () => {
  expect(plantDetailsErrors(DETAILS, [])).toEqual({})
  expect(plantDetailsErrors({}, [])).toEqual({
    name: 'Enter a plant name', type: 'Choose the plant type', location: "Add your plant's location", house: 'Enter the house number',
    pin: 'Enter a 6-digit PIN code', city: 'Enter the city', state: 'Enter the state', line: 'Enter the address' })
  expect(plantDetailsErrors({ ...DETAILS, address: { ...DETAILS.address, lat: undefined } }, [])).toEqual({ location: "Add your plant's location" })
  expect(plantDetailsErrors({ ...DETAILS, address: { ...DETAILS.address, city: '  ' } }, [])).toEqual({ city: 'Enter the city' })
})

test('plantDetailsErrors: PIN is 6 digits not starting with 0; spaces are fine', () => {
  expect(plantDetailsErrors({ ...DETAILS, address: { ...DETAILS.address, pin: '560 038' } }, [])).toEqual({})
  expect(plantDetailsErrors({ ...DETAILS, address: { ...DETAILS.address, pin: '56003' } }, []).pin).toMatch(/6-digit/)
  expect(plantDetailsErrors({ ...DETAILS, address: { ...DETAILS.address, pin: '060038' } }, []).pin).toMatch(/6-digit/)
})

test('plantDetailsErrors: duplicate plant names are blocked, whatever the case or spaces', () => {
  expect(plantDetailsErrors({ ...DETAILS, name: ' arjun HOME ' }, ['Arjun Home']).name).toBe('You already have a plant with this name')
  expect(plantDetailsErrors(DETAILS, ['Farm House'])).toEqual({})
})

test('inverterCategoryOf: the category, or null when the code is not recognised', () => {
  expect(inverterCategoryOf('12ABCDEF123456')).toBe('hybrid')
  expect(inverterCategoryOf(' 12bbcdef 123456')).toBe('on-grid')
  expect(inverterCategoryOf('34GHIJKL789012')).toBeNull() // accepted on the inverter step, category unknown
})

const LOGGER = { datalogger: 'SXDL2026A1B2C3D4E5F6', loggerType: 'wifi' as const, ssid: 'Home', sections: { logger: 'done' as const } }

test('canCreate: valid plant details are enough; every device is optional', () => {
  const s = { startIdx: 0, ...DETAILS }
  expect(canCreate(s)).toBe(true) // no devices at all
  expect(canCreate({ ...s, ...LOGGER })).toBe(true)
  expect(canCreate({ ...s, name: '' })).toBe(false)
  expect(canCreate(s, ['Arjun Home'])).toBe(false)
})

test('batteriesOf and solarsOf read older single entries as one-entry lists', () => {
  expect(batteriesOf({ batteryInfo: BAT })).toEqual([BAT])
  expect(batteriesOf({ batteries: [BAT, BAT], batteryInfo: BAT })).toHaveLength(2)
  expect(batteriesOf({})).toEqual([])
  expect(solarsOf({ solar: SOL })).toEqual([SOL])
})

test('solarTotals adds up every solar entry', () => {
  expect(solarTotals({ solars: [{ ...SOL, count: 6, capacityKwp: 3.3 }, { ...SOL, count: 4, capacityKwp: 2.2 }] })).toEqual({ count: 10, kwp: 5.5 })
  expect(solarTotals({})).toEqual({ count: 0, kwp: 0 })
})

test('plantFrom: saves the device lists, the battery flag Home reads, and no setup-only fields', () => {
  const p = plantFrom({ startIdx: 3, listIdx: 5, request: 1, ...DETAILS, ...LOGGER, model: 'Solarverter Pro Eco', inverter: '12ABCDEF123456', category: 'hybrid',
    batteries: [BAT], solars: [SOL, SOL] })
  expect(p).toMatchObject({ name: 'Arjun Home', inverter: '12ABCDEF123456', category: 'hybrid', ssid: 'Home', battery: true,
    batteries: [BAT], solars: [SOL, SOL], sections: { inverter: 'done', logger: 'done' } })
  expect(p).not.toHaveProperty('startIdx')
  expect(p).not.toHaveProperty('listIdx')
  expect(p).not.toHaveProperty('request')
  const bare = plantFrom({ startIdx: 0, ...DETAILS, datalogger: 'SXLT2026A1B2C3D4E5F6', loggerType: 'lte', solars: [SOL] })
  expect(bare).toMatchObject({ model: '', inverter: '', ssid: '', battery: false, sections: { inverter: 'none', logger: 'done' } })
  expect(plantFrom({ startIdx: 0, ...DETAILS })).toMatchObject({ datalogger: '', sections: { inverter: 'none', logger: 'none' } }) // no data logger
})

test('otherSerials: every serial on the plant except the entry being edited', () => {
  const s = { startIdx: 0, inverter: 'INV', datalogger: 'LOG', batteries: [{ ...BAT, serials: ['B1'] }, { ...BAT, serials: ['B2'] }], solars: [{ ...SOL, serials: ['P1'] }] }
  expect(otherSerials(s, 'battery', 0)).toEqual(['INV', 'LOG', 'B2', 'P1'])
  expect(otherSerials(s, 'solar', 1)).toEqual(['INV', 'LOG', 'B1', 'B2', 'P1']) // a new solar entry
})

const D = { startIdx: 0, ...DETAILS }
const INV = { inverter: '12ABCDEF123456', category: 'hybrid' as const }

test('nextStep: scan, data logger and Wi-Fi for a Luminous inverter, then its battery, then solar', () => {
  expect(nextStep(D)).toBe('/add/devices')
  expect(nextStep({ ...D, ...INV })).toBe('/add/datalogger')
  expect(nextStep({ ...D, ...INV, datalogger: 'SXDL2026A1B2C3D4E5F6', loggerType: 'wifi' })).toBe('/add/wifi')
  expect(nextStep({ ...D, ...INV, datalogger: 'SXLT2026A1B2C3D4E5F6', loggerType: 'lte' })).toBe('/add/battery-scan') // mobile network: no Wi-Fi
  expect(nextStep({ ...D, ...INV, sections: { logger: 'none' } })).toBe('/add/battery-scan') // data logger skipped: not asked again
  expect(nextStep({ ...D, ...INV, ...LOGGER })).toBe('/add/battery-scan')
  expect(nextStep({ ...D, ...INV, ...LOGGER, category: 'on-grid' })).toBe('/add/solar-scan') // takes no battery
  expect(nextStep({ ...D, ...INV, ...LOGGER, batteries: [BAT] })).toBe('/add/solar-scan')
  expect(nextStep({ ...D, inverterBrand: 'Microtek', inverter: '' })).toBe('/add/battery-scan') // another brand: no Luminous logger, no Wi-Fi
})

test('nextStep: a Helios battery on its own gets a data logger that can be skipped, and no inverter', () => {
  const helios = { ...D, batteries: [{ ...BAT, serials: ['LMB1234567890'] }] }
  expect(nextStep(helios)).toBe('/add/datalogger')
  expect(nextStep({ ...helios, datalogger: 'SXDL2026A1B2C3D4E5F6', loggerType: 'wifi' })).toBe('/add/wifi')
  expect(nextStep({ ...helios, ...LOGGER })).toBe('/add/solar-scan')
  expect(nextStep({ ...helios, sections: { logger: 'none' } })).toBe('/add/solar-scan') // skipped
})

test('withoutLogger: a new inverter keeps the data logger of a Helios battery, not the one of the inverter it replaces', () => {
  expect(withoutLogger({ ...D, ...LOGGER })).toEqual({})
  expect(withoutLogger({ ...D, ...LOGGER, inverterBrand: 'Microtek', inverter: 'X1' })).toEqual({})
  expect(withoutLogger({ ...D, ...INV, ...LOGGER })).toMatchObject({ datalogger: undefined, sections: { logger: undefined } })
  expect(withoutLogger({ ...D, sections: { logger: 'none' } })).toMatchObject({ sections: { logger: undefined } }) // skipped before: asked for the inverter
})

test('supportsBattery: every type but on-grid; an unknown type is asked', () => {
  expect((['hybrid', 'off-grid', 'non-solar', undefined] as const).map(supportsBattery)).toEqual([true, true, true, true])
  expect(supportsBattery('on-grid')).toBe(false)
})

test('readScan: the first scanner takes an inverter and explains anything else', () => {
  expect(readScan(' 12abcdef 123456', 'devices')).toEqual({ kind: 'inverter' })
  expect(readScan('LMB1234567890', 'devices').error).toMatch(/Having a Helios battery/) // it has its own scan
  expect(readScan('LMB1234567890', 'battery-scan')).toEqual({ kind: 'battery' })
  expect(readScan('EX12345', 'devices')).toEqual({ kind: null }) // another brand, or a typo
  expect(readScan('', 'devices').error).toMatch(/enter/i)
  expect(readScan(DEMO_SERIAL.datalogger, 'devices').error).toMatch(/Scan your inverter first/)
  expect(readScan('LMP1234567890123', 'devices').error).toMatch(/solar panel/)
  expect(readScan(DEMO_SERIAL.datalogger, 'datalogger')).toEqual({ kind: 'datalogger' })
  expect(readScan('ABCD2026A1B2C3D4E5F6', 'datalogger')).toEqual({ kind: null }) // another brand's logger isn't accepted
  expect(readScan('SXDL2026', 'datalogger')).toEqual({ kind: 'datalogger' }) // too short: the screen says so
  expect(readScan('12ABCDEF123456', 'datalogger').error).toMatch(/looks like an inverter/)
  expect(readScan('LMB1234567890', 'inverter').error).toMatch(/looks like a battery/)
  expect(readScan('12ABCDEF123456', 'battery-scan').error).toMatch(/looks like an inverter/)
  expect(readScan(DEMO_SERIAL.datalogger, 'battery-scan').error).toMatch(/looks like a data logger/)
  expect(readScan('LMP1234567890123', 'solar-scan')).toEqual({ kind: 'panel' })
  expect(readScan('WR12345', 'solar-scan')).toEqual({ kind: null }) // another brand's panel
  expect(readScan('LMB1234567890', 'solar-scan').error).toMatch(/looks like a battery/)
})

test('inverterErrors: the serial is optional, the rest is required', () => {
  const ok = { brand: 'Microtek', model: 'E2+', type: 'Off-Grid', kva: 2, serial: '' }
  expect(inverterErrors(ok, [])).toEqual({})
  expect(Object.keys(inverterErrors({ brand: '', model: ' ', type: '', kva: undefined, serial: '' }, []))).toEqual(['brand', 'model', 'type', 'kva'])
  expect(inverterErrors({ ...ok, serial: 'ab 1' }, ['AB1']).serial).toMatch(/already added/)
})

test('hasLuminous: a Luminous inverter, or a Luminous battery proven by its serial', () => {
  const lum = { ...BAT, brand: 'Luminous', serials: ['LMB1234567890'] }, exide = { ...BAT, brand: 'Exide', serials: ['EX1'] }
  const other = { inverterBrand: 'Microtek', inverter: '' }
  expect(hasLuminous(INV)).toBe(true)
  expect(hasLuminous({ ...INV, batteries: [exide] })).toBe(true)
  expect(hasLuminous({ ...other, batteries: [lum] })).toBe(true)
  expect(hasLuminous({ batteries: [exide, lum] })).toBe(true) // one is enough
  expect(hasLuminous({})).toBe(false)
  expect(hasLuminous({ inverterBrand: 'Microtek', inverter: '12ABCDEF123456' })).toBe(false) // another brand, whatever serial was typed
  expect(hasLuminous({ ...other, batteries: [exide] })).toBe(false)
  expect(hasLuminous({ batteries: [{ ...lum, serials: [] }] })).toBe(false) // picked the brand, no proof
  expect(hasLuminous({ batteries: [{ ...lum, brand: 'Exide' }] })).toBe(false)
})

test('nextStep: a plant with no Luminous device is sent to scan one', () => {
  const exide = { ...BAT, brand: 'Exide', serials: [] }, other = { inverterBrand: 'Microtek', inverter: '' }
  expect(nextStep({ ...D, ...other, category: 'on-grid' })).toBe('/add/battery-scan') // even though on-grid takes no battery
  expect(nextStep({ ...D, batteries: [exide] })).toBe('/add/inverter')
  expect(nextStep({ ...D, ...other, batteries: [exide] })).toBe('/add/devices') // a draft from before this rule
  expect(nextStep({ ...D, ...other, batteries: [{ ...BAT, brand: 'Luminous', serials: ['LMB1234567890'] }] })).toBe('/add/solar-scan')
})

test('loggerTypeOf: Wi-Fi or LTE from the prefix', () => {
  expect(['SXDL2026A1B2C3D4E5F6', 'sxlt2026a1b2c3d4e5f6'].map(loggerTypeOf)).toEqual(['wifi', 'lte'])
})

test('live data needs a data logger; older plants have one', () => {
  const p = plantFrom({ ...D, batteries: [BAT] })
  expect([hasInverter(p), hasLiveData(p)]).toEqual([false, false])
  const other = plantFrom({ ...D, inverterBrand: 'Microtek', model: 'E2+' })
  expect([hasInverter(other), hasLiveData(other), other.sections?.inverter]).toEqual([true, false, 'done'])
  expect(hasLiveData(plantFrom({ ...D, ...INV, ...LOGGER }))).toBe(true)
  expect(hasLiveData(plantFrom({ ...D, ...LOGGER, batteries: [BAT] }))).toBe(false) // a Helios battery's logger sends only the battery's readings
  expect(hasLiveData({})).toBe(true)
  expect(hasLiveData(undefined)).toBe(true)
  expect(hasLiveData({ deactivated: true })).toBe(false)
})

test('stringsWarning: panels in series x strings in parallel should make the number of panels', () => {
  expect(stringsWarning(10, 5, 2)).toBeUndefined()
  expect(stringsWarning(10, 5, undefined)).toBeUndefined()
  expect(stringsWarning(undefined, 5, 2)).toBeUndefined()
  expect(stringsWarning(10, 4, 3)).toBe('3 strings of 4 panels make 12 panels, not 10. Check the numbers.')
  expect(stringsWarning(10, 1, 1)).toBe('1 string of 1 panel makes 1 panel, not 10. Check the numbers.')
})

test('saving a customer\'s device keeps the draft\'s own fields off the plant', () => {
  expect(plantFrom({ startIdx: 0, edit: -1, managed: 'si-1', inverter: 'X' })).not.toHaveProperty('managed')
})
