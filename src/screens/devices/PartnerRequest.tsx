import { useState } from 'react'
import { CheckCircleIcon } from '@solar-icons/react/linear'
import { Button } from '../../components/Button'
import { Modal, useToast } from '../../components/Overlay'
import { useSession } from '../../app/session'
import { phoneField } from '../../lib/validate'
import { CodeStep } from '../onboarding/CodeStep'
import '../onboarding/onboarding.css'
import '../profile/profile.css'

// shortcut: one demo request; the partner's request arrives from the server (and as a notification) once there is one.
const RIGHTS = ['Edit device details', 'Change inverter and battery settings', 'Update data logger Wi-Fi']

/** SX-064, opened over General Information: a partner asks to make changes to one plant. Being assigned isn't enough;
 *  only the owner's approval, confirmed by code, grants it. */
export function PartnerRequestSheet({ open, onClose, partner, plant }: { open: boolean; onClose: () => void; partner: string; plant: string }) {
  const toast = useToast()
  const phone = useSession().user?.phone ?? ''
  const [step, setStep] = useState<'review' | 'code' | 'done'>('review')
  const close = () => { onClose(); setStep('review') }

  return (
    <Modal open={open} onClose={close} title={step === 'code' ? 'Confirm Approval' : step === 'done' ? 'Permission Given' : 'Permission Request'}
      footer={step === 'review' ? <>
        <Button block variant="secondary" onClick={() => { toast({ tone: 'info', message: 'Request declined' }); close() }}>Decline</Button>
        <Button block onClick={() => setStep('code')}>Approve</Button>
      </> : step === 'done' ? <Button block onClick={close}>Done</Button> : undefined}>
      {step === 'code'
        ? <CodeStep title={<>Enter the 6-digit code sent to +91 {phoneField(phone)}</>} onDone={() => setStep('done')} />
        : <div className="request">
          <p className="t-14-regular text-secondary">{step === 'done'
            ? `${partner} can make these changes to ${plant} for the next 24 hours. You can remove their access at any time.`
            : `${partner} can already see ${plant}. They're asking to also make these changes for 24 hours:`}</p>
          <ul>{RIGHTS.map((r) => <li key={r} className="t-14-medium"><CheckCircleIcon aria-hidden />{r}</li>)}</ul>
        </div>}
    </Modal>
  )
}
