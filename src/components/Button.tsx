import type { ButtonHTMLAttributes, ComponentType, ReactNode } from 'react'
import { haptic } from '../lib/haptics'

export type ButtonVariant =
  | 'primary' | 'secondary' | 'tertiary' | 'ghost'
  | 'destructive-primary' | 'destructive-secondary' | 'destructive-tertiary' | 'destructive-ghost'
type Size = 28 | 32 | 40 | 48
export type IconType = ComponentType<{ size?: number | string; className?: string }>

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  variant?: ButtonVariant
  size?: Size
  leadingIcon?: IconType
  trailingIcon?: IconType
  loading?: boolean
  block?: boolean
  children: ReactNode
}

export function Button({ variant = 'primary', size = 48, leadingIcon: L, trailingIcon: T, loading, block, children, onClick, disabled, className = '', ...rest }: Props) {
  return (
    <button
      {...rest}
      className={`btn btn--${size} ${block ? 'btn--block' : ''} ${className}`}
      data-variant={variant}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onClick={(e) => { haptic('tap'); onClick?.(e) }}
    >
      {loading ? <Spinner size="sm" onPrimary={variant === 'primary' || variant === 'destructive-primary'} /> : <>
        {L && <L />}
        {children}
        {T && <T />}
      </>}
    </button>
  )
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  icon: IconType
  label: string // required: icon-only buttons need an accessible name
  variant?: Exclude<ButtonVariant, 'ghost'>
  size?: Size
}

export function IconButton({ icon: I, label, variant = 'secondary', size = 40, className = '', onClick, ...rest }: IconButtonProps) {
  return (
    <button type="button" {...rest} aria-label={label} title={label} className={`btn icon-btn icon-btn--${size} ${className}`} data-variant={variant}
      onClick={(e) => { haptic('tap'); onClick?.(e) }}>
      <I />
    </button>
  )
}

export function Spinner({ size = 'md', onPrimary }: { size?: 'sm' | 'md' | 'lg'; onPrimary?: boolean }) {
  return (
    <svg className={`spinner spinner--${size}`} data-on-primary={onPrimary || undefined} viewBox="0 0 24 24" role="status" aria-label="Loading">
      <circle cx="12" cy="12" r="10" fill="none" className="spinner__track" />
      <circle cx="12" cy="12" r="10" fill="none" className="spinner__indicator" pathLength="100" />
    </svg>
  )
}
