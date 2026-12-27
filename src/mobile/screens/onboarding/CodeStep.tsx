import { useState, type ReactNode } from 'react'
import { OtpInput } from '../../components/Field'
import { haptic } from '../../../lib/haptics'
import { DEMO_CODE } from '../../../lib/otp'
import './onboarding.css'

/** A one-off 6-digit approval code (not a sign-in): the code entry from Verify, without its resend timer or lockout.
 *  shortcut: checks the demo code locally; the server checks it and limits attempts once there is one. */
export function CodeStep({ title, children, onDone }: { title: ReactNode; children?: ReactNode; onDone: () => void }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [shake, setShake] = useState(0)
  const submit = (v: string) => {
    if (v === DEMO_CODE) { haptic('success'); onDone(); return }
    haptic('error'); setError('Incorrect code. Check it and try again.'); setShake((n) => n + 1)
  }
  return (
    <div className="onb__content">
      <h1 className="t-23-semibold">{title}</h1>
      {children}
      <OtpInput value={code} autoFocus error={error} errorKey={shake} onChange={(v) => { setCode(v); setError(undefined); if (v.length === 6) submit(v) }} />
    </div>
  )
}
