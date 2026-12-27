import { useRef, useState } from 'react'
import { usePlants } from '../../components/PlantSwitcher'
import { Navigate, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { DangerCircleIcon, DangerTriangleIcon, InfoCircleIcon, LightbulbIcon } from '@solar-icons/react/bold'
import { CheckIcon, CheckSquareIcon, MenuDotsVerticalIcon, TrashBinMinimalisticIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { MenuPopover, PopoverItem, useToast } from '../../components/Overlay'
import { Button } from '../../components/Button'
import { useSession, type Notice } from '../../app/session'
import { ago } from '../../lib/date'
import { haptic } from '../../lib/haptics'
import bell from '../../assets/bell-3d.png'
import '../onboarding/onboarding.css'
import './notifications.css'

const DISMISS_PX = 96 // swipe distance that removes a notification
const TOUCH = matchMedia('(pointer: coarse)').matches // a swipe is a touch gesture; with a mouse, the row's menu or the Delete key does it
const ICON = { info: InfoCircleIcon, warning: DangerTriangleIcon, critical: DangerCircleIcon, tip: LightbulbIcon }
const LATEST = 20 // the bell shows the latest few; View All opens the rest

export function Notifications() {
  const nav = useNavigate()
  const s = useSession()
  const toast = useToast()
  const [all, setAll] = useState(false)
  const [picked, setPicked] = useState<Set<number> | null>(null) // null = not in select mode
  const { current } = usePlants()
  if (!s.user) return <Navigate to="/sign-in" replace />
  // shortcut: one plant per account, so every notice belongs to it; filter by plant once plants can be switched.
  const shown = all ? s.notices : s.notices.slice(0, LATEST) // notices are kept newest first

  const read = (id: number) => s.update({ notices: s.notices.map((n) => (n.id === id ? { ...n, read: true } : n)) })
  const remove = (ids: number[]) => { haptic('tap'); s.update({ notices: s.notices.filter((n) => !ids.includes(n.id)) }) }
  const cta = (n: Notice) => {
    read(n.id)
    if (n.cta === 'View Report') nav('/report')
    else if (n.cta === 'Contact Support') nav('/faq')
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
      <Header title="Notifications" sub={current && `Updates from ${current.name}`} end={s.notices.length > 0 && (picked ? <>
        <span className="t-14-regular text-secondary" role="status">{picked.size} selected</span>
        <Button size={40} variant="tertiary" onClick={() => setPicked(null)}>Cancel</Button>
        <Button size={40} variant="destructive-primary" leadingIcon={TrashBinMinimalisticIcon} disabled={!picked.size} onClick={() => { remove([...picked]); setPicked(null) }}>Delete</Button>
      </> : <Button size={40} variant="tertiary" leadingIcon={CheckSquareIcon} onClick={() => setPicked(new Set())}>Select</Button>)} />
      {s.notices.length === 0 ? (
        <div className="notif-empty">
          <img src={bell} alt="" />
          <p className="t-19-medium text-secondary">No Notifications Yet</p>
        </div>
      ) : (
        <div className="screen__body notif">
          {groups.map(([label, list]) => list.length > 0 && (
            <section key={label} className="notif__group">
              <h2 className="t-14-semibold">{label}</h2>
              <ul className="notif__card">
                <AnimatePresence initial={false}>
                  {list.map((n) => <Row key={n.id} n={n} picked={picked?.has(n.id)} onRead={() => (picked ? toggle(n.id) : read(n.id))}
                    onRemove={() => remove([n.id])} onCta={() => cta(n)} onSelect={() => setPicked(new Set([n.id]))} />)}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          {!all && s.notices.length > LATEST && <div><Button variant="tertiary" onClick={() => setAll(true)}>View All</Button></div>}
        </div>
      )}
    </div>
  )
}

type RowProps = { n: Notice; picked?: boolean; onRead: () => void; onRemove: () => void; onSelect: () => void; onCta: () => void }
function Row({ n, picked, onRead, onRemove, onSelect, onCta }: RowProps) {
  const Icon = ICON[n.type]
  const picking = picked !== undefined
  const [menu, setMenu] = useState(false)
  const dots = useRef<HTMLButtonElement>(null)

  return (
    <motion.li layout="position" exit={{ x: '-30%', opacity: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      drag={picking || !TOUCH ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.6, right: 0 }} dragSnapToOrigin
      onDragEnd={(_, i) => { if (i.offset.x < -DISMISS_PX) onRemove() }} className="notif__item" data-unread={!n.read || undefined}>
      {/* In select mode the whole row is the checkbox. */}
      <button type="button" className="notif__row"
        role={picking ? 'checkbox' : undefined} aria-checked={picking ? picked : undefined}
        aria-label={`${n.read ? '' : 'Unread. '}${n.title}. ${n.body} ${ago(n.at)}.${picking ? '' : ' Press Delete to dismiss.'}`}
        onClick={() => { if (picking) haptic('tap'); onRead() }} onKeyDown={(e) => {
          if (picking || (e.key !== 'Delete' && e.key !== 'Backspace')) return
          // Keep the keyboard's place: on to the next row, or the one before at the end.
          const rows = [...document.querySelectorAll<HTMLElement>('.notif__row')], i = rows.indexOf(e.currentTarget)
          ;(rows[i + 1] ?? rows[i - 1])?.focus()
          onRemove()
        }}>
        {picking && <span className="checkbox__box checkbox--20" data-checked={picked || undefined} aria-hidden><CheckIcon /></span>}
        <span className="notif__icon" data-type={n.type}><Icon /></span>
        <span className="notif__text">
          <span className="notif__title"><span className="t-14-semibold">{n.title}</span><span className="t-12-regular text-secondary">{ago(n.at)}</span></span>
          <span className="t-14-regular text-secondary">{n.body}{n.action && <> {n.action}</>}</span>
        </span>
      </button>
      {!picking && <span className="notif__actions">
        {n.cta && <Button size={32} variant="secondary" onClick={onCta}>{n.cta}</Button>}
        <button ref={dots} type="button" className="header__action" aria-label={`Options for ${n.title}`} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><MenuDotsVerticalIcon /></button>
        <MenuPopover open={menu} onClose={() => setMenu(false)} anchor={dots} label={`Options for ${n.title}`} end>
          <PopoverItem icon={CheckSquareIcon} label="Select" onClick={() => { setMenu(false); onSelect() }} />
          <PopoverItem icon={TrashBinMinimalisticIcon} label="Delete" danger onClick={() => { setMenu(false); onRemove() }} />
        </MenuPopover>
      </span>}
    </motion.li>
  )
}
