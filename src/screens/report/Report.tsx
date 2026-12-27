import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { AddIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { DateInput } from '../../components/Field'
import { Button } from '../../components/Button'
import { LineTabs } from '../../components/Controls'
import { Select, useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { rangeErrors } from '../../lib/date'
import { FORMATS, PLANTS } from '../../lib/reports'
import { ScheduleTab } from './ScheduleTab'
import '../onboarding/onboarding.css'
import './report.css'

const DURATIONS = [
  { value: '7', label: 'Last 7 Days' }, { value: '30', label: 'Last 30 Days' },
  { value: '90', label: 'Last 90 Days' }, { value: 'custom', label: 'Custom' },
]

// Report (Figma 1904:23805 / 23852): Generate Now emails one report; Schedule sets up repeating ones.
export function Report() {
  const toast = useToast()
  const s = useSession()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'now' | 'schedule'>(params.get('tab') === 'schedule' ? 'schedule' : 'now')
  const [plants, setPlants] = useState(() => PLANTS.map((p) => p.value))
  const [duration, setDuration] = useState('7')
  const [format, setFormat] = useState('pdf')
  const [range, setRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null })
  const [adding, setAdding] = useState(false) // the Schedule tab's add dialog, opened from the page heading
  const u = s.user
  if (!u) return <Navigate to="/sign-in" replace />

  const custom = duration === 'custom'
  const errs = rangeErrors(range.start, range.end)
  const ready = !custom || (!!range.start && !!range.end && !errs.start && !errs.end)
  const generate = () => {
    toast({ tone: 'info', message: `Your report is being prepared. We'll email it to ${u.email} once it's ready.` })
  }

  const dateField = (which: 'start' | 'end', label: string) => (
    <DateInput label={label} value={range[which]} error={errs[which]} onChange={(d) => setRange((r) => ({ ...r, [which]: d }))} />
  )

  return (
    <div className="screen screen--wide">
      <Header title="Reports"
        end={tab === 'schedule' && <Button size={40} leadingIcon={AddIcon} onClick={() => setAdding(true)}>Schedule a Report</Button>} />
      <LineTabs label="Report Type" value={tab} onChange={setTab} options={[{ value: 'now', label: 'Generate Now' }, { value: 'schedule', label: 'Schedule' }]} />
      <div className="screen__body report">
        {tab === 'schedule' ? <ScheduleTab adding={adding} onAdded={() => setAdding(false)} /> : (
          <form className="panel report__form" onSubmit={(e) => { e.preventDefault(); if (ready) generate() }}>
            <Select label="Select Plant" value={plants} onChange={setPlants} options={PLANTS} />
            <Select label="Select Duration" value={duration} onChange={setDuration} options={DURATIONS} />
            {custom && <div className="form-row">{dateField('start', 'Start Date')}{dateField('end', 'End Date')}</div>}
            <Select label="Format" value={format} onChange={setFormat} options={[...FORMATS]} />
            <div className="report__action">
              <p className="t-12-regular text-secondary">You'll receive your report at <span className="t-12-medium report__email">{u.email}</span></p>
              <Button type="submit" disabled={!ready}>Generate Report</Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
