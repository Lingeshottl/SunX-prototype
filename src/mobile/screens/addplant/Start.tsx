import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { UserIcon, UsersGroupRoundedIcon } from '@solar-icons/react/linear'
import { Banner, Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Checkbox } from '../../components/Controls'
import { Button } from '../../../components/Button'
import { useToast } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { useNow } from '../../../lib/useNow'
import { CONSENT, expiresIn, isExpired, isInvited, isWaiting, openInvite } from '../../../lib/customers'
import { SI_ID, SI_NAME, siIdError } from '../../../lib/siPlants'
import '../onboarding/onboarding.css'

/** This customer's newest invitation to an installer. */
const useInvitation = () => { const s = useSession(); return s.siRequests.find((r) => r.phone === s.user?.phone) }

/** Add Plant opens here: the customer adds the plant, or invites their installer to do it. */
export function AddPlantStart() {
  const nav = useNavigate()
  const s = useSession()
  const sent = useInvitation()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />
  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body onb__form">
        <div className="onb__intro">
          <h1 className="t-23-semibold">Who Will Add This Plant?</h1>
          <p className="t-14-regular text-secondary">Add it yourself, or invite the System Integrator (SI) who installed it.</p>
        </div>
        <MenuList>
          {/* replace: Plant Details stays the flow's first screen, so its Back still asks before discarding */}
          <MenuItem icon={UserIcon} label="Add It Myself" subtext="Enter the plant details and scan your devices" onClick={() => nav('/add/plant', { replace: true })} />
          <MenuItem icon={UsersGroupRoundedIcon} label="Invite a System Integrator" onClick={() => nav('/add/invite')}
            subtext={sent && isWaiting(sent) ? `Waiting for ${SI_NAME} to reply` : sent && isInvited(sent) ? `${SI_NAME} is adding your plant` : 'They add the plant to your account for you'} />
        </MenuList>
      </div>
    </div>
  )
}

// The page list's demos start with an ID already typed; the key starts the form again when moving between them.
export function InviteSi() { const { search } = useLocation(); return <InviteForm key={search} demo={{ '?state=wrong': 'SI-KA-99999', '?state=again': SI_ID }[search]} /> }

/** The customer invites an installer by ID, then sees the reply here. One open invitation at a time. */
function InviteForm({ demo }: { demo?: string }) {
  const nav = useNavigate()
  const s = useSession()
  const toast = useToast()
  const sent = useInvitation()
  const now = useNow()
  const u = s.user, open = u ? openInvite(s.siRequests, u.phone, now) : undefined
  // shortcut: one installer exists, so any open invitation is to them; compare IDs once there are more.
  const check = (v: string) => siIdError(v) ?? (open && `You've already invited ${SI_NAME}. You can invite them again once this plant is added.`)
  const [id, setId] = useState(demo ?? '')
  const [error, setError] = useState(() => (demo ? check(demo) : undefined))
  const [agreed, setAgreed] = useState(false)
  const [unagreed, setUnagreed] = useState(false) // tried to send without the consent
  const [viewing, setViewing] = useState(false) // the invitation already sent, in place of the form
  if (!u) return <Navigate to="/sign-in" replace />
  if (!s.setup) return <Navigate to="/home" replace />

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const err = check(id)
    setUnagreed(!agreed)
    if (err || !agreed) { setError(err); haptic('error'); return }
    s.update({ siRequests: [{ id: Math.max(0, ...s.siRequests.map((r) => r.id)) + 1, name: `${u.firstName} ${u.lastName}`, email: u.email, phone: u.phone, at: [Date.now()] },
      ...s.siRequests] })
    setViewing(true); haptic('success'); toast({ tone: 'success', message: `Invitation sent to ${SI_NAME}` })
  }
  const cancel = () => {
    s.update({ siRequests: s.siRequests.map((r) => (r === open ? { ...r, cancelledAt: Date.now() } : r)) })
    setId(''); setError(undefined); setAgreed(false); setViewing(false); toast({ tone: 'success', message: 'Invitation cancelled' })
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      {viewing && open ? <>
        <div className="screen__body onb__form">
          <div className="onb__intro">
            <h1 className="t-23-semibold">{isWaiting(open, now) ? 'Invitation Sent' : 'Invitation Accepted'}</h1>
            <p className="t-14-regular text-secondary">{isWaiting(open, now) ? `We've let ${SI_NAME} know. They have ${expiresIn(open, now)} to accept, then they can start adding your plant.`
              : `${SI_NAME} is adding your plant. It will appear in your account when they finish.`}</p>
          </div>
          <MenuList><MenuItem icon={UsersGroupRoundedIcon} label={SI_NAME} subtext={`System Integrator · ${SI_ID}`} trailing={null} /></MenuList>
        </div>
        <div className="screen__footer invite__actions">
          <Button block onClick={() => { haptic('tap'); nav(s.setup!.startIdx - ((window.history.state?.idx as number | undefined) ?? 0)) }}>Done</Button>
          <Button block variant="destructive-secondary" onClick={cancel}>Cancel Invitation</Button>
        </div>
      </> : <>
        <form id="invite-form" className="screen__body onb__form" onSubmit={submit} noValidate>
          <div className="onb__intro">
            <h1 className="t-23-semibold">Invite a System Integrator</h1>
            <p className="t-14-regular text-secondary">Enter their ID and we'll ask them to add your plant. They can find it at the top of their dashboard.</p>
          </div>
          {sent?.declinedAt && <Banner tone="warning" title={`${SI_NAME} Declined Your Invitation`}>Please invite another System Integrator, or add the plant yourself.</Banner>}
          {sent && isExpired(sent, now) && <Banner tone="warning" title="Your Invitation Expired">{SI_NAME} didn't reply within 24 hours. You can invite them again, or add the plant yourself.</Banner>}
          <Input label="System Integrator ID" placeholder="SI-KA-12345" autoComplete="off" autoCapitalize="characters" value={id} error={error}
            onChange={(e) => { setId(e.target.value); setError(undefined) }} />
          <Checkbox checked={agreed} error={unagreed} onChange={(on) => { setAgreed(on); setUnagreed(false) }}>{CONSENT}</Checkbox>
          {unagreed && <p className="terms__error t-12-regular" role="alert">Please tick the box to agree before you send the invitation</p>}
          {open && <MenuList title="Your Invitation"><MenuItem icon={UsersGroupRoundedIcon} label={SI_NAME} onClick={() => setViewing(true)}
            subtext={isWaiting(open, now) ? `Waiting for them to reply. Expires in ${expiresIn(open, now)}` : 'They are adding your plant'} /></MenuList>}
        </form>
        <div className="screen__footer"><Button type="submit" form="invite-form" block>Send Invitation</Button></div>
      </>}
    </div>
  )
}
