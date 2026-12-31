// Add Plant onboarding rules (plan docs/superpowers/plans/2026-12-18-add-plant-onboarding.md, Phase 1). Pure: screens read these.
import { cleanSerial, type Address, type BatteryInfo, type InverterCategory, type LoggerType, type Plant, type PlantType, type SolarInfo } from './plant'

/** The add-plant draft. Same shape as `Session.setup`, plus `edit` (a plant index: adding devices to an existing plant) and
 *  `listIdx` (the history index of the page they are added from, where device screens return). `request`: a partner's onboarding request, so the
 *  plant goes to that customer. `entry`: with `edit`, the battery or panel set whose saved details are being filled in, instead of adding one.
 *  `managed`: with `edit`, the partner's customer plant (by its id) that is being changed, in place of one of the user's own. */
export type PlantSetup = Partial<Plant> & { startIdx: number; logger?: number; edit?: number; listIdx?: number; request?: number; entry?: number; managed?: string }

/** Battery banks and panel sets. Plants from flow v1 kept one of each in `batteryInfo` / `solar`. */
export const batteriesOf = (p: Pick<Plant, 'batteries' | 'batteryInfo'>) => p.batteries ?? (p.batteryInfo ? [p.batteryInfo] : [])
export const solarsOf = (p: Pick<Plant, 'solars' | 'solar'>) => p.solars ?? (p.solar ? [p.solar] : [])

/** The plant's panel count and installed capacity: every solar entry added up. */
export const solarTotals = (p: Pick<Plant, 'solars' | 'solar'>) => solarsOf(p).reduce((t, x) =>
  ({ count: t.count + x.count, kwp: Math.round((t.kwp + x.capacityKwp) * 100) / 100 }), { count: 0, kwp: 0 })

/** The data logger counts once it can send data: an LTE logger at once, a Wi-Fi one once Wi-Fi setup connects
 *  (`sections.logger` done; `ssid` alone is only the network picked before the password). */
export const loggerReady = (s: Partial<Plant>) => !!s.datalogger && (s.loggerType === 'lte' || s.sections?.logger === 'done')

/** Any inverter: a Luminous one has its serial, another brand's its brand (its serial is optional). */
export const hasInverter = (s: Partial<Plant>) => !!s.inverter || !!s.inverterBrand

export const isLuminous = (brand: string | undefined) => brand?.trim().toLowerCase() === 'luminous'

/** A plant needs at least one Luminous inverter or battery. A battery counts once one of its serials is a Luminous one: the brand alone can be picked by anyone. */
export const hasLuminous = (s: Partial<Plant>) => luminousInverter(s)
  || batteriesOf(s).some((b) => isLuminous(b.brand) && b.serials.some((x) => luminousBattery(x)))

const luminousInverter = (s: Partial<Plant>) => !!s.inverter && !s.inverterBrand

/** The whole plant's readings come through the data logger on a Luminous inverter; one on a Helios battery sends only that battery's.
 *  Plants from before Add Plant (no `sections`) all have one. */
export const hasLiveData = (p: Partial<Plant> | undefined) => !p?.deactivated && (!p?.sections || (!!p.datalogger && luminousInverter(p)))

/** What a newly added inverter does to the data logger: the one from the Luminous inverter it replaces is dropped (its own is scanned next); a Helios battery's stays. */
export const withoutLogger = (s: Partial<Plant>): Partial<Plant> => (loggerReady(s) && !luminousInverter(s) ? {}
  : { datalogger: undefined, loggerType: undefined, ssid: undefined, sections: { ...s.sections, logger: undefined } })

/** Helios is Luminous's lithium battery: its built-in Bluetooth lets a phone nearby read it, down to each cell. */
export const isHelios = (b: BatteryInfo) => isLuminous(b.brand) && b.type === 'Lithium-ion'
export const hasHeliosReadings = (p: Partial<Plant>) => !p.deactivated && batteriesOf(p).some(isHelios)

