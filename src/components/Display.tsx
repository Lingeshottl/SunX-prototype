import { useEffect, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { AltArrowRightIcon, ArrowLeftIcon, CloseIcon, InfoCircleIcon, DangerCircleIcon, CheckCircleIcon, DangerTriangleIcon } from '@solar-icons/react/linear'
import { BoltIcon } from '@solar-icons/react/bold'
import { haptic } from '../lib/haptics'
import { trail } from '../app/nav'
import type { IconType } from './Button'

type Action = { icon: IconType; label: string; onClick: () => void; filled?: boolean }

export function HeaderAction({ icon: I, label, onClick, filled }: Action & { filled?: boolean }) {
  return (
    <button type="button" className="header__action" data-filled={filled || undefined} aria-label={label} title={label}
      onClick={() => { haptic('tap'); onClick() }}>
      <I />
    </button>
  )
}

/** page: breadcrumb and title on the left, actions on the right. Steps of a flow show Back instead of a breadcrumb (see app/nav).
 *  modal: title left, close right. */
export function Header({ title, sub, onBack, onClose, actions = [], variant = 'page', end }: {
  title?: ReactNode; sub?: ReactNode // one line under the title
  onBack?: () => void; onClose?: () => void; actions?: Action[]; variant?: 'page' | 'modal'
  end?: ReactNode // buttons after the icon actions
}) {
  const { pathname, search, key } = useLocation()
  const page = variant === 'page', up = page && !onClose ? trail(pathname) : undefined
  useEffect(() => { if (page && typeof title === 'string') document.title = `${title} · SunX` }, [page, title, key]) // key: closing Settings gives the page under it its title back
  const Title = page ? 'h1' : 'h2'
  if (page && !title && !up?.length && !(onBack && !up) && !actions.length && !end) return null // the page's heading is in its body
  return (
    <header className={`header header--${variant}`}>
      <div className="header__lead">
        {!!up?.length && (
          <nav className="crumbs t-14-regular" aria-label="Breadcrumb">
            {up.map((c) => <span key={c.to}><Link to={c.to.startsWith('/devices') ? c.to + search : c.to} className="crumbs__link">{c.label}</Link><AltArrowRightIcon aria-hidden /></span>)}
          </nav>
        )}
        <div className="header__row">
          {onBack && !up && <HeaderAction icon={ArrowLeftIcon} label="Back" onClick={onBack} />}
          {title && <Title className={`header__title ${page ? 't-23-semibold' : 't-19-semibold'}`}>{title}</Title>}
        </div>
        {sub && <p className="header__sub t-14-regular text-secondary">{sub}</p>}
      </div>
      {(actions.length > 0 || onClose || end) && (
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
  const body = <>
    <span className="menu-item__content">
      {leading ?? (I && <I />)}
      {subtext
        ? <span className="menu-item__text"><span className="t-14-semibold">{label}</span><span className="t-12-regular menu-item__subtext">{subtext}</span></span>
        : <span className="menu-item__label t-14-medium" data-fixed={value ? true : undefined}>{label}</span>}
    </span>
    {value && <span className="menu-item__value t-14-regular">{value}</span>}
    {badge}
    {trailing !== undefined ? trailing : onClick && <AltArrowRightIcon className="menu-item__chevron" />}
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
