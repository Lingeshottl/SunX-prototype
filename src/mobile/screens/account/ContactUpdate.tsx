import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '../../../components/Button'
import { Header } from '../../components/Display'
import { IndiaFlag } from '../../../components/IndiaFlag'
import { Input } from '../../components/Field'
import { useSession } from '../../../app/session'
import { isEmail, parseContact } from '../../../lib/validate'
import { haptic } from '../../../lib/haptics'
import '../onboarding/onboarding.css'

// Update mobile / Update email (Figma 1904:23750, 1904:23735): enter the new value, then OTP (/account/verify).
export function ContactUpdate({ kind }: { kind: 'phone' | 'email' }) {
  const nav = useNavigate()
  const s = useSession()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string>()
  if (!s.user) return <Navigate to="/sign-in" replace />
  const u = s.user
  const phone = kind === 'phone'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const c = parseContact(value)
    const next = phone ? (c?.kind === 'phone' ? c.value : null) : isEmail(value.trim()) ? value.trim().toLowerCase() : null
    const err = !value.trim() ? (phone ? 'Enter your mobile number' : 'Enter your email address')
      : !next ? (phone ? 'Enter a valid 10-digit mobile number' : 'Enter a valid email address')
      : next === (phone ? u.phone : u.email) ? `This is already your ${phone ? 'mobile number' : 'email'}`
      : s.users.some((x) => x !== u && (phone ? x.phone : x.email) === next) ? `This ${phone ? 'mobile number' : 'email'} is already registered`
      : undefined
    if (err) { setError(err); haptic('error'); return }
    s.update({ change: { to: { kind, value: next! }, steps: 2 } })
    nav('/account/verify')
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form className="screen__body" id="contact-form" onSubmit={submit} noValidate>
        <div className="onb__content">
          <div className="onb__intro">
            <h1 className="t-23-semibold">{phone ? 'Enter Your Mobile Number' : 'Enter Your Email'}</h1>
            <p className="t-17-regular text-secondary">{phone ? 'Enter your mobile number to verify and update your account' : 'Enter your new email address to verify and update your account'}</p>
          </div>
          {phone
            ? <Input aria-label="Mobile Number" placeholder="98450 21736" inputMode="tel" autoComplete="tel-national" autoFocus
                prefix={<span className="phone-prefix"><IndiaFlag />+91</span>} value={value} error={error} onChange={(e) => { setValue(e.target.value); setError(undefined) }} />
            : <Input aria-label="Email Address" placeholder="yourname@email.com" type="email" inputMode="email" autoComplete="email" autoFocus
                value={value} error={error} onChange={(e) => { setValue(e.target.value); setError(undefined) }} />}
        </div>
      </form>
      <div className="screen__footer"><Button type="submit" form="contact-form" block>Continue</Button></div>
    </div>
  )
}
