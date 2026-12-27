import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { CalendarIcon, DevicesIcon, LetterIcon, PhoneIcon, TrashBinMinimalisticIcon, UserIcon } from '@solar-icons/react/linear'
import { EditPhoto } from '../profile/EditPhoto'
import { Avatar, MenuItem, MenuList } from '../../components/Display'
import { DateInput, Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { isName, phoneField } from '../../lib/validate'
import { formatDate } from '../../lib/date'
import { demoSessions } from '../../lib/sessions'
import { haptic } from '../../lib/haptics'
import '../onboarding/onboarding.css'
import { SettingsHeader } from '../settings/Settings'
import './account.css'

type Sheet = 'name' | 'dob' | null

// Account / Details (Figma 1904:22862) with the name and date-of-birth dialogs. No in-app email verification.
export function Account() {
  const nav = useNavigate()
  const s = useSession()
  const [sheet, setSheet] = useState<Sheet>(null)
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [nameErr, setNameErr] = useState<{ first?: string; last?: string }>({})
  const [dob, setDob] = useState<Date | null>(null)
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

  const devices = (u.sessions ?? demoSessions(new Date())).length

  return (
    <div className="screen">
      <SettingsHeader />
      <div className="screen__body settings">
        <div className="account__who">
          <Avatar name={name} size={56} src={u.photo} />
          <span className="account__name"><span className="t-17-semibold">{name}</span><EditPhoto title="Profile Picture" photo={u.photo} onChange={(photo) => s.update(saveUser(s, { ...u, photo }))} /></span>
        </div>
          <MenuList title="Personal Details">
            <MenuItem icon={UserIcon} label="Name" value={name} onClick={openName} />
            <MenuItem icon={CalendarIcon} label="Date of Birth" value={u.dob ? formatDate(u.dob) : 'Add'} onClick={openDob} />
            <MenuItem icon={PhoneIcon} label="Mobile Number" value={`+91 ${phoneField(u.phone)}`} onClick={() => nav('/account/mobile')} />
            <MenuItem icon={LetterIcon} label="Email Address" value={u.email} onClick={() => nav('/account/email')} />
          </MenuList>
          <MenuList title="Security">
            {/* hidden: SX-065 Privacy & Consent <MenuItem icon={ShieldUserIcon} label="Privacy & Consent" onClick={() => nav('/account/privacy')} /> */}
            <MenuItem icon={DevicesIcon} label="Signed-In Devices" value={devices === 1 ? '1 Device' : `${devices} Devices`} onClick={() => nav('/account/devices')} />
          </MenuList>
          <MenuList><MenuItem icon={TrashBinMinimalisticIcon} label="Delete Account" tone="danger" onClick={() => nav('/account/delete')} /></MenuList>
      </div>

      <Modal size="sm" open={sheet === 'name'} onClose={() => setSheet(null)} title="Name"
        footer={<Button block disabled={!nameChanged} onClick={saveName}>Save</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); if (nameChanged) saveName() }} noValidate>
          <Input label="First Name" autoComplete="given-name" value={first} error={nameErr.first} onChange={(e) => { setFirst(e.target.value); setNameErr((x) => ({ ...x, first: undefined })) }} />
          <Input label="Last Name" autoComplete="family-name" value={last} error={nameErr.last} onChange={(e) => { setLast(e.target.value); setNameErr((x) => ({ ...x, last: undefined })) }} />
        </form>
      </Modal>

      <Modal size="sm" open={sheet === 'dob'} onClose={() => setSheet(null)} title="Date of Birth"
        footer={<Button block disabled={future || dob?.getTime() === u.dob?.getTime()} onClick={saveDob}>Save</Button>}>
        <DateInput label="Date of Birth" value={dob} onChange={setDob} error={future ? "Date of birth can't be in the future" : undefined} />
      </Modal>
    </div>
  )
}
