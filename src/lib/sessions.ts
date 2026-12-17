// Signed-in devices for the Account › Signed-In Devices page and the sign-in device limit.
// shortcut: demo sessions and limit stand in for the API; read them (and Luminous's configured limit) from the backend once it exists.

export type DeviceSession = {
  id: number
  name: string        // "Pixel 8"
  os: string          // "Android 15"
  kind: 'phone' | 'tablet'
  city: string
  region: string
  lastActive: Date | null // null = active now
  signedIn: Date
  current?: boolean   // this phone
}

export const DEVICE_LIMIT = 2 // low so the prototype reaches the limit quickly

const minus = (now: Date, min: number) => new Date(now.getTime() - min * 60_000)
const daysAgo = (now: Date, d: number, h: number, m: number) => { const x = new Date(now); x.setDate(x.getDate() - d); x.setHours(h, m, 0, 0); return x }

/** This phone plus one other. */
export const demoSessions = (now: Date): DeviceSession[] => [
  { id: 1, name: 'Pixel 8', os: 'Android 15', kind: 'phone', city: 'Bengaluru', region: 'Karnataka', lastActive: null, signedIn: daysAgo(now, 40, 9, 12), current: true },
  { id: 2, name: 'iPad Air', os: 'iPadOS 18', kind: 'tablet', city: 'Chennai', region: 'Tamil Nadu', lastActive: minus(now, 120), signedIn: daysAgo(now, 21, 19, 5) },
]

/** As many devices as the limit allows, none of them this one: signing in here hits the limit. */
export const fullSessions = (now: Date): DeviceSession[] => [
  demoSessions(now)[1],
  { id: 3, name: 'Galaxy S23', os: 'Android 14', kind: 'phone', city: 'Mumbai', region: 'Maharashtra', lastActive: daysAgo(now, 15, 15, 49), signedIn: daysAgo(now, 30, 15, 49) },
]

/** The phone the user is signing in on, once it has a slot. */
export const thisDevice = (now: Date, id: number): DeviceSession =>
  ({ id, name: 'Pixel 8', os: 'Android 15', kind: 'phone', city: 'Bengaluru', region: 'Karnataka', lastActive: null, signedIn: now, current: true })

const t = (d: Date | null) => d?.getTime() ?? Infinity // active now sorts as the newest

/** This phone first, then the most recently active. */
export const sortSessions = (list: DeviceSession[]) =>
  [...list].sort((a, b) => Number(!!b.current) - Number(!!a.current) || t(b.lastActive) - t(a.lastActive))

/** Least recently active device that isn't this one: preselected when the limit is reached. */
export const leastRecent = (list: DeviceSession[]) =>
  list.filter((s) => !s.current).reduce<DeviceSession | undefined>((a, s) => (!a || t(s.lastActive) < t(a.lastActive) ? s : a), undefined)

const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' })
const DAY_YEAR = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const TIME = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })

/** "Active Now", "5 min ago", "2 h ago", "2 Dec" (with the year when it isn't this year). */
export function lastActiveLabel(s: DeviceSession, now: Date) {
  if (s.lastActive === null) return 'Active Now'
  const min = Math.round((now.getTime() - s.lastActive.getTime()) / 60_000)
  if (min < 1) return 'Active Now'
  if (min < 60) return `${min} min ago`
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`
  return (s.lastActive.getFullYear() === now.getFullYear() ? DAY : DAY_YEAR).format(s.lastActive)
}

/** "3:49 PM, 2 Dec 2026" */
export const signedInLabel = (d: Date) => `${TIME.format(d).toUpperCase()}, ${DAY_YEAR.format(d)}`
