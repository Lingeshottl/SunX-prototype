/** SI/CIP Dashboard: the plants an installer looks after (demo data), and how the list is searched, filtered and sorted. */
import { DEMO_MODEL, DEMO_SERIAL, type Plant } from './plant'

export const SI_ID = 'SI-KA-20481' // demo: the installer's own System Integrator ID
export const SI_NAME = 'SunPower Solutions' // demo: the company that ID belongs to

/** Checks the ID a customer types to invite their installer. shortcut: only the demo installer exists; look the ID up once there is a backend. */
export function siIdError(typed: string) {
  const id = typed.trim().toUpperCase()
  return !id ? 'Enter the System Integrator ID' : !/^SI-[A-Z]{2}-\d{5}$/.test(id) ? 'Enter a valid ID, like SI-KA-12345'
    : id !== SI_ID ? 'We couldn\'t find this ID. Check it with your System Integrator.' : undefined
}

export type SiStatus = 'Normal' | 'Fault' | 'Offline'
export type SiPlant = {
  id: string; name: string; address: string; created: Date; status: SiStatus; shared: boolean
  capacityKwp: number; inverterKw: number; batteryKwh: number | null; powerKw: number | null; todayKwh: number | null
  lat: number; lng: number // where the map pin goes
  inverterModel: string; batteryModels: string[] // product names as on the homeowner's device pages; no battery = empty
  customer: string; phone: string; email: string
  insight?: Insight // a short heads-up shown under the card; most plants have none
}
export type Insight = { kind: 'service' | 'amc' | 'goal' | 'asked' | 'allowed'; text: string } // asked, allowed: the partner's request to edit
export type SortKey = 'newest' | 'name' | 'capacity' | 'power' | 'today'

