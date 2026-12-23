/** Customers a partner onboards: whose account it is, and how far each request has got. */
import type { Address } from './plant'
import type { SiPlant } from './siPlants'

export type CustomerAccount = { name: string; email: string; phone: string }

/** Both must belong to one account. When they don't, the partner isn't told which one is wrong, so nobody can probe for other people's accounts. */
export function findCustomer<T extends CustomerAccount>(accounts: T[], email: string, phone: string) {
  const e = email.trim().toLowerCase()
  return accounts.find((a) => a.email.toLowerCase() === e && a.phone === phone)
}

export type SiRequest = CustomerAccount & { id: number; at: number[] /* when each step finished; length = steps done */
  address?: string // the plant's, once it's added
  cancelledAt?: number; declinedAt?: number }

// A plant only counts as Live after its first reading (PART-16).
export const STEPS = ['Approval Link Sent', 'Customer Approved', 'Plant Added', 'First Reading Received']
export const isLive = (r: SiRequest) => r.at.length === STEPS.length
/** Waiting for the customer to open the link and approve. */
export const isWaiting = (r: SiRequest) => r.at.length === 1 && !r.cancelledAt && !r.declinedAt
export const canAddPlant = (r: SiRequest) => r.at.length === STEPS.length - 2 && !r.cancelledAt && !r.declinedAt
/** A wrong email or mobile number can be corrected until the right person has approved. */
export const canEdit = (r: SiRequest) => r.at.length === 1 && !r.cancelledAt

/** Onboarding not finished yet: the plant is still to be added. Once it is, the customer is an active one. */
export const isInvited = (r: SiRequest) => r.at.length < STEPS.length - 1 && !r.cancelledAt

/** `request`: a customer whose plant was just added and isn't in the partner's plant list yet. */
export type ActiveCustomer = CustomerAccount & { plants: SiPlant[]; request?: SiRequest }
/** Everyone with a plant, A-Z. The mobile number tells customers apart. */
export function activeCustomers(plants: SiPlant[], requests: SiRequest[]): ActiveCustomer[] {
  const by = new Map<string, ActiveCustomer>()
  for (const p of plants) {
    const c = by.get(p.phone)
    if (c) c.plants.push(p); else by.set(p.phone, { name: p.customer, email: p.email, phone: p.phone, plants: [p] })
  }
  for (const r of requests) if (!isInvited(r) && !r.cancelledAt && !by.has(r.phone)) by.set(r.phone, { name: r.name, email: r.email, phone: r.phone, plants: [], request: r })
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function searchCustomers<T extends CustomerAccount>(list: T[], query: string) {
  const q = query.trim().toLowerCase(), digits = q.replace(/[\s-]/g, '').replace(/^\+91/, '')
  return q ? list.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (/^\d+$/.test(digits) && c.phone.includes(digits))) : list
}

export const plantAdded = (list: SiRequest[], id: number, a: Address | undefined, now: number) => list.map((r) => (r.id !== id ? r
  : { ...r, at: [...r.at, now], address: a && `${[a.house, a.line, a.city].filter(Boolean).join(', ')} ${a.pin}` }))

const H = 3_600_000
// shortcut: demo requests; the onboarding service tracks them once there is one.
export const demoRequests = (now: number): SiRequest[] => [
  { id: 3, name: 'Priya Arora', email: 'priya.arora@example.com', phone: '9880123456', at: [now - 2 * H] },
  { id: 2, name: 'Meera Nair', email: 'meera.nair@example.com', phone: '9902678901', at: [now - 50 * H, now - 26 * H] },
  { id: 1, name: 'Kiran Reddy', email: 'kiran.reddy@example.com', phone: '9741567890', address: '19 HSR Layout Sector 2, Bengaluru 560102', at: [now - 22 * 24 * H, now - 21 * 24 * H, now - 20 * 24 * H, now - 20 * 24 * H + 3 * H] },
]
