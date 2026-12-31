import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Contact } from '../lib/validate'
import type { OtpState } from '../lib/otp'
import type { Plant } from '../lib/plant'
import type { Schedule } from '../lib/reports'
import type { DeviceSession } from '../lib/sessions'
import type { Visit } from '../lib/service'
import { demoChats, type Chat, type ModelId } from '../lib/lumi'
import { managedPlant, type SiPlant } from '../lib/siPlants'
import { demoRequests, type SiRequest } from '../lib/customers'
import { sampleNotices } from './notices'

export type Notice = { id: number; type: 'info' | 'warning' | 'critical' | 'tip'; title: string; body: string; action?: string; cta?: string; at: number; read: boolean }
export type Prefs = { language: 'en' | 'hi'; haptics: boolean; sound: boolean }
export type NotifyPrefs = { push: boolean; alerts: boolean; general: boolean; tips: boolean }

export type User = { firstName: string; lastName: string; email: string; phone: string; dob: Date | null; emailVerified: boolean; photo?: string; plants?: Plant[]
  // Plants other people shared with this user (view-only). shortcut: demo data until invites can be accepted from another account.
  guestOf?: { name: string; owner: string; partner?: string }[] // partner: an installer viewing a customer's plant (SX-072), by its id in `managed`
  managed?: Partial<Record<string, { plant: Plant; askedAt?: number }>> // a partner's customers' plants by id; askedAt: when they asked the customer to let them edit (lib/siPlants editAccess)
  current?: string // selected plant: `own:<i>` or `guest:<i>`
  reportSchedules?: Schedule[] // emailed reports set up on the Report page's Schedule tab
  sessions?: DeviceSession[] // signed-in devices; unset = the demo set (Account › Signed-In Devices)
  requests?: Visit[] // sent from Report an Issue; shown in Service History
  deletedAt?: number // set by Delete Account; restorable for 15 days (lib/account)
  invites?: { id: number; plant: string; owner: string; sentAt: number }[] // family invitations waiting for this account; unset = the demo set
  consent?: Partial<Record<string, boolean>> // optional purposes by id (Account › Privacy & Consent); unset = not given
}

type Session = {
  contact: Contact | null       // what the user signed in with (pending OTP)
  otp: OtpState                 // kept here so leaving the OTP screen doesn't escape a lockout
  draft: User | null            // registration waiting for email verification
  users: User[]                 // accounts registered during this browser session (memory only)
  user: User | null             // signed-in user
  notices: Notice[]
  notify: NotifyPrefs
  prefs: Prefs
  change: { to: Contact; steps: number } | null // pending mobile/email update; steps = screens to pop after OTP
  lumi: { model: ModelId | null; installed: ModelId[]; wifiOnly: boolean; chats: Chat[] /* newest first */ } // LumiAI's on-device models (simulated): model is the one chats use; null = none installed yet, so /ai starts with onboarding
  setup: Partial<Plant> & { startIdx: number; logger?: number; edit?: number; listIdx?: number; request?: number; entry?: number; managed?: string } | null // Add plant in progress; startIdx = history index to return to. logger = plant index when Data Logger Settings is adding a network or changing a password; edit = plant index when adding devices to an existing plant; entry = with edit, the battery or panel set being filled in; listIdx = the history index of the page they are added from; request = the partner request whose customer gets the plant; managed = with edit, the partner's customer plant being changed instead of an own one
  siRequests: SiRequest[] // customers who invited the partner to add their plant, newest first
}

const initial: Session = { contact: null, otp: { attempts: 0, lockedUntil: null }, draft: null, users: [], user: null,
  // Demo notification from Figma; "2h ago" relative to app start.
  notices: sampleNotices(),
  notify: { push: true, alerts: true, general: true, tips: false },
  prefs: { language: 'en', haptics: true, sound: false }, // Figma defaults
  change: null,
  setup: null,
  siRequests: demoRequests(Date.now()),
  lumi: { model: null, installed: [], wifiOnly: true, chats: demoChats(Date.now()) },
}
type Ctx = Session & { update: (patch: Partial<Session>) => void }
const SessionCtx = createContext<Ctx | null>(null)

// In-memory only: nothing is stored or sent; a reload starts fresh by design.
export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, set] = useState(initial)
  return <SessionCtx.Provider value={{ ...s, update: (patch) => set((p) => ({ ...p, ...patch })) }}>{children}</SessionCtx.Provider>
}

export const useSession = () => useContext(SessionCtx)!

/** An installer looking at a customer's plant: monitoring only, so no savings, tariff, environmental equivalents or files. */
export const partnerView = (u: User | null) => !!u?.current?.startsWith('guest:') && !!u.guestOf?.[Number(u.current.slice(6))]?.partner

/** The partner with this customer's plant open (SX-072), keeping any permission they were given to edit it. */
export function openCustomerPlant(u: User, p: SiPlant): User {
  const guestOf = [...(u.guestOf ?? []).filter((g) => !g.partner), { name: p.name, owner: p.customer, partner: p.id }]
  return { ...u, guestOf, managed: { [p.id]: { plant: managedPlant(p) }, ...u.managed }, current: `guest:${guestOf.length - 1}` }
}

// Replace the signed-in user in both places (users holds the same object reference).
export const saveUser = (s: Session, next: User): Partial<Session> =>
  ({ user: next, users: s.users.map((u) => (u === s.user ? next : u)) })

/** The user without one of their plants. Plants are referred to by index, so the ones after it move up; its service requests go with it. */
export function withoutPlant(u: User, i: number): User {
  const plants = u.plants!.filter((_, k) => k !== i)
  return { ...u, plants, current: plants.length ? 'own:0' : u.guestOf?.length ? 'guest:0' : undefined,
    requests: u.requests?.filter((r) => r.plant !== i).map((r) => (r.plant > i ? { ...r, plant: r.plant - 1 } : r)) }
}

export const findUser = (users: User[], c: Contact) =>
  users.find((u) => (c.kind === 'phone' ? u.phone === c.value : u.email === c.value))
