import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { Bar, BarChart, Cell, ComposedChart, Line, ReferenceDot, ReferenceLine, XAxis, YAxis, type XAxisTickContentProps } from 'recharts'
import { CheckIcon } from '@solar-icons/react/linear'
import { haptic } from '../../lib/haptics'
import { POINTS, flow, niceTicks, type Bucket, type Reading, type Series, type Totals } from '../../lib/energy'

// Recharts, driven by the series cards (Figma 1943:29954). Above zero = into the home, below = out of it.
// Toggling never rescales: the y-domain comes from every series, and bar slots are fixed per period.

export const SERIES: Record<Series, { label: string; color: string; tint: string; total: string; pair?: [string, string]; moment?: [string, string] }> = {
  solar: { label: 'Generation', color: 'var(--energy-solar)', tint: 'var(--energy-solar-tint)', total: 'Generated' },
  home: { label: 'Used', color: 'var(--energy-home)', tint: 'var(--energy-home-tint)', total: 'Used' },
  grid: { label: 'Grid', color: 'var(--energy-grid)', tint: 'var(--energy-grid-tint)', total: 'Imported / Exported', pair: ['Imported', 'Exported'], moment: ['Importing', 'Exporting'] },
  battery: { label: 'Battery', color: 'var(--energy-battery)', tint: 'var(--energy-battery-tint)', total: 'Discharged / Charged', pair: ['Discharged', 'Charged'], moment: ['Discharging', 'Charging'] }, // dashed: keeps battery's line distinct for any colour vision
}
export const ORDER: Series[] = ['solar', 'home', 'grid', 'battery']

export const fmt = (v: number, d = 1) => v.toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })
export const clock = (i: number) => { const m = i * 5, h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` }
const hourLabel = (i: number) => { const h = (i / 12) % 24; return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}` } // i = 288 is the next midnight: 12 AM

/** A reading as in/out flows per series (null = no reading at that moment). */
export function readingFlows(p: Reading): Record<Series, { in: number; out: number }> | null {
  if (p.solar === null) return null
  const signed = (v: number | null) => ({ in: Math.max(v ?? 0, 0), out: Math.max(-(v ?? 0), 0) })
  return { solar: { in: p.solar, out: 0 }, home: { in: p.home ?? 0, out: 0 }, grid: signed(p.grid), battery: signed(p.battery) }
}

/** What the cards show: period totals (kWh), one moment of the day (kW), or one bar slot (kWh). */
export type Readout = { kind: 'total' | 'moment' | 'bucket'; at: string; partial: boolean; values: Record<Series, { in: number; out: number }> | null }
export const totalsReadout = (t: Totals, at: string): Readout => ({ kind: 'total', at, partial: t.partial, values: Object.fromEntries(ORDER.map((k) => [k, flow(k, t)])) as Readout['values'] })
export const bucketReadout = (b: Bucket): Readout => ({ kind: 'bucket', at: b.label, partial: b.partial, values: Object.fromEntries(ORDER.map((k) => [k, flow(k, b)])) as Readout['values'] })

export function cardText(k: Series, r: Readout) {
  const s = SERIES[k], v = r.values?.[k]
  if (!v) return { value: '—', note: `No reading · ${r.at}` }
  if (r.kind === 'moment') {
    const dir = s.moment ? (v.out > 0.005 ? 1 : v.in > 0.005 ? 0 : -1) : 0
    return { value: `${fmt(dir === 1 ? v.out : v.in, 2)} kW`, note: `${dir === -1 ? 'Idle' : s.moment ? s.moment[dir] : s.total} · ${r.at}` }
  }
  const note = r.kind === 'bucket' ? `${s.total} · ${r.at}` : s.total
  return { value: s.pair ? `${fmt(v.in)} / ${fmt(v.out)} kWh` : `${fmt(v.in)} kWh`, note }
}

