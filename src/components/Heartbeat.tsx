import { useEffect, useState } from 'react'
import { clock, type Logger } from '../lib/devices'
import { STEP, heartbeat, since } from '../lib/heartbeat'
import './heartbeat.css' // used by both versions

/** One slot of the line, 25 wide: an ECG beat for a signal that arrived, flat for one that didn't. */
const BEAT = 'M0 44 H6 L8.5 38 L11 44 L12.5 49 L15 10 L17.5 56 L19 44 H25', FLAT = 'M0 44 H25'

// The fast demo (?state=fast-signals): a beat every 5 s, with one missed, then five missed so it goes offline and recovers.
const FAST = 60, FAST_CYCLE = 14
const fastMissed = (n: number) => [3, 7, 8, 9, 10, 11].includes(n % FAST_CYCLE)

/** The logger's signals and the time, moving on their own while `live`. */
// shortcut: no backend, so a connected demo logger "receives" its next signal on time; feed in the real received times once the API sends them.
function useSignals(d: Logger, from: Date, live: boolean, fast: boolean) {
  const [s, set] = useState({ signals: d.signals, now: from })
  useEffect(() => {
    set({ signals: d.signals, now: from })
    if (!live) return
    const last = d.signals.at(-1)?.getTime(), sends = last !== undefined && d.status !== 'Not Connected'
    const tick = () => {
      const now = fast ? from.getTime() + (Date.now() - from.getTime()) * FAST : Date.now()
      const signals = [...d.signals]
      if (sends) for (let n = 1; last + n * STEP <= now; n++) if (!fast || !fastMissed(n)) signals.push(new Date(last + n * STEP))
      set({ signals, now: new Date(now) })
    }
    const id = setInterval(tick, fast ? 100 : 1000)
    return () => clearInterval(id)
  }, [d, from, live, fast])
  return s
}

/** Data logger: the last hour as a heartbeat (each beat is a signal received), and how long ago the last one came. */
export function Heartbeat({ d, from, paused, fast }: { d: Logger; from: Date; paused: boolean; fast: boolean }) {
  const { signals, now } = useSignals(d, from, !paused, fast)
  const h = heartbeat(signals, now)
  const [first] = useState(h?.newest) // the line only slides for beats that arrive while the page is open
  if (!h) return <section className="home-card"><span className="t-17-semibold">Not available</span><span className="t-14-regular text-secondary">Last Signal</span></section>
  const received = h.beats.filter(Boolean).length
  const state = paused ? 'paused' : h.offline ? 'offline' : 'on'
  return (
    <section className="home-card beat" data-state={state} aria-label="Signals">
      <div className="home-card__text">
        <span className="t-17-semibold beat__status">{paused ? 'Not Updating' : h.offline ? 'Offline' : 'Connected'}</span>
        <span className="t-14-regular text-secondary">{paused ? `Last signal at ${clock(h.last)}` : `Last signal ${since(now.getTime() - h.last.getTime())}`}</span>
      </div>
      <div className="beat__chart">
        <div className="beat__line">
          <svg viewBox="0 0 300 64" preserveAspectRatio="none" role="img" aria-label={`${received} of the last ${h.beats.length} signals received in the last hour`}>
            <g key={h.newest} className={h.newest === first ? undefined : 'beat__slide'}>
              {h.beats.map((on, i) => <path key={i} d={on ? BEAT : FLAT} transform={`translate(${i * 25} 0)`} data-missed={!on || undefined} vectorEffect="non-scaling-stroke" />)}
            </g>
          </svg>
          <span className="beat__dot" aria-hidden />
        </div>
        <span className="beat__row t-12-regular text-secondary"><span>1 hour ago</span><span>{paused ? clock(h.last) : 'Now'}</span></span>
      </div>
    </section>
  )
}
