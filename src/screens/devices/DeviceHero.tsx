import type { CSSProperties } from 'react'
import { ArrowRightIcon } from '@solar-icons/react/linear'
import { flowSeconds } from '../../lib/devices'

// One line between the device and something it exchanges energy (or data) with. `toward` means into the device.
export type Leg = { side: 'left' | 'right' | 'top'; label: string; value?: string; color: string; flow: 'toward' | 'away'; kw: number | null }

/** Decorative hero: the device with straight lines running to the screen edge; a gradient streak moves along each while energy flows. */
export function DeviceHero({ image, legs, offline }: { image: string; legs: Leg[]; offline?: boolean }) {
  const side = (s: Leg['side']) => legs.filter((l) => l.side === s).map((l) => <LegView key={l.label} leg={l} offline={offline} />)
  const top = side('top')
  return (
    <div className="dev-hero" data-vertical={top.length > 0 || undefined} aria-hidden>
      {top.length > 0 && <div className="dev-hero__top">{top}</div>}
      <div className="dev-hero__side dev-hero__side--left">{side('left')}</div>
      <img className="dev-hero__img" src={image} alt="" />
      <div className="dev-hero__side dev-hero__side--right">{side('right')}</div>
    </div>
  )
}

function LegView({ leg, offline }: { leg: Leg; offline?: boolean }) {
  const state = offline ? 'offline' : leg.kw ? 'moving' : 'still' // still: nothing flowing (night, idle, standby); never animate a flow that isn't happening
  // The streak travels along +x (+y for top); flip it when the flow runs the other way on screen.
  const forward = leg.side === 'right' ? leg.flow === 'away' : leg.flow === 'toward'
  return (
    <div className="dev-leg" data-side={leg.side}>
      <span className="dev-leg__label t-10-semibold text-secondary">{leg.label}{leg.value && <span className="t-10-regular"> · {leg.value}</span>}</span>
      <span className="dev-flow" data-axis={leg.side === 'top' ? 'y' : 'x'} data-dir={forward ? 'fwd' : 'rev'} data-state={state}
        style={{ '--c': leg.color, '--t': `${flowSeconds(leg.kw ?? 0)}s` } as CSSProperties}>
        {state === 'moving' && <span className="dev-flow__run"><i /></span>}
        {state === 'moving' && <ArrowRightIcon className="dev-flow__arrow" />}
      </span>
    </div>
  )
}
