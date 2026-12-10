import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { BathIcon, FridgeIcon, InfoCircleIcon, LightbulbIcon, PlugIcon, SnowflakeIcon, WaterdropsIcon } from '@solar-icons/react/linear'
import { SegmentedControl } from '../../components/Controls'
import { haptic } from '../../lib/haptics'
import { deviceSplit, type DeviceId } from '../../lib/energy'
import { useSize } from './charts'
import { fitRing, slicePath, sliceTip, type Ring } from './halfPie'

const ICON: Record<DeviceId, typeof PlugIcon> = { ac: SnowflakeIcon, geyser: BathIcon, lights: LightbulbIcon, fridge: FridgeIcon, pump: WaterdropsIcon, other: PlugIcon }
type Mode = 'cost' | 'saved'
const color = (i: number) => `var(--device-${i + 1})` // fixed per appliance, never by rank
const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`
// Centre total at one size, so it's shortened instead: ₹2.3k, ₹28k, ₹2.3L, ₹1.2Cr (Indian short forms). Under ₹1,000 stays exact.
const SHORT = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumSignificantDigits: 2 })
const short = (v: number) => (v < 1000 ? rupees(v) : `₹${SHORT.format(v).replace('K', 'k')}`)
const pct = (s: number) => `${Math.round(s * 100)}%`
const GAP = 20, HOLE = 120 // connector room before the list; px of hole the total needs (20px inset + text)
const RATIO = 0.65 // hole ÷ outer radius: 0.7 left a big empty disc, 0.6 felt heavy
// A light fade from rim to hole, never washing out: the inner edge keeps over half its colour so it doesn't glow white.
const FADE: [number, number][] = [[0, 0.55], [0.5, 0.78], [1, 1]]
type Geo = Ring & { w: number; h: number; rows: { x: number; y: number }[] }

/** Appliance breakdown (Figma 1964:34385): a right-half ring on the card's left edge, the appliance list on the right.
 *  Each appliance has its own colour on its slice, list icon and connector. Hold a finger on a row or slice (or rest the mouse on it, or focus it by keyboard)
 *  to light its slice, draw a connector to its row and show its ₹ in the middle; let go and the total comes back. */
export function DeviceSplit({ cost, saved }: { cost: number; saved: number }) {
  const [mode, setMode] = useState<Mode>('cost')
  const [pick, setPick] = useState<DeviceId | null>(null)
  const [cardRef, size] = useSize<HTMLDivElement>()
  const list = useRef<HTMLUListElement>(null)
  const [geo, setGeo] = useState<Geo | null>(null)
  const gradId = 'ring' + useId().replace(/[^\w-]/g, '')
  const total = mode === 'cost' ? cost : saved
  const parts = deviceSplit(total)
  const picked = parts.find((p) => p.id === pick)
  const midValue = picked ? picked.value : total, mid = short(midValue)
  const show = (id: DeviceId) => setPick((cur) => { if (cur !== id) haptic('tap'); return id })
  const clear = () => setPick(null)
  // Not a toggle: the detail lasts only while the pointer stays on it. Mouse: hovering shows it. Touch/pen: pressing shows
  // it, lifting clears it, and a scroll that takes over the gesture (pointercancel) clears it too.
  const hold = (id: DeviceId) => ({
    onPointerEnter: (e: RPointerEvent) => { if (e.pointerType === 'mouse') show(id) },
    onPointerDown: () => show(id),
    onPointerUp: (e: RPointerEvent) => { if (e.pointerType !== 'mouse') clear() },
    onPointerLeave: clear, onPointerCancel: clear,
  })

  // The ring is sized from the list beside it: as tall as the list allows, leaving room for the connector's elbow.
  useLayoutEffect(() => {
    const ul = list.current, card = ul?.closest('.devices')
    if (!ul || !card || !size.width) return
    // Rects are on-screen px; the phone frame may be scaled to fit the window, and the SVG draws in CSS px, so undo it.
    const c = card.getBoundingClientRect(), l = ul.getBoundingClientRect(), k = c.width / (card as HTMLElement).offsetWidth || 1
    setGeo({
      w: c.width / k, h: c.height / k, cy: (l.top - c.top + l.height / 2) / k, ...fitRing((l.left - c.left) / k - GAP, l.height / k, HOLE, RATIO),
      rows: [...ul.querySelectorAll('.devices__item-name')].map((n) => { const b = n.getBoundingClientRect(); return { x: (b.left - c.left) / k - 6, y: (b.top - c.top + b.height / 2) / k } }),
    })
  }, [size.width, size.height])

  let acc = 0
  const slices = parts.map((p) => { const f0 = acc; acc += p.share; return { ...p, f0, f1: acc } })
  const link = geo && picked && (() => {
    const i = slices.findIndex((x) => x.id === picked.id), s = slices[i], tip = sliceTip(s.f0, s.f1, geo), row = geo.rows[i]
    // Right-angled, leaving the slice outward: a slice facing up/down whose row lies that way goes vertical, then right.
    // Any other goes right first (always away from the ring, as cx ≤ 0), turns up/down near the list, then into the row.
    const uy = tip.y - geo.cy, dy = row.y - tip.y
    const d = Math.sign(dy) === Math.sign(uy) && Math.abs(uy) > geo.R / 2
      ? `M${tip.x} ${tip.y}V${row.y}H${row.x}`
      : `M${tip.x} ${tip.y}H${row.x - 10}V${row.y}H${row.x}`
    return { tip, d }
  })()

  return <>
    <SegmentedControl label="Show" value={mode} onChange={setMode} options={[{ value: 'cost', label: 'Grid Cost' }, { value: 'saved', label: 'Saved' }]} />
    <div ref={cardRef} className="home-card devices">
      {geo && (
        <svg className="devices__ring" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden>
          <defs>{slices.map((s, i) => ( // each slice: its colour at the rim, dissolving into the card toward the hole
            <radialGradient key={s.id} id={`${gradId}-${i}`} gradientUnits="userSpaceOnUse" cx={geo.cx} cy={geo.cy} r={geo.R}>
              {FADE.map(([t, a]) => <stop key={t} offset={geo.r / geo.R + (1 - geo.r / geo.R) * t} style={{ stopColor: color(i), stopOpacity: a }} />)}
            </radialGradient>))}
          </defs>
          {slices.map((s, i) => <path key={s.id} d={slicePath(s.f0, s.f1, geo)} fill={`url(#${gradId}-${i})`} className="devices__slice"
            data-dim={(pick !== null && pick !== s.id) || undefined} {...hold(s.id)} />)}
          {link && <g key={`${pick}-${geo.w}`} style={{ color: color(slices.findIndex((x) => x.id === pick)) }}>
            <path d={link.d} pathLength={1} className="devices__link" />
            <circle cx={link.tip.x} cy={link.tip.y} r={3} className="devices__link-dot" /> {/* anchors the line on the slice */}
          </g>}
        </svg>
      )}
      {geo && (
        <div className="devices__total" style={{ top: geo.cy, maxWidth: Math.max(0, geo.cx + geo.r - 28) }} aria-live="polite">
          <span className="t-27-semibold" aria-label={rupees(midValue)}>{mid}</span> {/* screen readers get the exact amount */}
          <span className="t-14-regular text-secondary">{picked ? picked.label : mode === 'cost' ? 'Grid Cost' : 'Saved'}</span>
        </div>
      )}

      <ul ref={list} className="devices__list" aria-label={`${mode === 'cost' ? 'Grid cost' : 'Savings'} by appliance`}>
        {parts.map((p, i) => {
          const I = ICON[p.id]
          return (
            <li key={p.id} style={{ '--device': color(i) } as CSSProperties}>
              <button type="button" className="devices__item" data-active={pick === p.id || undefined} {...hold(p.id)}
                onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) show(p.id) }} onBlur={clear}
                onContextMenu={(e) => e.preventDefault()}> {/* a long press shows detail, not the system menu */}
                <span className="devices__item-name t-12-regular text-secondary"><I size={16} aria-hidden />{p.label}</span>
                <span className="devices__item-val"><b className="t-17-semibold">{rupees(p.value)}</b><span className="t-12-regular text-secondary">{pct(p.share)}</span></span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
    <p className="devices__note t-12-regular text-secondary"><InfoCircleIcon size={14} aria-hidden />Estimated split. Add smart plugs for exact figures.</p>
  </>
}