// [name, address, created yyyy-mm-dd, status, shared, kWp, inverter kW, battery kWh, power kW, today kWh, customer, phone]
type Row = [string, string, string, SiStatus, boolean, number, number, number | null, number | null, number | null, string, string]
const ROWS: Row[] = [
  ['Maple Court', '12 MG Road, Bengaluru 560001', '2025-11-30', 'Normal', false, 5.4, 5, 10, 3.2, 14.2, 'Rohan Sharma', '9845012345'],
  ['Riverside Farm', '4 Indiranagar 100 Ft Road, Bengaluru 560038', '2026-03-01', 'Fault', true, 10, 10, null, 0.4, 2.1, 'Priya Arora', '9880123456'],
  ['Hilltop Villa', '88 Koramangala 5th Block, Bengaluru 560095', '2024-01-05', 'Offline', false, 3.3, 3, 5, null, null, 'Vikram Mehta', '9900234567'],
  ['Bright Smile Dental', '7 Jayanagar 4th Block, Bengaluru 560011', '2025-06-02', 'Normal', true, 8.1, 8, null, 6.1, 27.5, 'Dr. Anjali Iyer', '9845345678'],
  ['Green Valley School', 'Survey 41, Hosur Road, Bengaluru 560068', '2025-02-14', 'Normal', false, 50, 50, null, 38.4, 176.2, 'Suresh Babu', '9886456789'],
  ['Lakeshore Apartments', '19 HSR Layout Sector 2, Bengaluru 560102', '2026-12-02', 'Normal', false, 20, 20, 30, 14.8, 61, 'Kiran Reddy', '9741567890'],
  ['Palm Grove Home', '3 Whitefield Main Road, Bengaluru 560066', '2026-12-10', 'Normal', false, 4.2, 4, 7.5, 2.9, 11.8, 'Meera Nair', '9902678901'],
  ['Northgate Textiles', 'Plot 22, Peenya Industrial Area, Bengaluru 560058', '2024-08-19', 'Fault', false, 100, 100, null, 12.6, 98, 'Ajay Kumar', '9845789012'],
  ['Corner Bakery', '56 Frazer Town, Bengaluru 560005', '2025-09-09', 'Normal', true, 6, 6, 10, 4.4, 19.3, 'Clara Fernandes', '9880890123'],
  ['Rose Cottage', '11 Basavanagudi, Bengaluru 560004', '2023-12-21', 'Offline', false, 3, 3, null, null, null, 'Lakshmi Rao', '9741901234'],
  ['Sunrise Hospital', '1 Bannerghatta Road, Bengaluru 560076', '2024-04-30', 'Normal', false, 80, 75, 100, 61.2, 280.4, 'Facilities Desk', '8022345678'],
  ['Banyan House', '27 Malleshwaram 8th Cross, Bengaluru 560003', '2025-07-17', 'Normal', false, 5, 5, 10, null, null, 'Neha Gupta', '9886012345'],
  ['Coolchain Storage', 'Survey 9, Tumkur Road, Bengaluru 562123', '2025-01-11', 'Fault', true, 60, 60, null, 8.2, 74.9, 'Harish Patel', '9845123450'],
  ['Hillview Homestay', '2 Hebbal Kempapura, Bengaluru 560024', '2026-05-25', 'Normal', false, 7.5, 7, 15, 5.3, 23.6, 'Deepa Shetty', '9902234561'],
  ['Garden Terrace', '40 RT Nagar Main Road, Bengaluru 560032', '2024-10-03', 'Normal', false, 3.3, 3, 5, 2.4, 9.9, 'Arnab Das', '9741345672'],
  ['Studio Nine', '15 Richmond Town, Bengaluru 560025', '2025-12-01', 'Normal', true, 4, 4, null, 2.7, 12.1, 'Rhea Bose', '9880456783'],
  ['Cedar Lane Home', '9 Frazer Town Mosque Road, Bengaluru 560005', '2023-06-18', 'Offline', false, 5.4, 5, 10, null, null, 'Imran Khan', '9845567894'],
  ['Lakeview Offices', '77 Outer Ring Road, Bellandur, Bengaluru 560103', '2024-11-27', 'Normal', false, 120, 110, 200, 92.5, 410.7, 'Building Manager', '8040567895'],
  ['Willow Bend', '6 Vijayanagar 2nd Stage, Bengaluru 560040', '2025-04-08', 'Normal', false, 6, 6, null, 4.1, 18.4, 'Amit Joshi', '9886678906'],
  ['Wellness Centre', '31 Sadashivanagar, Bengaluru 560080', '2026-08-14', 'Fault', false, 12, 12, 20, 1.6, 7.2, 'Dr. Ravi Pillai', '9902789017'],
  ['Skyline Residency', '18 Yelahanka New Town, Bengaluru 560064', '2026-12-15', 'Normal', false, 5, 5, 10, 3.6, 15, 'Gurpreet Singh', '9741890128'],
  ['Harbour Guest House', '24 Domlur Layout, Bengaluru 560071', '2025-03-29', 'Normal', false, 9, 8, null, 6.6, 29.8, 'Anil Menon', '9845901239'],
  ['Silver Oak Home', '50 Electronic City Phase 1, Bengaluru 560100', '2024-07-07', 'Normal', false, 4.5, 4, 7.5, 3.1, 13.6, 'Pooja Choudhary', '9880012340'],
  ['Organic Mart', '5 Banashankari 3rd Stage, Bengaluru 560085', '2025-10-20', 'Normal', false, 15, 15, null, 11.2, 49.3, 'Store Manager', '8026123451'],
]

// Plant index → insight. Only a few plants have one, so the nudge stays worth reading.
const INSIGHTS: Record<number, Insight> = {
  1: { kind: 'service', text: 'Service visit booked for 20 Dec, 10:00 AM' },
  3: { kind: 'goal', text: 'Reached this month\'s goal 6 days early' },
  7: { kind: 'amc', text: 'AMC check-up due on 5 Jan' },
  12: { kind: 'service', text: 'Inverter repair booked for 19 Dec' },
  17: { kind: 'goal', text: 'Generated 18% more than expected this month' },
}

// shortcut: rough centre of each demo address's PIN code, so the map always gets a pin; real plants carry GPS from commissioning.
const PIN_AT: Record<string, [number, number]> = {
  560001: [12.9756, 77.605], 560003: [13.0031, 77.5643], 560004: [12.9422, 77.5738], 560005: [12.9967, 77.6143], 560011: [12.925, 77.5838],
  560024: [13.0358, 77.597], 560025: [12.9637, 77.6007], 560032: [13.0213, 77.5946], 560038: [12.9784, 77.6408], 560040: [12.9719, 77.5364],
  560058: [13.0285, 77.5197], 560064: [13.1007, 77.5963], 560066: [12.9698, 77.75], 560068: [12.9089, 77.6239], 560071: [12.961, 77.6387],
  560076: [12.889, 77.597], 560080: [13.0068, 77.5813], 560085: [12.9255, 77.5468], 560095: [12.9343, 77.619], 560100: [12.8452, 77.6602],
  560102: [12.9116, 77.6446], 560103: [12.926, 77.6762], 562123: [13.098, 77.393],
}
const where = (address: string) => { const [lat, lng] = PIN_AT[address.slice(-6)]; return { lat, lng } }

