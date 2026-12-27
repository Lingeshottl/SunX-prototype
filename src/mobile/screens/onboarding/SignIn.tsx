import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ArrowRightIcon } from '@solar-icons/react/linear'
import { Button } from '../../../components/Button'
import { Input } from '../../components/Field'
import { useToast } from '../../components/Overlay'
import { useSession } from '../../../app/session'
import { parseContact } from '../../../lib/validate'
import { haptic } from '../../../lib/haptics'
import { WeatherScene } from './WeatherScene'
import './onboarding.css'

export function SignIn() {
  const nav = useNavigate()
  const { contact, update } = useSession()
  const [value, setValue] = useState(contact?.value ?? '')
  const [error, setError] = useState<string>()
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  // ?signedout=remote: this phone was signed out from Signed-In Devices on another one. shortcut: the dev tools stand in for the server telling the app.
  useEffect(() => {
    if (params.get('signedout') !== 'remote') return
    update({ user: null })
    toast({ tone: 'info', message: 'You were signed out from another device' })
    setParams({}, { replace: true })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const c = parseContact(value)
    if (!c) { setError(value.trim() ? 'Enter a valid 10-digit mobile number or email address' : 'Enter your mobile number or email'); haptic('error'); return }
    // A different contact starts a fresh attempt count; the same one keeps any lockout.
    update(contact && contact.value === c.value ? { contact: c } : { contact: c, otp: { attempts: 0, lockedUntil: null } })
    nav('/verify')
  }

  return (
    <div className="signin">
      <div className="signin__scene"><WeatherScene /></div>
      <main className="signin__panel">
        <h1 className="t-27-semibold">Sign In or Register</h1>
        <form className="signin__form" onSubmit={submit} noValidate>
          <Input size={56} placeholder="Mobile Number or Email" aria-label="Mobile Number or Email" autoComplete="username"
            value={value} error={error} onChange={(e) => { setValue(e.target.value); setError(undefined) }} />
          <Button type="submit" block trailingIcon={ArrowRightIcon}>Continue</Button>
        </form>
      </main>
    </div>
  )
}
