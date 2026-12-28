import { CheckCircleIcon, CloseCircleIcon, DangerCircleIcon } from '@solar-icons/react/bold'
import { clock, covered, cutMin, day, hm, type Cut } from '../lib/devices'
import './cut-list.css' // used by both versions

const ICON = { Covered: CheckCircleIcon, 'Partly Covered': DangerCircleIcon, 'Not Covered': CloseCircleIcon }

/** Power cuts, one a row: when it was, how long it lasted, and a bar filled by how much of it the battery covered. */
export function CutList({ cuts, now }: { cuts: Cut[]; now: Date }) {
  return cuts.map((c) => {
    const cov = covered(c, now), min = cutMin(c, now), Icon = cov && ICON[cov]
    return (
      <div key={c.start.getTime()} className="cut" data-covered={cov ?? undefined}>
        <span className="cut__line"><span className="t-14-semibold">{day(c.start)}</span><span className="t-19-semibold">{hm(min)}</span></span>
        <span className="cut__line t-12-regular text-secondary">
          <span>{c.end ? `${clock(c.start)} – ${clock(c.end)}` : `Ongoing since ${clock(c.start)}`}</span>
          <span className="cut__state">{Icon && <Icon aria-hidden />}{cov === 'Partly Covered' ? `${hm(c.coveredMin!)} Covered` : cov ?? 'Not available'}</span>
        </span>
        <span className="cut__bar" aria-hidden><i style={{ width: `${min ? Math.min(100, (c.coveredMin ?? 0) / min * 100) : 0}%` }} /></span>
      </div>
    )
  })
}