export const SI_PLANTS: SiPlant[] = ROWS.map(([name, address, created, status, shared, capacityKwp, inverterKw, batteryKwh, powerKw, todayKwh, customer, phone], i) => ({
  id: `si-${i + 1}`, name, address, created: new Date(`${created}T09:00:00`), status, shared, capacityKwp, inverterKw, batteryKwh, powerKw, todayKwh,
  inverterModel: `${DEMO_MODEL} ${inverterKw} kW`, batteryModels: batteryPack(batteryKwh), ...where(address),
  customer, phone, email: `${customer.toLowerCase().replace(/^dr\. /, '').replace(/[^a-z]+/g, '.')}@example.com`, insight: INSIGHTS[i],
}))

/** A customer's plant as the partner sees it. shortcut: the demo devices stand in for its own; load the customer's saved plant once there is a backend. */
export const managedPlant = (p: SiPlant): Plant => ({ name: p.name, model: DEMO_MODEL, inverter: DEMO_SERIAL.inverter, datalogger: DEMO_SERIAL.datalogger, ssid: '', battery: !!p.batteryKwh })

// shortcut: with no backend the customer can't answer, so every request is approved after a few seconds; use their real answer (or refusal) once there is one.
export const APPROVE_MS = 6000
export const EDIT_MS = 24 * 3_600_000 // how long an approval lasts
/** Whether the partner may change a customer's devices: only after asking, and for 24 hours once the customer has approved. */
export const editAccess = (askedAt: number | undefined, now: number) =>
  (askedAt === undefined || now >= askedAt + APPROVE_MS + EDIT_MS ? 'none' : now < askedAt + APPROVE_MS ? 'asked' : 'allowed')

/** The heads-ups under a plant: where the partner's request to edit stands, then the plant's own. */
export function nudgesFor(p: SiPlant, askedAt: number | undefined, now: number): Insight[] {
  const access = editAccess(askedAt, now), min = access === 'allowed' ? Math.ceil((askedAt! + APPROVE_MS + EDIT_MS - now) / 60_000) : 0
  const n = min < 60 ? min : Math.ceil(min / 60), left = `${n} ${min < 60 ? 'minute' : 'hour'}${n === 1 ? '' : 's'}`
  return [
    ...(access === 'asked' ? [{ kind: 'asked', text: "You've requested permission to edit" } as const] : []),
    ...(access === 'allowed' ? [{ kind: 'allowed', text: `Approved. You have ${left} to make changes` } as const] : []),
    ...(p.insight ? [p.insight] : []),
  ]
}

/** Demo requests, so the dashboard shows each state: still waiting (asked "tomorrow", so it isn't approved while you look), approved, and approved on a plant that also has a heads-up. */
export const demoAccess = (now: number) => Object.fromEntries(([['Studio Nine', EDIT_MS], ['Palm Grove Home', -2 * 3_600_000], ['Bright Smile Dental', -5 * 3_600_000]] as const)
  .map(([name, at]) => { const p = SI_PLANTS.find((x) => x.name === name)!; return [p.id, { plant: managedPlant(p), askedAt: now + at }] }))

/** Demo battery bank: one pack under 20 kWh; above that, 10 kWh packs plus one for the remainder, so big plants show several models. */
export function batteryPack(kwh: number | null): string[] {
  if (kwh === null) return []
  if (kwh < 20) return [`Helios ${kwh} kWh`]
  const tens = Math.floor(kwh / 10), rest = kwh - tens * 10
  return [...(rest ? [`Helios ${rest} kWh`] : []), ...Array<string>(tens).fill('Helios 10 kWh')]
}

export function searchPlants(list: SiPlant[], query: string) {
  const q = query.trim().toLowerCase()
  return q ? list.filter((p) => [p.name, p.customer, p.address].some((t) => t.toLowerCase().includes(q))) : list
}

const NUMBER: Record<'capacity' | 'power' | 'today', (p: SiPlant) => number | null> = {
  capacity: (p) => p.capacityKwp, power: (p) => p.powerKw, today: (p) => p.todayKwh,
}

export function sortPlants(list: SiPlant[], key: SortKey) {
  if (key === 'newest') return [...list].sort((a, b) => b.created.getTime() - a.created.getTime())
  if (key === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name))
  const v = NUMBER[key]
  return [...list].sort((a, b) => (v(b) ?? -1) - (v(a) ?? -1)) // values are never negative, so -1 puts missing ones last (and two missing compare equal)
}
