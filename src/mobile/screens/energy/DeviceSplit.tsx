import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { BathIcon, FridgeIcon, InfoCircleIcon, LightbulbIcon, PlugIcon, SnowflakeIcon, WaterdropsIcon } from '@solar-icons/react/linear'
import { haptic } from '../../../lib/haptics'
import { deviceSplit, type DeviceId } from '../../../lib/energy'
import { useSize } from './charts'
import { MoneySaved } from '../../../components/MoneySaved'
import { fitRing, slicePath, sliceTip, type Ring } from '../../../screens/energy/halfPie'

const ICON: Record<DeviceId, typeof PlugIcon> = { ac: SnowflakeIcon, geyser: BathIcon, lights: LightbulbIcon, fridge: FridgeIcon, pump: WaterdropsIcon, other: PlugIcon }
const color = (i: number) => `var(--device-${i + 1})` // fixed per appliance, never by rank
const rupees = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`
// Centre total at one size, so it's shortened instead: ₹2.3k, ₹28k, ₹2.3L, ₹1.2Cr (Indian short forms). Under ₹1,000 stays exact.
const SHORT = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumSignificantDigits: 2 })
const short = (v: number) => (v < 1000 ? rupees(v) : `₹${SHORT.format(v).replace('K', 'k')}`)
const pct = (s: number) => `${Math.round(s * 100)}%`
const GAP = 20, HOLE = 120 // connector room before the list; px of hole the total needs (20px inset + text)
const RATIO = 0.65 // hole ÷ outer radius: 0.7 left a big empty disc, 0.6 felt heavy
type Geo = Ring & { w: number; h: number; rows: { x: number; y: number }[] }

/** The period's savings on top, then the appliance breakdown (Figma 1964:34385): a right-half ring on the card's left edge, the appliance list on the right.
 *  Each appliance has its own colour on its slice, list icon and connector. Slices and rows are toggles: the middle adds up whichever are on
 *  (all of them when none is), and a single one also gets a connector from its slice to its row. */
export function DeviceSplit({ total, saved }: { total: number; saved: number }) {
  const [on, setOn] = useState<Set<DeviceId>>(() => new Set())
  const [cardRef, size] = useSize<HTMLDivElement>()
  const list = useRef<HTMLUListElement>(null)
  const [geo, setGeo] = useState<Geo | null>(null)
  const parts = deviceSplit(saved)
  const chosen = parts.filter((p) => on.has(p.id))
  const picked = chosen.length === 1 ? chosen[0] : undefined
  const midValue = chosen.length ? chosen.reduce((a, p) => a + p.value, 0) : saved, mid = short(midValue)
  const toggle = (id: DeviceId) => { haptic('tap'); setOn((cur) => { const n = new Set(cur); if (!n.delete(id)) n.add(id); return n }) }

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
    <div ref={cardRef} className="home-card devices">
      <MoneySaved amount={total} />
      <h3 className="devices__head t-17-semibold">What Uses Most</h3>
      {geo && (
        <svg className="devices__ring" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden>
          {slices.map((s, i) => <path key={s.id} d={slicePath(s.f0, s.f1, geo)} fill={color(i)} className="devices__slice"
            data-dim={(on.size > 0 && !on.has(s.id)) || undefined} onClick={() => toggle(s.id)} />)}
          {link && <g key={`${picked!.id}-${geo.w}`} style={{ color: color(slices.findIndex((x) => x.id === picked!.id)) }}>
            <path d={link.d} pathLength={1} className="devices__link" />
            <circle cx={link.tip.x} cy={link.tip.y} r={3} className="devices__link-dot" /> {/* anchors the line on the slice */}
          </g>}
        </svg>
      )}
      {geo && (
        <div className="devices__total" style={{ top: geo.cy, maxWidth: Math.max(0, geo.cx + geo.r - 28) }} aria-live="polite">
          <span className="t-27-semibold" aria-label={rupees(midValue)}>{mid}</span> {/* screen readers get the exact amount */}
          <span className="t-14-regular text-secondary">{picked ? picked.label : chosen.length ? `${chosen.length} Appliances` : 'Saved'}</span>
        </div>
      )}

      <ul ref={list} className="devices__list" aria-label="Savings by appliance">
        {parts.map((p, i) => {
          const I = ICON[p.id]
          return (
            <li key={p.id} style={{ '--device': color(i) } as CSSProperties}>
              <button type="button" className="devices__item" aria-pressed={on.has(p.id)} onClick={() => toggle(p.id)}>
                <span className="devices__item-name t-14-regular text-secondary"><I size={16} aria-hidden />{p.label}</span>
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