/** Selectable series cards: totals, legend and filter in one. `compact` = the slim full-screen column. */
export function SeriesCards({ keys, on, onToggle, readout, compact }: { keys: Series[]; on: Set<Series>; onToggle: (k: Series) => void; readout: Readout; compact?: boolean }) {
  const [msg, setMsg] = useState('')
  const [edge, setEdge] = useState({ start: true, end: false })
  const strip = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (strip.current) setEdge(edges(strip.current)) }, [keys.length])
  return (
    <div ref={strip} className={`series-cards${compact ? ' series-cards--compact' : ''}`} role="group" aria-label="Series Shown on the Chart"
      data-at-start={edge.start || undefined} data-at-end={edge.end || undefined} onScroll={(e) => setEdge(edges(e.currentTarget))}>
      {keys.map((k) => {
        const s = SERIES[k], t = cardText(k, readout), pressed = on.has(k)
        return (
          <button key={k} type="button" className="series-card" aria-pressed={pressed} style={{ '--series': s.color, '--tint': s.tint } as CSSProperties}
            aria-label={`${s.label}, ${t.value}, ${t.note}${readout.partial && readout.kind !== 'moment' ? ', partial' : ''}, ${pressed ? 'shown' : 'hidden'} on chart`}
            onClick={(e) => {
              if (pressed && on.size === 1) { setMsg(''); requestAnimationFrame(() => setMsg('At least one series stays on')); return }
              haptic('tap'); onToggle(k)
              if (!compact) e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) // a peeking tab slides fully into view
            }}>
            <span className="series-card__head checkbox checkbox--16">
              <span className="checkbox__box" data-checked={pressed || undefined} aria-hidden><CheckIcon /></span>
              <span className="series-card__label t-12-regular">{s.label}</span>
            </span>
            <span className="series-card__value">
              <span className="t-17-semibold">{t.value.slice(0, t.value.lastIndexOf(' '))}</span>
              <span className="series-card__unit t-10-regular text-secondary">{t.value.slice(t.value.lastIndexOf(' ') + 1)}</span>
            </span>
          </button>
        )
      })}
      <span className="visually-hidden" role="status" aria-live="polite">{msg}</span>
    </div>
  )
}

