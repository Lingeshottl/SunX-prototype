import { useEffect, useRef } from 'react'
import { haptic } from '../../lib/haptics'
import { MONTHS, daysInMonth, setPart } from '../../lib/date'

const ITEM = 34 // Figma: 23px text rows (30.6 line-height + 4 gap), selection highlight 34px

type ColumnProps = { label: string; items: string[]; index: number; onIndex: (i: number) => void; width: number; align?: 'left' | 'right' }

// Native scroll-snap wheel: momentum, snapping and touch feel come from the browser.
export function Column({ label, items, index, onIndex, width, align = 'left' }: ColumnProps) {
  const el = useRef<HTMLDivElement>(null)
  const last = useRef(index)
  useEffect(() => {
    const c = el.current!
    if (Math.round(c.scrollTop / ITEM) !== index) c.scrollTo({ top: index * ITEM })
    last.current = index
  }, [index])
  const onScroll = () => {
    const i = Math.max(0, Math.min(items.length - 1, Math.round(el.current!.scrollTop / ITEM)))
    if (i !== last.current) { last.current = i; haptic('tap'); onIndex(i) }
  }
  const step = (d: number) => onIndex(Math.max(0, Math.min(items.length - 1, index + d)))
  return (
    <div ref={el} className="wheel__col" style={{ width }} data-align={align} onScroll={onScroll}
      role="spinbutton" tabIndex={0} aria-label={label} aria-valuenow={index} aria-valuetext={items[index]}
      onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); step(-1) } if (e.key === 'ArrowDown') { e.preventDefault(); step(1) } }}>
      {items.map((t, i) => (
        <div key={t} className={`wheel__item ${i === index ? 't-23-medium' : 't-23-regular'}`} data-selected={i === index || undefined}
          onClick={() => el.current!.scrollTo({ top: i * ITEM, behavior: 'smooth' })}>{t}</div>
      ))}
    </div>
  )
}

export function WheelDatePicker({ value, onChange, minYear = 1900, maxYear = new Date().getFullYear() }: {
  value: Date; onChange: (d: Date) => void; minYear?: number; maxYear?: number
}) {
  // Columns can settle in the same tick; build each change on the latest date, not this render's (stale) value.
  const latest = useRef(value)
  latest.current = value
  const change = (part: 'day' | 'month' | 'year', v: number) => { latest.current = setPart(latest.current, part, v); onChange(latest.current) }
  const days = Array.from({ length: daysInMonth(value.getFullYear(), value.getMonth()) }, (_, i) => String(i + 1))
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => String(minYear + i))
  return (
    <div className="wheel">
      <div className="wheel__highlight" aria-hidden />
      <div className="wheel__cols">
        <Column label="Day" items={days} index={value.getDate() - 1} onIndex={(i) => change('day', i + 1)} width={48} align="right" />
        <Column label="Month" items={MONTHS} index={value.getMonth()} onIndex={(i) => change('month', i)} width={128} />
        <Column label="Year" items={years} index={value.getFullYear() - minYear} onIndex={(i) => change('year', minYear + i)} width={56} />
      </div>
      <div className="wheel__fade" aria-hidden />
    </div>
  )
}
