import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { CalendarIcon } from '@solar-icons/react/linear'
import { Banner, Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { BottomSheet, useToast } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { useSession, type User } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { formatDate } from '../../lib/date'
import { isEmail, isName, parseContact, phoneField } from '../../lib/validate'
import { SI_ID, SI_PLANTS } from '../../lib/siPlants'
import { findCustomer, isWaiting, type SiRequest } from '../../lib/customers'
import '../onboarding/onboarding.css'
import './si.css'

type Contact = { email: string; phone: string; edit?: number /* the request being corrected */ }
// shortcut: placeholder consent wording; swap in the approved legal text (PART-04) when it lands.
const CONSENT = 'By continuing, the customer agrees that their installer may set up this plant for them, and may see the plant\'s data and contact them about it for as long as the installer is linked to the plant. The customer can remove the installer at any time.'
const CONSENT_YOU = 'By approving, you agree that your installer may set up this plant for you, and may see the plant\'s data and contact you about it for as long as they\'re linked to the plant. You can remove them at any time.'

/** Adds a request, or replaces the one being corrected, and opens it. */
function useSaveRequest() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  return (r: Omit<SiRequest, 'id'>, edit: number | undefined, users: User[], message: string) => {
    const id = edit ?? Math.max(0, ...s.siRequests.map((x) => x.id)) + 1, next = { ...r, id }
    s.update({ users, siRequests: edit === undefined ? [next, ...s.siRequests] : s.siRequests.map((x) => (x.id === edit ? next : x)) })
    haptic('success'); toast({ tone: 'success', message })
    nav('/si/requests', { replace: true, state: { open: id } })
  }
}

/** Add Customer, or correct a request's contact. Email and mobile number together find the account: a registered customer gets an approval
 *  link, a new one gets an account first. */
export function SiCustomer() {
  const nav = useNavigate()
  const s = useSession()
  const save = useSaveRequest()
  const from = useLocation().state as Contact | null
  const old = s.siRequests.find((r) => r.id === from?.edit)
  const [f, setF] = useState({ email: from?.email ?? '', phone: from?.phone ? phoneField(from.phone) : '' })
  const [err, setErr] = useState<{ email?: string; phone?: string; match?: boolean }>({})
  const set = (k: 'email' | 'phone') => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setErr({ ...err, [k]: undefined, match: false }) }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const email = f.email.trim().toLowerCase(), c = parseContact(f.phone), phone = c?.kind === 'phone' ? c.value : ''
    const errs = {
      email: !email ? 'Enter the customer\'s email address' : !isEmail(email) ? 'Enter a valid email address' : undefined,
      phone: !f.phone.trim() ? 'Enter the customer\'s mobile number' : !phone ? 'Enter a valid 10-digit mobile number' : undefined,
    }
    if (errs.email || errs.phone) { setErr(errs); haptic('error'); return }
    // The account this request created is the one being corrected, so it doesn't count as someone else's.
    const mine = old?.kind === 'new' ? s.users.find((u) => u.phone === old.phone) : undefined, others = s.users.filter((u) => u !== mine)
    const found = findCustomer([...others.map((u) => ({ name: `${u.firstName} ${u.lastName}`, email: u.email, phone: u.phone })),
      ...SI_PLANTS.map((p) => ({ name: p.customer, email: p.email, phone: p.phone }))], email, phone)
    if (found.kind === 'mismatch') { setErr({ match: true }); haptic('error'); return }
    if (found.kind === 'registered') {
      const { name } = found.account
      save({ name, email, phone, kind: 'registered', at: [Date.now()] }, old?.id, others, `Approval link sent to ${name}`)
    } else if (old && mine) save({ ...old, email, phone }, old.id, s.users.map((u) => (u === mine ? { ...u, email, phone } : u)), 'Customer details updated')
    else {
      const state: Contact = { email, phone, edit: old?.id }
      nav('/si/customer', { replace: true, state }) // so Back shows what was typed
      nav('/si/customer/account', { state })
    }
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form id="customer-form" className="screen__body onb__form" onSubmit={submit} noValidate>
        <div className="onb__intro">
          <h1 className="t-23-semibold">{old ? 'Edit Request' : 'Add Customer'}</h1>
          <p className="t-14-regular text-secondary">{old ? 'Correct the email address or mobile number. If it belongs to a registered customer, we\'ll send them a new approval link.'
            : 'Enter the customer\'s email address and mobile number. If they\'re already registered, we\'ll send them a link to approve this setup.'}</p>
        </div>
        <Input label="Email Address" placeholder="johndoe@email.com" type="email" inputMode="email" autoComplete="off" value={f.email} onChange={set('email')} error={err.email} />
        <Input label="Mobile Number" placeholder="98765 43210" prefix="+91" inputMode="tel" autoComplete="off" value={f.phone} onChange={set('phone')} error={err.phone} />
        {err.match && <Banner tone="error" title="This Combination Doesn't Exist">Please try a different email address or mobile number.</Banner>}
      </form>
      <div className="screen__footer"><Button type="submit" form="customer-form" block>Continue</Button></div>
    </div>
  )
}

