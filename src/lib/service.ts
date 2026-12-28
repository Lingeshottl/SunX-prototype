// Past cleaning and service visits, read-only, as kept in Luminous's records.
export type VisitType = 'Cleaning' | 'Service' | 'Request' // Request = sent from Report an Issue
export type VisitStatus = 'Pending' | 'Completed' // pending = booked, technician not yet visited
export type Visit = { id: number; plant: number; at: Date; type: VisitType; status: VisitStatus; title: string; notes: string; ref?: string }

export type IssueCategory = 'Application' | 'Inverter' | 'Battery' | 'Solar Panels' | 'Others'
/** What the form starts with when another page already knows the problem; sent as the page's `state.draft`. */
export type IssueDraft = { category: IssueCategory; text: string; support: SupportType }
export const cleaningDraft = (dustPct: number): IssueDraft => ({ category: 'Solar Panels', support: 'Service Visit', text: `My solar panels need cleaning. The app shows about ${dustPct}% of their output is lost to dust.` })
export type SupportType = 'Service Visit' | 'Callback'

/** A sent Report an Issue form, as a pending row in Service History. plant = -1 when the account has no plant. */
export const newRequest = (plant: number, category: IssueCategory, support: SupportType, text: string, at: Date, ref: string): Visit => ({
  id: at.getTime(), plant, at, type: 'Request', status: 'Pending', ref,
  title: category === 'Others' ? 'Other Issue' : `${category} Issue`,
  notes: `${support} requested. ${text}`,
})

// shortcut: fixed demo visits per plant (by its index in the user's plants); fetch from Luminous's service records once there is a backend.
const DEMO: [plant: number, date: string, type: VisitType, title: string, notes: string, status?: VisitStatus][] = [
  [0, '2026-12-18', 'Cleaning', 'Panel Cleaning', 'Booked. The technician will call a day before the visit.', 'Pending'],
  [1, '2027-01-08', 'Service', 'Half-Yearly Maintenance', 'Booked. Inverter, wiring and earthing checks.', 'Pending'],
  [0, '2026-11-18', 'Cleaning', 'Panel Cleaning', 'All 10 panels washed with soft water. Bird droppings removed from 2 panels.'],
  [0, '2026-09-02', 'Service', 'Half-Yearly Maintenance', 'Inverter firmware updated. DC cables and earthing checked; all within limits.'],
  [0, '2026-08-21', 'Cleaning', 'Panel Cleaning', 'Panels cleaned after monsoon. Output up about 6% the next day.'],
  [0, '2026-05-30', 'Cleaning', 'Panel Cleaning', 'Dust build-up cleared. Mounting bolts re-tightened.'],
  [0, '2026-03-11', 'Service', 'Battery Health Check', 'Battery holds 96% of rated capacity. Terminals cleaned.'],
  [0, '2026-02-04', 'Cleaning', 'Panel Cleaning', 'Routine wash. No damage found.'],
  [0, '2025-09-15', 'Service', 'Half-Yearly Maintenance', 'Data logger Wi-Fi reconnected. Inverter fan cleaned.'],
  [1, '2026-10-07', 'Cleaning', 'Panel Cleaning', 'Heavy dust from nearby fields cleared from all 16 panels.'],
  [1, '2026-06-19', 'Service', 'Inverter Repair', 'Replaced a faulty AC breaker. System back online the same day.'],
  [1, '2026-01-23', 'Cleaning', 'Panel Cleaning', 'Routine wash. Shade from a tree branch noted; owner advised to trim it.'],
]
export const VISITS: Visit[] = DEMO.map(([plant, date, type, title, notes, status = 'Completed'], id) => ({ id, plant, at: new Date(`${date}T10:00:00`), type, status, title, notes }))

/** Visits for the chosen plant and type (null = all), newest first. */
export const visitsFor = (plant: number | null, type: VisitType | null, all = VISITS) =>
  all.filter((v) => (plant === null || v.plant === plant) && (type === null || v.type === type)).sort((a, b) => b.at.getTime() - a.at.getTime())
