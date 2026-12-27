import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  CalendarMarkIcon, CheckCircleIcon, ClipboardCheckIcon, CloseIcon, CloudCrossIcon, CupStarIcon,
  AltArrowDownIcon, ArrowDownIcon, ArrowUpIcon, CopyIcon, DangerTriangleIcon, MagnifierIcon, MenuDotsIcon,
  LetterIcon as LetterLineIcon, PhoneIcon, SortVerticalIcon, TrashBinMinimalisticIcon,
} from '@solar-icons/react/linear'
import { LetterIcon, MapPointIcon, PhoneCallingIcon, UserIcon } from '@solar-icons/react/bold'
import { Avatar, Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button, type IconType } from '../../components/Button'
import { Dialog, MenuPopover, Modal, PopoverItem, Select, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { Chip } from '../../components/Controls'
import { haptic } from '../../lib/haptics'
import { useNow } from '../../lib/useNow'
import { na } from '../../lib/devices'
import { SI_ID, SI_PLANTS, searchPlants, sortPlants, type Insight, type SiPlant, type SortKey } from '../../lib/siPlants'
import { activeCustomers, expiresIn, isInvited, isWaiting, searchCustomers, type ActiveCustomer } from '../../lib/customers'
import { InviteActions } from './Requests'
import photo from '../../assets/rooftop-solar.png'
import '../onboarding/onboarding.css'
import './si.css'

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'Newest First' }, { value: 'name', label: 'Name A–Z' }, { value: 'capacity', label: 'Capacity' },
  { value: 'power', label: 'Power Now' }, { value: 'today', label: "Today's Generation" },
]
const TONE = { Normal: 'success', Fault: 'error', Offline: 'neutral' } as const
const STATUS_ICON = { Normal: CheckCircleIcon, Fault: DangerTriangleIcon, Offline: CloudCrossIcon }
const INSIGHT_ICON: Record<Insight['kind'], IconType> = { service: CalendarMarkIcon, amc: ClipboardCheckIcon, goal: CupStarIcon }
const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const phone = (n: string) => `+91 ${n.slice(0, 5)} ${n.slice(5)}`

/** Status as coloured text with its icon, no pill: the same treatment as the Devices list. */
const Status = ({ p }: { p: Pick<SiPlant, 'status'> }) => { const I = STATUS_ICON[p.status]; return <span className="si-status t-12-medium" data-tone={TONE[p.status]}><I aria-hidden />{p.status}</span> }

