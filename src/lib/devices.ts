// Devices page (spec "Device page"). No backend: `demoDevices` builds plausible readings; `null` always means "the device didn't send it".
import { DEMO_MODEL, type BatteryInfo, type Plant, type SolarInfo } from './plant'
import { demoPanelSet, type PanelSet } from './panels'
import { batteriesOf, hasInverter, hasLiveData, isHelios, solarsOf } from './onboarding'

export type DeviceKind = 'inverter' | 'panels' | 'battery' | 'logger'
export const KINDS: DeviceKind[] = ['inverter', 'panels', 'battery', 'logger']
export const DEFAULT_NAME: Record<DeviceKind, string> = { inverter: 'Inverter', panels: 'Solar Panels', battery: 'Battery', logger: 'Data Logger' }

export type Tone = 'success' | 'info' | 'warning' | 'error' | 'neutral'
// Every status a device can show: its pill tone and whether it needs the user's attention (moves the card to the top).
export const STATUS: Record<string, { tone: Tone; issue?: boolean }> = {
  Working: { tone: 'success' }, Standby: { tone: 'neutral' }, Fault: { tone: 'error', issue: true },
  Generating: { tone: 'success' }, 'Low Sunlight': { tone: 'info' }, 'Not Generating (Night)': { tone: 'neutral' }, 'Check Needed': { tone: 'warning', issue: true },
  Charging: { tone: 'success' }, Discharging: { tone: 'info' }, Idle: { tone: 'neutral' }, Low: { tone: 'warning', issue: true },
  Connected: { tone: 'success' }, 'Weak Signal': { tone: 'warning', issue: true }, 'Not Connected': { tone: 'error', issue: true },
  Offline: { tone: 'neutral', issue: true }, 'No Live Data': { tone: 'neutral' }, // no Luminous data logger on the plant
  'Not Nearby': { tone: 'neutral' }, // a Helios battery with no data logger, out of the phone's Bluetooth range
}

/** "3.2 kW", or "Not available" when the device didn't report it. Never 0 in place of a missing value. */
export const na = (v: number | string | null | undefined, unit = '', digits = 1) =>
  v === null || v === undefined || v === '' ? 'Not available'
    : typeof v === 'number' ? `${v.toFixed(digits)}${unit ? ` ${unit}` : ''}` : v