/** Only on-grid inverters take no battery. An unknown type counts as taking one, so the customer is asked. */
export const supportsBattery = (c: InverterCategory | undefined) => c !== 'on-grid'

/** Where setup goes next, from what the draft already has (flow v3). A skipped data logger is `sections.logger: 'none'`; Skip on the
 *  battery scanner goes to the panels itself. */
export function nextStep(s: Partial<Plant>) {
  const battery = batteriesOf(s).length > 0
  if (hasInverter(s) === battery && !hasLuminous(s)) return '/add/devices' // nothing yet, or (an old draft) both from other brands
  if (!hasLuminous(s) && !hasInverter(s)) return '/add/inverter'
  // A Luminous inverter, or a Helios battery on its own (its own journey: no inverter is asked for).
  if (!s.inverterBrand && !loggerReady(s) && s.sections?.logger !== 'none') return s.datalogger ? '/add/wifi' : '/add/datalogger'
  return hasInverter(s) && !battery && (supportsBattery(s.category) || !hasLuminous(s)) ? '/add/battery-scan' : '/add/solar-scan'
}

export type SerialKind = 'inverter' | 'datalogger' | 'battery' | 'panel'
export type SerialInfo = { kind: SerialKind | null; category?: InverterCategory; loggerType?: LoggerType; luminous: boolean }

// shortcut: placeholder codes and formats until Q-1/Q-2 are answered (plan §10); replace with the real tables.
// Inverter: 14 characters, access code is the 3rd. Logger: 20, prefix SXDL = Wi-Fi, SXLT = LTE. Luminous battery: LMB + 10, panel: LMP + 13.
const CATEGORY_CODE: Record<string, InverterCategory> = { A: 'hybrid', B: 'on-grid', C: 'off-grid', D: 'non-solar' }
const LOGGER_PREFIX: Record<string, LoggerType> = { SXDL: 'wifi', SXLT: 'lte' }

/** What a scanned or typed serial is, from its format alone. kind null: not recognised (another brand, or a typo). */
export function classifySerial(raw: string): SerialInfo {
  const v = cleanSerial(raw)
  if (!/^[A-Z0-9]+$/.test(v)) return { kind: null, luminous: false }
  if (/^LMB[A-Z0-9]{10}$/.test(v)) return { kind: 'battery', luminous: true }
  if (/^LMP[A-Z0-9]{13}$/.test(v)) return { kind: 'panel', luminous: true }
  // Length alone isn't enough: another brand's battery or panel serial can share it. Needs a known code or prefix.
  if (v.length === 14 && CATEGORY_CODE[v[2]]) return { kind: 'inverter', category: CATEGORY_CODE[v[2]], luminous: true }
  if (v.length === 20 && LOGGER_PREFIX[v.slice(0, 4)]) return { kind: 'datalogger', loggerType: LOGGER_PREFIX[v.slice(0, 4)], luminous: true }
  return { kind: null, luminous: false }
}

const KIND_NAME: Record<SerialKind, string> = { inverter: 'an inverter', datalogger: 'a data logger', battery: 'a battery', panel: 'a solar panel' }
const LABEL: Record<SerialKind, string> = { inverter: 'inverter', datalogger: 'data logger', battery: 'battery', panel: 'solar panel' }

/** A message when the serial is clearly a different device from the one this step asks for; undefined otherwise. */
export function wrongKindError(raw: string, expected: SerialKind) {
  const { kind } = classifySerial(raw)
  return kind && kind !== expected ? `This looks like ${KIND_NAME[kind]} serial. Scan the ${LABEL[expected]} label.` : undefined
}

/** The scanner's uses, named by route: the first scan (an inverter), an inverter for a plant that has a battery, its data logger, a battery, a solar panel. */
export type ScanTarget = 'devices' | 'inverter' | 'datalogger' | 'battery-scan' | 'solar-scan'

