import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRightIcon, BellIcon, UserIcon, LetterIcon, PhoneIcon, CalendarIcon, TrashBin2Icon, Logout2Icon, PenIcon, MagnifierIcon, UsersGroupRoundedIcon, DangerCircleIcon } from '@solar-icons/react/linear'
import { Button, IconButton, Spinner, type ButtonVariant } from '../../../components/Button'
import { Input, Textarea, OtpInput } from '../../components/Field'
import { Checkbox, Toggle, Chip } from '../../components/Controls'
import { Header, MenuList, MenuItem, Avatar, Badge, Banner } from '../../components/Display'
import { BottomSheet, Dialog, Select, useToast } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { formatDate } from '../../../lib/date'
import './kit.css'

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="kit__section">
    <h2 className="t-12-semibold text-secondary">{title}</h2>
    <div className="kit__row">{children}</div>
  </section>
)

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'tertiary', 'ghost', 'destructive-primary', 'destructive-secondary', 'destructive-tertiary', 'destructive-ghost']

// Hidden dev page (/#/kit): every component and state, for checking against Figma in both themes.
export function Kit() {
  const nav = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [otpErr, setOtpErr] = useState(0)
  const [agree, setAgree] = useState(false)
  const [push, setPush] = useState(true)
  const [chip, setChip] = useState('Installation')
  const [duration, setDuration] = useState<string | null>(null)
  const [sheet, setSheet] = useState(false)
  const [picker, setPicker] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [dob, setDob] = useState(new Date(1988, 7, 14))
  const emailErr = email && !/^\S+@\S+\.\S+$/.test(email) ? 'Enter a valid email address' : undefined

  const checkOtp = (v: string) => {
    setOtp(v)
    if (v.length < 6) return
    if (v === '123456') { toast({ tone: 'success', message: 'Code verified' }); setOtp('') }
    else setOtpErr((n) => n + 1)
  }

  return (
    <div className="kit">
      <Header title="Component Kit" onBack={() => nav('/')} actions={[{ icon: BellIcon, label: 'Notifications', onClick: () => toast({ tone: 'info', message: 'Header action' }) }]} />
      <div className="kit__body">
        <Section title="Buttons · 48">
          {VARIANTS.map((v) => <Button key={v} variant={v} block>{v}</Button>)}
          <Button block trailingIcon={ArrowRightIcon}>Continue</Button>
          <Button block disabled>Disabled</Button>
          <Button block loading>Loading</Button>
        </Section>
        <Section title="Buttons · 40 / 32 / 28, Icon Buttons">
          <div className="kit__inline">
            <Button size={40}>Size 40</Button><Button size={32} variant="secondary">Size 32</Button><Button size={28} variant="tertiary">Size 28</Button>
          </div>
          <div className="kit__inline">
            <IconButton icon={PenIcon} label="Edit" variant="primary" />
            <IconButton icon={PenIcon} label="Edit" />
            <IconButton icon={PenIcon} label="Edit" variant="tertiary" />
            <IconButton icon={TrashBin2Icon} label="Delete" variant="destructive-secondary" />
            <IconButton icon={PenIcon} label="Edit" disabled />
            <Spinner /><Spinner size="lg" />
          </div>
        </Section>
        <Section title="Inputs">
          <Input label="Email" type="email" inputMode="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={emailErr} helper="We'll send a verification code" />
          <Input size={56} placeholder="Mobile Number" inputMode="tel" leadingIcon={PhoneIcon} />
          <Input label="Phone (Disabled)" value="+91 98450 21736" disabled readOnly />
          <Input label="Search" placeholder="Search FAQs" leadingIcon={MagnifierIcon} />
          <Textarea label="Feedback" placeholder="Tell Us What You Think" helper="Optional" />
          <Select label="Duration" value={duration} onChange={setDuration} placeholder="Select Duration"
            options={[{ value: '7', label: 'Last 7 Days' }, { value: '30', label: 'Last 30 Days' }, { value: '90', label: 'Last 90 Days' }, { value: 'custom', label: 'Custom' }]} />
        </Section>
        <Section title="OTP (123456 Is Correct; Others Shake)">
          <OtpInput value={otp} onChange={checkOtp} error={otpErr > 0 && otp.length === 6 && 'Incorrect code. Check the code and try again.'} errorKey={otpErr} />
          <OtpInput value="12" onChange={() => {}} disabled label="Disabled Code" />
        </Section>
        <Section title="Checkbox, Toggle, Chips">
          <Checkbox checked={agree} onChange={setAgree}>I Agree to the Terms &amp; Conditions</Checkbox>
          <Checkbox checked={false} onChange={() => {}} error size={16}>Error State</Checkbox>
          <Checkbox checked onChange={() => {}} disabled>Disabled Checked</Checkbox>
          <Toggle label="Push Notifications" checked={push} onChange={setPush} />
          <Toggle label="Disabled" checked={false} onChange={() => {}} disabled />
          <div className="kit__inline">
            {['Installation', 'Cleaning', 'Billing'].map((c) => <Chip key={c} selected={chip === c} onClick={() => setChip(c)}>{c}</Chip>)}
            <Chip selected={false} onClick={() => {}} disabled>Disabled</Chip>
          </div>
        </Section>
        <Section title="Avatar, Badges">
          <div className="kit__inline">
            <Avatar name="Arjun Mehta" size={88} /><Avatar name="Arjun Mehta" /><Avatar name="John Smith" size={40} /><Avatar name="J S" size={32} />
          </div>
          <div className="kit__inline">
            <Badge tone="warning" icon={DangerCircleIcon}>Verification Pending</Badge>
            {(['neutral', 'info', 'success', 'error'] as const).map((t) => <Badge key={t} tone={t}>{t}</Badge>)}
            {(['info', 'success', 'warning', 'error'] as const).map((t) => <Badge key={t} tone={t} fill="filled" showIcon={false}>{t}</Badge>)}
          </div>
        </Section>
        <Section title="Menu">
          <MenuList title="Account">
            <MenuItem icon={UserIcon} label="Name" value="Arjun Mehta" onClick={() => setSheet(true)} />
            <MenuItem icon={CalendarIcon} label="Date of Birth" value={formatDate(dob)} onClick={() => setPicker(true)} />
            <MenuItem icon={LetterIcon} label="Email Address" subtext="arjun.mehta@gmail.com" badge={<Badge tone="warning" icon={DangerCircleIcon}>Verification Pending</Badge>} onClick={() => setDialog(true)} />
            <MenuItem icon={BellIcon} label="Push Notifications" trailing={<Toggle label="Push Notifications" hideLabel checked={push} onChange={setPush} />} />
          </MenuList>
          <MenuList>
            <MenuItem icon={UsersGroupRoundedIcon} label="Family Sharing" tone="brand" onClick={() => {}} />
            <MenuItem icon={TrashBin2Icon} label="Delete Account" tone="danger" onClick={() => {}} />
            <MenuItem icon={Logout2Icon} label="Sign Out" tone="danger" onClick={() => {}} />
          </MenuList>
        </Section>
        <Section title="Banners">
          <Banner tone="error" title="Verification Locked">Too many attempts. Try again in 14:59.</Banner>
          <Banner tone="info" title="Info Banner" action={{ label: 'Learn More', onClick: () => {} }}>Supporting text.</Banner>
          <Banner tone="success" title="Success Banner" />
          <Banner tone="warning" title="Warning Banner" />
        </Section>
        <Section title="Overlays and Toasts">
          <Button variant="secondary" block onClick={() => setSheet(true)}>Open Bottom Sheet</Button>
          <Button variant="secondary" block onClick={() => setPicker(true)}>Open Date Picker</Button>
          <Button variant="secondary" block onClick={() => setDialog(true)}>Open Dialog</Button>
          <div className="kit__inline">
            <Button size={32} variant="secondary" onClick={() => toast({ tone: 'success', message: 'Name updated' })}>Success Toast</Button>
            <Button size={32} variant="secondary" onClick={() => toast({ tone: 'info', message: 'Report will be emailed', description: 'Usually within 5 minutes' })}>Info Toast</Button>
            <Button size={32} variant="secondary" onClick={() => toast({ tone: 'error', message: 'Something went wrong' })}>Error Toast</Button>
          </div>
        </Section>
      </div>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Update Name"
        footer={<Button block disabled>Save</Button>}>
        <Input label="First Name" defaultValue="Arjun" />
        <Input label="Last Name" defaultValue="Mehta" />
      </BottomSheet>
      <BottomSheet open={picker} onClose={() => setPicker(false)} title="Date of Birth"
        footer={<Button block onClick={() => setPicker(false)}>Done</Button>}>
        <WheelDatePicker value={dob} onChange={setDob} />
      </BottomSheet>
      <Dialog open={dialog} onClose={() => setDialog(false)} title="Email Not Verified"
        actions={<>
          <Button size={40} onClick={() => { setDialog(false); toast({ tone: 'success', message: 'Verification email sent' }) }}>Yes, Send Email</Button>
          <Button size={40} variant="tertiary" onClick={() => setDialog(false)}>No, Cancel</Button>
        </>}>
        Your email address has not been verified yet. Would you like to verify it now?
      </Dialog>
    </div>
  )
}
