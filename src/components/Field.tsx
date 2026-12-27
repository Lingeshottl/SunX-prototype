import { useEffect, useId, type InputHTMLAttributes, type MouseEventHandler, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { useAnimate, useReducedMotion } from 'motion/react'
import type { IconType } from './Button'
import { isoDay } from '../lib/onboarding'

type Common = { label?: string; helper?: string; error?: string }

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'prefix'> & Common & {
  size?: 48 | 56
  leadingIcon?: IconType
  prefix?: ReactNode   // fixed text before the value (e.g. country code)
  trailing?: ReactNode // icon or small action (e.g. clear, show password)
}

export function Input({ label, helper, error, size = 48, leadingIcon: L, prefix, trailing, id, disabled, className = '', onClick, ...rest }: InputProps) {
  const auto = useId(), fid = id ?? auto
  const note = error || helper
  return (
    <div className={`field ${className}`} data-error={!!error || undefined} data-disabled={disabled || undefined}>
      {label && <label htmlFor={fid} className="field__label t-14-semibold">{label}</label>}
      {/* on the box, not the input, so tapping the icon of a field that opens a picker works too */}
      <div className={`field__box field__box--${size}`} onClick={onClick as MouseEventHandler | undefined}>
        {L && <L />}
        {prefix}
        <input id={fid} disabled={disabled} aria-invalid={!!error || undefined} aria-describedby={note ? `${fid}-note` : undefined}
          className={`field__input ${size === 56 ? 't-19-medium' : 't-17-medium'}`} {...rest} />
        {trailing}
      </div>
      {note && <p id={`${fid}-note`} className="field__note t-12-regular" role={error ? 'alert' : undefined}>{note}</p>}
    </div>
  )
}

type DateProps = Common & { value: Date | null; onChange: (d: Date | null) => void; max?: Date; min?: Date }

/** A day, typed or picked from the browser's calendar. Date fields ignore placeholder, so the hint is drawn over an empty one until it's focused. */
export const DateInput = ({ value, onChange, min, max, ...rest }: DateProps) => (
  <Input type="date" {...rest} className={value ? '' : 'field--no-date'} prefix={!value && <span className="field__input field__date-hint t-17-medium" data-placeholder aria-hidden>Select a Date</span>}
    value={value ? isoDay(value) : ''} min={isoDay(min ?? new Date(1900, 0, 1))} max={isoDay(max ?? new Date())}
    onChange={(e) => onChange(e.target.value ? new Date(`${e.target.value}T00:00`) : null)} />
)

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & Common

export function Textarea({ label, helper, error, id, disabled, className = '', ...rest }: TextareaProps) {
  const auto = useId(), fid = id ?? auto
  const note = error || helper
  return (
    <div className={`field ${className}`} data-error={!!error || undefined} data-disabled={disabled || undefined}>
      {label && <label htmlFor={fid} className="field__label t-14-semibold">{label}</label>}
      <textarea id={fid} disabled={disabled} aria-invalid={!!error || undefined} aria-describedby={note ? `${fid}-note` : undefined}
        className="field__box field__textarea t-14-regular" {...rest} />
      {note && <p id={`${fid}-note`} className="field__note t-12-regular" role={error ? 'alert' : undefined}>{note}</p>}
    </div>
  )
}

type OtpProps = {
  value: string
  onChange: (v: string) => void
  length?: number
  error?: boolean | string // a string also shows the Figma supporting text under the cells
  errorKey?: number // bump to replay the shake on each wrong attempt
  disabled?: boolean
  autoFocus?: boolean
  label?: string
}

// One real input under visual cells: keeps paste, SMS autofill (one-time-code) and backspace native.
export function OtpInput({ value, onChange, length = 6, error, errorKey = 0, disabled, autoFocus, label = 'Verification code' }: OtpProps) {
  const active = Math.min(value.length, length - 1)
  const noteId = useId()
  const [scope, animate] = useAnimate<HTMLDivElement>()
  const reduce = useReducedMotion() // reduced motion: the red error state alone signals the miss
  // Shake without remounting, so the input keeps focus for the next attempt.
  useEffect(() => { if (errorKey && !reduce) animate(scope.current, { x: [0, -8, 8, -6, 6, -3, 0] }, { duration: 0.4, ease: 'easeOut' }) }, [errorKey, reduce, animate, scope])
  return (
    <div className="otp-field">
    <div ref={scope} className="otp" data-error={!!error || undefined} data-disabled={disabled || undefined}>
      <input className="otp__input" aria-label={label} inputMode="numeric" autoComplete="one-time-code" maxLength={length}
        value={value} disabled={disabled} autoFocus={autoFocus} aria-invalid={!!error || undefined} aria-describedby={typeof error === 'string' && error ? noteId : undefined}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))} />
      {Array.from({ length }, (_, i) => (
        <span key={i} className="otp__cell t-23-medium" data-active={i === active || undefined} data-empty={!value[i] || undefined} aria-hidden>
          {value[i] ?? (disabled ? '' : '0')}{/* Figma shows a grey 0 in empty cells */}
        </span>
      ))}
    </div>
    {typeof error === 'string' && error && <p id={noteId} className="otp__note t-12-regular" role="alert">{error}</p>}
    </div>
  )
}
