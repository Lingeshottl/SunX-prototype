import { useRef, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { CalendarIcon } from '@solar-icons/react/linear'
import { Button } from '../../../components/Button'
import { IndiaFlag } from '../../../components/IndiaFlag'
import { Input } from '../../components/Field'
import { Checkbox } from '../../components/Controls'
import { Header } from '../../components/Display'
import { BottomSheet } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { useSession, type User } from '../../../app/session'
import { isEmail, isName, parseContact, phoneField } from '../../../lib/validate'
import { formatDate } from '../../../lib/date'
import { haptic } from '../../../lib/haptics'
import './onboarding.css'

type Field = 'first' | 'last' | 'email' | 'phone' | 'dob' | 'terms'

export function Register() {
  const nav = useNavigate()
  const s = useSession()
  const form = useRef<HTMLFormElement>(null)
  const viaPhone = s.contact?.kind === 'phone'
  const [v, setV] = useState({
    first: '', last: '',
    email: viaPhone ? '' : s.contact?.value ?? '',
    phone: viaPhone ? phoneField(s.contact!.value) : '',
  })
  const [dob, setDob] = useState<Date | null>(null)
  const [wheel, setWheel] = useState(() => new Date())
  const [picker, setPicker] = useState(false)
  const [terms, setTerms] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  if (!s.contact) return <Navigate to="/sign-in" replace />

  const set = (k: 'first' | 'last' | 'email' | 'phone', val: string) => { setV((p) => ({ ...p, [k]: val })); setErrors((e) => ({ ...e, [k]: undefined })) }
  const name = (val: string, what: string) => !val.trim() ? `Enter your ${what}` : !isName(val) ? 'Use letters only' : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const email = v.email.trim().toLowerCase()
    const phone = viaPhone ? s.contact!.value : parseContact(v.phone)?.kind === 'phone' ? parseContact(v.phone)!.value : null
    const errs: Partial<Record<Field, string>> = {
      first: name(v.first, 'first name'),
      last: name(v.last, 'last name'),
      email: !email ? 'Enter your email address' : !isEmail(email) ? 'Enter a valid email address'
        : viaPhone && s.users.some((u) => u.email === email) ? 'This email is already registered' : undefined,
      phone: viaPhone ? undefined : !phone ? 'Enter a valid 10-digit mobile number'
        : s.users.some((u) => u.phone === phone) ? 'This mobile number is already registered' : undefined,
      dob: dob && dob > new Date() ? "Date of birth can't be in the future" : undefined,
      terms: terms ? undefined : 'Please accept the Privacy Policy and Terms and Conditions',
    }
    if (Object.values(errs).some(Boolean)) {
      setErrors(errs); haptic('error')
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    const user: User = { firstName: v.first.trim(), lastName: v.last.trim(), email, phone: phone!, dob, emailVerified: !viaPhone }
    s.update({ draft: user }) // Verify (mode email) checks the contact they just typed, then creates the account
    nav('/verify-email')
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form ref={form} className="screen__body" id="register-form" onSubmit={submit} noValidate>
        <div className="onb__content">
          <div className="onb__intro">
            <h1 className="t-23-semibold">Looks like you're new here!</h1>
            <p className="t-17-regular text-secondary">Enter your details to register and setup your account.</p>
          </div>
          <div className="onb__form">
            <Input label="First Name" placeholder="First Name" autoComplete="given-name" value={v.first} error={errors.first} onChange={(e) => set('first', e.target.value)} />
            <Input label="Last Name" placeholder="Last Name" autoComplete="family-name" value={v.last} error={errors.last} onChange={(e) => set('last', e.target.value)} />
            <Input label="Email Address" placeholder="johndoe@email.com" type="email" inputMode="email" autoComplete="email"
              value={v.email} disabled={!viaPhone} readOnly={!viaPhone} error={errors.email} onChange={(e) => set('email', e.target.value)} />
            <Input label="Phone Number" placeholder="98765 43210" inputMode="tel" autoComplete="tel-national" prefix={<span className="phone-prefix"><IndiaFlag />+91</span>}
              value={v.phone} disabled={viaPhone} readOnly={viaPhone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} />
            <Input label="Date of Birth (Optional)" placeholder="Select a Date" readOnly value={dob ? formatDate(dob) : ''} error={errors.dob}
              trailing={<CalendarIcon />} aria-haspopup="dialog" onClick={() => setPicker(true)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicker(true) } }} />
            <div className="terms">
              <Checkbox size={16} label="I agree to the Privacy Policy and Terms and Conditions" checked={terms} error={!!errors.terms} onChange={(c) => { setTerms(c); setErrors((e) => ({ ...e, terms: undefined })) }} />
              <p className="t-14-regular">
                I acknowledge that I have read, understood, and agree to the{' '}
                <button type="button" className="link" onClick={() => nav('/about/privacy')}>Privacy Policy</button> and{' '}
                <button type="button" className="link" onClick={() => nav('/about/terms')}>Terms and Conditions</button>
              </p>
            </div>
            {errors.terms && <p className="terms__error t-12-regular" role="alert">{errors.terms}</p>}
          </div>
        </div>
      </form>
      <div className="screen__footer">
        <Button type="submit" form="register-form" block>Continue</Button>
      </div>

      <BottomSheet open={picker} onClose={() => setPicker(false)} title="" label="Choose Date of Birth" className="sheet--picker"
        footer={<Button block onClick={() => { setDob(wheel); setErrors((e) => ({ ...e, dob: undefined })); setPicker(false) }}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
      </BottomSheet>
    </div>
  )
}
