import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ArrowRightIcon } from '@solar-icons/react/linear'
import { Button } from '../../components/Button'
import { Input } from '../../components/Field'
import { useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { parseContact } from '../../lib/validate'
import { haptic } from '../../lib/haptics'
import { AuthLayout } from './AuthLayout'

export function SignIn() {
  const nav = useNavigate()
  const { contact, update } = useSession()
  const [value, setValue] = useState(contact?.value ?? '')
  const [error, setError] = useState<string>()
  const [params, setParams] = useSearchParams()
  const toast = useToast()
  // ?signedout=remote: this device was signed out from Signed-In Devices on another one. shortcut: the dev tools stand in for the server telling the app.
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
    <AuthLayout title="Sign In" hero>
        <h1 className="t-27-semibold">Sign In or Register</h1>
        <form className="onb__form" onSubmit={submit} noValidate>
          <Input aria-label="Mobile Number or Email" placeholder="Mobile Number or Email" autoFocus autoComplete="username"
            value={value} error={error} onChange={(e) => { setValue(e.target.value); setError(undefined) }} />
          <Button type="submit" block trailingIcon={ArrowRightIcon}>Continue</Button>
        </form>
    </AuthLayout>
  )
}
