import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  CalendarMarkIcon, CheckCircleIcon, ClipboardCheckIcon, CloseIcon, CloudCrossIcon, CupStarIcon,
  AddIcon, AltArrowDownIcon, CopyIcon, DangerTriangleIcon, HamburgerMenuIcon, MagnifierIcon, MenuDotsIcon,
  LetterIcon as LetterLineIcon, PhoneIcon, Widget4Icon, SortVerticalIcon, TrashBinMinimalisticIcon,
} from '@solar-icons/react/linear'
import { LetterIcon, MapPointIcon, PhoneCallingIcon, UserIcon } from '@solar-icons/react/bold'
import { Avatar, HeaderAction, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button, type IconType } from '../../components/Button'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import { OptionSheet } from '../settings/OptionSheet'
import { saveUser, useSession } from '../../app/session'
import { Chip, LineTabs, SegmentedControl } from '../../components/Controls'
import { haptic } from '../../lib/haptics'
import { na } from '../../lib/devices'
import { SI_ID, SI_PLANTS, searchPlants, sortPlants, type Insight, type SiPlant, type SortKey } from '../../lib/siPlants'
import { activeCustomers, isInvited, searchCustomers, stepsOf, type ActiveCustomer } from '../../lib/customers'
import { RequestBadge, RequestSheet } from './Requests'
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

/** Status as coloured text with its icon, no pill: the same treatment as the Devices list. */
const Status = ({ p }: { p: Pick<SiPlant, 'status'> }) => { const I = STATUS_ICON[p.status]; return <span className="si-status t-12-medium" data-tone={TONE[p.status]}><I aria-hidden />{p.status}</span> }

