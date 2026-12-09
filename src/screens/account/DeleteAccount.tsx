import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { Checkbox } from '../../components/Controls'
import { Header } from '../../components/Display'
import { Textarea } from '../../components/Field'
import { useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import '../onboarding/onboarding.css'
import '../profile/profile.css'

// Delete account (Figma 1904:23545 / 1904:23574). Feedback is optional and, with no backend, goes nowhere.
export function DeleteAccount() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [sure, setSure] = useState(false)
  if (!s.user) return <Navigate to="/sign-in" replace />

  const remove = () => {
    s.update({ users: s.users.filter((u) => u !== s.user), user: null, contact: null })
    toast({ tone: 'success', message: 'Your account has been deleted' })
    nav('/sign-in', { replace: true })
  }

  return (
    <div className="screen delete">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body onb__form">
        <div className="onb__intro">
          <h1 className="t-23-semibold">Delete your account?</h1>
          <p className="t-14-regular text-secondary">This will permanently delete all your plant data and preferences. This action cannot be undone.</p>
        </div>
        <Textarea aria-label="Feedback (optional)" placeholder="Share your feedback" maxLength={1000} />
      </div>
      <div className="screen__footer delete__footer">
        <Checkbox size={16} checked={sure} onChange={setSure}>Yes, I want to delete my account</Checkbox>
        <div className="delete__actions">
          <Button block size={40} variant="destructive-primary" disabled={!sure} onClick={remove}>Delete Account</Button>
          <Button block size={40} variant="tertiary" onClick={() => nav(-1)}>Keep Account</Button>
        </div>
      </div>
    </div>
  )
}
