import { useLocation, useNavigate } from 'react-router'
import { BatteryChargeIcon, BoltIcon, HomeIcon } from '@solar-icons/react/bold'
import { partnerView, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { LumiComet } from '../../components/LumiComet'
import { startFlight } from '../../components/LumiFlight'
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
  const partner = partnerView(useSession().user)
  const go = (path: string) => {
    haptic('tap')
    nav(path, { replace: true })
  }
  return (<>
    <div className="bottom-nav__veil" aria-hidden />
    <nav className="bottom-nav" aria-label="Main">
      <div className="bottom-nav__tabs">
        {TABS.map(({ label, icon: I, path: own }) => {
          const path = partner && own === '/home' ? '/si/plant' : own // the partner has a page of their own for a customer's plant
          const on = pathname.startsWith(path)
          return (
            <button key={path} type="button" className={`bottom-nav__tab ${on ? 't-14-semibold' : 't-14-medium'}`} aria-current={on ? 'page' : undefined} onClick={() => go(path)}>
              <I />{label}
            </button>
          )
        })}
      {!partner && <button type="button" className="bottom-nav__tab t-14-medium" onClick={() => { haptic('tap'); startFlight(); nav('/ai') }}>
        <LumiComet />
        LumiAI
      </button>}
      </div>
    </nav>
  </>)
}
