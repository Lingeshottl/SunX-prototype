import { useEffect, useRef, useState, type RefObject } from 'react'
import { useNavigate } from 'react-router'
import {
  AddCircleIcon, BellIcon, CalendarMarkIcon, CheckCircleIcon, ClipboardCheckIcon, CloseIcon, CloudCrossIcon, CupStarIcon,
  CopyIcon, DangerTriangleIcon, HamburgerMenuIcon, InfoCircleIcon, Logout2Icon, MagnifierIcon, MenuDotsIcon,
  PhoneIcon, QuestionCircleIcon, SortVerticalIcon, TrashBinMinimalisticIcon, UserCircleIcon,
} from '@solar-icons/react/linear'
import { LetterIcon, MapPointIcon, PhoneCallingIcon, UserIcon } from '@solar-icons/react/bold'
import { HeaderAction } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button, IconButton, type IconType } from '../../components/Button'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import { OptionSheet } from '../settings/OptionSheet'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { na } from '../../lib/devices'
import { SI_PLANTS, searchPlants, sortPlants, type Insight, type SiPlant, type SortKey } from '../../lib/siPlants'
import photo from '../../assets/rooftop-solar.png'
import '../onboarding/onboarding.css'
import './si.css'

const SORTS: { id: SortKey; label: string }[] = [
  { id: 'newest', label: 'Newest First' }, { id: 'name', label: 'Name A–Z' }, { id: 'capacity', label: 'Capacity' },
  { id: 'power', label: 'Power Now' }, { id: 'today', label: "Today's Generation" },
]
const TONE = { Normal: 'success', Fault: 'error', Offline: 'neutral' } as const
const STATUS_ICON = { Normal: CheckCircleIcon, Fault: DangerTriangleIcon, Offline: CloudCrossIcon }
const INSIGHT_ICON: Record<Insight['kind'], IconType> = { service: CalendarMarkIcon, amc: ClipboardCheckIcon, goal: CupStarIcon }
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const phone = (n: string) => `+91 ${n.slice(0, 5)} ${n.slice(5)}`
const SI_ID = 'SI-KA-20481' // demo: the installer's own System Integrator ID

/** Status as coloured text with its icon, no pill: the same treatment as the Devices list. */
const Status = ({ p }: { p: SiPlant }) => { const I = STATUS_ICON[p.status]; return <span className="si-status t-12-medium" data-tone={TONE[p.status]}><I aria-hidden />{p.status}</span> }

