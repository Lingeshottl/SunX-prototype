import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { CloseIcon, HamburgerMenuIcon } from '@solar-icons/react/linear'
import { haptic } from '../lib/haptics'
import { openCustomerPlant, partnerView, useSession, type User } from './session'
import { DEMO_MODEL, DEMO_SERIAL, type Plant } from '../lib/plant'
import { fullSessions } from '../lib/sessions'
import { openInvite } from '../lib/customers'
import { demoAccess, SI_PLANTS } from '../lib/siPlants'
import { DEFAULT_MODEL } from '../lib/lumi'
import './dev-fab.css'

// Dev-only page jumper (outside the app's design). Seeds whatever state a page needs so it opens instead of redirecting.
const PAGES: [group: string, pages: [path: string, label: string][]][] = [
  ['Onboarding', [['/', 'Splash'], ['/sign-in', 'Sign In'], ['/verify', 'Verify Code'], ['/verify?full', 'Device Limit Reached'], ['/register', 'Register'], ['/verify-email', 'Verify Email']]],
  ['Home', [['/home', 'Home'], ['/home?plant=none', 'Home (No Plant)'], ['/home?house=modern', 'Home (Contemporary House)'], ['/home?cards=small', 'Home (Small Cards)'], ['/home?goal=reached', 'Goal Reached'], ['/home?power=out', 'No Power'], ['/home?solar=out', 'Solar Not Producing (Day)'], ['/home?state=fault', 'Home (Inverter Fault)'], ['/energy', 'Energy'], ['/home?plant=helios', 'Home (Helios Battery)'], ['/home?plant=helios&state=away', 'Home (Helios, Phone Away)'], ['/energy?plant=helios', 'Energy (Helios Battery)'], ['/notifications', 'Notifications'], ['/notifications/settings', 'Notification Settings']]],
  ['Devices', [['/devices', 'Devices'], ['/devices/inverter', 'Inverter'], ['/devices/panels', 'Solar Panels'], ['/devices/panels?view=details', 'Solar Panels (Sheet Up)'], ['/devices/panels?by=panel', 'Solar Panels (Per Panel)'], ['/devices/battery', 'Battery'], ['/devices/battery?plant=helios', 'Helios Battery'], ['/devices/battery?plant=helios&state=away', 'Helios Battery (Phone Away)'], ['/devices/logger', 'Data Logger'], ['/devices/logger?state=fast-signals', 'Data Logger (Fast Signals)'], ['/devices/logger?state=offline', 'Data Logger (Offline)'], ['/devices/battery/info', 'Battery Info'], ['/devices/battery?variant=controls', 'Battery (Controls)'], ['/devices/battery/power-cuts', 'Power Cut History'], ['/devices/general', 'General Information'],
    ['/devices/panels?state=night', 'Night (No Flow)'], ['/devices?state=fault', 'Inverter Fault'], ['/devices?state=offline', 'Plant Offline'], ['/devices?state=phone-offline', 'Phone Offline'],
    ['/devices/battery?state=section-failed', 'Section Failed'], ['/devices?state=loading', 'Loading']]],
  ['Profile', [['/profile', 'Profile'], ['/account', 'Account'], ['/account/mobile', 'Change Mobile'],
    ['/account/email', 'Change Email'], ['/account/verify', 'Verify Change'], ['/account/delete', 'Delete Account'], ['/account/devices', 'Signed-In Devices'], ['/account/restore', 'Restore Account'], ['/family', 'Family Sharing'], ['/family/invite', 'Invite Member'],
    ['/family?tab=invites', 'Family Invitations'], ['/invited', 'You Were Invited'], ['/invite', 'Accept Invitation'], ['/invite?state=expired', 'Invitation Expired'], ['/invite?state=wrong', 'Invitation Wrong Account'], ['/invite?state=used', 'Invitation Used']]],
  ['Help', [['/about', 'About'], ['/about/blogs', 'Blogs'], ['/about/feedback', 'Feedback'], ['/about/terms', 'Terms & Conditions'],
    ['/about/privacy', 'Privacy Policy'], ['/about/cookies', 'Cookie Policy'], ['/report', 'Report'], ['/report?tab=schedule', 'Report (Schedule)'], ['/support', 'Help & Support'], ['/faq', 'FAQ'], ['/faq/install-time', 'FAQ Answer'], ['/service-history', 'Track Service Request'], ['/report-issue', 'Raise Service Ticket']]],
  ['SI / CIP', [['/si/dashboard', 'Dashboard'], ['/si/dashboard?invite=new', 'New Invitation Alert'], ['/si/dashboard?tab=customers', 'Customers'], ['/si/dashboard?tab=invites', 'Invites'], ['/si/plant', "Customer's Plant"], ['/si/menu', 'Menu'], ['/si/profile', 'Profile']]],
  ['Add Plant', [['/add/start', 'Who Will Add This Plant'], ['/add/invite', 'Invite an SI'], ['/add/invite?state=wrong', 'Invite an SI (Wrong ID)'], ['/add/invite?state=again', 'Invite an SI (Already Invited)'], ['/add/invite?state=expired', 'Invite an SI (Expired)'], ['/add/plant', 'Plant Details'], ['/add/devices', 'Scan Inverter'], ['/add/battery-scan?first=helios', 'Scan Helios Battery'], ['/add/devices?scan=other', 'Not a Luminous Device Popup'], ['/add/battery-scan?first=other', 'Luminous Battery Required'], ['/add/battery-scan?first=other&scan=other', 'Luminous Battery Required Popup'], ['/add/inverter?first=other', 'Luminous Inverter Required'], ['/add/inverter-details', 'Inverter Details'], ['/add/datalogger', 'Scan Datalogger'], ['/add/datalogger?first=helios', 'Scan Datalogger (Helios Battery)'], ['/add/datalogger?scan=other', 'Not a Luminous Data Logger Popup'], ['/add/battery-scan', 'Scan Battery'], ['/add/wifi', 'Wi-Fi Setup'],
    ['/add/wifi/password', 'Wi-Fi Password'], ['/add/wifi/other', 'Add Other Network'], ['/add/wifi/scan', 'Scan Wi-Fi'], ['/add/battery', 'Battery Details'], ['/add/solar-scan', 'Scan Solar Panel'], ['/add/solar', 'Solar Panel Details']]],
  ['LumiAI', [['/ai?step=onboarding', 'Onboarding'], ['/ai?step=install', 'Install Model'], ['/ai', 'Chat Home'], ['/ai?flow=diagnostics', 'Health Check'],
    ['/ai?flow=diagnostics&state=fault', 'Health Check (Fault)'], ['/ai?flow=service', 'Service Request'], ['/ai?flow=query', 'Query'], ['/ai/history', 'Chat History'], ['/ai/models', 'LumiAI Settings']]],
  ['Dev', [['/kit', 'Component Kit'], ['/lumi', 'LumiAI Star']]],
]
export const withPlants = (user: User): User => ({ ...user, plants: user.plants?.length ? user.plants : [
  { model: DEMO_MODEL, inverter: DEMO_SERIAL.inverter, datalogger: DEMO_SERIAL.datalogger, ssid: 'John Wifi 007', name: 'Arjun Home', battery: true, tariff: { source: 'table', state: 'Karnataka', discom: 'BESCOM', category: 'Domestic', slab: 'Above 100 Units', tou: 'None' } },
  { model: DEMO_MODEL, inverter: '34GHIJKL789012', datalogger: 'SXDL2026G7H8J9K0L1M2', ssid: 'Farm Wifi', name: 'Farm House' }],
  guestOf: user.guestOf?.length ? user.guestOf : [{ name: "Mom's Home", owner: 'Lakshmi Mehta' }] })
