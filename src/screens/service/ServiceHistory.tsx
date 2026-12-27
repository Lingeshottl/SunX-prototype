import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Badge, Header } from '../../components/Display'
import { Button } from '../../components/Button'
import { Select } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { VISITS, visitsFor, type VisitType } from '../../lib/service'
import '../onboarding/onboarding.css'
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
    <div className="screen screen--wide">
      <Header title="Service History"
        end={<Button size={40} onClick={() => nav('/report-issue')}>Report an Issue</Button>} />
      <div className="screen__body svc">
        <div className="toolbar" role="group" aria-label="Filters">
          {plants.length > 1 && <Select ariaLabel="Plant" value={plant} onChange={setPlant}
            options={[{ value: 'all', label: 'All Plants' }, ...plants.map((name, i) => ({ value: String(i), label: name }))]} />}
          <Select ariaLabel="Visit Type" value={type} onChange={setType} options={[{ value: 'all', label: 'All Visits' }, ...TYPES.map(([value, label]) => ({ value, label }))]} />
        </div>

        <div className="table-wrap">
          {visits.length === 0
            ? <p className="empty t-14-regular text-secondary">{plants.length ? 'No Visits Match These Filters' : 'Add a Plant to See Its Service Visits'}</p>
            : <table className="table">
              <thead><tr><th>Visit</th><th>Date</th><th>Plant</th><th>Type</th><th>Ticket Number</th><th>Status</th></tr></thead>
              <tbody>
                {visits.map((v) => (
                  <tr key={v.id}>
                    <td className="svc__visit"><span className="t-14-semibold">{v.title}</span><span className="t-14-regular text-secondary">{v.notes}</span></td>
                    <td data-label="Date" className="svc__nowrap"><time dateTime={v.at.toISOString().slice(0, 10)}>{DAY.format(v.at)}</time></td>
                    <td data-label="Plant">{plants[v.plant]}</td>
                    <td data-label="Type">{v.type}</td>
                    <td data-label="Ticket Number" className="svc__nowrap">{v.ref ?? '–'}</td>
                    <td data-label="Status"><Badge tone={v.status === 'Pending' ? 'warning' : 'success'} showIcon={false}>{v.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>}
        </div>
      </div>
    </div>
  )
}