/** SI/CIP Dashboard: every customer plant the installer looks after, with search, sort and filter. */
export function Dashboard() {
  const nav = useNavigate()
  const s = useSession()
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('newest')
  const toast = useToast()
  const [sorting, setSorting] = useState(false)
  const [open, setOpen] = useState<SiPlant | null>(null)
  const [deleting, setDeleting] = useState<SiPlant | null>(null)
  const [gone, setGone] = useState<string[]>([]) // shortcut: deletes last until reload, no backend to persist them

  const shown = sortPlants(searchPlants(SI_PLANTS.filter((p) => !gone.includes(p.id)), query), sort)
  const copyId = () => { navigator.clipboard?.writeText(SI_ID); toast({ tone: 'success', message: 'ID Copied' }) }

  return (
    <div className="screen">
      <div className="si__head">
        <div className="si__hello">
          <h1 className="t-19-semibold">Welcome, {s.user?.firstName ?? 'Ravi'}</h1>
          <button type="button" className="si__id t-12-regular" onClick={() => { haptic('tap'); copyId() }} aria-label={`ID ${SI_ID}, copy`}>
            ID: <span className="t-12-semibold">{SI_ID}</span><CopyIcon aria-hidden />
          </button>
        </div>
        <IconButton variant="primary" size={32} icon={AddCircleIcon} label="Add Customer Plant" onClick={() => nav('/add/inverter')} />
        <MenuPopover />
      </div>
      <div className="screen__body si">
        <div className="si__search">
          <Input aria-label="Search Plants" type="search" placeholder="Search Plants" value={query} onChange={(e) => setQuery(e.target.value)} leadingIcon={MagnifierIcon} />
          <HeaderAction icon={SortVerticalIcon} label="Sort" onClick={() => setSorting(true)} />
        </div>

        {shown.length === 0
          ? <div className="si__empty">
              <p className="t-17-semibold">No Plants Match</p>
              <Button variant="secondary" onClick={() => setQuery('')}>Clear Search</Button>
            </div>
          : shown.map((p) => <PlantCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}
      </div>

      <OptionSheet open={sorting} onClose={() => setSorting(false)} title="Sort By" options={SORTS} value={sort} onPick={(v) => { setSort(v); setSorting(false) }} />

      <BottomSheet open={open !== null} onClose={() => setOpen(null)} label={open?.name ?? 'Plant'} className="si-plant"
        footer={open && <>
          <Button variant="secondary" leadingIcon={PhoneIcon} onClick={() => { window.location.href = `tel:+91${open.phone}` }}>Call</Button>
          <Button onClick={() => { setOpen(null); nav('/home') }}>View Plant</Button>
        </>}>
        {open && <PlantInfo p={open} onClose={() => setOpen(null)} onDelete={() => { setDeleting(open); setOpen(null) }} />}
      </BottomSheet>

      <Dialog open={deleting !== null} onClose={() => setDeleting(null)} title={`Delete ${deleting?.name ?? 'Plant'}?`}
        actions={<>
          <Button block size={40} variant="destructive-primary" onClick={() => { setGone([...gone, deleting!.id]); setDeleting(null); toast({ tone: 'success', message: 'Plant Deleted' }) }}>Delete Plant</Button>
          <Button block size={40} variant="tertiary" onClick={() => setDeleting(null)}>Cancel</Button>
        </>}>
        <p>This removes it from your list.</p>
      </Dialog>
    </div>
  )
}

/** The installer's own menu, dropped from the hamburger: profile and help only, none of the homeowner's settings. */
function MenuPopover() {
  const nav = useNavigate()
  const s = useSession()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(open, box, () => setOpen(false))
  const item = menuItem(() => setOpen(false))
  return (
    <div className="si-menu" ref={box}>
      <HeaderAction filled icon={HamburgerMenuIcon} label="Menu" onClick={() => setOpen(!open)} />
      {open && <ul className="si-menu__list" role="menu">
        {item(UserCircleIcon, 'Edit Profile', () => nav('/account'))}
        {item(BellIcon, 'Notifications', () => nav('/notifications/settings'))}
        {item(QuestionCircleIcon, 'Support & FAQ', () => nav('/faq'))}
        {item(InfoCircleIcon, 'About', () => nav('/about'))}
        <li className="si-menu__sep" role="separator" />
        {item(Logout2Icon, 'Sign Out', () => { s.update({ user: null }); nav('/sign-in', { replace: true }) }, true)}
      </ul>}
    </div>
  )
}

function PlantCard({ p, onOpen }: { p: SiPlant; onOpen: () => void }) {
  const sizes = [`Panels ${p.capacityKwp} kWp`, `Inverter ${p.inverterKw} kW`, p.batteryKwh !== null && `Battery ${p.batteryKwh} kWh`].filter(Boolean).join(' · ')
  const Nudge = p.insight && INSIGHT_ICON[p.insight.kind]
  return (
    <button type="button" className="si-item" onClick={() => { haptic('tap'); onOpen() }}>
      <span className="si-card">
        <span className="si-card__top">
          <img className="si-card__photo" src={photo} alt="" />
          <span className="si-card__id">
            <span className="si-card__name t-17-semibold">{p.name}</span>
            <span className="t-12-regular text-secondary">Created {DATE.format(p.created)}</span>
            <Status p={p} />
          </span>
          {p.shared && <span className="si-card__shared t-10-semibold">Shared</span>}
        </span>
        <span className="si-card__sizes t-12-regular text-secondary">{sizes}</span>
        <span className="si-card__stats">
          {([[na(p.powerKw, 'kW'), 'Power Now'], [na(p.todayKwh, 'kWh'), "Today's Generation"]] as const).map(([v, l]) => (
            <span key={l}><span className="t-17-semibold">{v}</span><span className="t-12-regular text-secondary">{l}</span></span>
          ))}
        </span>
      </span>
      {/* The nudge: a ledge peeking out under the card with one heads-up, only when there is one. */}
      {p.insight && Nudge && <span className="si-nudge t-12-medium" data-kind={p.insight.kind}><Nudge aria-hidden />{p.insight.text}</span>}
    </button>
  )
}

/** One model per line, at most two; anything past that becomes a third line, "+N more". */
function ModelList({ items }: { items: readonly string[] }) {
  const rest = items.length - 2
  return <span className="si-plant__models t-14-medium" title={items.join(', ')}>
    {items.slice(0, 2).map((m, i) => <span key={i}>{m}</span>)}
    {rest > 0 && <span className="text-secondary">+{rest} more</span>}
  </span>
}

/** Closes a dropdown on a tap outside it or Escape, the same dismissal as the house dropdown. */
function useDismiss(open: boolean, box: RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('pointerdown', onDown); window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open, box, close])
}

