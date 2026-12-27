import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { AddIcon, AltArrowDownIcon, BellIcon, InfoCircleIcon, Logout2Icon, MenuDotsIcon, SettingsIcon, UserCircleIcon } from '@solar-icons/react/linear'
import logo from '../assets/luminous-logo.png'
import logoWhite from '../assets/luminous-logo-white.png'
import { Avatar } from '../components/Display'
import { Button } from '../components/Button'
import { Dialog, MenuPopover, PopoverItem } from '../components/Overlay'
import { LumiMascot } from '../components/LumiMascot'
import { PlantSwitcher, useAddPlant, usePlants } from '../components/PlantSwitcher'
import { partnerView, useSession } from './session'
import { isBare, isCurrent, OWNER_MORE, OWNER_NAV, Partner, partnerNav, SUPPORT } from './nav'
import './app-shell.css'

/** The web app's frame: a navigation bar on top, the page below. Under 1100px the links drop to a second row. */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const s = useSession()
  const partner = usePartner(pathname)
  const bare = isBare(pathname, !!s.user)
  const main = useRef<HTMLElement>(null)

  // "/" jumps to the page's search box, as on most websites.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, [role="dialog"], [role="alertdialog"]')) return
      const box = main.current?.querySelector<HTMLInputElement>('input[type="search"]')
      if (box) { e.preventDefault(); box.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Same element tree with and without navigation: switching must not remount the app and wipe in-memory state.
  return (
    <div className="app" data-bare={bare || undefined}>
      {!bare && <>
        <button type="button" className="skip-link btn btn--40" data-variant="primary" onClick={() => main.current?.focus()}>Skip to Content</button>
        <TopNav partner={partner} />
      </>}
      <main ref={main} className="app-viewport" tabIndex={-1}><Partner value={partner}>{children}</Partner></main>
      <div id="overlay-root" />
    </div>
  )
}

/** Installers and homeowners share Notifications, Support and About; those keep the navigation they were opened from. */
function usePartner(pathname: string) {
  const viewing = partnerView(useSession().user)
  const last = useRef(false)
  if (!/^\/(notifications|faq|about|add)\b/.test(pathname)) last.current = pathname.startsWith('/si/') || viewing
  return last.current
}

const Brand = () => <span className="brand"><img className="brand__light" src={logo} alt="Luminous" /><img className="brand__dark" src={logoWhite} alt="Luminous" /></span>

function TopNav({ partner }: { partner: boolean }) {
  const { pathname, search } = useLocation()
  const s = useSession()
  const { current } = usePlants()
  const addPlant = useAddPlant()
  const unread = s.notices.filter((n) => !n.read).length
  // Settings covers its own tabs: Account and Notification Settings.
  const inSettings = /^\/(profile|account|notifications\/settings|about|si\/menu|si\/profile)/.test(pathname)
  return (
    <header className="topnav">
      <Brand />
      {!partner && <PlantSwitcher />}
      <nav className="topnav__menu" aria-label="Main">
        {(partner ? partnerNav(partnerView(s.user) ? current?.name : undefined) : OWNER_NAV).map((g, i) => <div key={i} className="topnav__group">
          {g.title && <span className="topnav__title t-12-medium">{g.title}</span>}
          {g.items.map((x) => (
            <Link key={x.to} to={x.to} className="topnav__link t-14-medium" aria-current={isCurrent(x.to, pathname, search) ? 'page' : undefined}>
              {x.icon ? <x.icon /> : <LumiMascot />}{x.label}
            </Link>
          ))}
          {!partner && <MoreMenu />}
        </div>)}
      </nav>
      <div className="topnav__actions">
        {!partner && <button type="button" className="topnav__icon" aria-label="Add Plant" title="Add Plant" onClick={addPlant}><AddIcon /></button>}
        <Link to="/notifications" className="topnav__icon" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} title="Notifications" aria-current={pathname === '/notifications' ? 'page' : undefined}>
          <BellIcon />{unread > 0 && <span className="topnav__count t-10-semibold" aria-hidden>{unread}</span>}
        </Link>
        <Link to={partner ? '/si/menu' : '/profile'} className="topnav__icon" aria-label="Settings" title="Settings" aria-current={inSettings ? 'page' : undefined}><SettingsIcon /></Link>
        <UserMenu partner={partner} />
      </div>
    </header>
  )
}

function MoreMenu() {
  const { pathname, search } = useLocation()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  return <>
    <button ref={button} type="button" className="topnav__link t-14-medium" aria-haspopup="menu" aria-expanded={open} aria-current={OWNER_MORE.some((x) => isCurrent(x.to, pathname, search)) || undefined} onClick={() => setOpen(!open)}>
      <MenuDotsIcon />More<AltArrowDownIcon className="plant-btn__chevron" />
    </button>
    <MenuPopover open={open} onClose={() => setOpen(false)} anchor={button} label="More" className="nav-menu">
      {OWNER_MORE.map((x) => <PopoverItem key={x.to} icon={x.icon} label={x.label} onClick={() => { setOpen(false); nav(x.to) }} />)}
    </MenuPopover>
  </>
}

function UserMenu({ partner }: { partner: boolean }) {
  const nav = useNavigate()
  const s = useSession()
  const [open, setOpen] = useState(false)
  const [ask, setAsk] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  if (!s.user) return null
  const name = `${s.user.firstName} ${s.user.lastName}`
  const go = (to: string) => () => { setOpen(false); nav(to) }
  return <>
    <button ref={button} type="button" className="topnav__avatar" aria-haspopup="menu" aria-expanded={open} aria-label={`${name}, account menu`} title={name} onClick={() => setOpen(!open)}>
      <Avatar name={name} size={40} src={s.user.photo} />
    </button>
    <MenuPopover open={open} onClose={() => setOpen(false)} anchor={button} label="Account" className="nav-menu" end>
      <div className="nav-menu__who" role="presentation">
        <Avatar name={name} size={40} src={s.user.photo} />
        <span className="plant-btn__text"><span className="t-14-semibold">{name}</span><span className="t-12-regular text-secondary">{s.user.email}</span></span>
      </div>
      <hr className="popover__sep" />
      <PopoverItem icon={UserCircleIcon} label="Profile" onClick={go(partner ? '/si/profile' : '/account')} />
      {(partner ? SUPPORT.slice(0, 1) : SUPPORT).map((x) => <PopoverItem key={x.to} icon={x.icon} label={x.label} onClick={go(x.to)} />)}
      <PopoverItem icon={InfoCircleIcon} label="About" onClick={go('/about')} />
      <hr className="popover__sep" />
      <PopoverItem icon={Logout2Icon} label="Log Out" danger onClick={() => { setOpen(false); setAsk(true) }} />
    </MenuPopover>
    <Dialog open={ask} onClose={() => setAsk(false)} title="Are You Sure You Want to Log Out?"
      actions={<><Button size={40} variant="destructive-primary" onClick={() => { s.update({ user: null }); nav('/sign-in', { replace: true }) }}>Log Out</Button>
        <Button size={40} variant="tertiary" onClick={() => setAsk(false)}>Cancel</Button></>} />
  </>
}
