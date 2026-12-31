// Device Information: everything Add Plant asked about a device, and the form where its owner changes it.
import { formatDate } from './date'
import { day, na, type Battery, type Device, type Panels } from './devices'
import { batteriesOf, hasLiveData, inverterCategoryOf, loggerTypeOf, readScan, solarsOf, type PlantSetup } from './onboarding'
import { DEMO_MODEL, cleanSerial, serialError, type BatteryInfo, type Device as SerialDevice, type InverterCategory, type Plant, type SolarInfo } from './plant'
import { countPanels, serialsOf, stringsNote } from './siteLayout'

/** `photos` are shown in place of the value when there are any. */
export type InfoRow = { label: string; subtext?: string; value: string; photos?: string[] }
export type InfoGroup = { title?: string; rows: InfoRow[] }

const CATEGORY: Record<InverterCategory, string> = { hybrid: 'Hybrid', 'off-grid': 'Off-Grid', 'on-grid': 'On-Grid', 'non-solar': 'Non-Solar' }
const TRACKING = { none: 'None', single: 'Single-Axis', dual: 'Dual-Axis' }

/** The entry behind a device. Plants from before Add Plant saved none, so theirs starts from what the page already shows. */
const solarEntry = (p: Plant, d: Panels): SolarInfo => solarsOf(p)[d.entry ?? 0] ?? startSolar(d)
function startSolar(d: Panels): SolarInfo {
  const layout = d.panels.grid.map((row) => row.map((x) => x && { flat: x.flat, serial: x.serial, string: d.panels.strings.find((g) => g.panels.includes(x.name))?.no }))
  return { count: d.count ?? 0, capacityKwp: d.capacityKwp ?? 0, specs: { model: d.model }, layout, serials: serialsOf(layout), images: [] }
}
const batteryEntry = (p: Plant, d: Battery): BatteryInfo => batteriesOf(p)[d.entry ?? 0] ?? { brand: 'Luminous', type: 'Lithium-ion', count: 1, capacity: d.capacityKwh ?? 0, serials: [], images: [] }

/** Where a device's details are changed: the Add Plant form that holds them, with the draft that opens it on this device.
 *  A Luminous inverter's and data logger's details come from their serial number, so that is what's changed (`serial`). */
export function editForm(d: Device, p: Plant): { route: string; setup: Partial<PlantSetup> } | { serial: SerialDevice } {
  const entry = 'entry' in d ? d.entry ?? 0 : 0
  if (d.kind === 'panels') return { route: '/add/solar', setup: { entry, solar: undefined, solars: solarsOf(p).length ? solarsOf(p) : [solarEntry(p, d)] } }
  if (d.kind === 'battery') return { route: '/add/battery', setup: { entry, batteryInfo: undefined, batteries: batteriesOf(p).length ? batteriesOf(p) : [batteryEntry(p, d)] } }
  return d.kind === 'inverter' && p.inverterBrand ? { route: '/add/inverter-details', setup: { entry } } : { serial: d.kind === 'logger' ? 'datalogger' : 'inverter' }
}

/** Why a typed serial can't replace a Luminous inverter's or data logger's. `taken`: the same kind of serial on the user's other plants. */
export function serialEditError(kind: SerialDevice, raw: string, taken: string[]) {
  const r = readScan(raw, kind)
  return r.error ?? serialError(raw, kind, taken) ?? (r.kind === null ? 'Enter a valid Luminous serial number' : undefined)
}

/** The plant with that serial number changed, along with what the number says about the device. */
export function withSerial(p: Plant, kind: SerialDevice, raw: string): Plant {
  const v = cleanSerial(raw)
  if (kind === 'inverter') return { ...p, inverter: v, model: DEMO_MODEL, category: inverterCategoryOf(v) ?? undefined }
  const loggerType = loggerTypeOf(v)
  return { ...p, datalogger: v, loggerType, ...(loggerType === 'lte' && { ssid: '', networks: undefined }) } // LTE uses the mobile network
}

/** What the owner entered; `na` is for what the device should have told us. */
const entered = (v: string | undefined) => v?.trim() || 'Not added'
const installed = (v: boolean | undefined) => entered(v === undefined ? undefined : v ? 'Installed' : 'Not Installed')

