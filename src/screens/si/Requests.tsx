import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { CheckCircleIcon, ClockCircleIcon, CloseCircleIcon } from '@solar-icons/react/linear'
import { Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../components/Button'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { phoneField } from '../../lib/validate'
import { canAddPlant, canEdit, isLive, isWaiting, stepsOf, type SiRequest } from '../../lib/customers'
import './si.css'

const FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
const WHEN = { format: (t: number) => FMT.format(t).replace(/\b(am|pm)\b/, (m) => m.toUpperCase()) } // "20 Dec 2026, 11:03 PM"
const state = (r: SiRequest) => r.cancelledAt ? { label: 'Cancelled', tone: 'neutral' as const } : r.declinedAt ? { label: 'Declined', tone: 'error' as const }
  : isLive(r) ? { label: 'Live', tone: 'success' as const } : isWaiting(r) ? { label: 'Awaiting Approval', tone: 'warning' as const } : { label: 'In Progress', tone: 'info' as const }

export const RequestBadge = ({ r }: { r: SiRequest }) => { const st = state(r); return <Badge tone={st.tone} showIcon={false}>{st.label}</Badge> }

/** SX-076: customers the partner is onboarding, with where each one is. */
export function SiRequests() {
  const nav = useNavigate()
  const list = useSession().siRequests
  const [openId, setOpenId] = useState<number | null>((useLocation().state as { open?: number } | null)?.open ?? null)

  return (
    <div className="screen">
      <Header center title="Onboarding Requests" onBack={() => nav('/si/dashboard')} />
      <div className="screen__body profile">
        <MenuList>
          {list.map((r) => <MenuItem key={r.id} label={r.name} subtext={stepsOf(r)[r.at.length - 1]} badge={<RequestBadge r={r} />} onClick={() => setOpenId(r.id)} />)}
        </MenuList>
      </div>
      <RequestSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}

/** One request's contact and progress. Add Plant opens once the customer has approved or their account exists; a wrong contact can be
 *  corrected, and a request cancelled, before that plant is added. */
export function RequestSheet({ id, onClose }: { id: number | null; onClose: () => void }) {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession(), list = s.siRequests
  const open = list.find((r) => r.id === id)
  const [cancelling, setCancelling] = useState<SiRequest | null>(null)
  const cancel = (r: SiRequest) => { s.update({ siRequests: list.map((x) => (x.id === r.id ? { ...x, cancelledAt: Date.now() } : x)) }); setCancelling(null); toast({ tone: 'success', message: 'Request cancelled' }) }
  const addPlant = (r: SiRequest) => {
    haptic('tap'); onClose()
    s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0, request: r.id } }) // Add Plant comes back to this page when it's done
    nav('/add/plant')
  }

  return <>
    <BottomSheet open={!!open} onClose={onClose} title={open?.name ?? 'Request'}
      footer={open && (canAddPlant(open) || canEdit(open)) && <div className="si-steps__actions">
        {canAddPlant(open) && <Button block onClick={() => addPlant(open)}>Add Plant</Button>}
        {canEdit(open) && <Button block variant="secondary" onClick={() => nav('/si/customer', { state: { email: open.email, phone: open.phone, edit: open.id } })}>Edit Request</Button>}
        <Button block variant="destructive-secondary" onClick={() => { setCancelling(open); onClose() }}>Cancel Request</Button>
      </div>}>
      {open && <div className="si-steps">
        <div className="si-steps__field"><span className="t-12-regular text-secondary">Contact</span><p className="t-14-medium">{open.email}<br />+91 {phoneField(open.phone)}</p></div>
        {open.address && <div className="si-steps__field"><span className="t-12-regular text-secondary">Installation Address</span><p className="t-14-medium">{open.address}</p></div>}
        <div className="si-steps__field"><span className="t-12-regular text-secondary">Progress</span>
        <ol>
          {stepsOf(open).map((step, i) => { const t = open.at[i]; const I = t ? CheckCircleIcon : ClockCircleIcon
            if (!t && (open.cancelledAt || open.declinedAt)) return null // it goes no further
            return <li key={step} data-done={t ? true : undefined}><I aria-hidden />
              <span><span className="t-14-medium">{step}</span><span className="t-12-regular text-secondary">{t ? WHEN.format(t) : 'Pending'}</span></span></li> })}
          {(open.cancelledAt ?? open.declinedAt) && <li data-cancelled><CloseCircleIcon aria-hidden />
            <span><span className="t-14-medium">{open.cancelledAt ? 'Cancelled' : 'Customer Declined'}</span><span className="t-12-regular text-secondary">{WHEN.format((open.cancelledAt ?? open.declinedAt)!)}</span></span></li>}
        </ol></div>
      </div>}
    </BottomSheet>
    <Dialog open={!!cancelling} onClose={() => setCancelling(null)} title="Cancel Request?"
      actions={<><Button block size={40} variant="destructive-primary" onClick={() => cancel(cancelling!)}>Cancel Request</Button>
        <Button block size={40} variant="tertiary" onClick={() => setCancelling(null)}>Keep</Button></>}>
      <p>{cancelling?.name}'s plant won't be set up. To start again, add them as a customer.</p>
    </Dialog>
  </>
}
