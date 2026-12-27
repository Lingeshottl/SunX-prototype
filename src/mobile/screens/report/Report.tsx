import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { CalendarIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../../components/Button'
import { SegmentedControl } from '../../components/Controls'
import { BottomSheet, Select, useToast } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { useSession } from '../../../app/session'
import { formatDate, rangeErrors } from '../../../lib/date'
import { FORMATS, PLANTS } from '../../../lib/reports'
import { ScheduleTab } from './ScheduleTab'
import '../onboarding/onboarding.css'
import './report.css'

const DURATIONS = [
  { value: '7', label: 'Last 7 Days' }, { value: '30', label: 'Last 30 Days' },
  { value: '90', label: 'Last 90 Days' }, { value: 'custom', label: 'Custom' },
]

// Report (Figma 1904:23805 / 23852): Generate Now emails one report; Schedule sets up repeating ones.
export function Report() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'now' | 'schedule'>(params.get('tab') === 'schedule' ? 'schedule' : 'now')
  const [plants, setPlants] = useState(() => PLANTS.map((p) => p.value))
  const [duration, setDuration] = useState('7')
  const [format, setFormat] = useState('pdf')
  const [range, setRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null })
  const [picking, setPicking] = useState<'start' | 'end' | null>(null)
  const [wheel, setWheel] = useState(() => new Date())
  const [footer, setFooter] = useState<HTMLDivElement | null>(null) // the Schedule tab puts its Add button here
  const u = s.user
  if (!u) return <Navigate to="/sign-in" replace />

  const custom = duration === 'custom'
  const errs = rangeErrors(range.start, range.end)
  const ready = !custom || (!!range.start && !!range.end && !errs.start && !errs.end)
  const pick = (which: 'start' | 'end') => { setWheel(range[which] ?? new Date()); setPicking(which) }

  const generate = () => {
    toast({ tone: 'info', message: `Your report is being prepared. We'll email it to ${u.email} once it's ready.` })
  }

  const dateField = (which: 'start' | 'end', label: string) => (
    <Input label={label} placeholder="Select a Date" readOnly value={range[which] ? formatDate(range[which]) : ''} error={errs[which]}
      trailing={<CalendarIcon />} aria-haspopup="dialog" onClick={() => pick(which)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(which) } }} />
  )

  return (
    <div className="screen">
      <Header center title="Report" onBack={() => nav(-1)} />
      <div className="screen__body report">
        <SegmentedControl label="Report Type" value={tab} onChange={setTab}
          options={[{ value: 'now', label: 'Generate Now' }, { value: 'schedule', label: 'Schedule' }]} />
        {tab === 'schedule' ? <ScheduleTab footer={footer} /> : <>
        <Select label="Select Plant" value={plants} onChange={setPlants} options={PLANTS} />
        <Select label="Select Duration" value={duration} onChange={setDuration} options={DURATIONS} />
        {custom && <div className="report__dates">{dateField('start', 'Start Date')}{dateField('end', 'End Date')}</div>}
        <Select label="Format" value={format} onChange={setFormat} options={[...FORMATS]} />
        <div className="report__action">
          <Button block disabled={!ready} onClick={generate}>Generate Report</Button>
          <p className="t-12-regular text-secondary">You'll receive your report at <span className="t-12-medium report__email">{u.email}</span></p>
        </div>
        </>}
      </div>
      {tab === 'schedule' && <div className="screen__footer" ref={setFooter} />}

      <BottomSheet open={!!picking} onClose={() => setPicking(null)} title="" label={picking === 'end' ? 'Choose End Date' : 'Choose Start Date'} className="sheet--picker"
        footer={<Button block onClick={() => { setRange((r) => ({ ...r, [picking!]: wheel })); setPicking(null) }}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
      </BottomSheet>
    </div>
  )
}
