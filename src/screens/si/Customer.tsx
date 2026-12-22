import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Banner, Header } from '../../components/Display'
import { Input, Textarea } from '../../components/Field'
import { Button } from '../../components/Button'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { isEmail, isName, phoneField } from '../../lib/validate'
import { SI_PLANTS } from '../../lib/siPlants'
import { CodeStep } from '../onboarding/CodeStep'
import '../onboarding/onboarding.css'

export type CustomerDraft = { name: string; phone: string; email: string; address: string }
// shortcut: placeholder consent wording; swap in the approved legal text (PART-04) when it lands.
const CONSENT = 'By continuing, the customer agrees that their installer may set up this plant for them, and may see the plant\'s data and contact them about it for as long as the installer is linked to the plant. The customer can remove the installer at any time.'
const isPhone = (v: string) => /^[6-9]\d{9}$/.test(v)

/** SX-074: the partner enters the customer's details; the customer's consent covers this onboarding and continued contact while linked. */
export function SiCustomer() {
  const nav = useNavigate()
  const s = useSession()
  const [f, setF] = useState<CustomerDraft>({ name: '', phone: '', email: '', address: '' })
  const [tried, setTried] = useState(false)
  const err = {
    name: !isName(f.name) ? 'Enter the customer\'s name' : undefined,
    phone: !isPhone(f.phone) ? 'Enter a 10-digit mobile number' : undefined,
    email: f.email && !isEmail(f.email) ? 'Enter a valid email address' : undefined,
    address: f.address.trim().length < 10 ? 'Enter the full installation address' : undefined,
  }
  const existing = isPhone(f.phone) && (SI_PLANTS.some((p) => p.phone === f.phone) || s.users.some((u) => u.phone === f.phone))
  const set = (k: keyof CustomerDraft) => (e: { target: { value: string } }) => setF({ ...f, [k]: k === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value })
  const send = () => {
    setTried(true)
    if (Object.values(err).some(Boolean)) { haptic('error'); return }
    nav('/si/customer/verify', { state: f })
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form className="screen__body onb__form" onSubmit={(e) => { e.preventDefault(); send() }} noValidate>
        <div className="onb__intro">
          <h1 className="t-23-semibold">Add Customer</h1>
          <p className="t-14-regular text-secondary">We'll send the customer a code to approve this setup.</p>
        </div>
        <Input label="Customer Name" autoComplete="off" value={f.name} onChange={set('name')} error={tried ? err.name : undefined} />
        <Input label="Mobile Number" prefix="+91" inputMode="tel" value={f.phone} onChange={set('phone')} error={tried ? err.phone : undefined} />
        {existing && <Banner tone="info" title="Existing Customer">This number already has a SunX account. The new plant will be linked to it.</Banner>}
        <Input label="Email (Optional)" type="email" autoComplete="off" value={f.email} onChange={set('email')} error={tried ? err.email : undefined} />
        <Textarea label="Installation Address" value={f.address} onChange={set('address')} error={tried ? err.address : undefined} />
        <p className="t-12-regular text-secondary">{CONSENT}</p>
      </form>
      <div className="screen__footer"><Button block size={40} onClick={send}>Send for Approval</Button></div>
    </div>
  )
}

/** SX-075: the customer reads the code out to the partner. It approves this one onboarding; it never signs anyone in. */
export function SiCustomerVerify() {
  const nav = useNavigate()
  const c = (useLocation().state as CustomerDraft | null) ?? { name: 'Meera Nair', phone: '9902678901', email: '', address: '3 Whitefield Main Road, Bengaluru 560066' }
  return (
    <div className="screen otp-screen">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body">
        <CodeStep title={<>Enter the code sent to<br />{c.name}, +91 {phoneField(c.phone)}</>} onDone={() => nav('/si/requests', { replace: true, state: c })}>
          <p className="t-14-regular text-secondary">Ask the customer for this code. It approves this setup only and doesn't sign anyone in.</p>
        </CodeStep>
      </div>
    </div>
  )
}
