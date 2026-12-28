import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { useInView } from 'motion/react'
import { AddIcon, AltArrowDownIcon, ArrowDownIcon, ArrowUpIcon, BroomIcon, CheckCircleIcon, MinusIcon, WaterdropIcon } from '@solar-icons/react/linear'
import { Button, IconButton } from './Button'
import { DAY_END, DAY_START, DUST_LIMIT, hourLabel, panelsIn, type Dust, type PanelDay, type PanelSet } from '../lib/panels'
import { stringFill } from '../lib/siteLayout'
import { haptic } from '../lib/haptics'
import './panels-view.css' // used by both versions

const kw = (w: number) => `${(w / 1000).toFixed(2)} kW`
/** The string by its own name, or the one a panel is in when we know that. */
const stringOf = (set: PanelSet, name: string | null) => set.strings.find((g) => g.name === name || (set.mapped && name !== null && g.panels.includes(name)))
/** What the cards show: the picked string alone, or the whole roof. */
export function partOf<T extends { panels: PanelSet; todayKwh: number | null }>(d: T, picked: string | null) {
  const g = stringOf(d.panels, picked)
  return g ? { set: { ...d.panels, strings: [g], avgKwh: g.avgKwh, day: g.day, shade: g.shade }, todayKwh: d.todayKwh === null ? null : g.todayKwh } : { set: d.panels, todayKwh: d.todayKwh }
}
export const kwh = (v: number) => `${v.toFixed(1)} kWh`

export const MAX_ZOOM = 3
type Point = { x: number; y: number } // on screen
const drawnScale = (el: HTMLElement) => el.getBoundingClientRect().width / el.offsetWidth // the phone preview is drawn scaled

/** Zoom for the roof: two fingers, Ctrl and the wheel (or a trackpad pinch), or the buttons. Scrolling moves it; a mouse can also drag it. */
export function useZoom() {
  const [z, setZ] = useState(1)
  const box = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null)
  const now = useRef(1), hold = useRef<(Point & { fx: number; fy: number }) | null>(null) // hold: the spot of the roof that has to stay under the fingers
  const zoom = (to: number, at?: Point) => {
    const b = box.current!.getBoundingClientRect(), g = grid.current!.getBoundingClientRect(), p = at ?? { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    const next = Math.min(MAX_ZOOM, Math.max(1, to))
    if (next === now.current) return
    hold.current = { ...p, fx: (p.x - g.left) / g.width, fy: (p.y - g.top) / g.height }
    now.current = next; setZ(next)
  }
  useLayoutEffect(() => {
    const h = hold.current, el = box.current
    if (!h || !el) return
    const g = grid.current!.getBoundingClientRect(), scale = drawnScale(el)
    el.scrollBy((g.left + h.fx * g.width - h.x) / scale, (g.top + h.fy * g.height - h.y) / scale)
  }, [z])
  useEffect(() => { // React's own listeners can't stop the page from scrolling or zooming too
    const el = box.current
    if (!el) return
    let from: { gap: number; z: number } | null = null
    const gap = (t: TouchList) => Math.max(1, Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY))
    const start = (e: TouchEvent) => { from = e.touches.length === 2 ? { gap: gap(e.touches), z: now.current } : null }
    const move = (e: TouchEvent) => {
      if (!from || e.touches.length !== 2) return
      if (e.cancelable) e.preventDefault()
      const [a, b] = [e.touches[0]!, e.touches[1]!]
      zoom((from.z * gap(e.touches)) / from.gap, { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })
    }
    const wheel = (e: WheelEvent) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoom(now.current * Math.exp(-e.deltaY / 300), { x: e.clientX, y: e.clientY }) } }
    el.addEventListener('touchstart', start, { passive: true }); el.addEventListener('touchend', start); el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('wheel', wheel, { passive: false })
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', start); el.removeEventListener('touchmove', move); el.removeEventListener('wheel', wheel) }
  }, [])
  const mouse = useRef<(Point & { moved: boolean }) | null>(null)
  const pan = {
    onPointerDown: (e: PointerEvent) => { mouse.current = e.pointerType === 'mouse' && e.button === 0 ? { x: e.clientX, y: e.clientY, moved: false } : null },
    onPointerMove: (e: PointerEvent) => {
      const m = mouse.current
      if (!m || !e.buttons || (!m.moved && Math.hypot(e.clientX - m.x, e.clientY - m.y) < 4)) return
      const el = box.current!, scale = drawnScale(el)
      el.scrollBy((m.x - e.clientX) / scale, (m.y - e.clientY) / scale)
      mouse.current = { x: e.clientX, y: e.clientY, moved: true }
    },
    onClickCapture: (e: MouseEvent) => { if (mouse.current?.moved) e.stopPropagation(); mouse.current = null }, // the click a drag ends in doesn't pick a panel
  }
  return { z, zoom, box, grid, pan }
}

