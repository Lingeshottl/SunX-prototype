import { useEffect, useRef, useState } from 'react'
import { AltArrowDownIcon } from '@solar-icons/react/bold'
import { PlantSheet, usePlants } from '../../components/PlantSheet'
import { Navigate, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { DangerCircleIcon, DangerTriangleIcon, InfoCircleIcon, LightbulbIcon } from '@solar-icons/react/bold'
import { CheckIcon, CheckSquareIcon, MenuDotsVerticalIcon, TrashBinMinimalisticIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { useToast } from '../../components/Overlay'
import { Button } from '../../../components/Button'
import { useSession, type Notice } from '../../../app/session'
import { ago } from '../../../lib/date'
import { haptic } from '../../../lib/haptics'
import bell from '../../../assets/bell-3d.png'
import '../onboarding/onboarding.css'
import './notifications.css'

const DISMISS_PX = 96 // swipe distance that removes a notification
const ICON = { info: InfoCircleIcon, warning: DangerTriangleIcon, critical: DangerCircleIcon, tip: LightbulbIcon }
const LATEST = 20 // the bell shows the latest few; View All opens the rest

export function Notifications() {
  const nav = useNavigate()
  const s = useSession()
  const toast = useToast()
  const [all, setAll] = useState(false)
  const [menu, setMenu] = useState<number | null>(null) // notice whose ⋮ menu is open
  const [picked, setPicked] = useState<Set<number> | null>(null) // null = not in select mode
  const [plantsOpen, setPlantsOpen] = useState(false)
  const { current } = usePlants()
  if (!s.user) return <Navigate to="/sign-in" replace />
  // shortcut: one plant per account, so every notice belongs to it; filter by plant once plants can be switched.
  const shown = all ? s.notices : s.notices.slice(0, LATEST) // notices are kept newest first

  const read = (id: number) => s.update({ notices: s.notices.map((n) => (n.id === id ? { ...n, read: true } : n)) })
  const remove = (ids: number[]) => { haptic('tap'); s.update({ notices: s.notices.filter((n) => !ids.includes(n.id)) }) }
  const cta = (n: Notice) => {
    read(n.id)
    if (n.cta === 'View Report') nav('/report')
    else if (n.cta === 'Contact Support') nav('/support')
    else if (n.cta === 'Mark as Done') { remove([n.id]); toast({ tone: 'success', message: 'Marked as done' }) }
    // shortcut: battery, usage and connection screens are not designed yet.
    else toast({ tone: 'info', message: `${n.cta} is coming soon` })
  }
  const toggle = (id: number) => setPicked((p) => { const next = new Set(p); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const today = new Date().toDateString()
  const groups = [
    ['Today', shown.filter((n) => new Date(n.at).toDateString() === today)],
    ['Earlier', shown.filter((n) => new Date(n.at).toDateString() !== today)],
  ] as const

  return (
    <div className="screen">
      {/* Settings for notifications are account-level and live only in Account & Settings. */}
      <Header center onBack={() => nav(-1)} title={current ? (
        <button type="button" className="notif__plant" aria-haspopup="dialog" onClick={() => { haptic('tap'); setPlantsOpen(true) }}>
          <span className="notif__plant-name">Notifications - {current.name}</span><AltArrowDownIcon />
        </button>
      ) : 'Notifications'} />
      <PlantSheet open={plantsOpen} onClose={() => setPlantsOpen(false)} />
      {s.notices.length === 0 ? (
        <div className="notif-empty">
          <img src={bell} alt="" />
          <p className="t-19-medium text-secondary">No Notifications Yet</p>
        </div>
      ) : (
        <div className="screen__body notif">
          {groups.map(([label, list]) => list.length > 0 && (
            <section key={label} className="notif__group">
              <h2 className="notif__label t-12-medium">{label}</h2>
              <ul className="notif__card">
                <AnimatePresence initial={false}>
                  {list.map((n) => <Row key={n.id} n={n} picked={picked?.has(n.id)} onRead={() => (picked ? toggle(n.id) : read(n.id))}
                    onRemove={() => remove([n.id])} onCta={() => cta(n)}
                    menuOpen={menu === n.id} onMenu={(o) => setMenu(o ? n.id : null)} onSelect={() => { setPicked(new Set([n.id])); setMenu(null) }} />)}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          {!all && s.notices.length > LATEST && <div className="notif__pad"><Button variant="tertiary" block onClick={() => setAll(true)}>View All</Button></div>}
        </div>
      )}
      {picked && (
        <div className="notif__select" role="region" aria-label="Selection">
          <Button variant="secondary" block onClick={() => setPicked(null)}>Cancel</Button>
          <Button variant="destructive-primary" block disabled={!picked.size} onClick={() => { remove([...picked]); setPicked(null) }}>
            Delete{picked.size ? ` (${picked.size})` : ''}
          </Button>
        </div>
      )}
    </div>
  )
}

type RowProps = { n: Notice; picked?: boolean; menuOpen: boolean; onRead: () => void; onRemove: () => void; onMenu: (open: boolean) => void; onSelect: () => void; onCta: () => void }
function Row({ n, picked, menuOpen, onRead, onRemove, onMenu, onSelect, onCta }: RowProps) {
  const Icon = ICON[n.type]
  const picking = picked !== undefined
  const box = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onMenu(false)
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onMenu(false)
    window.addEventListener('keydown', onKey); window.addEventListener('pointerdown', onDown)
    box.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus()
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [menuOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.li layout exit={{ x: '-100%', opacity: 0 }} transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      drag={picking ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.6, right: 0 }} dragSnapToOrigin
      onDragEnd={(_, i) => { if (i.offset.x < -DISMISS_PX) onRemove() }} className="notif__item" data-picking={picking || undefined}>
      {/* In select mode the whole row is the checkbox. */}
      <button type="button" className="notif__row" data-unread={!n.read || undefined}
        role={picking ? 'checkbox' : undefined} aria-checked={picking ? picked : undefined}
        aria-label={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body} ${ago(n.at)}.${picking ? '' : ' Swipe left or press Delete to dismiss.'}`}
        onClick={() => { if (picking) haptic('tap'); onRead() }} onKeyDown={(e) => { if (!picking && (e.key === 'Delete' || e.key === 'Backspace')) onRemove() }}>
        <span className="notif__icon" data-type={n.type}><Icon /></span>
        <span className="notif__text">
          <span className="t-17-medium">{n.title}</span>
          <span className="notif__body">
            <span className="t-14-regular text-secondary">{n.body}{n.action && <><br />{n.action}</>}</span>
            <span className="notif__time t-10-regular text-secondary">{ago(n.at)}</span>
          </span>
        </span>
        {picking && <span className="notif__more" aria-hidden><span className="checkbox--20 checkbox__box notif__check" data-on={picked || undefined}><CheckIcon /></span></span>}
      </button>
      {n.cta && !picking && <div className="notif__cta"><Button size={28} variant="secondary" onClick={onCta}>{n.cta}</Button></div>}
      {!picking && (
        <span ref={box} className="notif__more">
          <button type="button" className="notif__dots" aria-label={`Options for ${n.title}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => onMenu(!menuOpen)}>
            <MenuDotsVerticalIcon />
          </button>
          <AnimatePresence>
            {menuOpen && <motion.ul role="menu" className="select__menu notif__menu"
              initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}>
              <li role="none"><button type="button" role="menuitem" className="select__option t-14-medium" onClick={onSelect}><CheckSquareIcon />Select</button></li>
              <li role="none"><button type="button" role="menuitem" className="select__option t-14-medium notif__danger" onClick={() => { onMenu(false); onRemove() }}><TrashBinMinimalisticIcon />Delete</button></li>
            </motion.ul>}
          </AnimatePresence>
        </span>
      )}
    </motion.li>
  )
}

