import { useNavigate, useSearchParams } from 'react-router'
import { HomeSmileIcon } from '@solar-icons/react/linear'
import { Badge, Banner, Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../../components/Button'
import { useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../../app/session'
import '../onboarding/onboarding.css'

// shortcut: one demo invitation; the link's code, recipient and status come from the server once there is one.
const INVITE = { plant: "Mom's Home", owner: 'Lakshmi Mehta', to: 'l***@gmail.com' }
const PROBLEM = {
  expired: { title: 'This Invitation Has Expired', body: `Invitations last 7 days. Ask ${INVITE.owner} to send you a new one.` },
  wrong: { title: 'This Invitation Is for Another Account', body: `It was sent to ${INVITE.to}. Sign in with that account to accept it.` },
  used: { title: 'This Invitation Has Already Been Used', body: 'Each invitation works once. If you need access again, ask the owner for a new one.' },
} as const

/** SX-058: the invited person accepts a single-use, view-only share. ?state=expired|wrong|used shows why it can't be accepted. */
export function AcceptInvite() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [params] = useSearchParams()
  const problem = PROBLEM[params.get('state') as keyof typeof PROBLEM]
  const u = s.user

  const accept = () => {
    const guestOf = [...(u!.guestOf ?? []).filter((g) => g.name !== INVITE.plant), { name: INVITE.plant, owner: INVITE.owner }]
    s.update(saveUser(s, { ...u!, guestOf, current: `guest:${guestOf.length - 1}` }))
    toast({ tone: 'success', message: `You can now view ${INVITE.plant}` })
    nav('/home', { replace: true })
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body onb__form">
        <div className="onb__intro">
          <h1 className="t-23-semibold">{problem ? 'Invitation Unavailable' : 'Accept Invitation'}</h1>
          <p className="t-14-regular text-secondary">{INVITE.owner} invited you to see how their plant is doing. You can view everything, but not change anything.</p>
        </div>
        <MenuList>
          <MenuItem icon={HomeSmileIcon} label={INVITE.plant} subtext={`Shared by ${INVITE.owner}`} badge={<Badge showIcon={false}>View Only</Badge>} trailing={null} />
        </MenuList>
        {problem && <Banner tone="warning" title={problem.title}>{problem.body}</Banner>}
      </div>
      <div className="screen__footer">
        {problem ? <Button block size={40} variant="secondary" onClick={() => nav(u ? '/home' : '/sign-in', { replace: true })}>{u ? 'Go to Home' : 'Sign In'}</Button>
          : u ? <Button block size={40} onClick={accept}>Accept Invitation</Button>
          : <Button block size={40} onClick={() => nav('/sign-in')}>Sign In to Accept</Button>}
      </div>
    </div>
  )
}
