import { useLocation, useNavigate } from 'react-router'
import { BatteryChargeIcon, BoltIcon, HomeIcon } from '@solar-icons/react/bold'
import { haptic } from '../../lib/haptics'
import { LumiMascot } from '../../components/LumiMascot'
import './bottom-nav.css'

const TABS = [
  { label: 'Home', icon: HomeIcon, path: '/home' },
  { label: 'Analytics', icon: BoltIcon, path: '/energy' },
  { label: 'Devices', icon: BatteryChargeIcon, path: '/devices' },
] as const

/** Floating bottom navigation (Figma 1931:29505): Home, Analytics, Devices and the LumiAI tab in one pill. */
export function BottomNav() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const go = (path: string) => {
    haptic('tap')
    nav(path, { replace: true })
  }
  return (<>
    <div className="bottom-nav__veil" aria-hidden />
    <nav className="bottom-nav" aria-label="Main">
      <div className="bottom-nav__tabs">
        {TABS.map(({ label, icon: I, path }) => {
          const on = pathname.startsWith(path)
          return (
            <button key={path} type="button" className={`bottom-nav__tab ${on ? 't-14-semibold' : 't-14-medium'}`} aria-current={on ? 'page' : undefined} onClick={() => go(path)}>
              <I />{label}
            </button>
          )
        })}
      <button type="button" className="bottom-nav__tab t-14-medium" onClick={() => { haptic('tap'); nav('/ai') }}>
        <LumiMascot />
        LumiAI
      </button>
      </div>
    </nav>
  </>)
}