/** The roof as it's laid out, coloured by string: without a microinverter on every panel, a string is the smallest part the inverter measures. Tapping a panel picks it with its string; an empty spot lets go. View only. */
// shortcut: every panel is a real button, fine for homes; draw it on a canvas like SiteLayoutEditor if sites with 500+ panels need it.
export function StringRoof({ set, picked, onPick }: { set: PanelSet; picked: string | null; onPick: (picked: string | null) => void }) {
  const { z, zoom, box, grid, pan } = useZoom(), on = stringOf(set, picked)
  const unmarked = panelsIn(set.grid, {}).filter((x) => !set.strings.some((g) => g.panels.includes(x.name))).length
  if (!set.strings.length) return <p className="roof t-14-regular text-secondary">Panel details are not available.</p>
  const pick = (name: string) => ({ 'aria-pressed': picked === name, onClick: () => onPick(picked === name ? null : name) })
  return (
    <section className="roof" aria-label="Your Panels" onClick={(e) => { if (!(e.target as Element).closest('button')) onPick(null) }}>
      <div ref={box} className="roof__scroll" {...pan}>
        <div ref={grid} className="roof__grid" style={{ '--z': z, '--cols': set.grid[0]!.length } as CSSProperties}>
          {set.grid.flatMap((row, r) => row.map((x, c) => {
            if (!x) return null
            const g = set.mapped ? set.strings.find((q) => q.panels.includes(x.name)) : undefined
            return (
              <button key={x.name} type="button" className="roof__panel" style={{ gridRow: r + 1, gridColumn: c + 2, '--fill': stringFill(g?.no) } as CSSProperties} data-flat={x.flat || undefined}
                data-in={(g && g === on) || undefined} aria-label={g ? `${x.name}, ${g.name}` : x.name} {...pick(x.name)}>{g?.name}</button>
            )
          }))}
        </div>
      </div>
      <ul className="roof__legend t-14-regular">
        {set.strings.map((g) => <li key={g.name}><button type="button" className="roof__string" data-mapped={set.mapped || undefined} style={{ '--fill': stringFill(g.no) } as CSSProperties} {...pick(g.name)}>
          {g.name}<span>{kw(g.watts)}</span></button></li>)}
      </ul>
      <div className="roof__zoom">
        <IconButton size={32} icon={MinusIcon} label="Zoom Out" disabled={z <= 1} onClick={() => zoom(z / 1.4)} />
        <IconButton size={32} icon={AddIcon} label="Zoom In" disabled={z >= MAX_ZOOM} onClick={() => zoom(z * 1.4)} />
      </div>
      {!set.arranged && <p className="t-12-regular text-secondary">Your panel layout isn't saved, so the panels are shown in order.</p>}
      {!set.mapped && set.strings.length > 1 && <p className="t-12-regular text-secondary">We don't know which panels are in which string yet.</p>}
      {set.mapped && unmarked > 0 && <p className="t-12-regular text-secondary">{unmarked} {unmarked === 1 ? "panel isn't" : "panels aren't"} marked with a string yet.</p>}
    </section>
  )
}

/** What the roof makes now, or the picked string. Tapping the card shows voltage and current, which are mostly for installers. */
export function NowCard({ set, powerKw, picked }: { set: PanelSet; powerKw: number | null; picked: string | null }) {
  const [open, setOpen] = useState(false), id = useId()
  const g = stringOf(set, picked)
  const row = (label: string, value: string) => <div key={label} className="pv-row"><dt className="text-secondary">{label}</dt><dd>{value}</dd></div>
  const now = <>
    <span className="home-card__text">
      {powerKw === null ? <span className="t-17-semibold">Not available</span> : <span className="stat"><span className="t-32-semibold">{g ? (g.watts / 1000).toFixed(2) : powerKw.toFixed(1)}</span><span className="t-17-regular text-secondary">kW</span></span>}
      <span className="t-14-regular text-secondary">Being Produced Now{g && ` in ${g.name}`}</span>
      {g && <span className="roof__status t-14-medium" data-status={g.status}>{g.status}</span>}
    </span>
  </>
  return (
    <section className="home-card roof__detail">
      {set.strings.length === 0 ? <div className="pv-now">{now}</div> : <button type="button" className="pv-now" aria-expanded={open} aria-controls={id} onClick={() => { haptic('tap'); setOpen(!open) }}>
        {now}<AltArrowDownIcon className="select__chevron" data-open={open || undefined} aria-hidden />
      </button>}
      {g?.status === 'Not Working' && <span className="t-14-regular text-secondary">This string isn't sending any power. Ask your installer to check it.</span>}
      <dl id={id} className="roof__facts t-14-regular" hidden={!open}>
        {g ? [row('Voltage', `${g.volts} V`), row('Current', `${g.amps.toFixed(1)} A`)] : set.strings.map((x) => row(x.name, `${x.volts} V · ${x.amps.toFixed(1)} A`))}
      </dl>
    </section>
  )
}

/** What a day gives on average, next to NowCard. */
export function AverageCard({ avgKwh }: { avgKwh: number | null }) {
  return (
    <section className="home-card">
      <div className="home-card__text">
        {avgKwh === null ? <span className="t-17-semibold">Not available</span> : <span className="stat"><span className="t-32-semibold">{avgKwh.toFixed(1)}</span><span className="t-17-regular text-secondary">kWh</span></span>}
        <span className="t-14-regular text-secondary">Daily Average<br />Last 30 days</span>
      </div>
    </section>
  )
}

/** Where today's gap comes from: dust and shade. */
export function PanelLosses({ set, byPanel, onService }: { set: PanelSet; byPanel?: boolean; onService?: () => void }) {
  return (
    <div className="pv-losses">
      <DustCard dust={set.dust} lostKwh={(set.day.expectedKwh * set.dust.pct) / 100} onService={onService} />
      <ShadeCard set={set} affects={byPanel ? set.shade?.panels ?? [] : []} lostKwh={(set.day.expectedKwh * (set.shade?.pct ?? 0)) / 100} />
    </div>
  )
}

const W = 300, H = 96
const Pct = ({ value, label }: { value: string; label: string }) => (
  <div className="home-card__text">
    <span className="t-27-semibold">{value}</span>
    <span className="t-14-regular text-secondary">{label}</span>
  </div>
)

/** The point under the finger or mouse, by its place across the chart; `cells`: across boxes side by side, not points on a line. */
export function useScrub(n: number, cells?: boolean) {
  const [at, setAt] = useState<number | null>(null)
  const move = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, ((x) => (cells ? Math.floor(x * n) : Math.round(x * (n - 1))))((e.clientX - b.left) / b.width)))) }
  return { at, on: { onPointerDown: move, onPointerMove: move, onPointerLeave: () => setAt(null), onPointerCancel: () => setAt(null) } }
}

