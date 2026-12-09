import { useLocation, useNavigate } from 'react-router'
import { useSession, type User } from './session'
import { DEMO_MODEL, DEMO_SERIAL } from '../lib/plant'
import './dev-fab.css'

// Dev-only page jumper (outside the app's design). Seeds whatever state a page needs so it opens instead of redirecting.
const PAGES: [group: string, pages: [path: string, label: string][]][] = [
  ['Onboarding', [['/', 'Splash'], ['/sign-in', 'Sign in'], ['/verify', 'Verify code'], ['/register', 'Register'], ['/verify-email', 'Verify email']]],
  ['Home', [['/home', 'Home'], ['/notifications', 'Notifications'], ['/notifications/settings', 'Notification settings']]],
  ['Profile', [['/profile', 'Profile'], ['/account', 'Account'], ['/account/mobile', 'Change mobile'],
    ['/account/email', 'Change email'], ['/account/verify', 'Verify change'], ['/account/delete', 'Delete account'], ['/family', 'Family sharing'], ['/family/invite', 'Invite member']]],
  ['Help', [['/about', 'About'], ['/about/blogs', 'Blogs'], ['/about/feedback', 'Feedback'], ['/about/terms', 'Terms & conditions'],
    ['/about/privacy', 'Privacy policy'], ['/about/cookies', 'Cookie policy'], ['/report', 'Report'], ['/faq', 'Support & FAQ'], ['/faq/install-time', 'FAQ answer']]],
  ['Add plant', [['/add/inverter', 'Scan inverter'], ['/add/datalogger', 'Scan datalogger'], ['/add/wifi', 'Wi-Fi setup'],
    ['/add/wifi/password', 'Wi-Fi password'], ['/add/wifi/other', 'Add other network'], ['/add/wifi/scan', 'Scan Wi-Fi']]],
  ['Dev', [['/kit', 'Component kit']]],
]
const DEMO: User = { firstName: 'Arjun', lastName: 'Mehta', email: 'arjun.mehta@gmail.com', phone: '9845021736', dob: null, emailVerified: true }

export function PageJump() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const s = useSession()

  const jump = (path: string) => {
    const user = s.user ?? s.users[0] ?? DEMO
    const patch: Parameters<typeof s.update>[0] = {}
    if (path === '/verify' || path === '/register') patch.contact = { kind: 'email', value: 'new.user@gmail.com' }
    else if (path === '/verify-email') patch.draft = { ...DEMO, email: 'new.user@gmail.com', emailVerified: false }
    else if (!['/', '/sign-in', '/kit'].includes(path) && !path.startsWith('/about')) {
      patch.user = user
      if (!s.users.includes(user)) patch.users = [...s.users, user]
    }
    if ((path.startsWith('/family') || path === '/home') && !user.plants?.length) patch.user = { ...user, plants: [
      { model: DEMO_MODEL, inverter: DEMO_SERIAL.inverter, datalogger: DEMO_SERIAL.datalogger, ssid: 'John Wifi 007', name: 'Arjun Home' },
      { model: DEMO_MODEL, inverter: '34GHIJKL789012', datalogger: 'SXDL2026G7H8J9K0L1M2', ssid: 'Farm Wifi', name: 'Farm House' }], guestOf: [{ name: "Mom's Home", owner: 'Lakshmi Mehta' }] }
    if (path === '/family/invite') path += '?plant=0'
    if (path === '/account/verify') patch.change = { to: { kind: 'email', value: user.email }, steps: 1 }
    if (path.startsWith('/add/')) patch.setup = { startIdx: 0, model: DEMO_MODEL, inverter: DEMO_SERIAL.inverter, datalogger: DEMO_SERIAL.datalogger, ssid: 'John Wifi 007' }
    s.update(patch)
    nav(path)
  }

  return (
    <label className="page-jump">
      <select aria-label="Jump to page" className="t-14-medium" value={PAGES.some(([, p]) => p.some(([x]) => x === pathname)) ? pathname : ''} onChange={(e) => jump(e.target.value)}>
        <option value="" disabled>Jump to…</option>
        {PAGES.map(([g, pages]) => <optgroup key={g} label={g}>{pages.map(([p, l]) => <option key={p} value={p}>{l}</option>)}</optgroup>)}
      </select>
    </label>
  )
}
