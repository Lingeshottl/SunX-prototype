import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { Banner, Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { isEmail, parseContact, phoneField } from '../../lib/validate'
import { SI_ID, SI_PLANTS } from '../../lib/siPlants'
import { findCustomer, isWaiting, type SiRequest } from '../../lib/customers'
import '../onboarding/onboarding.css'
import './si.css'

type Contact = { email: string; phone: string; edit?: number /* the request being corrected */ }
// shortcut: placeholder consent wording; swap in the approved legal text (PART-04) when it lands.
const CONSENT = 'By approving, you agree that your installer may set up this plant for you, and may see the plant\'s data and contact you about it for as long as they\'re linked to the plant. You can remove them at any time.'

/** Add Customer, or correct a request's contact. Email and mobile number together find the customer's account, and they get an
 *  approval link. Customers create their own account in the app first. */
export function SiCustomer() {
  return <CustomerForm key={useLocation().search} /> // the page list can switch to the failed demo while this is open
}

function CustomerForm() {
  const nav = useNavigate()
  const s = useSession()
  const toast = useToast()
  const failed = useSearchParams()[0].get('state') === 'mismatch' // demo from the page list: a registered number with a mistyped email
  const state = useLocation().state as Contact | null
  const from: Contact | null = failed ? { email: 'rohan.sharma@exmaple.com', phone: '9845012345' } : state
  const old = s.siRequests.find((r) => r.id === from?.edit)
  const [f, setF] = useState({ email: from?.email ?? '', phone: from?.phone ? phoneField(from.phone) : '' })
  const [err, setErr] = useState<{ email?: string; phone?: string; match?: boolean }>({ match: failed })
  const set = (k: 'email' | 'phone') => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setErr({ ...err, [k]: undefined, match: false }) }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const email = f.email.trim().toLowerCase(), c = parseContact(f.phone), phone = c?.kind === 'phone' ? c.value : ''
    const errs = {
      email: !email ? 'Enter the customer\'s email address' : !isEmail(email) ? 'Enter a valid email address' : undefined,
      phone: !f.phone.trim() ? 'Enter the customer\'s mobile number' : !phone ? 'Enter a valid 10-digit mobile number' : undefined,
    }
    if (errs.email || errs.phone) { setErr(errs); haptic('error'); return }
    const found = findCustomer([...s.users.map((u) => ({ name: `${u.firstName} ${u.lastName}`, email: u.email, phone: u.phone })),
      ...SI_PLANTS.map((p) => ({ name: p.customer, email: p.email, phone: p.phone }))], email, phone)
    if (!found) { setErr({ match: true }); haptic('error'); return }
    const id = old?.id ?? Math.max(0, ...s.siRequests.map((r) => r.id)) + 1, next: SiRequest = { id, name: found.name, email, phone, at: [Date.now()] }
    s.update({ siRequests: old ? s.siRequests.map((r) => (r.id === id ? next : r)) : [next, ...s.siRequests] })
    haptic('success'); toast({ tone: 'success', message: `Approval link sent to ${found.name}` })
    nav('/si/requests', { replace: true, state: { open: id } })
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form id="customer-form" className="screen__body onb__form" onSubmit={submit} noValidate>
        <div className="onb__intro">
          <h1 className="t-23-semibold">{old ? 'Edit Request' : 'Add Customer'}</h1>
          <p className="t-14-regular text-secondary">{old ? 'Correct the email address or mobile number. We\'ll send the customer a new approval link.'
            : 'Enter the email address and mobile number the customer registered with. We\'ll send them a link to approve this setup.'}</p>
        </div>
        <Input label="Email Address" placeholder="johndoe@email.com" type="email" inputMode="email" autoComplete="off" value={f.email} onChange={set('email')} error={err.email} />
        <Input label="Mobile Number" placeholder="98765 43210" prefix="+91" inputMode="tel" autoComplete="off" value={f.phone} onChange={set('phone')} error={err.phone} />
        {err.match && <Banner tone="error" title="This Combination Doesn't Exist">Please try a different email address or mobile number.</Banner>}
      </form>
      <div className="screen__footer"><Button type="submit" form="customer-form" block>Continue</Button></div>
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
          <p className="t-12-regular text-secondary">{CONSENT}</p>
        </>}
      </div>
      {r && !answer && <div className="screen__footer si-steps__actions">
        <Button block onClick={() => reply('approved')}>Approve</Button>
        <Button block variant="tertiary" onClick={() => reply('declined')}>Decline</Button>
      </div>}
    </div>
  )
}
