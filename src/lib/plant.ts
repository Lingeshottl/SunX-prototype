// Add plant (Figma "Add plant" section). Scanning is simulated: these demo values stand in for a real QR read.
import type { Invite } from './family'
import type { BatterySettings, DeviceKind } from './devices'
import type { Tariff } from './tariff'

export type Device = 'inverter' | 'datalogger'
export const SERIAL_LENGTH: Record<Device, number> = { inverter: 14, datalogger: 20 }
export const DEMO_SERIAL: Record<Device, string> = { inverter: '12ABCDEF123456', datalogger: 'SXDL2026A1B2C3D4E5F6' }
// shortcut: every serial resolves to the Figma sample model; look it up from the product catalogue once there is a backend.
export const DEMO_MODEL = 'Solarverter Pro Eco'
export const WIFI_MIN = 8 // WPA2 minimum

// Sharing is per plant and view-only; `family` holds this plant's invites. `name` is optional until plants can be renamed.
export type Plant = { model: string; inverter: string; datalogger: string; ssid: string; name?: string; family?: Invite[]; battery?: boolean; tariff?: Tariff
  deviceNames?: Partial<Record<DeviceKind, string>> // custom names, e.g. "Rooftop inverter"
  batterySettings?: BatterySettings
  info?: Partial<Record<InfoField, string>> }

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