/** Element size via ResizeObserver; a callback ref, so it also works for elements that mount later. */
export function useSize<T extends HTMLElement>() {
  const [el, ref] = useState<T | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    if (!el) return
    // Measure now, before the first paint: the observer only reports after paint, so a freshly mounted chart (every period
    // switch re-keys it) drew one empty frame and the card collapsed and sprang back.
    const r = el.getBoundingClientRect()
    setSize({ width: Math.round(r.width), height: Math.round(r.height) })
    const ro = new ResizeObserver(([e]) => setSize({ width: Math.round(e.contentRect.width), height: Math.round(e.contentRect.height) }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [ref, size] as const
}

const ROOMY = 600 // px of plot from which everything fits at once instead of scrolling sideways
const chartH = (width: number) => (width >= ROOMY ? 320 : 250)
const X_AXIS_H = 24, LABEL_H = 12, LABEL_GAP = 5
// Figma 1943:29956: each value sits 5px above its gridline, right-aligned at the left; gridlines run the full width
const MARGIN = { top: LABEL_H + LABEL_GAP, right: 0, bottom: 0, left: 0 }

/** Gridlines and y-values, pinned while the plot scrolls. The lines are horizontal, so they don't need to scroll; drawn
 *  here, outside the plot, the edge fades dim only the data, never the lines. Each value sits just above its line. */
function YGrid({ ticks, unit, height, axisH = X_AXIS_H }: { ticks: number[]; unit: string; height: number; axisH?: number }) {
  const lo = ticks[0], hi = ticks[ticks.length - 1], big = Math.max(-lo, hi) >= 1000, top = MARGIN.top, plotH = height - axisH - top
  const y = (v: number) => top + ((hi - v) / (hi - lo || 1)) * plotH
  return <>
    <div className="chart__grid" aria-hidden>
      {ticks.map((v) => <i key={v} data-zero={v === 0 || undefined} style={{ top: Math.round(y(v)) }} />)}
    </div>
    <div className="chart__ylabels" aria-hidden>
      {ticks.map((v) => <span key={v} style={{ top: y(v) - LABEL_H - LABEL_GAP }}>{tickText(v, unit, big)}</span>)}
    </div>
    {lo < 0 && <div className="chart__flow" aria-hidden>{/* no minus signs: the zero line names its halves, in above and out below */}
      <span style={{ top: y(0) - LABEL_H - LABEL_GAP }}>↑ In</span><span style={{ top: y(0) + LABEL_GAP }}>↓ Out</span>
    </div>}
  </>
}
/** False until the frame after mount. A new chart guesses its edges, then measures them; the fades may only ease once
 *  that first correction has landed, or each period switch shows the left edge solid and then fading in. */
function useSettled() {
  const [settled, setSettled] = useState(false)
  useEffect(() => { const f = requestAnimationFrame(() => setSettled(true)); return () => cancelAnimationFrame(f) }, [])
  return settled
}
/** Is the scroller at its left / right end? Drives the edge fades that say there's more to see. */
const edges = (el: HTMLElement) => ({ start: el.scrollLeft <= 1, end: el.scrollLeft >= el.scrollWidth - el.clientWidth - 1 })
const tickText = (v: number, unit: string, big: boolean) => { // below zero reads "25kW" (no negatives in the UI); lifetime scales read in MWh so they fit the gutter
  const n = big ? Math.abs(v) / 1000 : Math.abs(v)
  return `${fmt(n, n % 1 ? 1 : 0)}${big ? 'M' + unit.slice(1) : unit}`
}
const TICK = { fill: 'var(--texts-secondary)', fontSize: 10 }
const yAxisProps = (ticks: number[]) => ({ domain: [ticks[0], ticks[ticks.length - 1]], ticks, interval: 0 as const, allowDataOverflow: true })

const WINDOW_H = 17, OPEN_AT_H = 5 // Figma: the card shows ~5 AM–10 PM (6 AM … 9 PM ticks); the rest of the day is a sideways scroll

/** Day: kW lines. On the card a narrow plot is wider than the view and scrolls (y-axis pinned); a roomy one, and full screen (wide), fits the whole day.
 *  Touch: drag scrolls, tap picks a moment (kept until tapped again or outside). Mouse: hover/drag scrubs. */
export function PowerLines({ points, forecast, keys, on, active, onActive, height: fixed, wide }: {
  points: Reading[]; forecast?: Reading[] | null; keys: Series[]; on: Set<Series>; active: number | null; onActive: (i: number | null) => void; height?: number; wide?: boolean
}) {
  const [ref, { width }] = useSize<HTMLDivElement>()
  const scroller = useRef<HTMLDivElement>(null)
  const down = useRef<{ id: number; x: number } | null>(null)
  const fadeId = 'fade' + useId().replace(/[^\w-]/g, '') // url(#…)-safe; per chart: the card and full screen can both be mounted
  const [edge, setEdge] = useState({ start: true, end: true })
  const settled = useSettled()
  const avail = Math.max(0, width - cssPx('--chart-plot-inset') - cssPx('--chart-plot-end')) // the scroller's padding keeps data clear of the y-values
  const height = fixed ?? chartH(width)
  const plotW = Math.round(wide || avail >= ROOMY ? avail : (avail * 24) / WINDOW_H)
  const data = points.map((p, i) => ({ i, ...p, ...(forecast && Object.fromEntries(keys.map((k) => [`${k}Forecast`, forecast[i][k]]))) }))
  const ticks = niceTicks([...points, ...(forecast ?? [])].flatMap((p) => keys.map((k) => p[k]).filter((v): v is number => v !== null)))
  const at = (e: RPointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.min(POINTS - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * POINTS)))
  }
  const p = active === null ? null : points[active]

  useLayoutEffect(() => { const el = scroller.current; if (el) { el.scrollLeft = (plotW * OPEN_AT_H) / 24; setEdge(edges(el)) } }, [plotW])
  useEffect(() => {
    if (active === null) return
    const off = (e: PointerEvent) => { if (!(e.target as Element).closest('.chart, .series-cards')) onActive(null) }
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [active, onActive])

  const common = { height, data, margin: MARGIN, accessibilityLayer: false }
  return <>
    <div ref={ref} className="chart chart--lines" style={{ minHeight: height }} role="figure" aria-label={`Power through the day in kilowatts: ${keys.filter((k) => on.has(k)).map((k) => SERIES[k].label).join(', ')}`}>
      {width > 0 && <>
        <YGrid ticks={ticks} unit="kW" height={height} />
        <div ref={scroller} className="chart__scroll" data-settled={settled || undefined} data-scrolls={plotW > avail + 1 || undefined} data-at-start={edge.start || undefined} data-at-end={edge.end || undefined}
          onScroll={(e) => setEdge(edges(e.currentTarget))}>
          <div className="chart__plot chart__plot--lines" style={{ width: plotW, height }}
            onPointerDown={(e) => {
              if (down.current) return // one finger only
              down.current = { id: e.pointerId, x: e.clientX }
              if (e.pointerType === 'mouse') { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ } onActive(at(e)) }
            }}
            onPointerMove={(e) => { if (e.pointerType === 'mouse') onActive(at(e)) }}
            onPointerUp={(e) => {
              const d = down.current
              if (!d || d.id !== e.pointerId) return
              down.current = null
              if (e.pointerType !== 'mouse' && Math.abs(e.clientX - d.x) < 8) { haptic('tap'); onActive(at(e)) } // a tap, not a scroll
            }}
            onPointerCancel={() => { down.current = null }} // the browser took the gesture to scroll
            onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !e.buttons) onActive(null) }}>
            <ComposedChart {...common} width={plotW}>
              <defs>{keys.map((k) => ( // Figma 1867:12155: lines fade in and out at the plot's ends (stops as drawn there)
                <linearGradient key={k} id={`${fadeId}-${k}`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={plotW} y2={0}>
                  <stop offset="0.5%" stopColor={SERIES[k].color} style={{ stopOpacity: edge.start ? 1 : 0 }} /> {/* scrolled to that end: nothing beyond it, so no fade */}
                  <stop offset="26.5%" stopColor={SERIES[k].color} />
                  <stop offset="79.4%" stopColor={SERIES[k].color} />
                  <stop offset="100%" stopColor={SERIES[k].color} style={{ stopOpacity: edge.end ? 1 : 0 }} />
                </linearGradient>))}
              </defs>
              <XAxis dataKey="i" type="number" domain={[0, POINTS]} ticks={[0, 36, 72, 108, 144, 180, 216, 252, POINTS]} interval={0} tick={({ x, y, payload }: XAxisTickContentProps) => ( // the midnight labels sit flush inside the plot's ends instead of half off them
                <text x={x} y={y} dy="0.71em" {...TICK} textAnchor={payload.value === 0 ? 'start' : payload.value === POINTS ? 'end' : 'middle'}>{hourLabel(payload.value)}</text>)} tickLine={false} axisLine={false} height={X_AXIS_H} />
              <YAxis hide {...yAxisProps(ticks)} />
              {keys.map((k) => {
                const cls = `chart__series${on.has(k) ? '' : ' is-off'}`
                return [
                  <Line key={k} className={cls} dataKey={k} type="linear" stroke={`url(#${fadeId}-${k})`} strokeWidth={2} dot={false} activeDot={false} isAnimationActive={false} />,
                  forecast && <Line key={`${k}Forecast`} className={`${cls} chart__forecast`} dataKey={`${k}Forecast`} type="linear" stroke={`url(#${fadeId}-${k})`} strokeWidth={2} strokeDasharray="0 4" strokeLinecap="round" dot={false} activeDot={false} isAnimationActive={false} />,
                ]
              })}
              {active !== null && <ReferenceLine x={active} stroke="var(--texts-secondary)" />}
              {p && keys.filter((k) => on.has(k) && p[k] !== null).map((k) => <ReferenceDot key={k} x={active!} y={p[k]!} r={4} fill={SERIES[k].color} stroke="var(--bg-surface)" strokeWidth={2} />)}
            </ComposedChart>
          </div>
        </div>
      </>}
    </div>
    {forecast && ( // dotted = predicted needs a key; the key is neutral grey, the lines keep their series colours
      <div className="chart__legend t-12-regular text-secondary">
        <span><svg width="16" height="2" aria-hidden><line x1="1" y1="1" x2="15" y2="1" /></svg>Actual</span>
        <span><svg width="16" height="2" aria-hidden><line x1="1" y1="1" x2="15" y2="1" strokeDasharray="0 4" /></svg>Predicted</span>
      </div>
    )}
  </>
}

