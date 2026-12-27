import { useEffect, useState } from 'react'
import { Button } from '../../components/Button'
import { Input } from '../../components/Field'
import { SegmentedControl, Toggle } from '../../components/Controls'
import { Modal, Dialog, Select, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { FORMATS, MONTH_DAYS, PLANTS, nextRun, type Frequency, type Schedule } from '../../lib/reports'
import calendar from '../../assets/calendar-3d.png'

const FREQS: { value: Frequency; label: string }[] = [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] // chips start on Monday
const DAYS = Array.from({ length: MONTH_DAYS }, (_, i) => i + 1)
const clock = (h: number, m: number) => `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
const ordinal = (n: number) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th')
const NEXT = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
const SPAN: Record<Frequency, string> = { daily: 'day', weekly: 'week', monthly: 'month' }
const BLANK: Omit<Schedule, 'id'> = { plants: PLANTS.map((p) => p.value), frequency: 'weekly', weekday: 1, monthDay: 1, hour: 8, minute: 0, format: 'pdf', active: true }

const FREQ_LABEL: Record<Frequency, string> = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' }
const plantsLabel = (x: Schedule) => x.plants.length === PLANTS.length ? 'All Plants' : x.plants.map((p) => PLANTS.find((o) => o.value === p)?.label).join(', ')
// Name: what and for which plants ("Monthly Report for All Plants"); the line under it says when.
const title = (x: Schedule) => `${FREQ_LABEL[x.frequency]} Report for ${plantsLabel(x)}`
const when = (x: Schedule) => x.frequency === 'daily' ? 'every day' : x.frequency === 'weekly' ? `every ${WEEKDAY_NAMES[x.weekday]}` : `on the ${ordinal(x.monthDay)} of every month`
const whenLabel = (x: Schedule) => x.frequency === 'daily' ? 'Every Day' : x.frequency === 'weekly' ? `Every ${WEEKDAY_NAMES[x.weekday]}` : `${ordinal(x.monthDay)} of Every Month`
// Same plants, timing and format; the unused day field (weekday for monthly, etc.) doesn't count.
const sameSchedule = (a: Schedule, b: Schedule) => a.frequency === b.frequency && a.hour === b.hour && a.minute === b.minute && a.format === b.format
  && [...a.plants].sort().join() === [...b.plants].sort().join()
  && (a.frequency !== 'weekly' || a.weekday === b.weekday) && (a.frequency !== 'monthly' || a.monthDay === b.monthDay)

/** Scheduled reports, grouped by how often they're sent. A row opens it for editing; its toggle pauses it. */
export function ScheduleTab({ adding, onAdded }: { adding: boolean; onAdded: () => void }) {
  const s = useSession()
  const toast = useToast()
  const u = s.user!
  const list = u.reportSchedules ?? []
  const [draft, setDraft] = useState<Schedule | null>(null) // open in the dialog; id 0 = new
  const [confirm, setConfirm] = useState(false)
  const [dupOf, setDupOf] = useState<Schedule | null>(null) // the existing schedule a save would duplicate
  const set = (patch: Partial<Schedule>) => setDraft((d) => d && { ...d, ...patch })
  const write = (next: Schedule[]) => s.update(saveUser(s, { ...u, reportSchedules: next }))

  const open = (x?: Schedule) => { haptic('tap'); setDraft(x ? { ...x } : { ...BLANK, id: 0 }) }
  useEffect(() => { if (adding) { open(); onAdded() } }, [adding]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = () => {
    if (!draft) return
    const dup = list.find((x) => x.id !== draft.id && sameSchedule(x, draft))
    if (dup) return setDupOf(dup)
    write(draft.id ? list.map((x) => (x.id === draft.id ? draft : x)) : [...list, { ...draft, id: Math.max(0, ...list.map((x) => x.id)) + 1 }])
    setDraft(null)
    toast({ tone: 'success', message: 'Schedule saved' })
  }
  const remove = () => {
    write(list.filter((x) => x.id !== draft!.id))
    setConfirm(false); setDraft(null)
    toast({ tone: 'success', message: 'Schedule deleted' })
  }
  const fmt = (x: Schedule) => FORMATS.find((f) => f.value === x.format)!.label

  return <>
    {list.length ? (
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Report</th><th>Sent</th><th>Time</th><th>Format</th><th>Next Report</th><th data-num>On</th></tr></thead>
          <tbody>
            {FREQS.flatMap((f) => list.filter((x) => x.frequency === f.value)).map((x) => (
              <tr key={x.id} data-link data-paused={!x.active || undefined} onClick={() => open(x)}>
                <td><button type="button" className="table__main t-14-semibold" onClick={(e) => { e.stopPropagation(); open(x) }}>{title(x)}</button></td>
                <td data-label="Sent">{whenLabel(x)}</td>
                <td data-label="Time">{clock(x.hour, x.minute)}</td>
                <td data-label="Format">{fmt(x)}</td>
                <td data-label="Next Report">{x.active ? NEXT.format(nextRun(x, new Date())) : 'Paused'}</td>
                <td data-label="On" data-num onClick={(e) => e.stopPropagation()}><Toggle hideLabel label={`Send ${title(x)}`} checked={x.active}
                  onChange={(v) => write(list.map((y) => (y.id === x.id ? { ...y, active: v } : y)))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <div className="report__empty">
        <img src={calendar} alt="" className="report__empty-img" />
        <p className="t-17-semibold">No Scheduled Reports</p>
        <p className="t-14-regular text-secondary">Get your energy report by email every day, week or month.</p>
      </div>
    )}

    <Modal open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? 'Edit Schedule' : 'New Schedule'}
      footer={<>
        {!!draft?.id && <Button className="modal__aside" variant="destructive-ghost" onClick={() => setConfirm(true)}>Delete</Button>}
        <Button variant="tertiary" onClick={() => setDraft(null)}>Cancel</Button>
        <Button onClick={save}>Save</Button>
      </>}>
      {draft && <div className="report">
        <Select label="Select Plant" value={draft.plants} onChange={(v: string[]) => set({ plants: v })} options={PLANTS} />
        <div className="sched__group">{/* when it's sent: related fields sit 4px closer than the sections */}
        <SegmentedControl label="Frequency" value={draft.frequency} onChange={(v) => set({ frequency: v })} options={FREQS} />
        {draft.frequency === 'weekly' && <div className="sched__field">
          <span className="field__label t-14-semibold">Send On</span>
          <div className="sched__days" role="radiogroup" aria-label="Day of Week">
            {WEEK_ORDER.map((i) => <button key={i} type="button" role="radio" aria-checked={draft.weekday === i} aria-label={WEEKDAY_NAMES[i]}
              className="sched__date t-14-medium" onClick={() => { haptic('tap'); set({ weekday: i }) }}>{WEEKDAY_NAMES[i].slice(0, 3)}</button>)}
          </div>
        </div>}
        {draft.frequency === 'monthly' && <div className="sched__field">
          <Select label="Send On Day" value={String(draft.monthDay)} onChange={(v: string) => set({ monthDay: Number(v) })} options={DAYS.map((n) => ({ value: String(n), label: `${ordinal(n)} of Every Month` }))} />
          {draft.monthDay > 28 && <p className="t-12-regular text-secondary">On the last day in shorter months.</p>}
        </div>}
        <Input label="Send At" type="time" value={`${String(draft.hour).padStart(2, '0')}:${String(draft.minute).padStart(2, '0')}`}
          onChange={(e) => { const [hour, minute] = e.target.value.split(':').map(Number); if (minute !== undefined) set({ hour, minute }) }} />
        </div>
        <div className="sched__group">
        <Select label="Format" value={draft.format} onChange={(v: Schedule['format']) => set({ format: v })} options={[...FORMATS]} />
        <p className="t-12-regular text-secondary">
          Sent to <span className="t-12-medium report__email">{u.email}</span>. Each report covers the {SPAN[draft.frequency]} before. Next one: {NEXT.format(nextRun(draft, new Date()))}.
        </p>
        </div>
      </div>}
    </Modal>

    <Dialog open={!!dupOf} onClose={() => setDupOf(null)} title="This Schedule Already Exists"
      actions={<><Button block size={40} onClick={() => { setDraft({ ...dupOf! }); setDupOf(null) }}>Edit Schedule</Button>
        <Button block size={40} variant="tertiary" onClick={() => setDupOf(null)}>Cancel</Button></>}>
      {dupOf && <>You already get the {title(dupOf)} {when(dupOf)} at {clock(dupOf.hour, dupOf.minute)}.
        {!dupOf.active && " It's paused right now."} Edit that schedule instead.</>}
    </Dialog>

    <Dialog open={confirm} onClose={() => setConfirm(false)} title="Delete This Schedule?"
      actions={<><Button block size={40} variant="destructive-secondary" onClick={remove}>Delete</Button>
        <Button block size={40} variant="tertiary" onClick={() => setConfirm(false)}>Cancel</Button></>}>
      You'll stop getting this report by email.
    </Dialog>
  </>
}
