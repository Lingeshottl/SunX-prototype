import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Toggle } from '../../components/Controls'
import { Button } from '../../components/Button'
import { Dialog, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import '../onboarding/onboarding.css'
import '../profile/profile.css'
import '../settings/settings.css'

// Optional purposes only (PRIV-01/02/08); running the service needs no consent and isn't listed. shortcut: wording awaits legal sign-off.
const PURPOSES = [
  { id: 'tips', label: 'Personalised Energy Tips', sub: 'Use your generation and usage to suggest ways to save more.' },
  { id: 'improve', label: 'Product Improvement', sub: 'Share anonymous app usage so we can fix problems and improve SunX.' },
  { id: 'offers', label: 'Offers and Updates', sub: 'Tell you about new Luminous products, upgrades and offers.' },
] as const

/** SX-065: read the privacy notice, then give or withdraw each optional consent on its own. */
export function Consent() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [withdraw, setWithdraw] = useState<(typeof PURPOSES)[number] | null>(null)
  const u = s.user
  if (!u) return <Navigate to="/sign-in" replace />

  const set = (id: string, on: boolean) => {
    s.update(saveUser(s, { ...u, consent: { ...u.consent, [id]: on } }))
    toast({ tone: 'success', message: on ? 'Consent given' : 'Consent withdrawn' })
  }

  return (
    <div className="screen">
      <Header title="Privacy & Consent" onBack={() => nav(-1)} />
      <div className="screen__body settings">
        <p className="t-14-regular text-secondary">
          Choose what you're happy for us to use your data for. You can change these at any time. Your device data is not shared with anyone without your consent.
        </p>
        <MenuList>
          <MenuItem label="Privacy Notice" onClick={() => nav('/about/privacy')} />
        </MenuList>
        <MenuList title="Optional">
          {PURPOSES.map((p) => {
            const on = !!u.consent?.[p.id]
            return <MenuItem key={p.id} label={p.label} subtext={p.sub}
              trailing={<Toggle hideLabel label={p.label} checked={on} onChange={(v) => (v ? set(p.id, true) : setWithdraw(p))} />} />
          })}
        </MenuList>
      </div>
      <Dialog open={!!withdraw} onClose={() => setWithdraw(null)} title="Withdraw Consent?"
        actions={<><Button block size={40} variant="destructive-primary" onClick={() => { set(withdraw!.id, false); setWithdraw(null) }}>Withdraw</Button>
          <Button block size={40} variant="tertiary" onClick={() => setWithdraw(null)}>Cancel</Button></>}>
        <p>We'll stop using your data for {withdraw?.label.toLowerCase()}. This doesn't affect anything we did before you withdrew.</p>
      </Dialog>
    </div>
  )
}
