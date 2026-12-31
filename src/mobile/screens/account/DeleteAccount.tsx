import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '../../../components/Button'
import { Header } from '../../components/Display'
import { Input, Textarea } from '../../components/Field'
import { Dialog, useToast } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import '../onboarding/onboarding.css'
import '../profile/profile.css'

// Delete account (Figma 1904:23545 / 1904:23574). Feedback is optional and, with no backend, goes nowhere.
// Continue opens a confirmation; typing DELETE is what unlocks the destructive button.
export function DeleteAccount() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [confirm, setConfirm] = useState(false)
  const [typed, setTyped] = useState('')
  if (!s.user) return <Navigate to="/sign-in" replace />

  const remove = () => {
    const gone = { ...s.user!, deletedAt: Date.now(), sessions: [] } // kept for the 15-day grace period; signing in offers to restore it
    s.update({ users: s.users.map((u) => (u === s.user ? gone : u)), user: null, contact: null })
    toast({ tone: 'success', message: 'Your account will be deleted in 15 days' })
    nav('/sign-in', { replace: true })
  }
  const close = () => { setConfirm(false); setTyped('') }

  return (
    <div className="screen delete">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body onb__form">
        <div className="onb__intro">
          <h1 className="t-23-semibold">Delete Your Account?</h1>
          <p className="t-14-regular text-secondary">We're sorry to see you go. Tell us what didn't work for you, so we can make SunX better for everyone.</p>
        </div>
        <Textarea aria-label="Feedback (Optional)" placeholder="Share Your Feedback" maxLength={1000} />
      </div>
      <div className="screen__footer delete__actions">
        <Button block size={40} onClick={() => setConfirm(true)}>Continue</Button>
        <Button block size={40} variant="tertiary" onClick={() => nav(-1)}>Cancel</Button>
      </div>
      <Dialog open={confirm} onClose={close} title="Delete Your Account?"
        actions={<><Button block size={40} variant="destructive-primary" disabled={typed !== 'DELETE'} onClick={remove}>Delete Account</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>}>
        <p>You'll be signed out of all your devices. After 15 days, your account, plants and preferences will be permanently deleted. If you change your mind, sign in before then to restore everything.</p>
        <Input className="delete__type" label="Type DELETE to Confirm" placeholder="DELETE" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          value={typed} onChange={(e) => setTyped(e.target.value)} />
      </Dialog>
    </div>
  )
}
