import type { Device } from './devices'

export type Part = 'panels' | 'inverter' | 'battery' | 'grid'
export type Broken = { parts: Part[]; wires: ('panels' | 'battery' | 'grid' | 'home')[] }
type Flow = Record<'produced' | 'consuming' | 'grid' | 'battery', number>

/**
 * What to show as broken on the house: devices that report a fault, and those that pass no energy when they should.
 * Panels should produce while the sun is up; the home always uses something, so if it gets nothing, a grid and battery that give nothing are down.
 * No `power` means there are no readings to judge by. Everything runs through the inverter, so its fault stops every wire and says nothing about the rest.
 */
export function brokenParts(power: Flow | undefined, sunUp: boolean, devices: Pick<Device, 'kind' | 'status'>[]): Broken {
  const fault = (kind: Device['kind']) => devices.some((d) => d.kind === kind && d.status === 'Fault')
  const inverter = fault('inverter'), dark = power?.consuming === 0
  const down = {
    panels: fault('panels') || (!inverter && sunUp && power?.produced === 0),
    inverter,
    battery: fault('battery') || (!inverter && dark && power.battery === 0),
    grid: !inverter && dark && power.grid === 0,
  }
  return {
    parts: (['panels', 'inverter', 'battery', 'grid'] as const).filter((p) => down[p]),
    wires: [...(['panels', 'battery', 'grid'] as const).filter((w) => down[w] || (inverter && (w !== 'panels' || sunUp))), ...(inverter || dark ? ['home' as const] : [])],
  }
}
