import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '../../../components/Button'
import { Dialog, useToast } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { useNow } from '../../../lib/useNow'
import { expiresIn, isWaiting, type SiRequest } from '../../../lib/customers'
import './si.css'

/** Accepts an invitation. Its row in Invites then offers Add Plant. */
function useAccept() {
  const s = useSession()
  const toast = useToast()
  return (r: SiRequest) => {
    if (!isWaiting(r)) { toast({ tone: 'error', message: 'This invitation has expired' }); return } // it ran out while on screen
    s.update({ siRequests: s.siRequests.map((x) => (x.id === r.id ? { ...x, at: [...x.at, Date.now()] } : x)) })
    toast({ tone: 'success', message: `Accepted. You can now add ${r.name}'s plant` })
  }
}

/** Opens Add Plant for the customer of an accepted invitation. */
function useSetUp() {
  const nav = useNavigate()
  const s = useSession()
  return (r: SiRequest) => {
    s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0, request: r.id } }) // Add Plant comes back to this page when it's done
    nav('/add/plant')
  }
}

function useDecline() {
  const s = useSession()
  const toast = useToast()
  return (r: SiRequest) => {
    s.update({ siRequests: s.siRequests.map((x) => (x.id === r.id ? { ...x, declinedAt: Date.now() } : x)) })
    toast({ tone: 'success', message: 'Invitation declined' })
  }
}

/** Pops up over any partner page when a customer invites them. Dismissing it keeps it in the dashboard's Invites.
 *  shortcut: accounts have no role yet, so a partner is whoever is on a partner page. */
export function InviteAlert() {
  const { pathname } = useLocation()
  const nav = useNavigate()
  const s = useSession()
  const now = useNow()
  const accept = useAccept(), decline = useDecline()
  const [later, setLater] = useState<number[]>([])
  const r = pathname.startsWith('/si/') && pathname !== '/si/plant' ? s.siRequests.find((x) => isWaiting(x, now) && !later.includes(x.id)) : undefined
  return (
    <Dialog open={!!r} onClose={() => setLater([...later, r!.id])} title="New Plant Invitation"
      actions={<><Button block size={40} onClick={() => { accept(r!); nav('/si/dashboard?tab=invites') }}>Accept</Button>
        <Button block size={40} variant="tertiary" onClick={() => { haptic('tap'); decline(r!) }}>Decline</Button></>}>
      <p>{r?.name} wants you to add their plant. This invitation expires in {r && expiresIn(r, now)}.</p>
    </Dialog>
  )
}

/** Accept or Decline on each invite; once accepted, Add Plant takes Accept's place. */
export function InviteActions({ r }: { r: SiRequest }) {
  const accept = useAccept(), setUp = useSetUp(), decline = useDecline()
  const waiting = r.at.length === 1
  const [asking, setAsking] = useState(false)
  return (
    <div className="si-invite__actions">
      <Button block size={40} variant="destructive-secondary" aria-label={`Decline ${r.name}`} onClick={() => setAsking(true)}>Decline</Button>
      <Button block size={40} aria-label={`${waiting ? 'Accept' : 'Add Plant for'} ${r.name}`} onClick={() => (waiting ? accept(r) : setUp(r))}>{waiting ? 'Accept' : 'Add Plant'}</Button>
      <Dialog open={asking} onClose={() => setAsking(false)} title="Decline This Invitation?"
        actions={<><Button block size={40} variant="destructive-primary" onClick={() => decline(r)}>Decline</Button>
          <Button block size={40} variant="tertiary" onClick={() => setAsking(false)}>Keep</Button></>}>
        <p>You won't be able to add {r.name}'s plant unless they invite you again.</p>
      </Dialog>
    </div>
  )
}
