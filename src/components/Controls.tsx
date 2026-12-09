import type { ReactNode } from 'react'
import { CheckIcon } from '@solar-icons/react/linear'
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
