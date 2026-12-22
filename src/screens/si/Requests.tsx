import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { CheckCircleIcon, ClockCircleIcon, CloseCircleIcon } from '@solar-icons/react/linear'
import { Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../components/Button'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import type { CustomerDraft } from './Customer'
import './si.css'

// Approved by the customer → plant set up → first reading. A site only counts as Live after its first reading (PART-16).
const STEPS = ['Customer Approved', 'Plant Set Up', 'First Reading Received'] as const
type Req = { id: number; name: string; address: string; at: number[] /* when each step finished; length = steps done */; cancelledAt?: number }
const H = 3_600_000
// shortcut: demo requests; the onboarding service tracks them once there is one.
const demo = (now: number): Req[] => [
  { id: 2, name: 'Meera Nair', address: '3 Whitefield Main Road, Bengaluru 560066', at: [now - 50 * H, now - 26 * H] },
  { id: 1, name: 'Kiran Reddy', address: '19 HSR Layout Sector 2, Bengaluru 560102', at: [now - 21 * 24 * H, now - 20 * 24 * H, now - 20 * 24 * H + 3 * H] },
]
const FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
const WHEN = { format: (t: number) => FMT.format(t).replace(/\b(am|pm)\b/, (m) => m.toUpperCase()) } // "20 Dec 2026, 11:03 PM"
const state = (r: Req) => r.cancelledAt ? { label: 'Cancelled', tone: 'neutral' as const } : r.at.length === 3 ? { label: 'Live', tone: 'success' as const } : { label: 'In Progress', tone: 'info' as const }

/** SX-076: onboarding requests the partner started, with where each one is; cancellable until the site is live. */
export function SiRequests() {
  const nav = useNavigate()
  const toast = useToast()
  const fresh = useLocation().state as CustomerDraft | null
  const [list, setList] = useState<Req[]>(() => { const now = Date.now(); return fresh ? [{ id: 3, name: fresh.name, address: fresh.address, at: [now] }, ...demo(now)] : demo(now) })
  const [open, setOpen] = useState<Req | null>(null)
  const [cancelling, setCancelling] = useState<Req | null>(null)
  const cancel = (r: Req) => { setList(list.map((x) => (x.id === r.id ? { ...x, cancelledAt: Date.now() } : x))); setCancelling(null); toast({ tone: 'success', message: 'Request cancelled' }) }

  return (
    <div className="screen">
      <Header center title="Onboarding Requests" onBack={() => nav('/si/dashboard')} />
      <div className="screen__body profile">
        <MenuList>
          {list.map((r) => { const st = state(r); return (
            <MenuItem key={r.id} label={r.name} subtext={r.cancelledAt ? 'Cancelled' : STEPS[r.at.length - 1]} badge={<Badge tone={st.tone} showIcon={false}>{st.label}</Badge>} onClick={() => setOpen(r)} />
          ) })}
        </MenuList>
      </div>

      <BottomSheet open={!!open} onClose={() => setOpen(null)} title={open?.name ?? 'Request'}
        footer={open && !open.cancelledAt && open.at.length < 3 && <Button block variant="destructive-secondary" onClick={() => { setCancelling(open); setOpen(null) }}>Cancel Request</Button>}>
        {open && <div className="si-steps">
          <div className="si-steps__field"><span className="t-12-regular text-secondary">Installation Address</span><p className="t-14-medium">{open.address}</p></div>
          <div className="si-steps__field"><span className="t-12-regular text-secondary">Progress</span>
          <ol>
            {STEPS.map((step, i) => { const t = open.at[i]; const I = t ? CheckCircleIcon : ClockCircleIcon
              return <li key={step} data-done={t ? true : undefined}><I aria-hidden />
                <span><span className="t-14-medium">{step}</span><span className="t-12-regular text-secondary">{t ? WHEN.format(t) : 'Pending'}</span></span></li> })}
            {open.cancelledAt && <li data-cancelled><CloseCircleIcon aria-hidden />
              <span><span className="t-14-medium">Cancelled</span><span className="t-12-regular text-secondary">{WHEN.format(open.cancelledAt)}</span></span></li>}
          </ol></div>
        </div>}
      </BottomSheet>
      <Dialog open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel Request?"
        actions={<><Button block size={40} variant="destructive-primary" onClick={() => cancel(cancelling!)}>Cancel Request</Button>
          <Button block size={40} variant="tertiary" onClick={() => setCancelling(null)}>Keep</Button></>}>
        <p>{cancelling?.name}'s plant won't be set up. You'll need their approval again to restart.</p>
      </Dialog>
    </div>
  )
}
