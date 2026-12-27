import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { AddIcon, ArrowDownIcon, ArrowUpIcon, MinusIcon } from '@solar-icons/react/linear'
import { Button, IconButton } from './Button'
import { DAY_END, DAY_START, DUST_LIMIT, hourLabel, isActive, panelsIn, pickedTitle, togglePicked, type Dust, type PanelDay, type PanelSet, type PanelStatus, type Shade, type Spot } from '../lib/panels'
import { colName } from '../lib/siteLayout'
import './panels-view.css' // used by both versions

const ORDER: PanelStatus[] = ['Normal Output', 'Low Output', 'Not Working', 'Not Producing']
const kwh = (v: number) => `${v.toFixed(1)} kWh`

const MAX_ZOOM = 3
type Point = { x: number; y: number } // on screen
const drawnScale = (el: HTMLElement) => el.getBoundingClientRect().width / el.offsetWidth // the phone preview is drawn scaled

/** Zoom for the roof: two fingers, Ctrl and the wheel (or a trackpad pinch), or the buttons. Scrolling moves it; a mouse can also drag it. */
function useZoom() {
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

/** The roof as it's laid out, each panel with its watts and whether it's active. Tapping panels, row numbers or column letters picks them, by panel name; tapping them again, or an empty spot, lets go. Nothing here edits the layout. */
// shortcut: every panel is a real button, fine for homes; draw it on a canvas like SiteLayoutEditor if sites with 500+ panels need it.
export function PanelRoof({ set, picked, onPick }: { set: PanelSet; picked: string[]; onPick: (picked: string[]) => void }) {
  const all = panelsIn(set.grid, {}), { z, zoom, box, grid, pan } = useZoom()
  if (!all.length) return <p className="roof t-14-regular text-secondary">Panel details are not available.</p>
  const pick = (names: string[]) => ({ 'aria-pressed': names.every((x) => picked.includes(x)), onClick: () => onPick(togglePicked(picked, names)) })
  const line = (p: Spot, name: string, kind: string) => {
    const names = panelsIn(set.grid, p).map((x) => x.name)
    return names.length > 0 && (
      <button key={kind + name} type="button" className="roof__line" aria-label={`${kind} ${name}`} style={{ gridRow: (p.r ?? -1) + 2, gridColumn: (p.c ?? -1) + 2 }} {...pick(names)}>{name}</button>
    )
  }
  return (
    <section className="roof" aria-label="Your Panels" onClick={(e) => { if (!(e.target as Element).closest('button')) onPick([]) }}>
      <div ref={box} className="roof__scroll" {...pan}>
        <div ref={grid} className="roof__grid" style={{ '--z': z, '--cols': set.grid[0]!.length } as CSSProperties}>
          {set.grid[0]!.map((_, c) => line({ c }, colName(c), 'Column'))}
          {set.grid.map((_, r) => line({ r }, String(r + 1), 'Row'))}
          {set.grid.flatMap((row, r) => row.map((x, c) => x && (
            <button key={x.name} type="button" className="roof__panel" style={{ gridRow: r + 2, gridColumn: c + 2 }} data-status={x.status} data-flat={x.flat || undefined}
              aria-label={`${x.name}, ${isActive(x) ? 'Active' : 'Inactive'}, ${x.status}, ${x.watts} W`} {...pick([x.name])}>
              <span>{x.watts}<small> W</small></span><i data-active={isActive(x)} />
            </button>
          )))}
        </div>
      </div>
      <ul className="roof__legend t-12-regular text-secondary">
        {ORDER.map((s) => ({ s, n: all.filter((x) => x.status === s).length })).filter(({ n }) => n).map(({ s, n }) => <li key={s} data-status={s}>{n} {s}</li>)}
      </ul>
      <div className="roof__zoom">
        <IconButton size={32} icon={MinusIcon} label="Zoom Out" disabled={z <= 1} onClick={() => zoom(z / 1.4)} />
        <IconButton size={32} icon={AddIcon} label="Zoom In" disabled={z >= MAX_ZOOM} onClick={() => zoom(z * 1.4)} />
      </div>
      {!set.arranged && <p className="t-12-regular text-secondary">Your panel layout isn't saved, so the panels are shown in order.</p>}
    </section>
  )
}

/** The picked panel, or the picked panels added up. `onAdd` asks for a panel's missing serial number. */
export function PickedFacts({ set, picked, onAdd }: { set: PanelSet; picked: string[]; onAdd?: (panel: string) => void }) {
  const panels = panelsIn(set.grid, {}).filter((x) => picked.includes(x.name)), p = panels.length === 1 ? panels[0] : undefined
  const sum = (f: (x: (typeof panels)[number]) => number) => panels.reduce((t, x) => t + f(x), 0)
  return (
    <section className="home-card roof__detail">
      <div className="pv-row">
        <span className="t-17-semibold">{pickedTitle(set.grid, picked)}</span>
        {p ? <span className="roof__status t-14-medium" data-status={p.status}>{p.status}</span> : <span className="t-14-regular text-secondary">{panels.filter(isActive).length} of {panels.length} Active</span>}
      </div>
      {p?.status === 'Not Working' && <span className="t-14-regular text-secondary">This panel isn't sending any power. Ask your installer to check it.</span>}
      <dl className="roof__facts t-14-regular">
        <div className="pv-row"><dt className="text-secondary">Producing Now</dt><dd>{sum((x) => x.watts)} W</dd></div>
        <div className="pv-row"><dt className="text-secondary">Produced Today</dt><dd>{kwh(sum((x) => x.todayKwh))}</dd></div>
        {p && <div className="pv-row"><dt className="text-secondary">Serial Number</dt><dd>{p.serial ?? (onAdd ? <Button size={28} variant="tertiary" leadingIcon={AddIcon} aria-label="Add Serial Number" onClick={() => onAdd(p.name)}>Add</Button> : 'Not available')}</dd></div>}
      </dl>
    </section>
  )
}

/** Where today's gap comes from: dust and shade. */
export function PanelLosses({ set }: { set: PanelSet }) {
  return (
    <div className="pv-stack">
      <DustCard dust={set.dust} lostKwh={(set.day.expectedKwh * set.dust.pct) / 100} />
      <ShadeCard shade={set.shade} lostKwh={(set.day.expectedKwh * (set.shade?.pct ?? 0)) / 100} />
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

/** The point under the finger or mouse, by its place across the chart. */
function useScrub(n: number) {
  const [at, setAt] = useState<number | null>(null)
  const move = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left) / b.width) * (n - 1))))) }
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

