import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AltArrowRightIcon } from '@solar-icons/react/linear'
import { Badge, Header } from '../../components/Display'
import { BottomSheet, FilterChip } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { VISITS, visitsFor, type Visit, type VisitType } from '../../../lib/service'
import '../onboarding/onboarding.css'
import './service.css'

const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const TYPES: [VisitType, string][] = [['Cleaning', 'Cleaning'], ['Service', 'Service'], ['Request', 'Requests']]
/** What the record's one date means. */
const dateLabel = (v: Visit) => (v.status === 'Completed' ? 'Completed On' : v.type === 'Request' ? 'Opened On' : 'Booked For')
const Status = ({ v }: { v: Visit }) => <Badge tone={v.status === 'Pending' ? 'warning' : 'success'} showIcon={false}>{v.status}</Badge>

/** Track Service Request (Help & Support): booked and past cleaning and service visits at the user's own sites, from Luminous's records, plus tickets
 *  sent from Raise Service Ticket. Read-only: a card opens its full details. */
export function ServiceHistory() {
  const nav = useNavigate()
  const s = useSession()
  const [plant, setPlant] = useState('all')
  const [type, setType] = useState('all')
  const [open, setOpen] = useState<Visit | null>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  const plants = (s.user.plants ?? []).map((p, i) => p.name ?? `Plant ${i + 1}`)
  const visits = visitsFor(plant === 'all' ? null : Number(plant), type === 'all' ? null : (type as VisitType), [...VISITS, ...(s.user.requests ?? [])])
    .filter((v) => v.plant < plants.length) // only sites this account owns
  const active = visits.filter((v) => v.status === 'Pending'), past = visits.filter((v) => v.status === 'Completed')
  const show = (v: Visit) => { haptic('tap'); setOpen(v) }

  return (
    <div className="screen">
      <Header center title="Track Service Request" onBack={() => nav(-1)} />
      <div className="screen__body svc">
        <div className="svc__filters" role="group" aria-label="Filters">
          {plants.length > 1 && <FilterChip title="Plant" value={plant} onChange={setPlant}
            options={[{ value: 'all', label: 'All Plants' }, ...plants.map((name, i) => ({ value: String(i), label: name }))]} />}
          <FilterChip title="Visit Type" value={type} onChange={setType} options={[{ value: 'all', label: 'All Visits' }, ...TYPES.map(([value, label]) => ({ value, label }))]} />
        </div>

        {visits.length === 0 && <p className="svc__empty t-14-regular text-secondary">{plants.length ? 'No Visits Match These Filters' : 'Add a Plant to See Its Service Visits'}</p>}
        {active.length > 0 && <section className="svc__group">
          <h2 className="t-17-semibold">Active Requests</h2>
          {active.map((v) => (
            <button key={v.id} type="button" className="svc__card" onClick={() => show(v)}>
              <span className="t-14-regular text-secondary">{[plants[v.plant], v.type, v.ref].filter(Boolean).join(' · ')}</span>
              <span className="svc__rest">
                <span className="svc__line">
                  <span className="svc__text">
                    <span className="t-14-semibold">{v.title}</span>
                    <span className="t-14-regular text-secondary svc__clamp">{v.notes}</span>
                  </span>
                  <Status v={v} />
                </span>
              </span>
            </button>
          ))}
        </section>}
        {past.length > 0 && <section className="svc__group">
          <h2 className="t-17-semibold">Past Requests</h2>
          {past.map((v) => (
            <button key={v.id} type="button" className="svc__card" onClick={() => show(v)}>
              <span className="svc__line"><span className="t-14-semibold">{v.title}</span><AltArrowRightIcon className="menu-item__chevron" /></span>
              <span className="svc__rest t-14-regular text-secondary">
                {plants[v.plant] && <span><span className="t-14-medium">Plant:</span> {plants[v.plant]}</span>}
                <span><span className="t-14-medium">{dateLabel(v)}:</span> {DAY.format(v.at)}</span>
              </span>
            </button>
          ))}
        </section>}
      </div>

      <BottomSheet open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? ''}>
        {open && <>
          <dl className="svc__facts">
            <div><dt className="t-14-regular text-secondary">Status</dt><dd><Status v={open} /></dd></div>
            {([['Ticket Number', open.ref], ['Plant', plants[open.plant]], ['Type', open.type], [dateLabel(open), DAY.format(open.at)]] as const).map(([k, x]) => x &&
              <div key={k}><dt className="t-14-regular text-secondary">{k}</dt><dd className="t-14-medium">{x}</dd></div>)}
          </dl>
          <p className="t-14-regular text-secondary">{open.notes}</p>
        </>}
      </BottomSheet>
    </div>
  )
}
