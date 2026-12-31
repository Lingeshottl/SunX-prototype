// Add plant (Figma "Add plant" section). Scanning is simulated: these demo values stand in for a real QR read.
import type { Grid } from './siteLayout'
import type { PlantFile } from './files'
import type { Invite } from './family'
import type { BatterySettings } from './devices'
import type { Tariff } from './tariff'

export type Device = 'inverter' | 'datalogger'
export const SERIAL_LENGTH: Record<Device, number> = { inverter: 14, datalogger: 20 }
export const DEMO_SERIAL: Record<Device, string> = { inverter: '12ABCDEF123456', datalogger: 'SXDL2026A1B2C3D4E5F6' }
// shortcut: every serial resolves to the Figma sample model; look it up from the product catalogue once there is a backend.
export const DEMO_MODEL = 'Solarverter Pro Eco'
export const WIFI_MIN = 8 // WPA2 minimum

// Sharing is per plant and view-only; `family` holds this plant's invites. `name` is optional until plants can be renamed.
// `ssid` is the network the data logger is on now; `networks` every network it has saved (Data Logger Settings).
export type Plant = { model: string; inverter: string; datalogger: string; ssid: string; networks?: string[]; name?: string; photo?: string; family?: Invite[]; battery?: boolean; tariff?: Tariff
  panelSerials?: Partial<Record<string, string>> // panels that aren't in a saved layout, by `solar entry:panel`, both from 0
  deviceNames?: Partial<Record<string, string>> // custom names by device id (demoDevices), e.g. "Rooftop inverter"
  batterySettings?: BatterySettings
  info?: Partial<Record<InfoField, string>>
  // Add Plant onboarding (plan 2026-12-18-add-plant-onboarding §9.1). All optional so older plants keep working.
  type?: PlantType; address?: Address; category?: InverterCategory; loggerType?: LoggerType
  inverterBrand?: string; inverterKva?: number // another brand's inverter, typed in: it has no Luminous data logger, so no live data
  batteries?: BatteryInfo[]; solars?: SolarInfo[] // one entry per battery bank / panel set (flow v2)
  batteryInfo?: BatteryInfo; solar?: SolarInfo // flow v1 single entries: read through batteriesOf / solarsOf
  sections?: Partial<Record<Section, SectionState>>
  deactivated?: boolean // paused by the owner: kept with its settings, but shows no readings until activated again
  files?: PlantFile[] // Plant Settings › Plant Files; unset = the demo set
  partner?: { name: string; since: number } | null // service partner with access; unset = the demo partner, null = removed
  partnerAnswered?: boolean // the partner's request for more access was approved or declined
}

export type InverterCategory = 'on-grid' | 'off-grid' | 'hybrid' | 'non-solar'
export type PlantType = 'residential' | 'commercial' | 'industrial'
export type LoggerType = 'wifi' | 'lte'
export type Section = 'inverter' | 'logger' | 'battery' | 'solar'
/** pending: skipped, add later · none: not installed · na: the inverter category rules it out · done */
export type SectionState = 'pending' | 'none' | 'na' | 'done'
export type Address = { house?: string; pin: string; city: string; state: string; line: string; lat?: number; lng?: number }
export type BatteryInfo = { brand: string; type: string; count: number; capacity: number; backupCapacity?: number
  serials: string[]; purchased?: string /* ISO date */; bill?: string /* file name */; billUrl?: string /* its preview, when it is an image */; images: string[] }
export type SolarInfo = { count: number; capacityKwp: number; series?: number /* panels in each string */; parallel?: number /* strings */; serials: string[]; specs?: Partial<Record<'brand' | 'model' | 'wp' | 'tech', string>>
  orientation?: string; tilt?: number /* degrees, 0 = flat */; earthing?: boolean; arresters?: boolean; installation?: string; tracking?: 'none' | 'single' | 'dual'; layout?: Grid; bill?: string /* file name */; billUrl?: string /* its preview, when it is an image */; images: string[] }

export const MAX_NETWORKS = 3 // a data logger saves up to 3 Wi-Fi networks

// shortcut: plants without a saved list start with their own network plus a demo hotspot; read the list from the data logger once it reports.
export const savedNetworks = (p: Pick<Plant, 'ssid' | 'networks'>) => p.networks ?? [p.ssid, ...(p.ssid === 'John Hotspot' ? [] : ['John Hotspot'])]

/** The plant after saving a network. Already saved (a password change) or full (the screens block a 4th): unchanged. */
export function addNetwork<P extends Pick<Plant, 'ssid' | 'networks'>>(p: P, name: string): P {
  const list = savedNetworks(p)
  return list.includes(name) || list.length >= MAX_NETWORKS ? { ...p, networks: list } : { ...p, networks: [...list, name] }
}

/** The plant after forgetting a network; forgetting the one in use moves the logger to the next saved one. The last network can't be forgotten. */
export function forgetNetwork<P extends Pick<Plant, 'ssid' | 'networks'>>(p: P, name: string): P {
  const networks = savedNetworks(p).filter((n) => n !== name)
  return networks.length ? { ...p, networks, ssid: p.ssid === name ? networks[0] : p.ssid } : p
}

/** Plant details the owner can edit on General Information (the rest come from the system). */
export type InfoField = 'investment' | 'integratorPhone' | 'thirdPartyId' | 'integratorId'

/** Error for an edited plant detail, or undefined when it's fine. Optional fields may be left empty. */
export function infoError(field: InfoField | 'name', raw: string) {
  const v = raw.trim()
  if (field === 'name') return v ? undefined : 'Enter a plant name'
  if (!v) return undefined
  if (field === 'investment') return /^\d+$/.test(v.replace(/,/g, '')) ? undefined : 'Enter the amount in rupees, numbers only'
  if (field === 'integratorPhone') return /^[6-9]\d{9}$/.test(v.replace(/\s/g, '')) ? undefined : 'Enter a 10-digit mobile number'
  if (field === 'thirdPartyId') return /^[A-Z]{5}\d{4}$/.test(v.toUpperCase()) ? undefined : 'Use the format ABCDE1234'
  return /^[A-Za-z0-9-]{1,20}$/.test(v) ? undefined : 'Use up to 20 letters, numbers or dashes'
}

export const cleanSerial = (v: string) => v.replace(/\s+/g, '').toUpperCase()

export function serialError(raw: string, device: Device, taken: string[] = []) {
  const v = cleanSerial(raw), n = SERIAL_LENGTH[device]
  if (!v) return `Enter the ${n}-character serial number`
  if (!/^[A-Z0-9]+$/.test(v)) return 'Use letters and numbers only'
  if (v.length !== n) return `The serial number has ${n} characters (you entered ${v.length})`
  if (taken.includes(v)) return `This ${device} is already added to your account`
  return undefined
}
