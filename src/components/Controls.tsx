import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { CalendarIcon, CheckIcon, AltArrowLeftIcon, AltArrowRightIcon } from '@solar-icons/react/linear'
import { haptic } from '../lib/haptics'
import type { IconType } from './Button'

type CheckboxProps = { checked: boolean; onChange: (v: boolean) => void; children?: ReactNode; label?: string /* name when the text sits outside */; size?: 16 | 20; error?: boolean; disabled?: boolean }

export function Checkbox({ checked, onChange, children, label, size = 20, error, disabled }: CheckboxProps) {
  return (
    <label className={`checkbox checkbox--${size}`} data-error={error || undefined} data-disabled={disabled || undefined}>
      <input type="checkbox" className="checkbox__input" checked={checked} disabled={disabled} aria-label={label} aria-invalid={error || undefined}
        onChange={(e) => { haptic('tap'); onChange(e.target.checked) }} />
      <span className="checkbox__box" aria-hidden><CheckIcon /></span>
      {children && <span className="checkbox__label t-14-regular">{children}</span>}
    </label>
  )
}

type ToggleProps = { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; hideLabel?: boolean }

export function Toggle({ checked, onChange, label, disabled, hideLabel }: ToggleProps) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={hideLabel ? label : undefined} disabled={disabled}
      className="toggle" onClick={() => { haptic('tap'); onChange(!checked) }}>
      {!hideLabel && <span className="toggle__label t-14-medium">{label}</span>}
      <span className="toggle__track" aria-hidden>
        <span className="toggle__mark" />
        <span className="toggle__knob" />
      </span>
    </button>
  )
}

type ChipProps = { selected: boolean; onClick: () => void; children: ReactNode; icon?: IconType; disabled?: boolean }

export function Chip({ selected, onClick, children, icon: I, disabled }: ChipProps) {
  return (
    <button type="button" className="chip" aria-pressed={selected} disabled={disabled} onClick={() => { haptic('tap'); onClick() }}>
      {I && <I />}{children}
    </button>
  )
}

/** One tab stop per group; the arrow keys pick the next or previous option, as native radios and tabs do. */
const arrows = (e: KeyboardEvent<HTMLElement>) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!step) return
  e.preventDefault()
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')]
  const next = all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]
  next?.focus(); next?.click()
}

/** Figma Segmented Control (1390:650): equal segments, the selected pill slides between them. */
export function SegmentedControl<T extends string>({ options, value, onChange, label, disabled }: {
  options: { value: T; label: string; icon?: IconType }[]; value: T; onChange: (v: T) => void; label: string; disabled?: boolean
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div className="segmented" role="radiogroup" aria-label={label} onKeyDown={arrows} style={{ '--count': options.length, '--index': i } as CSSProperties}>
      <span className="segmented__pill" aria-hidden />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} className="segmented__item" disabled={disabled}
          onClick={() => { if (o.value !== value) { haptic('tap'); onChange(o.value) } }}>{o.icon && <o.icon />}<span className="segmented__label">{o.label}</span></button>
      ))}
    </div>
  )
}

/**
 * Line tabs: content-width tabs over a hairline, the selected one underlined. Arrow keys move between them.
 * shortcut: tabs aren't in tokens.css yet (excluded until a screen used them); built from text and brand tokens until the Figma spec lands.
 */
export function LineTabs<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string
}) {
  return (
    <div className="line-tabs" role="tablist" aria-label={label} onKeyDown={arrows}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} tabIndex={o.value === value ? 0 : -1} className="line-tabs__item t-14-semibold"
          onClick={() => { if (o.value !== value) { haptic('tap'); onChange(o.value) } }}>{o.label}</button>
      ))}
    </div>
  )
}

/** Figma Split Button, ghost (1869): ‹ | label | ›. A null handler disables that side. */
export function SplitButton({ label, onPrev, onNext, day, prevLabel = 'Previous', nextLabel = 'Next' }: {
  label: string; onPrev: (() => void) | null; onNext: (() => void) | null; prevLabel?: string; nextLabel?: string
  day?: { value: string; max: string; onPick: (iso: string) => void } // the label opens the browser's calendar
}) {
  const input = useRef<HTMLInputElement>(null)
  const tap = (f: (() => void) | null | undefined) => () => { if (f) { haptic('tap'); f() } }
  return (
    <div className="split-btn">
      <button type="button" className="split-btn__side" aria-label={prevLabel} disabled={!onPrev} onClick={tap(onPrev)}><AltArrowLeftIcon /></button>
      {day ? <span className="split-btn__pick">
          <input ref={input} type="date" className="split-btn__date" tabIndex={-1} aria-hidden value={day.value} max={day.max} onChange={(e) => e.target.value && day.onPick(e.target.value)} />
          <button type="button" className="split-btn__main t-14-semibold" aria-label={`${label}. Choose a Day`} onClick={tap(() => input.current?.showPicker())}><CalendarIcon aria-hidden />{label}</button>
        </span>
        : <span className="split-btn__main t-14-semibold" aria-live="polite">{label}</span>}
      <button type="button" className="split-btn__side" aria-label={nextLabel} disabled={!onNext} onClick={tap(onNext)}><AltArrowRightIcon /></button>
    </div>
  )
}
