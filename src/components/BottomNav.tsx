import { useLocation, useNavigate } from 'react-router'
import { ShaderFill, type Shader } from '@figma/expressive-components'
import { BatteryChargeIcon, BoltIcon, HomeIcon } from '@solar-icons/react/bold'
import { setup, render, manifest } from '../lib/custom-effects/CodeComponentId_8ce92017e53431a2f04b3574f4ba7c98f6f55f1e_8358'
import { haptic } from '../lib/haptics'
import { useToast } from './Overlay'
import sparkle from '../assets/ai-sparkle-1.svg'
import sparkleSmall from '../assets/ai-sparkle-2.svg'
import './bottom-nav.css'

// Figma "Moving gradient" params for the LumiAI orb, verbatim (node 1931:29505). Module-scope so ShaderFill keeps one WebGPU setup.
const orb: Shader = {
  setup, render, manifest,
  params: {
    intensity: 0,
    gradient: {
      stops: [
        { position: 0, color: { r: 0.9923262596130371, g: 0.9589024782180786, b: 0.7416480779647827, a: 1 } },
        { position: 0.754807710647583, color: { r: 0.3171997666358948, g: 0.541828989982605, b: 0.9808771014213562, a: 1 } },
      ],
    },
    gradientBalance: 0, material: 0, morphSpeed: 0.9099999666213989, detail: 0, twist: 0, zoom: 100,
    gradientMethod: 0, warp: 1.3299999237060547, rotationSpeed: 0.4000000059604645,
  },
}

// shortcut: the System screen is not built yet; its tab shows a toast until it exists.
const TABS = [
  { label: 'Home', icon: HomeIcon, path: '/home' },
  { label: 'Energy', icon: BoltIcon, path: '/energy' },
  { label: 'System', icon: BatteryChargeIcon, path: '/system' },
] as const

/** Floating bottom navigation (Figma 1931:29505): three tabs in a pill, plus the LumiAI orb. */
export function BottomNav() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const toast = useToast()
  const go = (path: string, label: string) => {
    haptic('tap')
    if (path !== '/system') nav(path, { replace: true })
    else toast({ tone: 'info', message: `${label} is coming soon` })
  }
  return (<>
    <div className="bottom-nav__veil" aria-hidden />
    <nav className="bottom-nav" aria-label="Main">
      <div className="bottom-nav__tabs">
        {TABS.map(({ label, icon: I, path }) => {
          const on = pathname === path
          return (
            <button key={path} type="button" className={`bottom-nav__tab ${on ? 't-14-semibold' : 't-14-medium'}`} aria-current={on ? 'page' : undefined} onClick={() => go(path, label)}>
              <I />{label}
            </button>
          )
        })}
      </div>
      <button type="button" className="bottom-nav__ai" aria-label="Ask LumiAI" onClick={() => { haptic('tap'); toast({ tone: 'info', message: 'LumiAI is coming soon' }) }}>
        <span className="bottom-nav__orb" aria-hidden>
          {/* Figma's ellipse mask exports as a blank image, so the circle comes from CSS border-radius instead. */}
          <ShaderFill shader={orb} className="bottom-nav__shader" />
          <img className="bottom-nav__sparkle" src={sparkle} alt="" />
          <img className="bottom-nav__sparkle bottom-nav__sparkle--small" src={sparkleSmall} alt="" />
        </span>
      </button>
    </nav>
  </>)
}
