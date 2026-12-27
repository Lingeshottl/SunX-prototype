/** Customers a partner onboards. The customer invites the partner by their ID; the partner accepts and adds the plant to the customer's account. */
import type { Address } from './plant'
import type { SiPlant } from './siPlants'

export type CustomerAccount = { name: string; email: string; phone: string }

export type SiRequest = CustomerAccount & { id: number; at: number[] /* when each step finished: invited, accepted, plant added */
  address?: string // the plant's, once it's added
  cancelledAt?: number /* by the customer */; declinedAt?: number /* by the partner */ }

// shortcut: placeholder consent wording; swap in the approved legal text (PART-04) when it lands.
export const CONSENT = 'By inviting them, you agree that they may set up this plant for you, and may see the plant\'s data and contact you about it for as long as they\'re linked to the plant. You can remove them at any time.'

const H = 3_600_000
const EXPIRES = 24 * H // an invitation nobody answers
const unanswered = (r: SiRequest) => r.at.length === 1 && !r.cancelledAt && !r.declinedAt
/** Waiting for the partner to accept or decline. */
export const isWaiting = (r: SiRequest, now = Date.now()) => unanswered(r) && now < r.at[0]! + EXPIRES
export const isExpired = (r: SiRequest, now = Date.now()) => unanswered(r) && now >= r.at[0]! + EXPIRES
/** Time left to answer a waiting invitation, e.g. "23 hr" or "40 min". */
export function expiresIn(r: SiRequest, now = Date.now()) {
  const left = Math.min(EXPIRES, r.at[0]! + EXPIRES - now)
  return left > H ? `${Math.ceil(left / H)} hr` : `${Math.ceil(left / 60_000)} min`
}
export const canAddPlant = (r: SiRequest) => r.at.length === 2 && !r.cancelledAt && !r.declinedAt
/** Onboarding not finished yet: the plant is still to be added. Once it is, the invite is gone and the customer is listed under Customers. */
export const isInvited = (r: SiRequest, now = Date.now()) => isWaiting(r, now) || canAddPlant(r)
/** The customer's invitation that's still open. They can't send another until it's done, cancelled, declined or expired. */
export const openInvite = (requests: SiRequest[], phone: string, now = Date.now()) => requests.find((r) => r.phone === phone && isInvited(r, now))

/** `request`: a customer whose plant was just added and isn't in the partner's plant list yet. */
export type ActiveCustomer = CustomerAccount & { plants: SiPlant[]; request?: SiRequest }
/** Everyone with a plant, A-Z. The mobile number tells customers apart. */
export function activeCustomers(plants: SiPlant[], requests: SiRequest[]): ActiveCustomer[] {
  const by = new Map<string, ActiveCustomer>()
  for (const p of plants) {
    const c = by.get(p.phone)
    if (c) c.plants.push(p); else by.set(p.phone, { name: p.customer, email: p.email, phone: p.phone, plants: [p] })
  }
  for (const r of requests) if (r.at.length > 2 && !by.has(r.phone)) by.set(r.phone, { name: r.name, email: r.email, phone: r.phone, plants: [], request: r })
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export function searchCustomers<T extends CustomerAccount>(list: T[], query: string) {
  const q = query.trim().toLowerCase(), digits = q.replace(/[\s-]/g, '').replace(/^\+91/, '')
  return q ? list.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (/^\d+$/.test(digits) && c.phone.includes(digits))) : list
}

export const plantAdded = (list: SiRequest[], id: number, a: Address | undefined, now: number) => list.map((r) => (r.id !== id ? r
  : { ...r, at: [...r.at, now], address: a && `${[a.house, a.line, a.city].filter(Boolean).join(', ')} ${a.pin}` }))

// shortcut: demo requests; the onboarding service tracks them once there is one.
export const demoRequests = (now: number): SiRequest[] => [
  { id: 2, name: 'Meera Nair', email: 'meera.nair@example.com', phone: '9902678901', at: [now - 2 * H] },
]