/** SI/CIP Dashboard: the plants the installer looks after (search, sort, filter) and the customers they belong to, invited or active. */
export function Dashboard() {
  const nav = useNavigate()
  const s = useSession()
  // In the address, so coming back from Add Plant or Edit Request shows the same list.
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'customers' ? 'customers' : 'plants', list = params.get('list') === 'invited' ? 'invited' : 'active'
  const show = (next: Record<string, string>) => { setQuery(''); setParams(next, { replace: true }) }
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('newest')
  const [status, setStatus] = useState<SiPlant['status'] | null>(null)
  const toast = useToast()
  const [sorting, setSorting] = useState(false)
  const [open, setOpen] = useState<SiPlant | null>(null)
  const [customer, setCustomer] = useState<ActiveCustomer | null>(null)
  const [request, setRequest] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<SiPlant | null>(null)
  const [gone, setGone] = useState<string[]>([]) // shortcut: deletes last until reload, no backend to persist them

  const mine = SI_PLANTS.filter((p) => !gone.includes(p.id))
  const shown = sortPlants(searchPlants(mine.filter((p) => !status || p.status === status), query), sort)
  const invited = s.siRequests.filter(isInvited), active = activeCustomers(mine, s.siRequests)
  const foundInvited = searchCustomers(invited, query), foundActive = searchCustomers(active, query)
  const photoOf = (phone: string) => s.users.find((u) => u.phone === phone)?.photo
  // SX-072: open the customer's plant as a monitoring-only view (the guest path, flagged as a partner).
  const view = (p: SiPlant) => {
    const u = s.user!, guestOf = [...(u.guestOf ?? []).filter((g) => !g.partner), { name: p.name, owner: p.customer, partner: true }]
    s.update(saveUser(s, { ...u, guestOf, current: `guest:${guestOf.length - 1}` }))
    nav('/home')
  }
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
        <HeaderAction filled icon={HamburgerMenuIcon} label="Menu" onClick={() => nav('/si/menu')} />
      </div>
      <LineTabs label="Dashboard" value={tab} onChange={(t) => show(t === 'customers' ? { tab: t } : {})}
        options={[{ value: 'plants', label: 'Plants' }, { value: 'customers', label: 'Customers' }]} />
      {tab === 'customers' ? <div className="screen__body si">
        <Input aria-label="Search Customers" type="search" placeholder="Search Customers" value={query} onChange={(e) => setQuery(e.target.value)} leadingIcon={MagnifierIcon} />
        <SegmentedControl label="Customers" value={list} onChange={(l) => show({ tab, list: l })}
          options={[{ value: 'active', label: `Active ${active.length}` }, { value: 'invited', label: `Invited ${invited.length}` }]} />
        {(list === 'invited' ? foundInvited : foundActive).length === 0
          ? <div className="si__empty">
              <p className="t-17-semibold">{query ? 'No Customers Match' : list === 'invited' ? 'No Invited Customers' : 'No Active Customers'}</p>
              {query ? <Button variant="secondary" onClick={() => setQuery('')}>Clear Search</Button>
                : <Button variant="secondary" onClick={() => nav('/si/customer')}>Add Customer</Button>}
            </div>
          : list === 'invited'
            ? foundInvited.map((r) => <PersonCard key={r.id} name={r.name} photo={photoOf(r.phone)} sub={phone(r.phone)} note={stepsOf(r)[r.at.length - 1]!} end={<RequestBadge r={r} />} onOpen={() => setRequest(r.id)} />)
            : foundActive.map((c) => <PersonCard key={c.phone} name={c.name} photo={photoOf(c.phone)} sub={phone(c.phone)} note={c.plants.length > 1 ? `${c.plants.length} Plants` : c.plants[0]?.name ?? c.request!.address ?? 'Plant Added'}
                end={c.request ? <RequestBadge r={c.request} /> : <Status p={{ status: worst(c.plants) }} />} onOpen={() => (c.request ? setRequest(c.request.id) : setCustomer(c))} />)}
      </div> : <div className="screen__body si">
        <div className="si__search">
          <Input aria-label="Search Plants" type="search" placeholder="Search Plants" value={query} onChange={(e) => setQuery(e.target.value)} leadingIcon={MagnifierIcon} />
          <HeaderAction icon={SortVerticalIcon} label="Sort" onClick={() => setSorting(true)} />
        </div>

        <div className="si__fleet" role="group" aria-label="Filter by status">
          <Chip selected={!status} onClick={() => setStatus(null)}>All {mine.length}</Chip>
          {(['Normal', 'Fault', 'Offline'] as const).map((k) => (
            <Chip key={k} selected={status === k} onClick={() => setStatus(status === k ? null : k)}>{k === 'Normal' ? 'Online' : k} {mine.filter((p) => p.status === k).length}</Chip>
          ))}
        </div>
        {shown.length === 0
          ? <div className="si__empty">
              <p className="t-17-semibold">No Plants Match</p>
              <Button variant="secondary" onClick={() => { setQuery(''); setStatus(null) }}>Clear Filters</Button>
            </div>
          : shown.map((p) => <PlantCard key={p.id} p={p} onOpen={() => setOpen(p)} />)}
      </div>}

      <div className="si-fab"><button type="button" className="si-fab__btn" aria-label="Add Customer" onClick={() => { haptic('tap'); nav('/si/customer') }}><AddIcon /></button></div>

      <OptionSheet plain open={sorting} onClose={() => setSorting(false)} title="Sort By" options={SORTS} value={sort} onPick={(v) => { setSort(v); setSorting(false) }} />

      <BottomSheet open={open !== null} onClose={() => setOpen(null)} label={open?.name ?? 'Plant'} className="si-plant"
        footer={open && <>
          <Button variant="secondary" leadingIcon={PhoneIcon} onClick={() => { window.location.href = `tel:+91${open.phone}` }}>Call</Button>
          <Button onClick={() => { view(open); setOpen(null) }}>View Plant</Button>
        </>}>
        {open && <PlantInfo p={open} onClose={() => setOpen(null)} onDelete={() => { setDeleting(open); setOpen(null) }} />}
      </BottomSheet>

      <RequestSheet id={request} onClose={() => setRequest(null)} />
      <BottomSheet open={customer !== null} onClose={() => setCustomer(null)} title="Customer Details"
        footer={customer && <>
          <Button variant="secondary" leadingIcon={LetterLineIcon} onClick={() => { window.location.href = `mailto:${customer.email}` }}>Email</Button>
          <Button leadingIcon={PhoneIcon} onClick={() => { window.location.href = `tel:+91${customer.phone}` }}>Call</Button>
        </>}>
        {customer && <CustomerInfo c={customer} photo={photoOf(customer.phone)} onPlant={(p) => { setCustomer(null); setOpen(p) }} />}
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

/** The status that needs the installer most, across a customer's plants. */
const worst = (plants: SiPlant[]) => (['Fault', 'Offline'] as const).find((x) => plants.some((p) => p.status === x)) ?? 'Normal'

/** A customer, invited or active: who they are, how to reach them, then where they are in setup or which plant is theirs. */
function PersonCard({ name, photo, sub, note, end, onOpen }: { name: string; photo?: string; sub: string; note: string; end: ReactNode; onOpen: () => void }) {
  return (
    <button type="button" className="si-item" onClick={() => { haptic('tap'); onOpen() }}>
      <span className="si-card si-person">
        <span aria-hidden><Avatar name={name} size={48} src={photo} /></span>
        <span className="si-card__id">
          <span className="si-card__name t-17-semibold">{name}</span>
          <span className="t-12-regular text-secondary">{sub}</span>
          <span className="si-card__name t-12-regular text-secondary">{note}</span>
        </span>
        {end}
      </span>
    </button>
  )
}

function CustomerInfo({ c, photo, onPlant }: { c: ActiveCustomer; photo?: string; onPlant: (p: SiPlant) => void }) {
  const since = new Date(Math.min(...c.plants.map((p) => p.created.getTime())))
  return (
    <div className="si-steps">
      <div className="si-card__top si-person">
        <Avatar name={c.name} src={photo} />
        <span className="si-card__id">
          <h3 className="si-customer__name t-19-semibold">{c.name}</h3>
          <span className="t-12-regular text-secondary">Customer Since {DATE.format(since)}</span>
        </span>
      </div>
      <span className="si-plant__who t-14-medium">
        <span className="si-plant__row"><PhoneCallingIcon className="si-plant__ico" aria-hidden />{phone(c.phone)}</span>
        <span className="si-plant__row"><LetterIcon className="si-plant__ico" aria-hidden />{c.email}</span>
      </span>
      <MenuList title={c.plants.length > 1 ? 'Plants' : 'Plant'}>
        {c.plants.map((p) => <MenuItem key={p.id} label={p.name} subtext={p.address} badge={<Status p={p} />} onClick={() => onPlant(p)} />)}
      </MenuList>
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
  const nav = useNavigate()
  const [more, setMore] = useState(false)
  const [devices, setDevices] = useState(false)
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
            {item(Widget4Icon, 'Panel Layout', () => nav('/si/layout'))}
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

        {/* Devices sit behind a divider that doubles as the accordion header. */}
        <div className="si-plant__acc">
          <button type="button" className="si-plant__acc-head t-14-semibold" aria-expanded={devices} aria-controls="si-plant-devices" onClick={() => { haptic('tap'); setDevices(!devices) }}>
            <AltArrowDownIcon className="select__chevron" data-open={devices || undefined} aria-hidden />Device Information
          </button>
          <AnimatePresence initial={false}>
            {devices && <motion.div id="si-plant-devices" className="si-plant__acc-body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
              <span className="si-plant__devices" aria-label="Devices">
                {([['Inverter', [p.inverterModel]], ['Battery', p.batteryModels.length ? p.batteryModels : ['No Battery']]] as const).map(([label, models]) => (
                  <span key={label} className="si-plant__kv">
                    <span className="t-12-regular text-secondary">{label}</span>
                    <ModelList items={models} />
                  </span>
                ))}
              </span>
            </motion.div>}
          </AnimatePresence>
        </div>

        {p.insight && <span className="si-nudge si-nudge--flat t-12-medium" data-kind={p.insight.kind}>
          {(() => { const I = INSIGHT_ICON[p.insight.kind]; return <I aria-hidden /> })()}{p.insight.text}</span>}
      </div>
    </>
  )
}
