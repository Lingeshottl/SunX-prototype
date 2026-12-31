import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Avatar } from '../../components/Display'
import { Button } from '../../../components/Button'
import { saveUser, useSession } from '../../../app/session'
import { deletionDate, graceDaysLeft } from '../../../lib/account'
import { thisDevice } from '../../../lib/sessions'
import { phoneTitle } from '../../../lib/validate'
import '../onboarding/onboarding.css'
import '../profile/profile.css'

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** SX-055: signing in during the 15-day grace period offers to restore the account, or to drop it and start a new one with the same contact. */
export function RestoreAccount() {
  const nav = useNavigate()
  const s = useSession()
  const [leaving, setLeaving] = useState(false) // clearing the user re-renders here before the router moves on; don't bounce to sign-in
  const u = s.user
  if (leaving) return null
  if (!u?.deletedAt) return <Navigate to={u ? '/home' : '/sign-in'} replace />
  const days = graceDaysLeft(u.deletedAt)
  const name = `${u.firstName} ${u.lastName}`

  const restore = () => { s.update(saveUser(s, { ...u, deletedAt: undefined, ...(u.sessions?.length === 0 && { sessions: [thisDevice(new Date(), 1)] }) })); nav('/home', { replace: true }) }
  // The old account is let go for good; registration starts with the contact they just signed in with.
  const startOver = () => {
    setLeaving(true)
    s.update({ users: s.users.filter((x) => x !== u), user: null, contact: s.contact ?? { kind: 'email', value: u.email } })
    nav('/register', { replace: true })
  }

  return (
    <div className="screen restore">
      <div className="screen__body restore__body">
        <h1 className="t-23-semibold">Welcome Back!</h1>
        <div className="restore__who">
          <Avatar name={name} size={88} src={u.photo} />
          <p className="t-17-semibold">{name}</p>
          <p className="t-14-regular text-secondary">{u.email || phoneTitle(u.phone)}</p>
        </div>
        <p className="t-14-regular text-secondary">
          This account is set to be deleted on {DATE.format(deletionDate(u.deletedAt))} ({days} {days === 1 ? 'day' : 'days'} left). Restore it to keep your plants, history and settings.
        </p>
        <Button block onClick={restore}>Restore Account</Button>
        <div className="restore__or t-12-medium text-secondary" role="separator">OR</div>
        <Button block variant="tertiary" onClick={startOver}>Create a New Account</Button>
        <p className="t-12-regular text-secondary">Creating a new account permanently deletes the old one straight away.</p>
      </div>
    </div>
  )
}