/** The energy made today, against what this much sunlight should have given. */
export function TodayCard({ day, todayKwh }: { day: PanelDay; todayKwh: number | null }) {
  const madeKwh = todayKwh ?? 0
  const id = useId().replace(/[^\w-]/g, ''), n = day.expected.length, max = Math.max(...day.expected, 0.1) * 1.05
  const { at, on } = useScrub(n)
  const line = (v: number[]) => v.map((y, i) => `${(i / (n - 1)) * W},${H - (y / max) * H}`).join(' ')
  const end = ((day.made.length - 1) / (n - 1)) * W, made = at === null ? undefined : day.made[at]
  const less = day.belowPct > 0, gap = `${Math.abs(day.belowPct)}% ${less ? 'less' : 'more'} than expected`
  return (
    <section className="home-card pv" aria-label="Expected and made today">
      <div className="pv-today">
        <div className="home-card__text">
          {todayKwh === null ? <span className="t-17-semibold">Not available</span> : <span className="stat"><span className="t-32-semibold">{todayKwh.toFixed(1)}</span><span className="t-17-regular text-secondary">kWh</span></span>}
          <span className="t-14-regular text-secondary">Produced Today</span>
        </div>
        {todayKwh !== null && day.belowPct !== 0 && <span className="badge t-10-semibold" data-tone={less ? 'warning' : 'success'} data-fill="subtle" role="img" aria-label={gap}>
          {less ? <ArrowDownIcon /> : <ArrowUpIcon />}{Math.abs(day.belowPct)}% vs Expected</span>}
      </div>
      <div className="pv-chart">
        <div className="pv-plot" {...on}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${kwh(madeKwh)} made so far today, about ${kwh(day.expectedKwh)} expected`}>
            <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{[[0, 18], [0.5, 6], [1, 0]].map(([o, pct]) => <stop key={o} offset={o} style={{ stopColor: `color-mix(in oklch, var(--icon-brand) ${pct}%, var(--bg-surface))` }} />)}</linearGradient></defs>
            <polyline points={`0,${H} ${line(day.made)} ${end},${H}`} fill={`url(#${id})`} />
            <polyline className="pv-line pv-line--expected" points={line(day.expected)} />
            <polyline className="pv-line" points={line(day.made)} />
          </svg>
          {at !== null && <span className="pv-cursor" style={{ left: `${(at / (n - 1)) * 100}%` }} />}
        </div>
        <span className="pv-row t-12-regular text-secondary"><span>{hourLabel(DAY_START)}</span><span>{hourLabel(DAY_END)}</span></span>
      </div>
      <span className="pv-legend t-12-regular text-secondary">{at === null ? <><i />Made<i data-expected />Expected</>
        : <>{hourLabel(DAY_START + at / 2)}{made !== undefined && <><i />{made.toFixed(1)} kW made</>}<i data-expected />{day.expected[at]!.toFixed(1)} kW expected</>}</span>
    </section>
  )
}

const RAYS = [0, 30, -30, 60, -60, 90, -90, 120, -120] // degrees from the top, in the order they light
/** Something to do about it, with a bulb that lights up once it's scrolled into view. */
function Tip({ action, children }: { action?: ReactNode; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), lit = useInView(box, { once: true, amount: 0.9, margin: '0px 0px -80px' })
  return (
    <div ref={box} className="pv-note t-14-regular">
      <svg className="pv-bulb" viewBox="3 3 42 42" data-lit={lit || undefined} aria-hidden>
        {RAYS.map((a, i) => <line key={a} x1="24" y1="8" x2="24" y2="4" pathLength={1} transform={`rotate(${a} 24 21)`} style={{ '--i': Math.ceil(i / 2) } as CSSProperties} />)}
        <path className="pv-bulb__glass" d="M24 11a10 10 0 0 0-10 10c0 3.6 2 5.6 3.6 7.4 1.3 1.5 1.9 2.9 2 4.6h8.8c.1-1.7.7-3.1 2-4.6 1.6-1.8 3.6-3.8 3.6-7.4a10 10 0 0 0-10-10Z" />
        <path className="pv-bulb__shine" d="M18.2 21a6 6 0 0 1 4.2-5.6" />
        <path className="pv-bulb__base" d="M20.5 37.5h7M22 42h4" />
      </svg>
      <div className="pv-note__text"><p>{children}</p>{action}</div>
    </div>
  )
}
/** Nothing to do. */
const AllGood = ({ children }: { children: ReactNode }) => <div className="pv-note t-14-regular"><CheckCircleIcon aria-hidden /><p>{children}</p></div>

/** A card with its title above it. */
const Loss = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="pv-loss">
    <div className="pv-row"><h2 className="t-17-semibold">{title}</h2><span className="t-12-regular text-secondary">Estimated</span></div>
    <div className="home-card pv">{children}</div>
  </section>
)

