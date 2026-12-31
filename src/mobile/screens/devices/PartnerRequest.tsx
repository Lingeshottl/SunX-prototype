import { useState } from 'react'
import { CheckCircleIcon, InfoCircleIcon } from '@solar-icons/react/linear'
import { Button } from '../../../components/Button'
import { BottomSheet, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../../app/session'
import { phoneField } from '../../../lib/validate'
import type { useDevices } from './Devices'
import { CodeStep } from '../onboarding/CodeStep'
import '../onboarding/onboarding.css'
import '../profile/profile.css'

// shortcut: one demo request; the partner's request arrives from the server (and as a notification) once there is one.
const RIGHTS = ['Edit device details', 'Change inverter and battery settings', 'Update data logger Wi-Fi']

/** SX-078. shortcut: demo partner (the installer) until the plant API sends the real association. */
export function partnerOf(d: ReturnType<typeof useDevices>) {
  if (d.plant?.partner !== undefined) return d.plant.partner
  const inv = d.list.find((x) => x.kind === 'inverter')
  return { name: (inv?.kind === 'inverter' && inv.installer?.name) || 'SunPower Solutions', since: inv ? new Date(inv.installedOn).getTime() : Date.now() }
}

/** On Devices, the owner's plants only: the partner is asking for more access. Goes once it is answered. */
export function PartnerRequestBanner({ d }: { d: ReturnType<typeof useDevices> }) {
  const s = useSession()
  const [open, setOpen] = useState(false)
  const partner = partnerOf(d)
  if (d.guest || !d.plant || !partner) return null
  const answered = () => { const u = s.user!; s.update(saveUser(s, { ...u, plants: u.plants!.map((x, i) => (i === d.own ? { ...x, partnerAnswered: true } : x)) })) }
  return <>
    {!d.plant.partnerAnswered && <div className="banner" data-tone="info" data-fill="subtle" role="status">
      <InfoCircleIcon className="banner__icon" aria-hidden />
      <div className="banner__content">
        <p className="banner__title t-14-semibold">{partner.name} Wants to Make Changes</p>
        <p className="banner__text t-12-regular">They're asking for permission to edit this plant's devices and settings.</p>
        <Button size={32} variant="secondary" className="banner__btn" onClick={() => setOpen(true)}>Review Request</Button>
      </div>
    </div>}
    <PartnerRequestSheet open={open} onClose={() => setOpen(false)} onAnswer={answered} partner={partner.name} plant={d.plant.name ?? d.plant.model} />
  </>
}

/** SX-064, opened over Devices: a partner asks to make changes to one plant. Being assigned isn't enough;
 *  only the owner's approval, confirmed by code, grants it. */
function PartnerRequestSheet({ open, onClose, onAnswer, partner, plant }: { open: boolean; onClose: () => void; onAnswer: () => void; partner: string; plant: string }) {
  const toast = useToast()
  const phone = useSession().user?.phone ?? ''
  const [step, setStep] = useState<'review' | 'code' | 'done'>('review')
  const close = () => { onClose(); setStep('review') }

  return (
    <BottomSheet open={open} onClose={close} title={step === 'code' ? 'Confirm Approval' : step === 'done' ? 'Permission Given' : 'Permission Request'}
      footer={step === 'review' ? <>
        <Button block variant="secondary" onClick={() => { toast({ tone: 'info', message: 'Request declined' }); onAnswer(); close() }}>Decline</Button>
        <Button block onClick={() => setStep('code')}>Approve</Button>
      </> : step === 'done' ? <Button block onClick={close}>Done</Button> : undefined}>
      {step === 'code'
        ? <CodeStep title={<>Enter the 6-digit code sent to +91 {phoneField(phone)}</>} onDone={() => { onAnswer(); setStep('done') }} />
        : <div className="request">
          <p className="t-14-regular text-secondary">{step === 'done'
            ? `${partner} can make these changes to ${plant} for the next 24 hours. You can remove their access at any time.`
            : `${partner} can already see ${plant}. They're asking to also make these changes for 24 hours:`}</p>
          <ul>{RIGHTS.map((r) => <li key={r} className="t-14-medium"><CheckCircleIcon aria-hidden />{r}</li>)}</ul>
        </div>}
    </BottomSheet>
  )
}