const cssPx = (name: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0

/** Week/Month/Year/Lifetime: kWh per slot. Fixed slot per period; bars inside resize (tokens); scrolls when slots overflow. */
export function EnergyBars({ buckets, keys, on, active, onActive, height: fixed, wide }: {
  buckets: Bucket[]; keys: Series[]; on: Set<Series>; active: number | null; onActive: (i: number | null) => void; height?: number; wide?: boolean
}) {
  const [ref, { width }] = useSize<HTMLDivElement>()
  const hatchId = 'hatch' + useId().replace(/[^\w-]/g, '')
  const scroller = useRef<HTMLDivElement>(null)
  const [edge, setEdge] = useState({ start: true, end: true })
  const settled = useSettled()
  const shown = keys.filter((k) => on.has(k))
  const n = buckets.length, height = fixed ?? chartH(width)
  const avail = Math.max(0, width - cssPx('--chart-plot-inset') - cssPx('--chart-plot-end'))
  const count = Math.min(4, Math.max(1, shown.length)), gap = cssPx('--chart-bar-gap'), tokenW = cssPx(`--chart-bar-w-${count}`)
  // Card: a slot fits its bars at token width plus a gutter, and grows to fill when there's room; past that the plot scrolls.
  // Full screen: fixed narrow slots so a month fits; bars shrink to keep the gutter.
  const need = count * tokenW + (count - 1) * gap + cssPx('--chart-slot-gutter')
  const slot = Math.max(wide || avail >= ROOMY ? cssPx('--chart-slot-wide') : need, avail / n)
  const plotW = Math.round(slot * n)
  const barW = Math.max(2, Math.min(tokenW, Math.floor((slot - gap - gap * (count - 1)) / count)))
  const data = buckets.map((b, i) => ({
    i, short: b.short, solar: b.generated, home: b.consumed,
    grid_in: b.imported, grid_out: -b.exported, battery_in: b.batteryOut, battery_out: -b.batteryIn,
  }))
  const ticks = niceTicks(data.flatMap((d) => keys.flatMap((k) => k === 'grid' || k === 'battery' ? [d[`${k}_in`], d[`${k}_out`]] : [d[k]])))
  // Labels too wide for their slot slant 45° (each still under its bar); only below ~14px a slot does a label get skipped.
  const longest = Math.max(0, ...buckets.map((b) => b.short.length)), flatW = longest * 6 + 8 // ~6px a glyph at 10px
  const tilt = slot < flatW
  const every = tilt ? Math.ceil(14 / slot) : 1
  const axisH = tilt ? Math.ceil(longest * 6 * 0.71) + 16 : X_AXIS_H

  useLayoutEffect(() => { const el = scroller.current; if (el) { el.scrollLeft = el.scrollWidth; setEdge(edges(el)) } }, [plotW, n, width > 0]) // open at the latest day, once the plot exists
  useEffect(() => {
    if (active === null) return
    const off = (e: PointerEvent) => { if (!(e.target as Element).closest('.chart, .series-cards')) onActive(null) }
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [active, onActive])

  const common = { height, data, margin: MARGIN, stackOffset: 'sign' as const, barGap: gap, barSize: barW, accessibilityLayer: false }
  return (
    <div ref={ref} className="chart chart--bars" style={{ minHeight: height }} role="figure" aria-label={`Energy in kilowatt-hours per ${n > 12 ? 'day' : 'period'}: ${shown.map((k) => SERIES[k].label).join(', ')}`}>
      {width > 0 && <>
        <YGrid ticks={ticks} unit="kWh" height={height} axisH={axisH} />
        <div ref={scroller} className="chart__scroll" data-settled={settled || undefined} data-scrolls={plotW > avail + 1 || undefined} data-at-start={edge.start || undefined} data-at-end={edge.end || undefined}
          onScroll={(e) => setEdge(edges(e.currentTarget))}>
          <div className="chart__plot" style={{ width: plotW, height }}>
            <div className="chart__slots" style={{ bottom: axisH }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onActive(null) }}>
              {buckets.map((b, i) => (
                <button key={i} type="button" className="chart__slot" style={{ width: slot }} aria-pressed={active === i} aria-label={`${b.label}${b.partial ? ', partial' : ''}`}
                  onPointerEnter={(e) => { if (e.pointerType === 'mouse') onActive(i) }}
                  onClick={(e) => { if ((e.nativeEvent as PointerEvent).pointerType === 'mouse') return; haptic('tap'); onActive(active === i ? null : i) }} />
              ))}
            </div>
            <BarChart {...common} width={plotW} className="chart__bars">
              <XAxis dataKey="short" tick={tilt ? ({ x, y, payload }: XAxisTickContentProps) => (
                <text x={x} y={y} dy="0.71em" {...TICK} textAnchor="end" transform={`rotate(-45 ${x} ${y})`}>{payload.value}</text>) : TICK}
                tickLine={false} axisLine={false} interval={every - 1} height={axisH} />
              <YAxis hide {...yAxisProps(ticks)} />
              <defs>
                {/* "out" bars (exported, charged): the series colour with lighter diagonal stripes, so below-zero reads as a different flow, same hue */}
                {(['grid', 'battery'] as const).map((k) => (
                  <pattern key={k} id={`${hatchId}-${k}`} patternUnits="userSpaceOnUse" width={6} height={6} patternTransform="rotate(45)">
                    <rect width={6} height={6} fill={SERIES[k].color} />
                    <rect width={2.5} height={6} fill="#fff" fillOpacity={0.3} />
                  </pattern>
                ))}
              </defs>
              {shown.flatMap((k) => (k === 'grid' || k === 'battery' ? [`${k}_in`, `${k}_out`] : [k]).map((key) => {
                const fill = key.endsWith('_out') ? `url(#${hatchId}-${k})` : SERIES[k].color
                return <Bar key={key} dataKey={key} stackId={key === k ? undefined : k} fill={fill} isAnimationActive={false} className="chart__series">
                  {/* a selected slot keeps its colours; every other slot greys out so the pick stands alone */}
                  {data.map((d) => <Cell key={d.i} fill={active === null || active === d.i ? fill : 'var(--border-strong)'} />)}
                </Bar>
              }))}
            </BarChart>
          </div>
        </div>
      </>}
    </div>
  )
}

/** One stacked bar for a part-to-whole split, with a value list below (identity never colour-alone). */
export function StackedShare({ title, parts }: { title: string; parts: { label: string; color: string; value: number }[] }) {
  const sum = parts.reduce((s, p) => s + p.value, 0), total = sum || 1
  const pct = (v: number) => `${Math.round((v / total) * 100)}%`
  const mwh = sum >= 10000 // lifetime totals: one unit for the whole column, MWh so 27px figures fit a half-width column
  const num = (v: number) => fmt(mwh ? v / 1000 : v), unit = mwh ? 'MWh' : 'kWh'
  return (
    <div className="share">
      <div className="share__top">
      <h3 className="share__head"><span className="t-17-regular text-secondary">{title}</span>
        <span className="share__num"><span className="t-27-semibold">{num(sum)}</span><span className="t-12-regular text-secondary">{unit}</span></span></h3>
      <div className="share__bar" role="img" aria-label={parts.map((p) => `${p.label} ${pct(p.value)}`).join(', ')}>
        {parts.filter((p) => p.value > 0.005).map((p) => <span key={p.label} style={{ flexGrow: p.value / total, background: p.color }} />)}
      </div>
      </div>
      <ul className="share__list">
        {parts.map((p) => <li key={p.label}>
          <span className="share__label t-14-regular text-secondary"><i style={{ background: p.color }} />{p.label}</span>
          <span className="share__val"><span className="share__num"><span className="t-19-semibold">{num(p.value)}</span><span className="t-10-regular text-secondary">{unit}</span></span><span className="t-12-regular text-secondary">{pct(p.value)}</span></span>
        </li>)}
      </ul>
    </div>
  )
}