/** `p`: the owner's plant; family members see the device's own details only. */
export function deviceInfo(d: Device, p?: Plant): InfoGroup[] {
  const firmware: InfoRow = { label: 'Firmware Version', subtext: 'The software inside the device', value: na('firmware' in d ? d.firmware : null) }
  const on: InfoRow = { label: 'Installed On', value: 'installedOn' in d ? day(d.installedOn) : na(null) }
  const records = (x: SolarInfo | BatteryInfo, photos: string): InfoRow[] => [
    { label: 'Serial Numbers', value: entered(x.serials.join(', ')) },
    { label: 'Purchase Bill', value: entered(x.bill), photos: x.billUrl ? [x.billUrl] : undefined },
    { label: photos, value: entered(undefined), photos: x.images },
  ]
  switch (d.kind) {
    case 'inverter': {
      const other = !!p?.inverterBrand, type = p && (p.category ?? (other ? undefined : inverterCategoryOf(d.serial) ?? undefined))
      return [{ rows: [
        ...(p ? [{ label: 'Brand', value: p.inverterBrand ?? 'Luminous' }] : []),
        { label: 'Model', value: p?.inverterBrand ? p.model : d.model },
        ...(p ? [{ label: 'Inverter Type', value: type ? CATEGORY[type] : other ? entered(undefined) : na(null) }] : []),
        { label: 'Serial Number', value: other ? entered(d.serial) : na(d.serial) },
        { label: 'Capacity', subtext: 'Most power it can handle at once', value: na(d.capacityKva, 'kVA') },
        firmware, on,
      ] }]
    }
    case 'panels': {
      const count: InfoRow = { label: 'Number of Panels', value: na(d.count, '', 0) }, capacity: InfoRow = { label: 'Total Capacity', subtext: 'Most power in full sun', value: na(d.capacityKwp, 'kWp') }
      if (!p) return [{ rows: [{ label: 'Panel Model', value: d.model }, count, capacity, on] }]
      const x = solarEntry(p, d), placed = x.layout ? countPanels(x.layout) : 0
      return [
        { title: 'Panels', rows: [
          { label: 'Brand', value: entered(x.specs?.brand) },
          { label: 'Panel Model', value: entered(x.specs?.model) },
          { label: 'Panel Wattage', value: entered(x.specs?.wp && `${x.specs.wp} Wp`) },
          { label: 'Panel Technology', value: entered(x.specs?.tech) },
          count, capacity,
        ] },
        { title: 'Setup', rows: [
          { label: 'Panels in Series', subtext: 'In each string', value: entered(x.series ? String(x.series) : undefined) },
          { label: 'Strings in Parallel', value: entered(x.parallel ? String(x.parallel) : undefined) },
          ...(placed ? [{ label: 'Panel Layout', value: `${placed} ${placed === 1 ? 'panel' : 'panels'}${stringsNote(x.layout!)}` }] : []),
          { label: 'Orientation', value: entered(x.orientation) },
          { label: 'Tilt Angle', value: entered(x.tilt === undefined ? undefined : `${x.tilt}°`) },
          { label: 'Installation Place', value: entered(x.installation) },
          { label: 'Solar Tracking', value: entered(x.tracking && TRACKING[x.tracking]) },
          { label: 'Earthing System', value: installed(x.earthing) },
          { label: 'Lightning Arrester', value: installed(x.arresters) },
          on,
        ] },
        { title: 'Records', rows: records(x, 'Panel Photos') },
      ]
    }
    case 'battery': {
      const capacity: InfoRow = { label: 'Total Capacity', subtext: 'How much energy it can store', value: na(d.capacityKwh, 'kWh') }
      const readings: InfoRow[] = [
        ...((!p || hasLiveData(p)) && d.healthPct !== null ? [{ label: 'Battery Health', subtext: 'Capacity it still holds vs. new', value: `${d.healthPct}%` }] : []),
        ...(!p || hasLiveData(p) ? [{ label: 'Reserve Level', subtext: 'Kept for power cuts', value: na(d.reservePct, '%', 0).replace(' %', '%') }] : []),
        ...(d.tempC !== null ? [{ label: 'Temperature', value: `${d.tempC} °C` }] : []),
      ]
      if (!p) return [{ rows: [{ label: 'Model', value: d.model }, capacity, ...readings, on] }]
      const x = batteryEntry(p, d)
      return [
        { title: 'Battery', rows: [
          { label: 'Brand', value: x.brand }, { label: 'Battery Type', value: x.type }, { label: 'Number of Batteries', value: String(x.count) }, capacity,
          { label: 'Backup Capacity', value: entered(x.backupCapacity ? na(x.backupCapacity, 'kWh') : undefined) },
          ...readings, on,
        ] },
        { title: 'Records', rows: [{ label: 'Purchase Date', value: entered(x.purchased && formatDate(new Date(`${x.purchased}T00:00`))) }, ...records(x, 'Battery Photos')] },
      ]
    }
    case 'logger': return [{ rows: [{ label: 'Model', value: d.model }, { label: 'Serial Number', value: d.serial }, firmware] }]
  }
}
