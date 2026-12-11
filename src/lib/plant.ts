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
  batterySettings?: BatterySettings }

export const cleanSerial = (v: string) => v.replace(/\s+/g, '').toUpperCase()

export function serialError(raw: string, device: Device, taken: string[] = []) {
  const v = cleanSerial(raw), n = SERIAL_LENGTH[device]
  if (!v) return `Enter the ${n}-character serial number`
  if (!/^[A-Z0-9]+$/.test(v)) return 'Use letters and numbers only'
  if (v.length !== n) return `The serial number has ${n} characters (you entered ${v.length})`
  if (taken.includes(v)) return `This ${device} is already added to your account`
  return undefined
}