/** Neither the email nor the mobile number is registered: the partner creates the customer's account. shortcut: the contact isn't verified
 *  here; the customer proves it with a code when they first sign in. */
export function SiCustomerAccount() {
  const nav = useNavigate()
  const s = useSession()
  const save = useSaveRequest()
  const c = (useLocation().state as Contact | null) ?? { email: 'new.customer@gmail.com', phone: '9876501234' } // opened from the page list
  const [v, setV] = useState({ first: '', last: '' })
  const [dob, setDob] = useState<Date | null>(null)
  const [wheel, setWheel] = useState(() => new Date())
  const [picker, setPicker] = useState(false)
  const [err, setErr] = useState<{ first?: string; last?: string; dob?: string }>({})
  const set = (k: 'first' | 'last') => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); setErr({ ...err, [k]: undefined }) }
  const name = (x: string, what: string) => (!x.trim() ? `Enter the customer's ${what}` : !isName(x) ? 'Use letters only' : undefined)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs = { first: name(v.first, 'first name'), last: name(v.last, 'last name'),
      dob: !dob ? 'Choose the customer\'s date of birth' : dob > new Date() ? 'Date of birth can\'t be in the future' : undefined }
    if (Object.values(errs).some(Boolean)) { setErr(errs); haptic('error'); return }
    const user: User = { firstName: v.first.trim(), lastName: v.last.trim(), email: c.email, phone: c.phone, dob, emailVerified: false }
    save({ name: `${user.firstName} ${user.lastName}`, email: c.email, phone: c.phone, kind: 'new', at: [Date.now()] }, c.edit, [...s.users, user], 'Customer account created')
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form id="account-form" className="screen__body onb__form" onSubmit={submit} noValidate>
        <div className="onb__intro">
          <h1 className="t-23-semibold">Create Customer Account</h1>
          <p className="t-14-regular text-secondary">This customer is new to SunX. Create their account to add a plant.</p>
        </div>
        <Input label="Email Address" value={c.email} disabled readOnly />
        <Input label="Mobile Number" prefix="+91" value={phoneField(c.phone)} disabled readOnly />
        <Input label="First Name" placeholder="First Name" autoComplete="off" value={v.first} onChange={set('first')} error={err.first} />
        <Input label="Last Name" placeholder="Last Name" autoComplete="off" value={v.last} onChange={set('last')} error={err.last} />
        <Input label="Date of Birth" placeholder="Select a Date" readOnly value={dob ? formatDate(dob) : ''} error={err.dob}
          trailing={<CalendarIcon />} aria-haspopup="dialog" onClick={() => setPicker(true)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicker(true) } }} />
        <p className="t-12-regular text-secondary">{CONSENT}</p>
      </form>
      <div className="screen__footer"><Button type="submit" form="account-form" block>Create Account</Button></div>
      <BottomSheet open={picker} onClose={() => setPicker(false)} title="" label="Choose Date of Birth" className="sheet--picker"
        footer={<Button block onClick={() => { setDob(wheel); setErr({ ...err, dob: undefined }); setPicker(false) }}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
      </BottomSheet>
    </div>
  )
}

/** What the link sent to a registered customer opens. shortcut: no message is sent, so it's reached from the page list and picks the newest
 *  waiting request; the real link carries its own code and needs the customer signed in. */
export function SiApprove() {
  const nav = useNavigate()
  const s = useSession()
  const asked = useSearchParams()[0].get('request')
  const [r] = useState(() => s.siRequests.find((x) => isWaiting(x) && (!asked || x.id === Number(asked))))
  const [answer, setAnswer] = useState<'approved' | 'declined' | null>(null)
  const reply = (to: 'approved' | 'declined') => {
    haptic('success'); setAnswer(to)
    s.update({ siRequests: s.siRequests.map((x) => (x.id !== r!.id ? x : to === 'approved' ? { ...x, at: [...x.at, Date.now()] } : { ...x, declinedAt: Date.now() })) })
  }
  const title = !r ? 'Link Unavailable' : answer === 'approved' ? 'Setup Approved' : answer === 'declined' ? 'Setup Declined' : 'Approve Plant Setup'
  const installer = s.user ? `${s.user.firstName} ${s.user.lastName}` : 'Your Installer'

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body onb__form">
        <div className="onb__intro">
          <h1 className="t-23-semibold">{title}</h1>
          <p className="t-14-regular text-secondary">{!r ? 'This link has already been used or replaced. Ask your installer to send a new one.'
            : answer === 'approved' ? 'Your installer can now add the plant to your account.' : answer === 'declined' ? 'Nothing was added to your account.'
            : `Hi ${r.name}, your installer wants to add a plant to your SunX account.`}</p>
        </div>
        {r && !answer && <>
          <MenuList><MenuItem label={installer} subtext={`System Integrator · ${SI_ID}`} trailing={null} /></MenuList>
          <p className="t-12-regular text-secondary">{CONSENT_YOU}</p>
        </>}
      </div>
      {r && !answer && <div className="screen__footer si-steps__actions">
        <Button block onClick={() => reply('approved')}>Approve</Button>
        <Button block variant="tertiary" onClick={() => reply('declined')}>Decline</Button>
      </div>}
    </div>
  )
}