/** Dust as a bar a day, so it's seen piling up, washed off, and turning orange once it's time to clean. */
function DustCard({ dust, lostKwh, onService }: { dust: Dust; lostKwh: number; onService?: () => void }) {
  const n = dust.trend.length, max = Math.max(...dust.trend, DUST_LIMIT) * 1.1, { at, on } = useScrub(n, true)
  const high = (v: number) => `${(v / max) * 100}%`, over = (v: number) => v >= DUST_LIMIT
  const day = (i: number) => (i === n - 1 ? 'Today' : `${n - 1 - i} ${n - 1 - i === 1 ? 'day' : 'days'} ago`)
  const date = (daysAgo: number) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }
  return (
    <Loss title="Dust">
      <Pct value={`${dust.pct}%`} label={`Lost to dust today, about ${kwh(lostKwh)}`} />
      {over(dust.pct) ? <Tip action={onService && <Button size={32} variant="tertiary" onClick={onService}>Raise Service Ticket</Button>}>Your panels are dusty. Cleaning them should bring this loss down.</Tip> : <AllGood>No cleaning needed yet.</AllGood>}
      <div className="pv-chart">
        <div className="pv-map">
          <span className="pv-days__limit t-12-regular text-secondary" style={{ '--limit': high(DUST_LIMIT) } as CSSProperties} aria-hidden><span>{DUST_LIMIT}%</span></span>
          <div className="pv-plot pv-days" style={{ '--limit': high(DUST_LIMIT) } as CSSProperties} role="img" {...on}
            aria-label={`Energy lost to dust each day for ${n} days, now ${dust.pct}%. Above ${DUST_LIMIT}% it's time to clean. ${dust.events.map((e) => `${e.label} on ${date(e.daysAgo)}`).join(', ')}.`}>
            {dust.trend.map((v, i) => <i key={i} data-level={over(v) ? 3 : 1} data-at={i === at || undefined} style={{ height: high(v) }} />)}
            {/* shortcut: names within about a week of each other, or of today, would overlap or run off the card; stagger them once the events are real */}
            {dust.events.map((e) => (
              <span key={e.daysAgo} className="pv-event t-12-regular text-secondary" style={{ left: `calc((100% + 2px) * ${(n - 0.5 - e.daysAgo) / n})`, bottom: high(dust.trend[n - 1 - e.daysAgo]!) }}>
                <span className="t-12-medium">{e.label === 'Rain' ? <WaterdropIcon /> : <BroomIcon />}{e.label}</span>{date(e.daysAgo)}
              </span>
            ))}
          </div>
          <span className="pv-map__axis pv-row t-12-regular text-secondary"><span>{n} days ago</span><span>Today</span></span>
        </div>
        <span className="pv-map__key t-12-regular text-secondary">{at === null ? <><span><i data-level={1} />Fine</span><span><i data-level={3} />Time to clean</span></>
          : <span>{day(at)}: {dust.trend[at]!.toFixed(1)}% lost{over(dust.trend[at]!) ? ', time to clean' : ''}</span>}</span>
      </div>
    </Loss>
  )
}