const Title = ({ children }: { children: string }) => <div className="pv-row"><h2 className="t-17-semibold">{children}</h2><span className="t-12-regular text-secondary">Estimated</span></div>

function DustCard({ dust, lostKwh }: { dust: Dust; lostKwh: number }) {
  const n = dust.trend.length, max = Math.max(...dust.trend, DUST_LIMIT) * 1.1, { at, on } = useScrub(n)
  const x = (i: number) => (i / (n - 1)) * 100, y = (v: number) => H - (v / max) * H, clean = dust.pct >= DUST_LIMIT
  const day = (i: number) => (i === n - 1 ? 'Today' : `${n - 1 - i} ${n - 1 - i === 1 ? 'day' : 'days'} ago`)
  return (
    <section className="home-card pv">
      <Title>Dust</Title>
      <Pct value={`${dust.pct}%`} label={`Lost to dust today, about ${kwh(lostKwh)}`} />
      <div className="pv-chart">
        <div className="pv-plot" {...on}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img"
            aria-label={`Output lost to dust over the last ${n} days, now ${dust.pct}%. ${dust.events.map((e) => `${e.label} ${e.daysAgo} days ago`).join(', ')}.`}>
            <line className="pv-line pv-line--limit" x1={0} x2={W} y1={y(DUST_LIMIT)} y2={y(DUST_LIMIT)} />
            <polyline className="pv-line" points={dust.trend.map((v, i) => `${(x(i) / 100) * W},${y(v)}`).join(' ')} />
          </svg>
          {dust.events.map((e) => <span key={e.daysAgo} className="pv-event t-12-medium" style={{ left: `${x(n - 1 - e.daysAgo)}%` }}>{e.label}</span>)}
          {at !== null && <span className="pv-cursor" style={{ left: `${x(at)}%` }} />}
        </div>
        <span className="pv-row t-12-regular text-secondary">{at === null ? <><span>{n} days ago</span><span>Today</span></> : <span>{day(at)}: {dust.trend[at]!.toFixed(1)}% lost</span>}</span>
      </div>
      <p className="t-14-regular">{clean ? `Cleaning should help. Dust loss is above ${DUST_LIMIT}%, the dashed line.` : 'No cleaning needed yet.'}</p>
    </section>
  )
}

function ShadeCard({ shade, lostKwh }: { shade: Shade; lostKwh: number }) {
  if (!shade) return <section className="home-card pv"><Title>Shade</Title><p className="t-14-regular">No regular shade found.</p></section>
  const { from, to } = shade, hours = Array.from({ length: DAY_END - DAY_START }, (_, i) => DAY_START + i)
  return (
    <section className="home-card pv">
      <Title>Shade</Title>
      <Pct value={`${shade.pct}%`} label={`Lost to shade today, about ${kwh(lostKwh)}`} />
      <div className="pv-chart">
        <div className="pv-hours" role="img" aria-label={`Shaded from ${hourLabel(from)} to ${hourLabel(to)}`}>{hours.map((h) => <i key={h} data-shaded={(h >= from && h < to) || undefined} title={`${hourLabel(h)} to ${hourLabel(h + 1)}: ${h >= from && h < to ? 'shaded' : 'no shade'}`} />)}</div>
        <span className="pv-row t-12-regular text-secondary"><span>{hourLabel(DAY_START)}</span><span>{hourLabel(DAY_END)}</span></span>
      </div>
      <dl className="roof__facts t-14-regular">
        <div className="pv-row"><dt className="text-secondary">When</dt><dd>{hourLabel(from)} to {hourLabel(to)}, most days</dd></div>
        <div className="pv-row"><dt className="text-secondary">Affects</dt><dd>{shade.panels.join(', ')}</dd></div>
      </dl>
      <p className="t-14-regular">Something may be blocking the sun at this time. Look for a tank, tree or antenna nearby.</p>
    </section>
  )
}
