import { createContext } from 'react'
import { BatteryChargeIcon, BellIcon, BoltIcon, ChatRoundDotsIcon, ClipboardListIcon, DocumentTextIcon, HistoryIcon, HomeIcon, InfoCircleIcon, QuestionCircleIcon, SettingsIcon, SunIcon, UserCircleIcon, UsersGroupRoundedIcon } from '@solar-icons/react/linear'
import type { IconType } from '../components/Button'

/** Where everything lives in the web app: the top navigation's links, and the breadcrumb above a page that sits under another one. */
export type NavItem = { label: string; to: string; icon?: IconType /* none: LumiAI, which shows its mascot */ }
export type NavGroup = { title?: string; items: NavItem[] }

const PLANT: NavItem[] = [
  { label: 'Home', to: '/home', icon: HomeIcon }, { label: 'Analytics', to: '/energy', icon: BoltIcon }, { label: 'Devices', to: '/devices', icon: BatteryChargeIcon },
]
export const OWNER_NAV: NavGroup[] = [
  { items: [...PLANT, { label: 'LumiAI', to: '/ai' }] },
]
/** The Settings dialog's sections, in groups. `holds`: what's on each one, so its search finds "theme" as well as "Preferences". */
export type SettingsItem = NavItem & { icon: IconType; holds: string }
const PREFS = 'language english hindi appearance theme light dark auto haptic feedback vibration app sound', ALERTS = 'push notifications alerts general tips', LEGAL = 'blogs feedback rate terms conditions privacy cookie policy version'
export const OWNER_SETTINGS: SettingsItem[][] = [
  [{ label: 'Account', to: '/account', icon: UserCircleIcon, holds: 'profile picture photo name date of birth mobile number email address security signed-in devices delete account' },
    { label: 'Family Sharing', to: '/family', icon: UsersGroupRoundedIcon, holds: 'members invite invitations access' }],
  [{ label: 'Preferences', to: '/profile', icon: SettingsIcon, holds: `${PREFS} home screen widget` }, { label: 'Notifications', to: '/notifications/settings', icon: BellIcon, holds: ALERTS }],
  [{ label: 'Reports', to: '/report', icon: DocumentTextIcon, holds: 'generate schedule plant duration format pdf' }, { label: 'About', to: '/about', icon: InfoCircleIcon, holds: LEGAL }],
]
export const PARTNER_SETTINGS: SettingsItem[][] = [
  [{ label: 'Profile', to: '/si/profile', icon: UserCircleIcon, holds: 'name partner id mobile number email address channel certification' }],
  [{ label: 'Preferences', to: '/si/menu', icon: SettingsIcon, holds: PREFS }, { label: 'Notifications', to: '/notifications/settings', icon: BellIcon, holds: ALERTS }],
  [{ label: 'About', to: '/about', icon: InfoCircleIcon, holds: LEGAL }],
]
/** The sections that match what's typed in the Settings search. */
export function findSettings(groups: SettingsItem[][], query: string) {
  const q = query.trim().toLowerCase()
  return groups.map((g) => g.filter((x) => `${x.label} ${x.holds}`.toLowerCase().includes(q))).filter((g) => g.length)
}
/** Does this page open in the Settings dialog, over the page before it? */
export const isSettings = (pathname: string) => /^\/(profile|account(?!\/restore)|family|report|about|notifications\/settings|si\/(menu|profile))(\/|$)/.test(pathname)
/** viewing: the customer's plant an installer has open (SX-072); its pages sit in a group of their own. */
export const partnerNav = (viewing?: string): NavGroup[] => [
  { items: [{ label: 'Plants', to: '/si/dashboard', icon: SunIcon }, { label: 'Customers', to: '/si/dashboard?tab=customers', icon: UsersGroupRoundedIcon },
    { label: 'Invites', to: '/si/dashboard?tab=invites', icon: ClipboardListIcon }, { label: 'LumiAI', to: '/ai' }] },
  ...(viewing ? [{ title: viewing, items: PLANT }] : []),
]
/** Help pages, in the avatar's menu. Installers only have the first. */
export const SUPPORT = [
  { label: 'Support & FAQ', to: '/faq', icon: QuestionCircleIcon }, { label: 'Report an Issue', to: '/report-issue', icon: ChatRoundDotsIcon }, { label: 'Service History', to: '/service-history', icon: HistoryIcon },
]

/** Is the installer's navigation showing? Pages both kinds of user open (About, Notification Settings) ask it. */
export const Partner = createContext(false)

/** Is this link the page being shown? The longest match wins, so /notifications/settings isn't Notifications. */
export function isCurrent(to: string, pathname: string, search: string) {
  const [path, query] = to.split('?') as [string, string?]
  if (path === '/si/dashboard') return pathname === path && new URLSearchParams(search).get('tab') === new URLSearchParams(query).get('tab')
  if (path === '/notifications') return pathname === path
  return pathname === path || pathname.startsWith(`${path}/`)
}

export type Crumb = { label: string; to: string }
const KIND: Record<string, string> = { inverter: 'Inverter', panels: 'Solar Panels', battery: 'Battery', logger: 'Data Logger' }
const devices = { label: 'Devices', to: '/devices' }, account = { label: 'Account', to: '/account' }
const plantSettings = [devices, { label: 'Plant Settings', to: '/devices/settings' }]
const PARENTS: Record<string, Crumb[]> = {
  '/devices/settings': [devices], '/devices/general': plantSettings, '/devices/rename': plantSettings, '/devices/tariff': plantSettings,
  '/devices/battery/power-cuts': [devices, { label: 'Battery', to: '/devices/battery' }],
  '/family/invite': [{ label: 'Family Sharing', to: '/family' }],
  '/account/devices': [account], '/account/mobile': [account], '/account/email': [account], '/account/delete': [account],
  '/ai/models': [{ label: 'LumiAI', to: '/ai' }], '/ai/history': [{ label: 'LumiAI', to: '/ai' }],
}
// Steps of a flow: they go back a step, not up to a parent, and Back may first ask about unsaved details.
const FLOW = /^\/(add\/|account\/verify|account\/restore|kit|lumi|invited)/

/** The pages above this one. Empty for a top-level page; undefined where Back is a step in a flow. */
export function trail(pathname: string): Crumb[] | undefined {
  if (FLOW.test(pathname)) return undefined
  if (PARENTS[pathname]) return PARENTS[pathname]
  const [, root, id, sub] = pathname.split('/')
  if (root === 'devices' && id) return sub ? [devices, { label: KIND[id] ?? 'Device', to: `/devices/${id}` }] : [devices]
  if (root === 'faq' && id) return [{ label: 'Support & FAQ', to: '/faq' }]
  if (root === 'about' && id) return [{ label: 'About', to: '/about' }]
  return []
}

// Full-page screens with no app navigation: signing in, answering an invitation, and the dev pages.
const BARE = /^\/($|sign-in|verify|register|invited|kit|lumi|account\/restore|invite$)/
export const isBare = (pathname: string, signedIn: boolean) => !signedIn || BARE.test(pathname)
