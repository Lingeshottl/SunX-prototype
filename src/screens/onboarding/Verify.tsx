import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { OtpInput } from '../../components/Field'
import { Banner, Header } from '../../components/Display'
import { useToast } from '../../components/Overlay'
import { findUser, saveUser, useSession, type User } from '../../app/session'
import { DeviceLimitSheet, atLimit } from '../account/SignedInDevices'
import { thisDevice } from '../../lib/sessions'
import { contactTitle, phoneField, type Contact } from '../../lib/validate'
import { verify, mmss, MAX_ATTEMPTS, RESEND_SECONDS } from '../../lib/otp'
import { useCountdown } from '../../lib/useCountdown'
import { haptic } from '../../lib/haptics'
import { graceDaysLeft } from '../../lib/account'
import { liveInvites } from '../family/Invitations'
import { AuthLayout } from './AuthLayout'

type Mode = 'signin' | 'email' | 'update'

// signin: code sent to the mobile/email used on Sign in. email: verifying the contact added at registration
// (the email if they signed in with a mobile number, the mobile number if they signed in with an email).
// update: a signed-in user changing (or verifying) their mobile/email from Account.
export function Verify({ mode }: { mode: Mode }) {
  const s = useSession()
  const target: Contact | null = mode === 'signin' ? s.contact : mode === 'email' ? s.draft && (s.draft.emailVerified ? { kind: 'phone', value: s.draft.phone } : { kind: 'email', value: s.draft.email }) : s.change?.to ?? null
  if (!target) return <Navigate to={mode === 'update' ? '/account' : '/sign-in'} replace />
  return <VerifyForm key={target.value} mode={mode} target={target} />
}

function VerifyForm({ mode, target }: { mode: Mode; target: Contact }) {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [shake, setShake] = useState(0)
  const [full, setFull] = useState<User | null>(null) // account already at the device limit
  const [resendAt, setResendAt] = useState(() => Date.now() + RESEND_SECONDS * 1000)
  const resendLeft = useCountdown(resendAt)
  const lockLeft = useCountdown(s.otp.lockedUntil)
  const locked = lockLeft > 0

  const fail = (msg: string) => { setError(msg); setShake((n) => n + 1); haptic('error') }

  const submit = (value = code) => {
    if (locked) return
    if (value.length < 6) return fail('Enter the 6-digit code')
    const r = verify(s.otp, value, Date.now())
    s.update({ otp: r.state })
    if (r.result === 'locked') { setCode(''); setError(undefined); haptic('error'); return }
    if (r.result === 'wrong') {
      const left = MAX_ATTEMPTS - r.state.attempts
      return fail(`Incorrect code. ${left} ${left === 1 ? 'attempt' : 'attempts'} left.`)
    }
    haptic('success')
    if (mode === 'update') {
      const u = s.user!
      const next = target.kind === 'phone' ? { ...u, phone: target.value } : { ...u, email: target.value, emailVerified: true }
      s.update(saveUser(s, next)) // keep `change`: see the navigation note below
      toast({ tone: 'success', message: target.kind === 'phone' ? 'Your mobile number has been updated.'
        : target.value === u.email ? 'Your email has been verified.' : 'Your email has been updated.' })
      return nav(-s.change!.steps)
    }
    if (mode === 'email') {
      const user = { ...s.draft!, emailVerified: true }
      // Don't clear draft/contact here: the router applies navigation as a transition, so this screen would
      // re-render first, find no target and bounce to /sign-in. Leftovers are overwritten on the next sign-in.
      s.update({ users: [...s.users, user], user })
      return nav('/home', { replace: true })
    }
    let existing = findUser(s.users, target)
    if (existing?.deletedAt) {
      if (graceDaysLeft(existing.deletedAt) > 0) { s.update({ user: existing }); return nav('/account/restore', { replace: true }) }
      const gone = existing // past the grace period: the account is gone, so this sign-in starts fresh
      s.update({ users: s.users.filter((x) => x !== gone) }); existing = undefined
    }
    if (existing && atLimit(existing)) return setFull(existing)
    if (existing) {
      const list = existing.sessions
      const user = list && !list.some((x) => x.current) // signed out everywhere before: this device joins the list again
        ? { ...existing, sessions: [...list, thisDevice(new Date(), Math.max(0, ...list.map((x) => x.id)) + 1)] } : existing
      s.update({ users: s.users.map((x) => (x === existing ? user : x)), user })
      return nav(liveInvites(user).length ? '/invited' : '/home', { replace: true }) // family invitations waiting: show them first
    }
    nav('/register', { replace: true })
  }

  const resend = () => {
    setResendAt(Date.now() + RESEND_SECONDS * 1000)
    setCode(''); setError(undefined)
    toast({ tone: 'info', message: `New code sent to ${contactTitle(target)}` })
  }

  const phone = target.kind === 'phone'
  const body = <>
    {locked && <Banner tone="error" fill="filled" title="Verification Locked">Too many wrong codes. Try again in {mmss(lockLeft)}.</Banner>}
    <form className="onb__content" onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
      {mode !== 'update' && <div className="onb__intro">
        <h1 className="t-23-semibold">Enter the 6-digit code sent to<br />{contactTitle(target)}</h1>
      </div>}
      <OtpInput value={code} disabled={locked} autoFocus error={error} errorKey={shake}
        onChange={(v) => { setCode(v); setError(undefined); if (v.length === 6) submit(v) }} />
      <div className="otp-screen__msg t-14-medium" aria-live="polite">
        <span>Didn't Receive?</span>
        {locked ? <span>Request Code in {mmss(lockLeft)}</span>
          : resendLeft > 0 ? <span>Request Code in {mmss(resendLeft)}</span>
          : <button type="button" className="link" onClick={resend}>Resend Code</button>}
      </div>
      <div className="onb__actions"><Button type="submit" block={mode !== 'update'} disabled={locked}>Continue</Button></div>
    </form>
    <DeviceLimitSheet key={full?.email} user={full} onCancel={() => { setFull(null); nav('/sign-in', { replace: true }) }} />
  </>
  return mode === 'update' ? (
    <div className="screen">
      <Header title={`Enter the 6-digit code sent to ${phone ? `+91 ${phoneField(target.value)}` : target.value} to verify your ${phone ? 'mobile number' : 'email'}`} onBack={() => nav(-1)} />
      <div className="screen__body onb__content">{body}</div>
    </div>
  ) : <AuthLayout title="Enter Code" onBack={() => nav(-1)}>{body}</AuthLayout>
}
