import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { CalendarIcon } from '@solar-icons/react/linear'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { BottomSheet, Dialog, Select, useToast } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { useSession } from '../../app/session'
import { formatDate, rangeErrors } from '../../lib/date'
import '../onboarding/onboarding.css'
import './report.css'

const DURATIONS = [
  { value: '7', label: 'Last 7 Days' }, { value: '30', label: 'Last 30 Days' },
  { value: '90', label: 'Last 90 Days' }, { value: 'custom', label: 'Custom' },
]
// shortcut: plants have no names yet, so these are demo plants; list the user's own plants once plants are named.
const PLANTS = [{ value: 'arjun', label: 'Arjun Home' }, { value: 'farm', label: 'Farm House' }]
const FORMATS = [{ value: 'pdf', label: 'PDF' }, { value: 'csv', label: 'CSV' }, { value: 'xls', label: 'XLS' }]

// Report (Figma 1904:23805 / 23852): generating needs a verified email, since the report is emailed.
export function Report() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [plants, setPlants] = useState(() => PLANTS.map((p) => p.value))
  const [duration, setDuration] = useState('7')
  const [format, setFormat] = useState('pdf')
  const [range, setRange] = useState<{ start: Date | null; end: Date | null }>({ start: null, end: null })
  const [picking, setPicking] = useState<'start' | 'end' | null>(null)
  const [wheel, setWheel] = useState(() => new Date())
  const [gate, setGate] = useState(false)
  const u = s.user
  if (!u) return <Navigate to="/sign-in" replace />

  const custom = duration === 'custom'
  const errs = rangeErrors(range.start, range.end)
  const ready = !custom || (!!range.start && !!range.end && !errs.start && !errs.end)
  const pick = (which: 'start' | 'end') => { setWheel(range[which] ?? new Date()); setPicking(which) }

  const generate = () => {
    if (!u.emailVerified) return setGate(true)
    toast({ tone: 'info', message: `Your report is being prepared. We'll email it to ${u.email} once it's ready.` })
  }
  const verifyEmail = () => { s.update({ change: { to: { kind: 'email', value: u.email }, steps: 1 } }); setGate(false); nav('/account/verify') }

  const dateField = (which: 'start' | 'end', label: string) => (
    <Input label={label} placeholder="Select a date" readOnly value={range[which] ? formatDate(range[which]) : ''} error={errs[which]}
      trailing={<CalendarIcon />} aria-haspopup="dialog" onClick={() => pick(which)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(which) } }} />
  )

  return (
    <div className="screen">
      <Header center title="Report" onBack={() => nav(-1)} />
      <div className="screen__body report">
        <Select label="Select Plant" value={plants} onChange={setPlants} options={PLANTS} />
        <Select label="Select Duration" value={duration} onChange={setDuration} options={DURATIONS} />
        {custom && <div className="report__dates">{dateField('start', 'Start Date')}{dateField('end', 'End Date')}</div>}
        <Select label="Format" value={format} onChange={setFormat} options={FORMATS} />
        <div className="report__action">
          <Button block disabled={!ready} onClick={generate}>Generate Report</Button>
          <p className="t-12-regular text-secondary">You'll receive your report at <span className="t-12-medium report__email">{u.email}</span></p>
        </div>
      </div>

      <BottomSheet open={!!picking} onClose={() => setPicking(null)} title="" label={picking === 'end' ? 'Choose end date' : 'Choose start date'} className="sheet--picker"
        footer={<Button block onClick={() => { setRange((r) => ({ ...r, [picking!]: wheel })); setPicking(null) }}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
      </BottomSheet>

      <Dialog open={gate} onClose={() => setGate(false)} title="Email Not Verified"
        actions={<><Button block size={40} onClick={verifyEmail}>Yes, Send Email</Button>
          <Button block size={40} variant="tertiary" onClick={() => setGate(false)}>No, Cancel</Button></>}>
        Your email address has not been verified yet. Would you like to verify it now?
      </Dialog>
    </div>
  )
}
