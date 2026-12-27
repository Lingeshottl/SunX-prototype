import type { ReactNode } from 'react'
import { AltArrowRightIcon, ArrowLeftIcon, CloseIcon, InfoCircleIcon, DangerCircleIcon, CheckCircleIcon, DangerTriangleIcon } from '@solar-icons/react/linear'
import { BoltIcon } from '@solar-icons/react/bold'
import { haptic } from '../../lib/haptics'
import type { IconType } from '../../components/Button'

type Action = { icon: IconType; label: string; onClick: () => void; filled?: boolean }

export function HeaderAction({ icon: I, label, onClick, filled }: Action & { filled?: boolean }) {
  return (
    <button type="button" className="header__action" data-filled={filled || undefined} aria-label={label} title={label}
      onClick={() => { haptic('tap'); onClick() }}>
      <I />
    </button>
  )
}

// page: back + title (+ filled actions on the right). sheet: title left, close right (Figma sheet header).
// center: title centred between back and a right slot that keeps its width even when empty (Figma settings pages).
export function Header({ title, onBack, onClose, actions = [], variant = 'page', center, end, start }: {
  title?: ReactNode; onBack?: () => void; onClose?: () => void; actions?: Action[]; variant?: 'page' | 'sheet'; center?: boolean
  start?: Action // a left icon in place of Back, e.g. Home
  end?: ReactNode // a text action on the right, e.g. a Skip button
}) {
  return (
    <header className={`header header--${variant}`} data-center={center || undefined} data-end={(center && end) ? true : undefined}>
      {onBack ? <HeaderAction icon={ArrowLeftIcon} label="Back" onClick={onBack} /> : start ? <HeaderAction {...start} /> : center && <span className="header__spacer" aria-hidden />}
      {title && <h1 className="header__title t-19-semibold">{title}</h1>}
      {(actions.length > 0 || onClose || center || end) && (
        <div className="header__actions">
          {actions.map((a) => <HeaderAction key={a.label} {...a} filled={a.filled ?? true} />)}
          {onClose && <HeaderAction icon={CloseIcon} label="Close" onClick={onClose} />}
          {end}
        </div>
      )}
    </header>
  )
}

export function MenuList({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="menu-section">
      {title && <h2 className="menu-section__title t-14-medium text-secondary">{title}</h2>}
      <div className="menu-list">{children}</div>
    </section>
  )
}

type MenuItemProps = {
  icon?: IconType
  leading?: ReactNode // replaces the icon (e.g. an Avatar)
  label: string
  value?: string     // trailing value (e.g. "Arjun Mehta")
  subtext?: ReactNode // second line under the label
  badge?: ReactNode
  tone?: 'default' | 'brand' | 'danger'
  trailing?: ReactNode // replaces the chevron (e.g. a Toggle); null hides it
  onClick?: () => void
}

export function MenuItem({ icon: I, leading, label, value, subtext, badge, tone = 'default', trailing, onClick }: MenuItemProps) {
  const add = value === 'Add' && !!onClick // nothing saved yet: a blue text button (styled span, the row is the real one) in place of the value and arrow
  const body = <>
    <span className="menu-item__content">
      {leading ?? (I && <I />)}
      {subtext
        ? <span className="menu-item__text"><span className="t-14-semibold">{label}</span><span className="t-12-regular menu-item__subtext">{subtext}</span></span>
        : <span className="menu-item__label t-14-medium" data-fixed={value ? true : undefined}>{label}</span>}
    </span>
    {add ? <span className="menu-item__add btn btn--28" data-variant="tertiary">{value}</span>
      : value && <span className="menu-item__value t-14-regular">{value}</span>}
    {badge}
    {trailing !== undefined ? trailing : onClick && !add && <AltArrowRightIcon className="menu-item__chevron" />}
  </>
  return onClick
    ? <button type="button" className="menu-item" data-tone={tone} onClick={() => { haptic('tap'); onClick() }}>{body}</button>
    : <div className="menu-item" data-tone={tone}>{body}</div>
}

// icon: Figma "Icon" avatar type (e.g. an invite with no name yet).
export function Avatar({ name, size = 56, icon: I, src }: { name: string; size?: 32 | 40 | 48 | 56 | 88; icon?: IconType; src?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
  if (src) return <img className={`avatar avatar--${size}`} src={src} alt={name} />
  return <span className={`avatar avatar--${size}`} data-icon={I ? true : undefined} role="img" aria-label={name}>{I ? <I /> : initials}</span>
}

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'error'

export function Badge({ children, tone = 'neutral', fill = 'subtle', icon: I = BoltIcon, showIcon = true }: {
  children: ReactNode; tone?: Tone; fill?: 'subtle' | 'filled'; icon?: IconType; showIcon?: boolean
}) {
  return <span className="badge t-10-semibold" data-tone={tone} data-fill={fill}>{showIcon && <I />}{children}</span>
}

const BANNER_ICON: Record<Exclude<Tone, 'neutral'>, IconType> = { info: InfoCircleIcon, success: CheckCircleIcon, warning: DangerTriangleIcon, error: DangerCircleIcon }

export function Banner({ tone = 'info', fill = 'subtle', title, children, action, onClose }: {
  tone?: Exclude<Tone, 'neutral'>; fill?: 'subtle' | 'filled'; title: string; children?: ReactNode; action?: { label: string; onClick: () => void }; onClose?: () => void
}) {
  const I = BANNER_ICON[tone]
  return (
    <div className="banner" data-tone={tone} data-fill={fill} role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}>
      <I className="banner__icon" />
      <div className="banner__content">
        <p className="banner__title t-14-semibold">{title}</p>
        {children && <p className="banner__text t-12-regular">{children}</p>}
        {action && <button type="button" className="banner__action t-12-semibold" onClick={action.onClick}>{action.label}</button>}
      </div>
      {onClose && <button type="button" className="banner__close" aria-label="Close" onClick={onClose}><CloseIcon /></button>}
    </div>
  )
}
