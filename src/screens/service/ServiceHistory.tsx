import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Badge, Header } from '../../components/Display'
import { Button } from '../../components/Button'
import { Select } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { VISITS, visitsFor, type VisitType } from '../../lib/service'
import '../onboarding/onboarding.css'
import '../notifications/notifications.css' // edge-to-edge card
import './service.css'

const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const TYPES: [VisitType, string][] = [['Cleaning', 'Cleaning'], ['Service', 'Service'], ['Request', 'Requests']]

/** Service History (Help Centre): past and booked cleaning and service visits at the user's own sites, from Luminous's records, plus requests sent from Report an Issue. Read-only. */
export function ServiceHistory() {
  const nav = useNavigate()
  const s = useSession()
  const [plant, setPlant] = useState('all')
  const [type, setType] = useState('all')
  if (!s.user) return <Navigate to="/sign-in" replace />
  const plants = (s.user.plants ?? []).map((p, i) => p.name ?? `Plant ${i + 1}`)
  const visits = visitsFor(plant === 'all' ? null : Number(plant), type === 'all' ? null : (type as VisitType), [...VISITS, ...(s.user.requests ?? [])])
    .filter((v) => v.plant < plants.length) // only sites this account owns

  return (
    <div className="screen">
      <Header center title="Service History" onBack={() => nav(-1)} />
      <div className="screen__body notif svc">
        <div className="svc__filters" role="group" aria-label="Filters">
          {plants.length > 1 && <Select value={plant} onChange={setPlant}
            options={[{ value: 'all', label: 'All Plants' }, ...plants.map((name, i) => ({ value: String(i), label: name }))]} />}
          <Select value={type} onChange={setType} options={[{ value: 'all', label: 'All Visits' }, ...TYPES.map(([value, label]) => ({ value, label }))]} />
        </div>

        {visits.length === 0
          ? <p className="svc__empty t-14-regular text-secondary">{plants.length ? 'No Visits Match These Filters' : 'Add a Plant to See Its Service Visits'}</p>
          : <ul className="notif__card">
            {visits.map((v) => (
              <li key={v.id} className="notif__row svc__row">
                <span className="notif__text">
                  <Badge tone={v.status === 'Pending' ? 'warning' : 'success'} showIcon={false}>{v.status}</Badge>
                  <span className="svc__head"><span className="t-17-medium">{v.title}</span><time className="t-12-regular text-secondary" dateTime={v.at.toISOString().slice(0, 10)}>{DAY.format(v.at)}</time></span>
                  <span className="t-12-medium text-secondary">{[plants[v.plant], v.type, v.ref].filter(Boolean).join(' · ')}</span>
                  <span className={`t-14-regular text-secondary${v.ref ? ' svc__clamp' : ''}`}>{v.notes}</span>
                </span>
              </li>
            ))}
          </ul>}
      </div>
      <div className="screen__footer"><Button block onClick={() => nav('/report-issue')}>Report an Issue</Button></div>
    </div>
  )
}