/** Shade loss, in steps that get darker. */
const level = (pct: number) => (pct <= 0 ? 0 : pct < 10 ? 1 : pct <= 20 ? 2 : 3)
const LEVELS = ['No shade', 'Under 10%', '10 to 20%', 'Over 20%']

/** Shade by string and hour: as close as an inverter's readings get to which panels are shaded. */
function ShadeMap({ rows }: { rows: { name: string; hours: number[] }[] }) {
  const n = DAY_END - DAY_START, { at, on } = useScrub(n, true)
  const lost = (hours: number[]) => hours.flatMap((v, i) => (v ? `${hourLabel(DAY_START + i)} ${v}%` : [])).join(', ') || 'no shade'
  const hit = at === null ? [] : rows.filter((r) => r.hours[at]! > 0)
  return (
    <div className="pv-chart">
      <div className="pv-map">
        <div className="pv-map__names t-12-regular text-secondary" aria-hidden>{rows.map((r) => <span key={r.name}>{r.name}</span>)}</div>
        <div className="pv-plot" role="img" aria-label={`Output lost to shade by hour. ${rows.map((r) => `${r.name}: ${lost(r.hours)}`).join('. ')}.`} {...on}>
          {rows.map((r) => <div key={r.name} className="pv-hours">{r.hours.map((v, i) => <i key={i} data-level={level(v)} data-at={i === at || undefined} />)}</div>)}
        </div>
        <span className="pv-map__axis pv-row t-12-regular text-secondary"><span>{hourLabel(DAY_START)}</span><span>{hourLabel(12)}</span><span>{hourLabel(DAY_END)}</span></span>
      </div>
      <span className="pv-map__key t-12-regular text-secondary">{at === null ? LEVELS.map((x, i) => <span key={x}><i data-level={i} />{x}</span>)
        : <span>{hourLabel(DAY_START + at)} to {hourLabel(DAY_START + at + 1)}: {hit.length ? hit.map((r) => `${r.name} loses ${r.hours[at]}%`).join(', ') : 'no shade'}</span>}</span>
    </div>
  )
}

function ShadeCard({ set: { shade, strings }, affects, lostKwh }: { set: PanelSet; affects: string[]; lostKwh: number }) {
  if (!shade) return <Loss title="Shade"><AllGood>No regular shade found.</AllGood></Loss>
  // Panels not marked with a string can be the shaded ones; then only the whole roof is known.
  const rows = strings.some((g) => g.shade) ? strings.map((g) => ({ name: g.name, hours: g.shade?.hours ?? shade.hours.map(() => 0) })) : [{ name: 'All Panels', hours: shade.hours }]
  return (
    <Loss title="Shade">
      <Pct value={`${shade.pct}%`} label={`Lost to shade today, about ${kwh(lostKwh)}`} />
      <ShadeMap rows={rows} />
      {affects.length > 0 && <dl className="roof__facts t-14-regular"><div className="pv-row"><dt className="text-secondary">Affects</dt><dd>{affects.join(', ')}</dd></div></dl>}
      <Tip>Something may be blocking the sun at these hours. Look for a tank, tree or antenna nearby.</Tip>
    </Loss>
  )
}
