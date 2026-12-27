import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../../../components/Button'
import { Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../../app/session'
import { isEmail } from '../../../lib/validate'
import { FAMILY_SLOTS } from '../../../lib/family'
import { haptic } from '../../../lib/haptics'
import '../onboarding/onboarding.css'

// Invite a family member (Figma 1904:23402). Nothing is sent: the invite only exists in memory.
export function FamilyInvite() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const i = Number(useSearchParams()[0].get('plant'))
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const plant = s.user?.plants?.[i]
  if (!s.user || !plant) return <Navigate to="/family" replace />
  const u = s.user
  const family = plant.family ?? []

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const v = email.trim().toLowerCase()
    const err = !isEmail(v) ? 'Enter a valid email address'
      : v === u.email ? "You can't invite yourself"
      : family.some((m) => m.email === v) ? 'This person is already invited'
      : family.length >= FAMILY_SLOTS ? `You can share with up to ${FAMILY_SLOTS} members`
      : undefined
    if (err) { setError(err); haptic('error'); return }
    s.update(saveUser(s, { ...u, plants: u.plants!.map((p, k) => (k === i ? { ...p, family: [...family, { email: v, sentAt: Date.now(), accepted: false }] } : p)) }))
    toast({ tone: 'success', message: `Invite sent to ${v}` })
    nav(-1)
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form className="screen__body onb__content" id="invite-form" onSubmit={submit} noValidate>
        <div className="onb__intro">
          <h1 className="t-23-semibold">Invite a Family Member</h1>
          <p className="t-14-regular text-secondary">They'll get view-only access to {plant.name ?? plant.model}.</p>
        </div>
        <Input label="Email" size={56} placeholder="yourname@email.com" type="email" inputMode="email" autoComplete="off" autoFocus
          value={email} error={error} onChange={(e) => { setEmail(e.target.value); setError(undefined) }} />
      </form>
      <div className="screen__footer"><Button type="submit" form="invite-form" block disabled={!email.trim()}>Send Invite</Button></div>
    </div>
  )
}