/** SI/CIP Dashboard: the plants the installer looks after (search, sort, filter) the customers they belong to, and invites still to set up. */
export function Dashboard() {
  const nav = useNavigate()
  const s = useSession()
  const now = useNow() // invites leave the list when they expire
  // In the address, so coming back from Add Plant shows the same list.
  const [params] = useSearchParams()
  const tab = (['customers', 'invites'] as const).find((t) => t === params.get('tab')) ?? 'plants'
  useEffect(() => setQuery(''), [tab]) // the tabs are links in the top navigation
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('newest')
  const [status, setStatus] = useState<SiPlant['status'] | null>(null)
  const toast = useToast()
  const [open, setOpen] = useState<SiPlant | null>(null)
  const [customer, setCustomer] = useState<ActiveCustomer | null>(null)
  const [deleting, setDeleting] = useState<SiPlant | null>(null)
  const [gone, setGone] = useState<string[]>([]) // shortcut: deletes last until reload, no backend to persist them

  const mine = SI_PLANTS.filter((p) => !gone.includes(p.id))
  const shown = sortPlants(searchPlants(mine.filter((p) => !status || p.status === status), query), sort)
  const invited = s.siRequests.filter((r) => isInvited(r, now)), active = activeCustomers(mine, s.siRequests)
  const foundInvited = searchCustomers(invited, query), foundActive = searchCustomers(active, query)
  const photoOf = (phone: string) => s.users.find((u) => u.phone === phone)?.photo
  // SX-072: open the customer's plant as a monitoring-only view (the guest path, flagged as a partner).
  const view = (p: SiPlant) => {
    const u = s.user!, guestOf = [...(u.guestOf ?? []).filter((g) => !g.partner), { name: p.name, owner: p.customer, partner: true }]
    s.update(saveUser(s, { ...u, guestOf, current: `guest:${guestOf.length - 1}` }))
    nav('/home')
  }
  // Each heading sorts one way: names A–Z, everything else highest or newest first.
  const th = (key: SortKey, label: string, num?: boolean, className?: string) => (
    <th className={className} data-num={num || undefined} aria-sort={sort === key ? (key === 'name' ? 'ascending' : 'descending') : undefined}>
      <button type="button" className="table__sort" onClick={() => setSort(key)}>{label}{sort === key ? (key === 'name' ? <ArrowUpIcon aria-hidden /> : <ArrowDownIcon aria-hidden />) : <SortVerticalIcon aria-hidden />}</button>
    </th>
  )
  const copyId = () => { navigator.clipboard?.writeText(SI_ID); toast({ tone: 'success', message: 'ID Copied' }) }

  return (
    <div className="screen screen--wide">
      <Header title={{ plants: 'Plants', customers: 'Customers', invites: 'Invites' }[tab]}
        sub={<>Welcome, {s.user?.firstName ?? 'Ravi'} · <button type="button" className="si__id" onClick={() => { haptic('tap'); copyId() }} aria-label={`ID ${SI_ID}, copy`} title="Copy ID">ID: {SI_ID}<CopyIcon aria-hidden /></button></>} />
      {tab !== 'plants' ? <div className="screen__body si">
        <div className="toolbar">
          <Input aria-label={tab === 'invites' ? 'Search Invites' : 'Search Customers'} type="search" placeholder={tab === 'invites' ? 'Search Invites' : 'Search Customers'} value={query} onChange={(e) => setQuery(e.target.value)} leadingIcon={MagnifierIcon} />
        </div>
        <div className="table-wrap">
        {(tab === 'invites' ? foundInvited : foundActive).length === 0
          ? <div className="empty">
              <p className="t-17-semibold">{query ? (tab === 'invites' ? 'No Invites Match' : 'No Customers Match') : tab === 'invites' ? 'No Invites' : 'No Customers'}</p>
              {!query && <p className="t-14-regular text-secondary">Share your ID with a customer so they can invite you to add their plant.</p>}
              {query ? <Button variant="secondary" onClick={() => setQuery('')}>Clear Search</Button>
                : <Button variant="secondary" leadingIcon={CopyIcon} onClick={copyId}>Copy ID</Button>}
            </div>
          : <table className="table">
              <thead><tr><th>Customer</th><th>Mobile Number</th>{tab === 'invites' ? <><th>Status</th><th data-num><span className="visually-hidden">Actions</span></th></> : <><th className="table__low">Email Address</th><th>Plant</th><th>Status</th></>}</tr></thead>
              <tbody>
                {tab === 'invites'
                  ? foundInvited.map((r) => (
                    <tr key={r.id}>
                      <td><span className="table__main"><span aria-hidden><Avatar name={r.name} size={32} src={photoOf(r.phone)} /></span><span className="t-14-semibold">{r.name}</span></span></td>
                      <td data-label="Mobile Number" className="si__nowrap">{phone(r.phone)}</td>
                      <td data-label="Status" className="si__nowrap text-secondary">{isWaiting(r, now) ? `Expires in ${expiresIn(r, now)}` : 'Accepted'}</td>
                      <td><InviteActions r={r} /></td>
                    </tr>))
                  : foundActive.map((c) => <PersonRow key={c.phone} name={c.name} photo={photoOf(c.phone)} mobile={c.phone} email={c.email} note={c.plants.length > 1 ? `${c.plants.length} Plants` : c.plants[0]?.name ?? c.request!.address ?? 'Plant Added'}
                      end={c.request ? <Badge tone="info" showIcon={false}>In Progress</Badge> : <Status p={{ status: worst(c.plants) }} />} selected={customer?.phone === c.phone} onOpen={() => setCustomer(c)} />)}
              </tbody>
            </table>}
        </div>
      </div> : <div className="screen__body si">
        <div className="toolbar">
          <Input aria-label="Search Plants" type="search" placeholder="Search Plants" value={query} onChange={(e) => setQuery(e.target.value)} leadingIcon={MagnifierIcon} />
          <div className="si__fleet" role="group" aria-label="Filter by status">
            <Chip selected={!status} onClick={() => setStatus(null)}>All {mine.length}</Chip>
            {(['Normal', 'Fault', 'Offline'] as const).map((k) => (
              <Chip key={k} selected={status === k} onClick={() => setStatus(status === k ? null : k)}>{k === 'Normal' ? 'Online' : k} {mine.filter((p) => p.status === k).length}</Chip>
            ))}
          </div>
          {/* The table's headings sort it too; on a phone there are no headings. */}
          <div className="si__sort toolbar__end"><Select ariaLabel="Sort By" value={sort} onChange={setSort} options={SORTS} /></div>
        </div>
        <div className="table-wrap">
        {shown.length === 0
          ? <div className="empty">
              <p className="t-17-semibold">No Plants Match</p>
              <Button variant="secondary" onClick={() => { setQuery(''); setStatus(null) }}>Clear Filters</Button>
            </div>
          : <table className="table si-table">
              <thead><tr>
                {th('name', 'Plant')}<th>Status</th>{th('capacity', 'Capacity', true)}{th('power', 'Power Now', true)}{th('today', "Today's Generation", true)}{th('newest', 'Created', false, 'table__low')}
              </tr></thead>
              <tbody>{shown.map((p) => <PlantRow key={p.id} p={p} selected={open?.id === p.id} onOpen={() => setOpen(p)} />)}</tbody>
            </table>}
        </div>
      </div>}

      <Modal open={open !== null} onClose={() => setOpen(null)} label={open?.name ?? 'Plant'} className="modal--side si-plant"
        footer={open && <>
          <Button variant="secondary" leadingIcon={PhoneIcon} onClick={() => { window.location.href = `tel:+91${open.phone}` }}>Call</Button>
          <Button onClick={() => { view(open); setOpen(null) }}>View Plant</Button>
        </>}>
        {open && <PlantInfo p={open} onClose={() => setOpen(null)} onDelete={() => { setDeleting(open); setOpen(null) }} />}
      </Modal>

      <Modal open={customer !== null} onClose={() => setCustomer(null)} title="Customer Details" className="modal--side"
        footer={customer && <>
          <Button variant="secondary" leadingIcon={LetterLineIcon} onClick={() => { window.location.href = `mailto:${customer.email}` }}>Email</Button>
          <Button leadingIcon={PhoneIcon} onClick={() => { window.location.href = `tel:+91${customer.phone}` }}>Call</Button>
        </>}>
        {customer && <CustomerInfo c={customer} photo={photoOf(customer.phone)} onPlant={(p) => { setCustomer(null); setOpen(p) }} />}
      </Modal>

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

/** A customer: who they are, how to reach them, and which plant is theirs. */
function PersonRow({ name, photo, mobile, email, note, end, selected, onOpen }: { name: string; photo?: string; mobile: string; email: string; note: string; end: ReactNode; selected: boolean; onOpen: () => void }) {
  return (
    <tr data-link data-selected={selected || undefined} onClick={onOpen}>
      <td><button type="button" className="table__main" onClick={(e) => { e.stopPropagation(); onOpen() }}><span aria-hidden><Avatar name={name} size={32} src={photo} /></span><span className="t-14-semibold">{name}</span></button></td>
      <td data-label="Mobile Number" className="si__nowrap">{phone(mobile)}</td>
      <td data-label="Email Address" className="table__low">{email}</td>
      <td data-label="Plant">{note}</td>
      <td data-label="Status">{end}</td>
    </tr>
  )
}

function CustomerInfo({ c, photo, onPlant }: { c: ActiveCustomer; photo?: string; onPlant: (p: SiPlant) => void }) {
  const since = new Date(c.request ? c.request.at[2]! : Math.min(...c.plants.map((p) => p.created.getTime())))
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
        {c.request?.address && <span className="si-plant__row"><MapPointIcon className="si-plant__ico" aria-hidden />{c.request.address}</span>}
      </span>
      {c.plants.length > 0 && <MenuList title={c.plants.length > 1 ? 'Plants' : 'Plant'}>
        {c.plants.map((p) => <MenuItem key={p.id} label={p.name} subtext={p.address} badge={<Status p={p} />} onClick={() => onPlant(p)} />)}
      </MenuList>}
    </div>
  )
}

function PlantRow({ p, selected, onOpen }: { p: SiPlant; selected: boolean; onOpen: () => void }) {
  const Nudge = p.insight && INSIGHT_ICON[p.insight.kind]
  return (
    <tr data-link data-selected={selected || undefined} onClick={onOpen}>
      <td>
        <button type="button" className="table__main" onClick={(e) => { e.stopPropagation(); onOpen() }}>
          <img className="si-table__photo" src={photo} alt="" />
          <span><span className="si-table__name t-14-semibold">{p.name}{p.shared && <span className="si-card__shared t-10-semibold">Shared</span>}</span>
            <span className="t-12-regular text-secondary">{p.customer}</span></span>
        </button>
        {/* One heads-up, only when there is one. */}
        {p.insight && Nudge && <span className="si-nudge t-12-medium" data-kind={p.insight.kind}><Nudge aria-hidden />{p.insight.text}</span>}
      </td>
      <td data-label="Status"><Status p={p} /></td>
      <td data-label="Capacity" data-num><span className="si-table__sizes">Panels {p.capacityKwp} kWp<span className="t-12-regular text-secondary">Inverter {p.inverterKw} kW{p.batteryKwh !== null && ` · Battery ${p.batteryKwh} kWh`}</span></span></td>
      <td data-label="Power Now" data-num className="si__nowrap">{na(p.powerKw, 'kW')}</td>
      <td data-label="Today's Generation" data-num className="si__nowrap">{na(p.todayKwh, 'kWh')}</td>
      <td data-label="Created" className="si__nowrap table__low">{DATE.format(p.created)}</td>
    </tr>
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

/** Laid out like a stay's detail page: photo, big name, a map, then who and where as icon rows. */
function PlantInfo({ p, onClose, onDelete }: { p: SiPlant; onClose: () => void; onDelete: () => void }) {
  const [more, setMore] = useState(false)
  const [devices, setDevices] = useState(false)
  const dots = useRef<HTMLButtonElement>(null)
  const maps = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`
  return (
    <>
      <span className="si-plant__hero">
        <img src={photo} alt="" />
        <div className="si-plant__tools">
          <button ref={dots} type="button" className="si-plant__round" aria-label="More" aria-haspopup="menu" aria-expanded={more} onClick={() => setMore(!more)}><MenuDotsIcon /></button>
          <button type="button" className="si-plant__round" aria-label="Close" onClick={onClose}><CloseIcon /></button>
          <MenuPopover open={more} onClose={() => setMore(false)} anchor={dots} label="More" end>
            <PopoverItem icon={TrashBinMinimalisticIcon} label="Delete Plant" danger onClick={() => { setMore(false); onDelete() }} />
          </MenuPopover>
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

        {/* The map opens directions; the embed itself takes no input, so the panel still scrolls over it. */}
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