const menuItem = (close: () => void) => (I: IconType, label: string, onClick: () => void, danger?: boolean) => (
  <li><button type="button" className="si-menu__item t-14-medium" data-danger={danger || undefined} onClick={() => { haptic('tap'); close(); onClick() }}><I />{label}</button></li>
)

/** Laid out like a stay's detail page: photo, big name, a map, then who and where as icon rows. */
function PlantInfo({ p, onClose, onDelete }: { p: SiPlant; onClose: () => void; onDelete: () => void }) {
  const [more, setMore] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(more, box, () => setMore(false))
  const item = menuItem(() => setMore(false))
  const maps = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
  return (
    <>
      <span className="si-plant__hero">
        <img src={photo} alt="" />
        <div className="si-plant__tools si-menu" ref={box}>
          <button type="button" className="si-plant__round" aria-label="More" aria-expanded={more} onClick={() => setMore(!more)}><MenuDotsIcon /></button>
          <button type="button" className="si-plant__round" aria-label="Close" onClick={onClose}><CloseIcon /></button>
          {more && <ul className="si-menu__list" role="menu">
            {item(TrashBinMinimalisticIcon, 'Delete Plant', onDelete, true)}
          </ul>}
        </div>
      </span>
      <div className="si-plant__body">
        <span className="si-plant__title">
          <h2 className="si-plant__name">{p.name}</h2>
          <span className="t-12-regular text-secondary">Since {DATE.format(p.created)}</span>
          <span className="si-plant__meta">
            <Status p={p} />
            {p.shared && <span className="si-card__shared t-10-semibold">Shared</span>}
          </span>
        </span>

        {/* Tapping the map opens directions; the embed itself takes no touches so the sheet still scrolls and drags. */}
        <a className="si-plant__map" href={maps} target="_blank" rel="noreferrer" aria-label={`Map of ${p.address}, open directions`}>
          {/* shortcut: keyless Google embed of a demo address; needs network and stays light in dark mode, swap for the real maps SDK later */}
          <iframe title="" tabIndex={-1} loading="lazy" src={`https://www.google.com/maps?q=${p.lat},${p.lng}&z=15&output=embed`} />
        </a>

        <span className="si-plant__who t-14-medium">
          <span className="si-plant__row"><MapPointIcon className="si-plant__ico" aria-hidden />{p.address}</span>
          <span className="si-plant__row"><UserIcon className="si-plant__ico" aria-hidden />{p.customer}</span>
          <a className="si-plant__row" href={`tel:+91${p.phone}`}><PhoneCallingIcon className="si-plant__ico" aria-hidden />{phone(p.phone)}</a>
          <a className="si-plant__row" href={`mailto:${p.email}`}><LetterIcon className="si-plant__ico" aria-hidden />{p.email}</a>
        </span>

        {/* Devices: a small heading over its models, kept to one line. */}
        <span className="si-plant__devices" aria-label="Devices">
          {([['Inverter', [p.inverterModel]], ['Battery', p.batteryModels.length ? p.batteryModels : ['No Battery']]] as const).map(([label, models]) => (
            <span key={label} className="si-plant__kv">
              <span className="t-12-regular text-secondary">{label}</span>
              <ModelList items={models} />
            </span>
          ))}
        </span>

        {p.insight && <span className="si-nudge si-nudge--flat t-12-medium" data-kind={p.insight.kind}>
          {(() => { const I = INSIGHT_ICON[p.insight.kind]; return <I aria-hidden /> })()}{p.insight.text}</span>}
      </div>
    </>
  )
}
