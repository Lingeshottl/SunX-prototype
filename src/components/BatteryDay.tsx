import type { CSSProperties, ReactNode } from 'react'
import { BoltIcon } from '@solar-icons/react/bold'
import { chargeRuns, healthRating, na, type Battery } from '../lib/devices'
import { hourLabel } from '../lib/panels'
import { useScrub } from './PanelsView'
import './battery-day.css' // used by both versions

const HOURS = 24
/** Today's battery level, a bar an hour: blue under a lit band while it charges, grey while it doesn't. `children` go at the top of the card. */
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

/** How the battery is ageing: a ring for the health left, the cycles and warranty beside it. Titled like the Solar Panels page's Dust and Shade cards. */
export function BatteryHealth({ d }: { d: Battery }) {
  const { healthPct: pct } = d, rating = pct === null ? null : healthRating(pct)
  const fact = (label: string, value: string | number | undefined) => (
    <span>
      <span className={value === undefined ? 't-17-semibold' : 't-27-semibold'}>{value ?? 'Not available'}</span>
      <span className="t-14-regular text-secondary">{label}</span>
    </span>
  )
  return (
    <section className="pv-loss" aria-labelledby="bat-health">
      <div className="pv-row"><h2 id="bat-health" className="t-17-semibold">Battery Health</h2></div>
      <div className="home-card">
        <div className="bat-health">
          <div className="bat-health__ring" data-tone={rating?.tone} role="img" aria-label={!rating ? 'Battery health not available' : `${rating.label}. The battery still holds ${pct}% of what it did when new`}>
            {/* 290° of a circle, open at the bottom */}
            <svg viewBox="0 0 120 120" aria-hidden>
              <circle cx="60" cy="60" r="54" pathLength="360" strokeDasharray="290 360" />
              {!!pct && <circle cx="60" cy="60" r="54" pathLength="360" strokeDasharray={`${2.9 * pct} 360`} data-level />}
            </svg>
            {!rating ? <span className="t-12-regular text-secondary">Not available</span> : <span className="bat-health__value">
              <span className="stat"><span className="t-32-semibold">{pct}</span><span className="t-14-regular text-secondary">%</span></span>
              <span className="badge t-10-semibold" data-tone={rating.tone} data-fill="subtle">{rating.label}</span>
            </span>}
          </div>
          <div className="bat-day__totals">
            {fact('Charge Cycles', d.cycles ?? undefined)}
            {fact('Warranty Until', d.warrantyUntil?.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }))}
          </div>
        </div>
      </div>
    </section>
  )
}
