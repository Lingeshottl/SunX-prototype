// A plant's electricity tariff: picked from the tariff table, or typed in from the owner's bill.
export type Tariff =
  | { source: 'table'; state: string; discom: string; category: string; slab: string; tou: string }
  | { source: 'bill'; unitRate: number; fixedCharge: number; taxes: number } // ₹/unit, ₹/month, % on energy charges

type Discom = { state: string; name: string; categories: Record<string, [slab: string, rate: number][]>; tou: string[] }

// shortcut: a small demo slice of the tariff table (₹/unit per slab); load the full, dated table from the backend once it exists.
export const DISCOMS: Discom[] = [
  { state: 'Karnataka', name: 'BESCOM', tou: ['None', 'Peak / Off-Peak'], categories: {
    Domestic: [['0–100 units', 5.9], ['Above 100 units', 7.5]],
    Commercial: [['0–50 units', 8.75], ['Above 50 units', 9.75]] } },
  { state: 'Karnataka', name: 'MESCOM', tou: ['None'], categories: {
    Domestic: [['0–100 units', 5.75], ['Above 100 units', 7.3]] } },
  { state: 'Maharashtra', name: 'MSEDCL', tou: ['None', 'Peak / Off-Peak'], categories: {
    Domestic: [['0–100 units', 4.71], ['101–300 units', 10.29], ['Above 300 units', 14.55]],
    Commercial: [['0–200 units', 9.1], ['Above 200 units', 13.5]] } },
  { state: 'Delhi', name: 'BSES Rajdhani', tou: ['None', 'Peak / Off-Peak'], categories: {
    Domestic: [['0–200 units', 3], ['201–400 units', 4.5], ['Above 400 units', 6.5]] } },
  { state: 'Tamil Nadu', name: 'TANGEDCO', tou: ['None'], categories: {
    Domestic: [['0–400 units', 4.8], ['Above 400 units', 6.45]] } },
]
export const STATES = [...new Set(DISCOMS.map((d) => d.state))]

// shortcut: neither source gives the export (feed-in) rate; one demo net-metering rate until the backend supplies it.
const FEED_IN = 3.82

/** ₹ per kWh bought from and sold to the grid, or null when the plant has no usable tariff. */
export function rateOf(t?: Tariff): { buy: number; sell: number } | null {
  if (!t || typeof t !== 'object') return null // sessions saved before tariffs were structured held a plain name
  if (t.source === 'bill') return { buy: t.unitRate * (1 + t.taxes / 100), sell: FEED_IN } // fixed charge is paid regardless of usage
  const rate = DISCOMS.find((d) => d.name === t.discom)?.categories[t.category]?.find(([s]) => s === t.slab)?.[1]
  return rate === undefined ? null : { buy: rate, sell: FEED_IN } // shortcut: ToU plans use the slab rate until hourly rates are in the table
}

