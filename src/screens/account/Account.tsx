import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { CalendarIcon, DangerCircleIcon, LetterIcon, PhoneIcon, TrashBinMinimalisticIcon, UserIcon } from '@solar-icons/react/linear'
import { EditPhoto } from '../profile/EditPhoto'
import { Avatar, Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { BottomSheet, Dialog } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { saveUser, useSession } from '../../app/session'
import { isName, phoneField } from '../../lib/validate'
import { formatDate } from '../../lib/date'
import { haptic } from '../../lib/haptics'
import '../onboarding/onboarding.css'
import '../profile/profile.css'

type Sheet = 'name' | 'dob' | 'picker' | 'verify' | null

// Account / Details (Figma 1904:22862) with the name, date-of-birth and email-not-verified overlays.
export function Account() {
  const nav = useNavigate()
  const s = useSession()
  const [sheet, setSheet] = useState<Sheet>(null)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [nameErr, setNameErr] = useState<{ first?: string; last?: string }>({})
  const [dob, setDob] = useState<Date | null>(null)
  const [wheel, setWheel] = useState(() => new Date())
  const u = s.user
  if (!u) return <Navigate to="/sign-in" replace />
  const name = `${u.firstName} ${u.lastName}`

  const openName = () => { setFirst(u.firstName); setLast(u.lastName); setNameErr({}); setSheet('name') }
  const saveName = () => {
    const check = (v: string, what: string) => !v.trim() ? `Enter your ${what}` : !isName(v) ? 'Use letters only' : undefined
    const errs = { first: check(first, 'first name'), last: check(last, 'last name') }
    if (errs.first || errs.last) { setNameErr(errs); haptic('error'); return }
    s.update(saveUser(s, { ...u, firstName: first.trim(), lastName: last.trim() }))
    setSheet(null)
  }
  const nameChanged = first.trim() !== u.firstName || last.trim() !== u.lastName

  const future = !!dob && dob > new Date()
  const openDob = () => { setDob(u.dob); setSheet('dob') }
  const saveDob = () => { s.update(saveUser(s, { ...u, dob })); setSheet(null) }

  // steps: how many screens to pop after the OTP succeeds (entry page + OTP, or OTP only).
  const verifyEmail = () => { s.update({ change: { to: { kind: 'email', value: u.email }, steps: 1 } }); setSheet(null); nav('/account/verify') }

  return (
    <div className="screen">
      <Header center title="Account" onBack={() => nav(-1)} />
      <div className="screen__body profile">
        <div className="account__avatar"><Avatar name={name} size={88} src={u.photo} /><EditPhoto /></div>
        <div className="profile__menu">
          <MenuList>
            <MenuItem icon={UserIcon} label="Name" value={name} onClick={openName} />
            <MenuItem icon={CalendarIcon} label="Date of Birth" value={u.dob ? formatDate(u.dob) : 'Add'} onClick={openDob} />
            <MenuItem icon={PhoneIcon} label="Mobile Number" value={`+91 ${phoneField(u.phone)}`} onClick={() => nav('/account/mobile')} />
            {u.emailVerified
              ? <MenuItem icon={LetterIcon} label="Email Address" value={u.email} onClick={() => nav('/account/email')} />
              : <MenuItem icon={LetterIcon} label="Email Address" subtext={u.email} onClick={() => setSheet('verify')}
                  badge={<Badge tone="warning" icon={DangerCircleIcon}>Verification pending</Badge>} />}
          </MenuList>
          <MenuList><MenuItem icon={TrashBinMinimalisticIcon} label="Delete Account" tone="danger" onClick={() => nav('/account/delete')} /></MenuList>
        </div>
      </div>

      <BottomSheet open={sheet === 'name'} onClose={() => setSheet(null)} title="Name"
        footer={<Button block disabled={!nameChanged} onClick={saveName}>Save</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); if (nameChanged) saveName() }} noValidate>
          <Input label="First name" autoComplete="given-name" value={first} error={nameErr.first} onChange={(e) => { setFirst(e.target.value); setNameErr((x) => ({ ...x, first: undefined })) }} />
          <Input label="Last name" autoComplete="family-name" value={last} error={nameErr.last} onChange={(e) => { setLast(e.target.value); setNameErr((x) => ({ ...x, last: undefined })) }} />
        </form>
      </BottomSheet>

      <BottomSheet open={sheet === 'dob'} onClose={() => setSheet(null)} title="Date of birth"
        footer={<Button block disabled={future || dob?.getTime() === u.dob?.getTime()} onClick={saveDob}>Save</Button>}>
        <Input label="Date of birth" placeholder="Select a date" readOnly value={dob ? formatDate(dob) : ''} error={future ? "Date of birth can't be in the future" : undefined} trailing={<CalendarIcon />} aria-haspopup="dialog"
          onClick={() => { setWheel(dob ?? new Date()); setSheet('picker') }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setWheel(dob ?? new Date()); setSheet('picker') } }} />
      </BottomSheet>

      <BottomSheet open={sheet === 'picker'} onClose={() => setSheet('dob')} title="" label="Choose date of birth" className="sheet--picker"
        footer={<Button block onClick={() => { setDob(wheel); setSheet('dob') }}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
      </BottomSheet>

      <Dialog open={sheet === 'verify'} onClose={() => setSheet(null)} title="Email not verified"
        actions={<><Button block size={40} onClick={verifyEmail}>Yes, Send Email</Button>
          <Button block size={40} variant="tertiary" onClick={() => setSheet(null)}>No, Cancel</Button></>}>
        Your email address has not been verified yet. Would you like to verify it now?
      </Dialog>
    </div>
  )
}
