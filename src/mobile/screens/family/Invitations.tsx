import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Avatar, Badge } from '../../components/Display'
import { Button } from '../../../components/Button'
import { useToast } from '../../components/Overlay'
import { saveUser, useSession, type User } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { inviteStatus, isExpired } from '../../../lib/family'
import '../onboarding/onboarding.css'
import './family.css'

type Received = NonNullable<User['invites']>[number]
const DAY = 86_400_000
// shortcut: demo invitations for an account that has none set; they arrive from the server once sharing goes through one.
export const demoInvites = (now: number): Received[] => [
  { id: 1, plant: 'Beach House', owner: 'Rahul Menon', sentAt: now - 2 * DAY },
  { id: 2, plant: "Uncle's Farm", owner: 'Suresh Kumar', sentAt: now - 9 * DAY },
]
const asInvite = (i: Received) => ({ email: '', sentAt: i.sentAt, accepted: false })
export const invitesOf = (u: User) => u.invites ?? demoInvites(Date.now())
export const liveInvites = (u: User) => invitesOf(u).filter((i) => !isExpired(asInvite(i)))

/** Accept adds the plant as view-only; decline drops the invite. Shared by the list and the invited page. */
function useInviteActions() {
  const s = useSession()
  const toast = useToast()
  const u = s.user! // callers render only when signed in
  const invites = u ? invitesOf(u) : []
  const without = (id: number) => invites.filter((x) => x.id !== id)
  return {
    accept: (i: Received) => {
      s.update(saveUser(s, { ...u, invites: without(i.id), guestOf: [...(u.guestOf ?? []), { name: i.plant, owner: i.owner }] }))
      toast({ tone: 'success', message: `You can now view ${i.plant}` })
    },
    remove: (i: Received) => s.update(saveUser(s, { ...u, invites: without(i.id) })),
  }
}

/** Family Sharing › Invitations: one line per invite, like an updates feed. Opening one shows the full invitation. */
export function InviteList() {
  const nav = useNavigate()
  const s = useSession()
  const { remove } = useInviteActions()
  const invites = invitesOf(s.user!)
  if (!invites.length) return <p className="t-14-regular text-secondary invites__empty">No invitations right now. When someone shares a plant with you, it shows up here.</p>
  return (
    <section className="invites" aria-label="Invitations">
      <ul>
        {invites.map((i) => {
          const expired = isExpired(asInvite(i))
          return (
            <li key={i.id} className="invites__row" data-expired={expired || undefined}>
              <Avatar name={i.owner} size={48} />
              <div className="invites__text">
                <p className="t-17-regular"><b>{i.owner}</b> wants to share <b>{i.plant}</b> with you</p>
                {expired ? <Badge tone="error" showIcon={false}>Expired</Badge> : <span className="t-12-regular text-secondary">{inviteStatus(asInvite(i))}</span>}
                {expired
                  ? <button type="button" className="invites__link t-14-semibold" onClick={() => { haptic('tap'); remove(i) }}>Remove</button>
                  : <button type="button" className="invites__link t-14-semibold" onClick={() => { haptic('tap'); nav(`/invited?id=${i.id}`) }}>View Invitation</button>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** "You Were Invited!": one invitation as a card. Opened from the list (?id=), or straight after sign-in, when it walks through every live invite. */
export function Invited() {
  const s = useSession()
  const id = Number(useSearchParams()[0].get('id')) || null
  const [skipped, setSkipped] = useState<number[]>([])
  const actions = useInviteActions()
  if (!s.user) return <Navigate to="/sign-in" replace />
  // Each decision removes or skips the card on show; with none left, go on (Home after sign-in, the list when opened from it).
  const live = liveInvites(s.user).filter((i) => !skipped.includes(i.id))
  const i = id ? live.find((x) => x.id === id) : live[0]
  if (!i) return <Navigate to={id ? '/family?tab=invites' : '/home'} replace />

  return (
    <div className="screen invited">
      <div className="screen__body invited__body">
        <div className="invited__intro">
          <h1 className="t-23-semibold">You Were Invited!</h1>
          <p className="t-14-regular text-secondary">Accept to see how their plant is doing. You can view everything, but not change anything.</p>
        </div>
        <div className="invited__card">
          <Avatar name={i.owner} size={88} />
          <div>
            <p className="t-19-semibold">{i.plant}</p>
            <p className="t-14-regular text-secondary">Shared by {i.owner} · {inviteStatus(asInvite(i))}</p>
          </div>
          <Button block onClick={() => actions.accept(i)}>Accept</Button>
          <Button block variant="tertiary" onClick={() => setSkipped([...skipped, i.id])}>Decide Later</Button>
        </div>
      </div>
    </div>
  )
}