export const clock = (d: Date) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()
export const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const ago = (d: Date, now: Date) => { const m = Math.round((now.getTime() - d.getTime()) / 60_000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago` }

// shortcut: assumed lowest charge the battery runs down to in a power cut; replace with the model's real cut-off when known.
export const FLOOR_PCT = 10

/**
 * How long the battery could run the home if the grid went off now: `time` ("~5h 30m", nearest 5 min), or a plain `note` when it can't say.
 * A power cut may use the reserve (that's what it's kept for), so only the floor is held back.
 */
export function backup(capacityKwh: number | null, pct: number | null, loadKw: number | null): { time: string } | { note: string } {
  if (!loadKw) return { note: "Can't estimate while nothing is running." }
  if (capacityKwh === null || pct === null) return { note: 'Not available' }
  if (pct <= FLOOR_PCT) return { note: 'The battery is nearly empty.' }
  const min = Math.max(5, Math.round((pct - FLOOR_PCT) / 100 * capacityKwh / loadKw * 12) * 5), h = Math.floor(min / 60), m = min % 60
  return { time: h ? `~${h}h${m ? ` ${m}m` : ''}` : `~${m}m` }
}

/** Minutes until the battery is full at the current charging power, to the nearest 5; null when it can't be known. */
// shortcut: straight-line estimate; real charging slows near full, so this runs short — use the inverter's own figure once it reports one.
export function fullInMin(capacityKwh: number | null, pct: number | null, chargingKw: number | null) {
  if (capacityKwh === null || pct === null || !chargingKw || chargingKw <= 0) return null
  if (pct >= 100) return 0
  return Math.max(5, Math.round((100 - pct) / 100 * capacityKwh / chargingKw * 12) * 5)
}

// Battery controls (controls variation). Applied at once; kept on the plant for the session.
export type BatteryMode = 'solar' | 'grid' | 'backup'
export const MODES: { value: BatteryMode; label: string; desc: string }[] = [
  { value: 'solar', label: 'Solar First', desc: 'Most savings. Your battery runs your evenings.' },
  { value: 'grid', label: 'Grid First', desc: 'The battery is saved for power cuts only.' },
  { value: 'backup', label: 'Full Backup', desc: 'Kept at 95%. For days with likely power cuts.' },
]
export const FULL_BACKUP_PCT = 95
export const LOADS = [
  { id: 'fridge', label: 'Refrigerator', kw: 0.15 }, { id: 'lights', label: 'Lights & Fans', kw: 0.35 }, { id: 'wifi', label: 'Wi-Fi, TV & Chargers', kw: 0.12 },
  { id: 'pump', label: 'Water Pump', kw: 0.75 }, { id: 'ac', label: 'AC', kw: 1.5 },
] as const
export type LoadId = typeof LOADS[number]['id']
export type BatterySettings = { mode: BatteryMode; reservePct: number; loads: LoadId[] }
export const DEFAULT_SETTINGS: BatterySettings = { mode: 'solar', reservePct: 20, loads: ['fridge', 'lights', 'wifi'] }
/** Power the chosen loads draw together. */
export const loadKw = (ids: readonly LoadId[]) => Math.round(LOADS.filter((l) => ids.includes(l.id)).reduce((s, l) => s + l.kw, 0) * 100) / 100
/** The reserve that applies: Full backup holds the battery at 95% whatever the slider says. */
export const reserveFor = (s: BatterySettings) => (s.mode === 'backup' ? FULL_BACKUP_PCT : s.reservePct)

export const duration = (from: Date, to: Date) => {
  const m = Math.round((to.getTime() - from.getTime()) / 60_000), h = Math.floor(m / 60)
  return h ? `${h} h ${m % 60} min` : `${m} min`
}

// Demo state, reachable from the dev page list as ?state=… (no backend can produce these yet).
export type DemoState = 'normal' | 'night' | 'away' | 'fault' | 'offline' | 'phone-offline' | 'section-failed' | 'loading' | 'fast-signals'

// id: route and custom-name key (`battery`, `battery-2`, …). entry: index in the plant's battery or solar list. title: the card name.
type Base = { kind: DeviceKind; id: string; entry?: number; title: string; name: string; model: string; status: string; reason?: string; failed?: string }
export type Inverter = Base & { kind: 'inverter'; serial: string; capacityKva: number | null; firmware: string | null; installedOn: Date; installer: { name: string; phone: string }
  /** powerKw is the AC output; dcKw the DC input from the panels. */
  /** efficiencyToday: AC out ÷ DC in, %, one reading an hour from 6 AM until now (or 6 PM). */
  powerKw: number | null; dcKw: number | null; efficiencyToday: number[]; toHomeKw: number | null; toBatteryKw: number | null; toGridKw: number | null; grid: 'Grid on' | 'Power cut' | null; todayKwh: number | null }
export type Panels = Base & { kind: 'panels'; count: number | null; capacityKwp: number | null; installedOn: Date; powerKw: number | null; todayKwh: number | null
  health: { score: number; belowPct: number } | null; panels: PanelSet }
export type Battery = Base & { kind: 'battery'; pct: number | null; kw: number | null; capacityKwh: number | null; reservePct: number | null; loadKw: number | null
  chargedKwh: number | null; dischargedKwh: number | null // today: energy in (from solar or grid) and out (to the home)
  /** Today's level at each hour from midnight until the last reading, in %, and whether it was charging. */
  levels: { pct: number; charging: boolean }[]
  installedOn: Date; healthPct: number | null; tempC: number | null; cuts: Cut[]
  cycles: number | null; warrantyUntil: Date | null // cycles: full charges and discharges so far
  /** Helios only: when the phone last read it over Bluetooth. */
  readAt: Date | null }
export type Logger = Base & { kind: 'logger'; serial: string; firmware: string | null; lastData: Date
  /** When each signal of the last hour arrived, oldest first; one is due every 5 minutes. */
  signals: Date[]; type: 'Wi-Fi' | 'Mobile network'; signal: 'Strong' | 'Fair' | 'Weak' | null; ssid: string | null }
export type Device = Inverter | Panels | Battery | Logger

/** A power cut: `end` null while it's still going; `coveredMin` is how long the battery ran the home through it (null: not reported). */
export type Cut = { start: Date; end: Date | null; coveredMin: number | null }
export const cutMin = (c: Cut, now: Date) => Math.round(((c.end ?? now).getTime() - c.start.getTime()) / 60_000)
/** Did the battery carry the home through this cut? */
export const covered = (c: Cut, now: Date): 'Covered' | 'Partly Covered' | 'Not Covered' | null =>
  c.coveredMin === null ? null : c.coveredMin >= cutMin(c, now) ? 'Covered' : c.coveredMin > 0 ? 'Partly Covered' : 'Not Covered'
/** Minutes the battery covered, out of all power-cut minutes. Unreported cuts count toward the total only. */
export const coverage = (cuts: Cut[], now: Date) => ({
  covered: cuts.reduce((s, c) => s + Math.min(c.coveredMin ?? 0, cutMin(c, now)), 0),
  total: cuts.reduce((s, c) => s + cutMin(c, now), 0),
})
/** Battery health in a word. shortcut: assumed limits; use Luminous's own once confirmed. */
export const healthRating = (pct: number): { label: string; tone: Tone } =>
  pct >= 90 ? { label: 'Excellent', tone: 'success' } : pct >= 80 ? { label: 'Good', tone: 'success' } : { label: 'Check Needed', tone: 'warning' }
/** 145 → "2h 25m", 40 → "40m". */
export const hm = (min: number) => { const h = Math.floor(min / 60), m = min % 60; return h ? `${h}h${m ? ` ${m}m` : ''}` : `${m}m` }

// shortcut: support contact isn't in the design or spec; placeholder values until Luminous confirms them.
export const SUPPORT = { phone: '1800 000 0000', email: 'support@example.com' }

const at = (now: Date, h: number, m: number, daysAgo = 0) => { const d = new Date(now); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d }

/** Hours in a row that the battery was charging, `to` not included. */
export const chargeRuns = (levels: Battery['levels']) => {
  const runs: { from: number; to: number }[] = []
  levels.forEach((l, i) => { if (l.charging) { if (levels[i - 1]?.charging) runs.at(-1)!.to = i + 1; else runs.push({ from: i, to: i + 1 }) } })
  return runs
}
// shortcut: a made-up day that adds up to the demo's kWh in and out of 5 kWh; it ends at 12:30 PM like the panels' (night: 8:30 PM). Use the inverter's hourly readings once the API sends them.
const levels = (...hours: [pct: number, charging?: 1][]) => hours.map(([pct, c]) => ({ pct, charging: !!c }))
const DAY_LEVELS = levels([39], [36], [33], [30], [28], [25], [22], [34, 1], [54, 1], [50], [46], [58, 1], [78, 1])
const NIGHT_LEVELS = levels([37], [34], [31], [29], [27], [24], [22], [32, 1], [44, 1], [56, 1], [68, 1], [78, 1], [86, 1], [86], [86], [85], [84], [81], [76], [70], [62])

/** Days the demo's recent power cuts cover; lib/powerCuts makes up the ones before that. */
export const RECENT_CUT_DAYS = 10
// shortcut: made-up recent power cuts, newest first, shown on the Battery page and the Energy chart; use the inverter's grid log once the API sends it.
export const recentCuts = (now: Date): Cut[] => [
  { start: at(now, 5, 40), end: at(now, 6, 5), coveredMin: 25 },
  { start: at(now, 18, 5, 1), end: at(now, 19, 50, 1), coveredMin: 105 }, { start: at(now, 13, 10, 2), end: at(now, 13, 45, 2), coveredMin: 35 },
  { start: at(now, 6, 30, 4), end: at(now, 7, 10, 4), coveredMin: 25 }, { start: at(now, 14, 0, 9), end: at(now, 14, 20, 9), coveredMin: 0 },
].filter((c) => c.end <= now)

/** The selected plant's devices, battery only when the plant has one. Times are relative to `now` so the demo reads naturally. */
export function demoDevices(plant: Pick<Plant, 'inverter' | 'datalogger' | 'ssid' | 'battery' | 'deviceNames' | 'panelSerials' | 'loggerType' | 'sections' | 'deactivated' | 'batteryInfo' | 'solar' | 'batteries' | 'solars'> & Partial<Pick<Plant, 'model' | 'inverterBrand' | 'inverterKva'>> | undefined, state: DemoState, now: Date) {
  const names = plant?.deviceNames ?? {}
  const name = (k: string) => names[k]?.trim() || DEFAULT_NAME[k as DeviceKind]
  const night = state === 'night', offline = state === 'offline', fault = state === 'fault'
  const updated = offline ? new Date(now.getTime() - 95 * 60_000) : new Date(now.getTime() - 2 * 60_000)
  const since = `since ${clock(updated)}`
  const failed = state === 'section-failed'
  const installedOn = at(now, 11, 0, 214)

  const invModel = plant?.inverterBrand ? `${plant.inverterBrand} ${plant.model ?? ''}`.trim() : DEMO_MODEL
  const inverter: Inverter = { kind: 'inverter', id: 'inverter', title: names.inverter?.trim() || invModel, name: name('inverter'), model: invModel, serial: plant?.inverter ?? '12ABCDEF123456',
    status: offline ? 'Offline' : fault ? 'Fault' : night ? 'Standby' : 'Working',
    reason: offline ? `Not sending data ${since}` : fault ? `Grid voltage was too high ${since}. The inverter paused to stay safe and will restart on its own when the grid is normal.` : undefined,
    capacityKva: plant?.inverterKva ?? 5, firmware: null, installedOn, installer: { name: 'SunBright Solar Solutions', phone: '98450 12345' },
    powerKw: fault || night ? 0 : 3.2, toHomeKw: night || fault ? 0 : 0.6, toBatteryKw: plant?.battery && !night && !fault ? 1.1 : 0, toGridKw: night || fault ? 0 : plant?.battery ? 1.5 : 2.6,
    grid: night ? 'Power cut' : 'Grid on', todayKwh: 14.2,
    dcKw: fault || night ? 0 : 3.2 / 0.97,
    // shortcut: demo curve, lower at dawn and dusk when the input is small; use the inverter's logged readings once the API sends them.
    efficiencyToday: Array.from({ length: Math.max(0, Math.min(now.getHours(), 18) - 6 + 1) }, (_, i) => Math.round((97 - 5 * (1 - Math.sin((Math.PI * i) / 12))) * 10) / 10) } // shortcut: demo DC input at 97% efficiency; read the inverter's DC reading once the API sends it

  // One device per entry. The first keeps the plain id, so names given before there were several still apply.
  const idOf = (k: DeviceKind, i: number) => (i ? `${k}-${i + 1}` : k)
  const titled = (k: DeviceKind, i: number, n: number, model: string) => {
    const id = idOf(k, i), custom = names[id]?.trim()
    return { id, entry: i, name: custom || (n > 1 ? `${DEFAULT_NAME[k]} ${i + 1}` : DEFAULT_NAME[k]), title: custom || (n > 1 ? `${DEFAULT_NAME[k]} ${i + 1}` : model) }
  }
  const panelsFor = (sol: SolarInfo | undefined, i = 0, n = 1): Panels => {
  const sp = sol?.specs, model = sp?.model || [sp?.brand, sp?.wp && `${sp.wp} Wp`].filter(Boolean).join(' ') || (sol ? DEFAULT_NAME.panels : 'Mono PERC 540 Wp')
  // shortcut: demo figures for 5.4 kWp, scaled to what was entered so each panel's share stays believable.
  const scale = sol ? sol.capacityKwp / 5.4 : 1, round = (v: number) => Math.round(v * scale * 10) / 10, powerKw = night || fault ? 0 : round(3.2), todayKwh = round(14.2)
  const panels = demoPanelSet({ layout: sol?.layout, serials: (k) => plant?.panelSerials?.[`${i}:${k}`], count: sol ? sol.count : null, parallel: sol?.parallel, powerKw, todayKwh, night })
  return { kind: 'panels', ...titled('panels', i, n, model), installedOn,
    model,
    count: sol ? sol.count : 10, capacityKwp: sol ? sol.capacityKwp : 5.4,
    status: offline ? 'Offline' : night ? 'Not Generating (Night)' : 'Generating', reason: offline ? `Not sending data ${since}` : undefined,
    powerKw, todayKwh, panels, health: { score: 88, belowPct: panels.day.belowPct }, failed: failed ? 'health' : undefined }
  }

  const batteryFor = (bat: BatteryInfo | undefined, i = 0, n = 1): Battery => {
  const model = bat && (plant?.sections || !isHelios(bat)) ? `${bat.brand} ${bat.type}` : 'Helios 5 kWh', helios = !plant?.deactivated && (!bat || isHelios(bat))
  return { kind: 'battery', ...titled('battery', i, n, model), model,
    status: offline ? 'Offline' : night ? 'Discharging' : 'Charging', reason: offline ? `Not sending data ${since}` : undefined,
    pct: night ? 62 : 78, kw: night ? 0.6 : 1.1, capacityKwh: bat ? bat.capacity : 5, chargedKwh: 3.2, dischargedKwh: night ? 2.1 : 1.4, levels: night ? NIGHT_LEVELS : DAY_LEVELS, reservePct: 20, loadKw: 0.6, installedOn,
    // shortcut: made-up health readings and warranty date; use the battery's own readings and Luminous's warranty record once the API sends them.
    healthPct: 98, tempC: 31, cycles: 312, warrantyUntil: new Date(2033, 7, 31), failed: failed ? 'cuts' : undefined,
    // shortcut: made-up Bluetooth readings; use the battery's real response (and one set per battery) once its query is known.
    readAt: helios ? (state === 'away' ? new Date(now.getTime() - 3 * 3_600_000) : now) : null,
    cuts: [...(night ? [{ start: at(now, 20, 20), end: null, coveredMin: Math.max(0, Math.round((now.getTime() - at(now, 20, 20).getTime()) / 60_000)) }] : []), ...recentCuts(now)] }
  }

  const logger: Logger = { kind: 'logger', id: 'logger', title: names.logger?.trim() || 'Wi-Fi Data Logger', name: name('logger'), model: 'Wi-Fi Data Logger', serial: plant?.datalogger ?? 'SXDL2026A1B2C3D4E5F6', firmware: '2.4.1',
    status: offline ? 'Not Connected' : 'Connected', reason: offline ? `Not sending data ${since}` : undefined,
    lastData: updated,
    // shortcut: made-up signals of the last hour, one missed; use the server's received times once the API sends them.
    signals: Array.from({ length: 12 }, (_, i) => i).filter((i) => i !== 7).map((i) => new Date(updated.getTime() - i * 5 * 60_000)).reverse(),
    type: plant?.loggerType === 'lte' ? 'Mobile network' : 'Wi-Fi', signal: offline ? null : 'Strong', ssid: plant?.ssid || null, failed: failed ? 'connection' : undefined }

  // Plants from Add Plant list only what was added; older demo plants (no `sections`) keep the full demo set, with any details filled in since.
  const sols = plant ? solarsOf(plant) : [], bats = plant ? batteriesOf(plant) : []
  const list: Device[] = plant?.sections
    ? [...(hasInverter(plant) ? [inverter] : []), ...sols.map((x, i, all) => panelsFor(x, i, all.length)),
        ...bats.map((x, i, all) => batteryFor(x, i, all.length)), ...(plant.datalogger ? [logger] : [])]
    : [inverter, ...(sols.length ? sols : [undefined]).map((x, i, all) => panelsFor(x, i, all.length)),
        ...(bats.length ? bats : plant?.battery ? [undefined] : []).map((x, i, all) => batteryFor(x, i, all.length)), logger]
  const live = hasLiveData(plant)
  // Otherwise only a Helios battery has readings: from its own data logger, or from the phone when it's near.
  const status = (d: Device) => (d.kind === 'logger' && !plant?.deactivated ? d.status : d.kind !== 'battery' || !d.readAt ? 'No Live Data' : state === 'away' && !plant?.datalogger ? 'Not Nearby' : d.status)
  return { list: live ? list : list.map((d) => ({ ...d, status: status(d), reason: undefined }) as Device), updated, live }
}

/** Issue devices first, the rest in the spec's order. */
export const sortDevices = (list: Device[]) =>
  [...list].sort((a, b) => Number(!!STATUS[b.status]?.issue) - Number(!!STATUS[a.status]?.issue) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))