/** What a scanned or typed serial leads to: a device, a reason it can't be used here, or kind null when it isn't recognised. */
export function readScan(raw: string, target: ScanTarget): { kind?: SerialKind | null; error?: string } {
  if (!cleanSerial(raw)) return { error: 'Enter a serial number' }
  const { kind } = classifySerial(raw)
  if (target === 'datalogger') { // only a Luminous one works; a serial of the wrong length is explained by the screen
    if (kind === null && cleanSerial(raw).length === 20) return { kind }
    const error = wrongKindError(raw, 'datalogger')
    return error ? { error } : { kind: 'datalogger' }
  }
  if (kind === null) return { kind }
  const expected = target === 'battery-scan' ? 'battery' : target === 'solar-scan' ? 'panel' : 'inverter'
  if (kind === 'datalogger' && expected === 'inverter') return { error: 'This is a data logger serial. Scan your inverter first, then its data logger.' }
  if (kind === 'panel' && expected !== 'panel') return { error: 'This is a solar panel serial. You can add panels separately.' }
  if (kind === 'battery' && target === 'devices') return { error: 'This is a battery serial. Use “Having a Helios battery?” to add it.' }
  const error = wrongKindError(raw, expected)
  return error ? { error } : { kind }
}

const count = (n: number | undefined) => Number.isInteger(n) && n! >= 1
const positive = (n: number | undefined) => typeof n === 'number' && n > 0
// Local calendar date as YYYY-MM-DD, the same form as BatteryInfo.purchased.
export const isoDay = (d: Date) => `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export type BatteryField = 'brand' | 'type' | 'count' | 'capacity' | 'backup' | 'purchased' | 'serials'
const compact = <K extends string>(e: Partial<Record<K, string | undefined>>) =>
  Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as Partial<Record<K, string>>

/** Battery step errors, by field; empty when the section can be completed. Capacities are kWh for the whole bank (Q-11). */
export function batteryErrors(b: Partial<BatteryInfo>, now = new Date()) {
  return compact<BatteryField>({
    brand: b.brand?.trim() ? undefined : 'Choose the battery brand',
    type: b.type?.trim() ? undefined : 'Choose the battery type',
    count: count(b.count) ? undefined : 'Enter the number of batteries',
    capacity: positive(b.capacity) ? undefined : 'Enter the total capacity in kWh',
    backup: b.backupCapacity === undefined ? undefined : !positive(b.backupCapacity) ? 'Enter a backup capacity above 0'
      : positive(b.capacity) && b.backupCapacity > b.capacity! ? "Backup capacity can't be more than the total capacity" : undefined,
    purchased: b.purchased && b.purchased > isoDay(now) ? "The purchase date can't be in the future" : undefined,
    serials: count(b.count) && (b.serials?.length ?? 0) > b.count! ? "You've added more serial numbers than batteries" : undefined,
  })
}

export type InverterField = 'brand' | 'model' | 'type' | 'kva' | 'serial'
/** Another brand's inverter, typed in. Only the serial is optional. */
export const inverterErrors = (d: { brand: string; model: string; type: string; kva?: number; serial: string }, others: string[]) => compact<InverterField>({
  brand: d.brand.trim() ? undefined : 'Choose the inverter brand',
  model: d.model.trim() ? undefined : 'Enter the inverter model',
  type: d.type ? undefined : 'Choose the inverter type',
  kva: positive(d.kva) ? undefined : 'Enter the capacity in kVA',
  serial: d.serial.trim() ? serialListError(d.serial, [], others) : undefined,
})

const MAX_FILE_MB = 10
/** Why a picked file can't be attached (Q-12): the bill is an image or PDF, photos are images; 10 MB each. */
export function fileError(f: { type: string; size: number }, kind: 'bill' | 'image') {
  const image = f.type.startsWith('image/')
  if (kind === 'bill' && !image && f.type !== 'application/pdf') return 'Attach the bill as an image or PDF'
  if (kind === 'image' && !image) return 'Choose a photo'
  return f.size > MAX_FILE_MB * 1024 * 1024 ? `Files can be up to ${MAX_FILE_MB} MB` : undefined
}

// shortcut: every Luminous battery reads as Lithium-ion; look the model up in the product catalogue once there is one.
/** Brand and type for a recognised Luminous battery serial; null for any other serial. */
export const luminousBattery = (serial: string) => (classifySerial(serial).kind === 'battery' ? { brand: 'Luminous', type: 'Lithium-ion' } : null)

export type SolarField = 'count' | 'capacity' | 'wp' | 'tilt' | 'serials'

/** Solar step errors, by field. Count and total kWp are required; specs, serials and the rest are optional. No panel maximum (Q-9). */
export function solarErrors(s: Partial<SolarInfo>) {
  const wp = s.specs?.wp?.trim()
  return compact<SolarField>({
    count: count(s.count) ? undefined : 'Enter the number of panels',
    capacity: positive(s.capacityKwp) ? undefined : 'Enter the total installed capacity in kWp',
    wp: wp && !positive(Number(wp)) ? 'Enter the panel wattage above 0' : undefined,
    tilt: s.tilt === undefined || (s.tilt >= 0 && s.tilt <= 90) ? undefined : 'Enter a tilt angle from 0 to 90 degrees',
    serials: count(s.count) && (s.serials?.length ?? 0) > s.count! ? "You've added more serial numbers than panels" : undefined,
  })
}

/** A warning (never a block, Q-11) when panels × Wp is more than 10% off the stated total. */
export function capacityWarning(n: number | undefined, wp: number | undefined, kwp: number | undefined) {
  if (!count(n) || !positive(wp) || !positive(kwp)) return undefined
  const made = Math.round((n! * wp!) / 100) / 10
  return Math.abs(made - kwp!) / kwp! > 0.1 ? `${n} panels of ${wp} Wp make ${made} kWp, not ${kwp} kWp. Check the numbers.` : undefined
}

const some = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
/** The same kind of warning when the strings entered don't add up to the number of panels. */
export function stringsWarning(n: number | undefined, series: number | undefined, parallel: number | undefined) {
  if (!count(n) || !count(series) || !count(parallel) || series! * parallel! === n) return undefined
  return `${some(parallel!, 'string')} of ${some(series!, 'panel')} ${parallel === 1 ? 'makes' : 'make'} ${some(series! * parallel!, 'panel')}, not ${n}. Check the numbers.`
}

// shortcut: every Luminous panel reads as the Mono PERC 540 Wp; look the model up in the product catalogue once there is one.
/** Specs for a recognised Luminous panel serial; null for any other serial. */
export const luminousPanel = (serial: string) =>
  (classifySerial(serial).kind === 'panel' ? { brand: 'Luminous', model: 'Mono PERC 540 Wp', wp: '540', tech: 'Mono PERC' } : null)

// shortcut: a serial ending in 0 reads as not working; ask the backend for the panel's real status once there is one.
/** Whether a recognised Luminous panel works; undefined for other brands, which we can't check. */
export const panelWorks = (serial: string) => (luminousPanel(serial) ? !cleanSerial(serial).endsWith('0') : undefined)

/** Serials pasted as a list (one per line, or comma/semicolon separated): the good ones are added in order, the rest reported. */
export function addSerials(text: string, list: string[], check: (serial: string, list: string[]) => string | undefined) {
  const rejected: { serial: string; error: string }[] = []
  for (const raw of text.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean)) {
    const error = check(raw, list)
    if (error) rejected.push({ serial: cleanSerial(raw), error })
    else list = [...list, cleanSerial(raw)]
  }
  return { list, rejected }
}

/** Error for one more serial in a battery or panel list: empty, or already in this list or among `others` (inverter, logger, the other list). */
export function serialListError(serial: string, list: string[], others: string[]) {
  const v = cleanSerial(serial)
  if (!v) return 'Enter a serial number'
  if (!/^[A-Z0-9]+$/.test(v)) return 'Use letters and numbers only'
  return [...list, ...others].some((x) => cleanSerial(x) === v) ? 'This serial number is already added' : undefined
}

export type PlantField = 'name' | 'type' | 'location' | 'house' | 'pin' | 'city' | 'state' | 'line'
const filled = (v: string | undefined) => !!v?.trim()

/** Plant Details errors, by field; empty when every field is fine. All fields are required (Q-13). Names are unique per user (Q-14). */
export function plantDetailsErrors(d: { name?: string; type?: PlantType; address?: Partial<Address> }, takenNames: string[]) {
  const a = d.address ?? {}, name = d.name?.trim().toLowerCase()
  const e: Partial<Record<PlantField, string>> = {
    name: !name ? 'Enter a plant name' : takenNames.some((n) => n.trim().toLowerCase() === name) ? 'You already have a plant with this name' : undefined,
    type: d.type ? undefined : 'Choose the plant type',
    location: typeof a.lat === 'number' && typeof a.lng === 'number' ? undefined : "Add your plant's location",
    house: filled(a.house) ? undefined : 'Enter the house number',
    pin: /^[1-9]\d{5}$/.test((a.pin ?? '').replace(/\s/g, '')) ? undefined : 'Enter a 6-digit PIN code',
    city: filled(a.city) ? undefined : 'Enter the city',
    state: filled(a.state) ? undefined : 'Enter the state',
    line: filled(a.line) ? undefined : 'Enter the address',
  }
  return Object.fromEntries(Object.entries(e).filter(([, v]) => v)) as Partial<Record<PlantField, string>>
}

/** The plant can be created with valid details; every device is optional (flow v2). */
export const canCreate = (s: PlantSetup, takenNames: string[] = []) =>
  !Object.keys(plantDetailsErrors(s, takenNames)).length

/** The inverter's category from its access code; null when the code isn't recognised (the step still accepts the serial). */
export const inverterCategoryOf = (serial: string) => classifySerial(serial).category ?? null

/** The data logger's type from its prefix (`readScan` refuses any other prefix). */
export const loggerTypeOf = (serial: string): LoggerType => LOGGER_PREFIX[cleanSerial(serial).slice(0, 4)] ?? 'wifi'

/** The plant to save from a finished draft. No inverter: model and serial are '' (the Plant type keeps them required). LTE: no ssid.
 *  `sections` marks it as an Add Plant plant, so the Devices page lists only what was added. */
export function plantFrom(s: PlantSetup): Plant {
  const { startIdx: _, logger: __, edit: ___, listIdx: ____, request: _r, entry: _e, managed: _m, batteryInfo: _b, solar: _s, ...p } = s
  const batteries = batteriesOf(s), solars = solarsOf(s)
  return { ...p, model: s.model ?? '', inverter: s.inverter ?? '', datalogger: s.datalogger ?? '', ssid: s.ssid ?? '',
    batteries, solars, battery: batteries.length > 0, // the flag Home and Energy read
    sections: { inverter: hasInverter(s) ? 'done' : 'none', logger: s.datalogger ? 'done' : 'none' } }
}

/** The plant after filling in one device's details: no device is added, so what it has (`sections`, `battery`) stays as it was. */
export const saveEntry = (old: Plant, s: PlantSetup): Plant => ({ ...old, ...plantFrom(s), sections: old.sections, battery: old.battery })

/** Serials already on the plant (inverter, logger, every battery and solar entry) except the entry being edited: a form's duplicates check. */
export const otherSerials = (s: Partial<Plant>, kind: 'battery' | 'solar', idx: number) => [s.inverter ?? '', s.datalogger ?? '',
  ...batteriesOf(s).flatMap((b, i) => (kind === 'battery' && i === idx ? [] : b.serials)),
  ...solarsOf(s).flatMap((p, i) => (kind === 'solar' && i === idx ? [] : p.serials))].filter(Boolean)