export const DEMO: User = { firstName: 'Arjun', lastName: 'Mehta', email: 'arjun.mehta@gmail.com', phone: '9845021736', dob: null, emailVerified: true, managed: demoAccess(Date.now()) }

const HELIOS: Plant = { model: '', inverter: '', datalogger: '', ssid: '', name: 'Helios Home', battery: true, sections: { inverter: 'none', logger: 'none' },
  batteries: [{ brand: 'Luminous', type: 'Lithium-ion', count: 1, capacity: 5, serials: ['LMB1234567890'], images: [] }], solars: [{ count: 6, capacityKwp: 3.3, serials: [], images: [] }] }

export function PageJump() {
  const nav = useNavigate()
  const { pathname, search } = useLocation()
  const s = useSession()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => { // same dismissal as the dev tools: Escape or a tap anywhere else
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [open])

  const jump = (path: string) => {
    const user = s.user ?? s.users[0] ?? DEMO
    const patch: Parameters<typeof s.update>[0] = {}
    if (path === '/verify?full') { // an account already on the maximum number of devices; signing in here asks which to sign out
      patch.contact = { kind: 'email', value: DEMO.email }
      patch.users = [...s.users.filter((u) => u.email !== DEMO.email), { ...(s.users.find((u) => u.email === DEMO.email) ?? DEMO), sessions: fullSessions(new Date()) }]
    } else if (path === '/verify' || path === '/register') patch.contact = { kind: 'email', value: 'new.user@gmail.com' }
    else if (path === '/verify-email') patch.draft = { ...DEMO, email: 'new.user@gmail.com', emailVerified: false }
    else if (!['/', '/sign-in', '/kit', '/lumi'].includes(path) && !path.startsWith('/about')) {
      patch.user = user
      if (!s.users.includes(user)) patch.users = [...s.users, user]
    }
    if ((path.startsWith('/family') || path.startsWith('/home') || path === '/energy' || path.startsWith('/devices') || (path === '/support' || path === '/service-history' || path === '/report-issue') || path.startsWith('/ai')) &&!user.plants?.length) patch.user = withPlants(user)
    // The Helios entries add a plant with only that battery and select it; the other pages leave it again.
    const base = path.includes('plant=helios') ? withPlants(patch.user ?? user) : patch.user ?? user, plants = base.plants ?? [], at = plants.findIndex((p) => p.name === HELIOS.name)
    if (path.includes('plant=helios')) patch.user = { ...base, plants: at < 0 ? [...plants, HELIOS] : plants, current: `own:${at < 0 ? plants.length : at}` }
    else if (at >= 0 && base.current === `own:${at}`) patch.user = { ...base, current: 'own:0' }
    if (path.startsWith('/home') && partnerView(patch.user ?? user)) patch.user = { ...(patch.user ?? user), current: 'own:0' } // the customer's Home, not the partner's page
    if (path === '/si/plant') patch.user = openCustomerPlant(user, SI_PLANTS[0]!)
    if (path === '/home?plant=none') patch.user = { ...user, plants: [], guestOf: [], current: undefined } // the other pages put the demo plants back
    if (path === '/report?tab=schedule' && !(patch.user ?? user).reportSchedules?.length)
      patch.user = { ...(patch.user ?? user), reportSchedules: [{ id: 1, plants: ['arjun', 'farm'], frequency: 'weekly', weekday: 1, monthDay: 1, hour: 8, minute: 0, format: 'pdf', active: true }] }
    if (path.startsWith('/ai')) { // onboarding entries start with no model installed; the rest with at least the default one
      const m = s.lumi.model ?? DEFAULT_MODEL
      patch.lumi = path.includes('step=') ? { ...s.lumi, model: null, installed: [] } : { ...s.lumi, model: m, installed: s.lumi.installed.includes(m) ? s.lumi.installed : [...s.lumi.installed, m] }
    }
    if (path === '/si/dashboard?invite=new') patch.siRequests = [ // Priya invites the partner, afresh each time so the alert shows again
      { id: Math.max(0, ...s.siRequests.map((r) => r.id)) + 1, name: 'Priya Arora', email: 'priya.arora@example.com', phone: '9880123456', at: [Date.now()] },
      ...s.siRequests.filter((r) => !(r.phone === '9880123456' && r.at.length === 1))]
    if (path === '/add/invite?state=again' && !openInvite(s.siRequests, user.phone)) patch.siRequests = [
      { id: Math.max(0, ...s.siRequests.map((r) => r.id)) + 1, name: `${user.firstName} ${user.lastName}`, email: user.email, phone: user.phone, at: [Date.now()] }, ...s.siRequests]
    if (path === '/add/invite?state=expired') patch.siRequests = [ // sent yesterday, no reply
      { id: Math.max(0, ...s.siRequests.map((r) => r.id)) + 1, name: `${user.firstName} ${user.lastName}`, email: user.email, phone: user.phone, at: [Date.now() - 25 * 3_600_000] },
      ...s.siRequests.filter((r) => r !== openInvite(s.siRequests, user.phone))]
    if (path === '/family/invite') path += '?plant=0'
    if (path === '/account/restore') patch.user = { ...(patch.user ?? user), deletedAt: Date.now() - 2 * 86_400_000 } // deleted 2 days ago
    if (path === '/account/verify') patch.change = { to: { kind: 'email', value: user.email }, steps: 1 }
    if (path.startsWith('/add/')) patch.setup = ['/add/plant', '/add/start'].includes(path) || path.startsWith('/add/invite') ? { startIdx: 0 } : { startIdx: 0, ...(!['/add/devices', '/add/inverter-details'].includes(path.split('?')[0]!) && !path.includes('first=helios') && { category: 'hybrid', loggerType: 'wifi', sections: { logger: 'done' }, model: DEMO_MODEL, inverter: DEMO_SERIAL.inverter, datalogger: DEMO_SERIAL.datalogger, ssid: 'John Wifi 007' }),
      name: user.plants?.length ? `Rooftop Home ${user.plants.length + 1}` : 'Rooftop Home', type: 'residential', address: { house: '12', pin: '560038', city: 'Bengaluru', state: 'Karnataka', line: '4th Cross, Indiranagar', lat: 12.9719, lng: 77.6412 } }
    if (path === '/add/datalogger?first=helios') patch.setup = { ...patch.setup!, batteries: HELIOS.batteries }
    if (path.includes('first=other')) patch.setup = { ...patch.setup!, datalogger: undefined, loggerType: undefined, ssid: undefined, sections: undefined, // the first device is another brand's
      ...(path.startsWith('/add/battery') ? { inverterBrand: 'Microtek', model: 'E2+ 2525', inverterKva: 2, inverter: '' }
        : { model: undefined, inverter: undefined, category: undefined, batteries: [{ brand: 'Exide', type: 'Tubular', count: 2, capacity: 3, serials: [], images: [] }] }) }
    s.update(patch)
    nav(path)
    setOpen(false)
  }

  return (
    <div className="page-jump" ref={root}>
      <nav id="page-jump-list" className="page-jump__panel" aria-label="Jump to Page" data-open={open} inert={!open}>
        {PAGES.map(([g, pages]) => (
          <section key={g} className="page-jump__group">
            <h2 className="page-jump__head t-14-semibold">{g}</h2>
            {pages.map(([p, l]) => (
              <button key={p} type="button" className="page-jump__item t-14-medium" aria-current={p === pathname + search ? 'page' : undefined} onClick={() => jump(p)}>{l}</button>
            ))}
          </section>
        ))}
      </nav>
      <button type="button" className="dev-fab__btn page-jump__btn" aria-label={open ? 'Close Page List' : 'Open Page List'} aria-expanded={open} aria-controls="page-jump-list"
        onClick={() => { setOpen((o) => !o); haptic() }}>
        {open ? <CloseIcon size={24} /> : <HamburgerMenuIcon size={24} />}
      </button>
    </div>
  )
}
