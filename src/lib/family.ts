// Family sharing rules (Figma: 2 slots, invites expire after 7 days).
// shortcut: the member limit is fixed at the default 2; read it from the plan configuration (Premium raises it) once there is a backend.
export const FAMILY_SLOTS = 2
export const INVITE_DAYS = 7
const DAY = 86_400_000

export type Invite = { email: string; sentAt: number; accepted: boolean }

export const isExpired = (i: Invite, now = Date.now()) => !i.accepted && now - i.sentAt >= INVITE_DAYS * DAY
export const daysLeft = (i: Invite, now = Date.now()) => Math.max(1, Math.ceil((i.sentAt + INVITE_DAYS * DAY - now) / DAY))
export const inviteStatus = (i: Invite, now = Date.now()) =>
  isExpired(i, now) ? 'Invite expired' : `Invite expires in ${daysLeft(i, now)} ${daysLeft(i, now) === 1 ? 'day' : 'days'}`

// shortcut: with no backend an accepted member's name comes from the email ("james.smith@…" → "James Smith"); real names arrive with an API.
export const nameFromEmail = (email: string) =>
  email.split('@')[0]!.split(/[._-]+|\d+/).filter(Boolean).map((w) => w[0]!.toUpperCase() + w.slice(1)).join(' ') || email
