import { type CSSProperties, type ReactNode } from 'react'
import { CheckIcon, AltArrowLeftIcon, AltArrowRightIcon } from '@solar-icons/react/linear'
import { haptic } from '../../lib/haptics'
import type { IconType } from '../../components/Button'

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

/** Figma Segmented Control (1390:650): equal segments, the selected pill slides between them. */
export function SegmentedControl<T extends string>({ options, value, onChange, label, disabled }: {
  options: { value: T; label: string; icon?: IconType }[]; value: T; onChange: (v: T) => void; label: string; disabled?: boolean
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div className="segmented" role="radiogroup" aria-label={label} style={{ '--count': options.length, '--index': i } as CSSProperties}>
      <span className="segmented__pill" aria-hidden />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className="segmented__item" disabled={disabled}
          onClick={() => { if (o.value !== value) { haptic('tap'); onChange(o.value) } }}>{o.icon && <o.icon />}<span className="segmented__label">{o.label}</span></button>
      ))}
    </div>
  )
}

/**
 * Line tabs: equal tabs over a hairline, an underline slides under the selected one.
 * shortcut: tabs aren't in tokens.css yet (excluded until a screen used them); built from text and brand tokens until the Figma spec lands.
 */
export function LineTabs<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string
}) {
  const i = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div className="line-tabs" role="tablist" aria-label={label} style={{ '--count': options.length, '--index': i } as CSSProperties}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} className="line-tabs__item t-14-semibold"
          onClick={() => { if (o.value !== value) { haptic('tap'); onChange(o.value) } }}>{o.label}</button>
      ))}
      <span className="line-tabs__bar" aria-hidden />
    </div>
  )
}

/** Figma Split Button, ghost (1869): ‹ | label | ›. A null handler disables that side. */
export function SplitButton({ label, onPrev, onNext, onLabel, prevLabel = 'Previous', nextLabel = 'Next' }: {
  label: string; onPrev: (() => void) | null; onNext: (() => void) | null; onLabel?: () => void; prevLabel?: string; nextLabel?: string
}) {
  const tap = (f: (() => void) | null | undefined) => () => { if (f) { haptic('tap'); f() } }
  return (
    <div className="split-btn">
      <button type="button" className="split-btn__side" aria-label={prevLabel} disabled={!onPrev} onClick={tap(onPrev)}><AltArrowLeftIcon /></button>
      {onLabel ? <button type="button" className="split-btn__main t-14-semibold" onClick={tap(onLabel)}>{label}</button>
        : <span className="split-btn__main t-14-semibold" aria-live="polite">{label}</span>}
      <button type="button" className="split-btn__side" aria-label={nextLabel} disabled={!onNext} onClick={tap(onNext)}><AltArrowRightIcon /></button>
    </div>
  )
}
