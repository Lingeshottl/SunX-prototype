import { useMemo, useState, type CSSProperties } from 'react'
import { haptic } from '../lib/haptics'
import { clock, cutMin, hm, type Cut } from '../lib/devices'
import { type Period, type Range } from '../lib/energy'
import { cutBars, type CutBar } from '../lib/powerCuts'
import './power-cuts.css'

const HOURS = ['12 AM', '6 AM', '12 PM', '6 PM', '12 AM']
const count = (n: number) => (n ? `${n} Power Cut${n > 1 ? 's' : ''}` : 'No Power Cuts')
const minuteOf = (d: Date) => d.getHours() * 60 + d.getMinutes()
const hours = (min: number) => (min >= 30 ? `${Math.round(min / 60)}h` : min ? '<1h' : '0h')
const pct = (min: number) => `${(min / 1440) * 100}%`

/** When the grid was out. Day: one 24-hour strip. Week and month: a 24-hour bar per day, starting from midnight at the bottom, red where the power was out.
 *  Year and lifetime: hours lost per month or year, written on the bars. Tapping a bar shows its figures. */
export function PowerCuts({ period, range, tap = 'Tap' }: { period: Period; range: Range; tap?: string /* the web version says Choose */ }) {
  const [now] = useState(() => new Date())
  const bars = useMemo(() => cutBars(period, range, now), [range.label]) // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState<number | null>(null)
  const picked = sel === null ? null : bars[sel]
  const totals = period === 'year' || period === 'lifetime'
  const min = picked ? picked.min : bars.reduce((s, b) => s + b.min, 0)
  const n = picked ? picked.cuts.length : bars.reduce((s, b) => s + b.cuts.length, 0)
  const listed = period === 'day' ? bars[0] : totals ? null : picked
  const most = Math.max(1, ...bars.map((b) => b.min))
  const pick = (i: number) => { haptic('tap'); setSel(sel === i ? null : i) }
  const aria = (b: CutBar) => `${b.label}, ${count(b.cuts.length)}${b.min ? `, ${hm(b.min)}` : ''}`

  /** How much of a day has happened, then its cuts, along the strip or up the bar. */
  const day = (cuts: Cut[], isToday: boolean) => <>
    <i className="cuts__on" style={{ '--from': '0%', '--len': isToday ? pct(minuteOf(now)) : '100%' } as CSSProperties} />
    {cuts.map((c) => <i key={c.start.getTime()} className="cuts__off" style={{ '--from': pct(minuteOf(c.start)), '--len': pct(cutMin(c, now)) } as CSSProperties} />)}
  </>
  const today = (i: number) => new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate() + i).toDateString() === now.toDateString()

  return (
    <section className="energy__section" aria-labelledby="energy-cuts">
      <h2 id="energy-cuts" className="t-19-semibold">Power Cuts</h2>
      <div className="home-card cuts">
        <div className="cuts__top">
          <div className="cuts__sum" aria-live="polite">
            <span className="t-27-semibold">{hm(min)}</span>
            <span className="t-14-regular text-secondary">{picked ? `${picked.label} · ` : ''}{count(n)}</span>
          </div>
          {!totals && <div className="cuts__legend t-12-regular text-secondary" aria-hidden><span><i />Power On</span><span><i data-off />Power Cut</span></div>}
        </div>

        {period === 'day' ? (
          <div className="cuts__day" aria-hidden> {/* the list below says the same in words */}
            <div className="cuts__strip">{day(bars[0].cuts, today(0))}</div>
            <div className="cuts__hours t-10-regular text-secondary">{HOURS.map((h, i) => <span key={i}>{h}</span>)}</div>
          </div>
        ) : (
          <div className="cuts__chart">
            {!totals && <div className="cuts__axis t-10-regular text-secondary" aria-hidden>{HOURS.map((h, i) => <span key={i}>{h}</span>)}</div>}
            <div className="cuts__bars" role="group" aria-label="Power cuts by date">
              {bars.map((b, i) => (
                <button key={b.label} type="button" className="cuts__bar" disabled={b.future} aria-pressed={sel === i}
                  aria-label={aria(b)} onClick={() => pick(i)}>
                  {totals ? (
                    <span className="cuts__total">
                      {!b.future && <span className="t-10-semibold">{hours(b.min)}</span>}
                      <i className="cuts__off" style={{ height: `${(b.min / most) * 100}%` }} />
                    </span>
                  ) : <span className="cuts__track">{!b.future && day(b.cuts, today(i))}</span>}
                  <span className="cuts__x t-10-regular text-secondary">{period !== 'month' || i % 7 === 0 ? b.short : ''}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {listed && listed.cuts.length > 0 && (
          <ul className="cuts__list">
            {listed.cuts.map((c) => (
              <li key={c.start.getTime()}>
                <span className="t-14-regular text-secondary">{clock(c.start)} – {c.end ? clock(c.end) : 'Now'}</span>
                <span className="t-14-semibold">{hm(cutMin(c, now))}</span>
              </li>
            ))}
          </ul>
        )}
        {totals && <p className="t-12-regular text-secondary">Hours without power each {period === 'year' ? 'month' : 'year'}.</p>}
        {period !== 'day' && !totals && !picked && n > 0 && <p className="t-12-regular text-secondary">{tap} a day to see its power cut times.</p>}
      </div>
    </section>
  )
}
