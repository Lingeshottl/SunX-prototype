import { useState } from 'react'
import { createPortal } from 'react-dom'
import { AddIcon, CalendarIcon, ClockCircleIcon } from '@solar-icons/react/linear'
import { Button } from '../../../components/Button'
import { Input } from '../../components/Field'
import { SegmentedControl, Toggle } from '../../components/Controls'
import { Column } from '../../components/WheelDatePicker'
import { BottomSheet, Dialog, Select, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { FORMATS, MONTH_DAYS, PLANTS, nextRun, type Frequency, type Schedule } from '../../../lib/reports'
import calendar from '../../../assets/calendar-3d.png'

const FREQS: { value: Frequency; label: string }[] = [{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] // chips start on Monday
const DAYS = Array.from({ length: MONTH_DAYS }, (_, i) => i + 1)
const clock = (h: number, m: number) => `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
const H12 = Array.from({ length: 12 }, (_, i) => String(i + 1))
const MINS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0')) // shortcut: 5-minute steps; a report doesn't need exact minutes
const AMPM = ['AM', 'PM']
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

/** Scheduled reports, grouped by how often they're sent. Tap a row to edit; its toggle pauses it. */
export function ScheduleTab({ footer }: { footer: HTMLElement | null }) {
  const s = useSession()
  const toast = useToast()
  const u = s.user!
  const list = u.reportSchedules ?? []
  const [draft, setDraft] = useState<Schedule | null>(null) // open sheet; id 0 = new
  const [confirm, setConfirm] = useState(false)
  const [dupOf, setDupOf] = useState<Schedule | null>(null) // the existing schedule a save would duplicate
  // Day/time pickers open over the edit sheet, which stays open beneath; tmp holds the pick until Done.
  const [picker, setPicker] = useState<'day' | 'time' | null>(null)
  const [tmp, setTmp] = useState({ monthDay: 1, hour: 8, minute: 0 })
  const set = (patch: Partial<Schedule>) => setDraft((d) => d && { ...d, ...patch })
  const pick = (which: 'day' | 'time') => { setTmp({ monthDay: draft!.monthDay, hour: draft!.hour, minute: draft!.minute }); setPicker(which) }
  // Wheel columns can settle in the same tick, so each builds on the latest value.
  const setTime = (f: (h12: number, m: number, pm: boolean) => [number, number, boolean]) => setTmp((d) => {
    const [h12, m, pm] = f(d.hour % 12 || 12, d.minute, d.hour >= 12)
    return { ...d, hour: (h12 % 12) + (pm ? 12 : 0), minute: m }
  })
  const write = (next: Schedule[]) => s.update(saveUser(s, { ...u, reportSchedules: next }))

  const open = (x?: Schedule) => { haptic('tap'); setDraft(x ? { ...x } : { ...BLANK, id: 0 }) }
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
  const done = () => { set(tmp); setPicker(null) }
  // Read-only field that opens a picker sheet, like Generate Now's date fields.
  const pickField = (which: 'day' | 'time', label: string, value: string, Icon: typeof CalendarIcon) => (
    <Input label={label} readOnly value={value} trailing={<Icon />} aria-haspopup="dialog" onClick={() => pick(which)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(which) } }} />
  )
  const fmt = (x: Schedule) => FORMATS.find((f) => f.value === x.format)!.label

  return <>
    {list.length ? (
      <section className="sched" aria-label="Scheduled Reports">
        {FREQS.flatMap((f) => list.filter((x) => x.frequency === f.value)).map((x) => (
          <div key={x.id} className="sched__row" data-paused={!x.active || undefined}>
            <button type="button" className="sched__open" onClick={() => open(x)}>
              <span className="menu-item__text">
                <span className="t-17-semibold sched__name">{title(x)}</span>
                <span className="t-14-regular menu-item__subtext">{whenLabel(x)} at {clock(x.hour, x.minute)} · {fmt(x)}</span>
              </span>
            </button>
            <Toggle hideLabel label={`Send ${title(x)}`} checked={x.active}
              onChange={(v) => write(list.map((y) => (y.id === x.id ? { ...y, active: v } : y)))} />
          </div>
        ))}
      </section>
    ) : (
      <div className="report__empty">
        <img src={calendar} alt="" className="report__empty-img" />
        <p className="t-17-semibold">No Scheduled Reports</p>
        <p className="t-14-regular text-secondary">Get your energy report by email every day, week or month.</p>
      </div>
    )}
    {footer && createPortal(<Button block leadingIcon={AddIcon} onClick={() => open()}>Schedule a Report</Button>, footer)}

    <BottomSheet open={!!draft} onClose={() => { if (!picker) setDraft(null) }} title={draft?.id ? 'Edit Schedule' : 'New Schedule'}
      footer={<div className="report__sheet-actions">
        {!!draft?.id && <Button block variant="destructive-tertiary" onClick={() => setConfirm(true)}>Delete</Button>}
        <Button block onClick={save}>Save</Button>
      </div>}>
      {draft && <div className="report report--sheet">
        <Select label="Select Plant" value={draft.plants} onChange={(v: string[]) => set({ plants: v })} options={PLANTS} />
        <div className="sched__group">{/* when it's sent: related fields sit 4px closer than the sections */}
        <SegmentedControl label="Frequency" value={draft.frequency} onChange={(v) => set({ frequency: v })} options={FREQS} />
        {draft.frequency === 'weekly' && <div className="sched__field">
          <span className="field__label t-14-semibold">Send On</span>
          <div className="sched__days" role="radiogroup" aria-label="Day of Week">
            {WEEK_ORDER.map((i) => <button key={i} type="button" role="radio" aria-checked={draft.weekday === i} aria-label={WEEKDAY_NAMES[i]}
              className="sched__date t-14-medium" onClick={() => { haptic('tap'); set({ weekday: i }) }}>{WEEKDAY_NAMES[i][0]}</button>)}
          </div>
        </div>}
        {draft.frequency === 'monthly' && <div className="sched__field">
          {pickField('day', 'Send On Day', `${ordinal(draft.monthDay)} of Every Month`, CalendarIcon)}
        </div>}
        {pickField('time', 'Send At', clock(draft.hour, draft.minute), ClockCircleIcon)}
        </div>
        <div className="sched__group">
        <Select label="Format" value={draft.format} onChange={(v: Schedule['format']) => set({ format: v })} options={[...FORMATS]} />
        <p className="t-12-regular text-secondary">
          Sent to <span className="t-12-medium report__email">{u.email}</span>. Each report covers the {SPAN[draft.frequency]} before. Next one: {NEXT.format(nextRun(draft, new Date()))}.
        </p>
        </div>
      </div>}
    </BottomSheet>

    <BottomSheet open={picker === 'day'} onClose={() => setPicker(null)} title="Send On Day"
      footer={<Button block onClick={done}>Done</Button>}>
      <div className="sched__field">
        <div className="sched__month" role="radiogroup" aria-label="Day of Month">
          {DAYS.map((n) => <button key={n} type="button" role="radio" aria-checked={tmp.monthDay === n} className="sched__date t-14-medium"
            onClick={() => { haptic('tap'); setTmp((t) => ({ ...t, monthDay: n })) }}>{n}</button>)}
        </div>
        <span className="t-12-regular text-secondary">
          Every month on the {ordinal(tmp.monthDay)}{tmp.monthDay > 28 ? ', or the last day in shorter months' : ''}.
        </span>
      </div>
    </BottomSheet>

    <BottomSheet open={picker === 'time'} onClose={() => setPicker(null)} title="Send At" className="sheet--picker"
      footer={<Button block onClick={done}>Done</Button>}>
      <div className="wheel">
        <div className="wheel__highlight" aria-hidden />
        <div className="wheel__cols">
          <Column label="Hour" items={H12} index={(tmp.hour % 12 || 12) - 1} width={40} align="right"
            onIndex={(i) => setTime((_, m, pm) => [i + 1, m, pm])} />
          <Column label="Minute" items={MINS} index={Math.round(tmp.minute / 5) % 12} width={40}
            onIndex={(i) => setTime((h, _, pm) => [h, i * 5, pm])} />
          <Column label="AM or PM" items={AMPM} index={tmp.hour >= 12 ? 1 : 0} width={48}
            onIndex={(i) => setTime((h, m) => [h, m, i === 1])} />
        </div>
        <div className="wheel__fade" aria-hidden />
      </div>
    </BottomSheet>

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
