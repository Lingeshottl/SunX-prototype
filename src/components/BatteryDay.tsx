import type { CSSProperties, ReactNode } from 'react'
import { BoltIcon } from '@solar-icons/react/bold'
import { chargeRuns, na, type Battery } from '../lib/devices'
import { hourLabel } from '../lib/panels'
import { useScrub } from './PanelsView'
import './battery-day.css' // used by both versions

const HOURS = 24
/** Today's battery level, a bar an hour: green under a lit band while it charges, grey while it doesn't. `children` go at the top of the card. */
export function BatteryDay({ d, children }: { d: Battery; children: ReactNode }) {
  const { levels } = d, { at, on } = useScrub(HOURS, true), runs = chargeRuns(levels), hit = at === null ? undefined : levels[at]
  return (
    <section className="home-card bat-day">
      {children}
      <div className="bat-day__chart">
        <div className="bat-day__plot" role="img" {...on}
          aria-label={`Battery level each hour today, now ${na(d.pct, '%', 0)}. Charged from ${runs.map((r) => `${hourLabel(r.from)} to ${hourLabel(r.to)}`).join(', ') || 'no time yet'}.`}>
          {runs.map((r) => <span key={r.from} className="bat-day__run" style={{ '--from': r.from, '--n': r.to - r.from } as CSSProperties}><BoltIcon /></span>)}
          {levels.map((l, i) => <i key={i} data-charging={l.charging || undefined} data-at={i === at || undefined} style={{ height: `${l.pct}%` }} />)}
        </div>
        <div className="bat-day__scale t-12-regular text-secondary" aria-hidden><span>100%</span><span>50%</span><span>0%</span></div>
        <div className="bat-day__axis t-12-regular text-secondary" aria-hidden>{[0, 6, 12, 18].map((h) => <span key={h}>{hourLabel(h)}</span>)}</div>
      </div>
      <p className="bat-day__key t-12-regular text-secondary">
        {hit ? <span>{hourLabel(at!)}: {hit.pct}%, {hit.charging ? 'charging' : 'not charging'}</span> : <>
          <span><i data-charging />Charging</span>
          <span><i />Not Charging</span>
        </>}
      </p>
    </section>
  )
}
