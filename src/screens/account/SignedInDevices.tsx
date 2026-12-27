import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { CheckIcon, Logout2Icon, SmartphoneIcon, TabletIcon } from '@solar-icons/react/linear'
import { Button } from '../../components/Button'
import { Badge, Header } from '../../components/Display'
import { Modal, Dialog, useToast } from '../../components/Overlay'
import { saveUser, useSession, type User } from '../../app/session'
import { DEVICE_LIMIT, demoSessions, lastActiveLabel, leastRecent, signedInLabel, sortSessions, thisDevice, type DeviceSession } from '../../lib/sessions'
import '../profile/profile.css'
import './account.css'

/** Everything signed in to this account: see each device, sign one out, or sign out of every other device. */
export function SignedInDevices() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [now] = useState(() => new Date())
  const [open, setOpen] = useState<DeviceSession | null>(null)
  const [ask, setAsk] = useState<'one' | 'all' | null>(null)
  const u = s.user
  if (!u) return <Navigate to="/sign-in" replace />

  const list = sortSessions(u.sessions ?? demoSessions(now))
  const others = list.filter((x) => !x.current)

  const signOutOne = () => {
    if (!open) return
    s.update(saveUser(s, { ...u, sessions: list.filter((x) => x.id !== open.id) }))
    toast({ tone: 'success', message: `Signed out of ${open.name}` })
    setAsk(null); setOpen(null)
  }
  const signOutOthers = () => {
    s.update(saveUser(s, { ...u, sessions: list.filter((x) => x.current) }))
    toast({ tone: 'success', message: others.length === 1 ? `Signed out of ${others[0].name}` : `Signed out of ${others.length} devices` })
    setAsk(null)
  }

  return (
    <div className="screen screen--wide">
      <Header title="Signed-In Devices" onBack={() => nav('/account')} sub={<>You can be signed in on up to {DEVICE_LIMIT} devices. {list.length >= DEVICE_LIMIT
        ? `You're using ${DEVICE_LIMIT === 2 ? 'both' : `all ${DEVICE_LIMIT}`}. Sign out of one to add another.` : `You're using ${list.length}.`}</>}
        end={others.length > 0 && <Button size={40} variant="destructive-tertiary" leadingIcon={Logout2Icon} onClick={() => setAsk('all')}>Sign Out of Other Devices</Button>} />
      <div className="screen__body">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Device</th><th>Location</th><th>Last Active</th><th>Signed In</th><th data-num><span className="visually-hidden">Action</span></th></tr></thead>
            <tbody>
              {list.map((x) => (
                <tr key={x.id}>
                  <td><span className="table__main"><span className="sessions__icon">{x.kind === 'tablet' ? <TabletIcon /> : <SmartphoneIcon />}</span>
                    <span><span className="t-14-semibold">{x.name}</span><span className="t-12-regular text-secondary">{x.os}</span></span></span></td>
                  <td data-label="Location">{x.city}, {x.region}</td>
                  <td data-label="Last Active"><span>{x.lastActive === null && <span className="sessions__dot" aria-hidden />}{lastActiveLabel(x, now)}</span></td>
                  <td data-label="Signed In">{signedInLabel(x.signedIn)}</td>
                  <td data-num>{x.current ? <Badge tone="info" showIcon={false}>This Device</Badge>
                    : <Button size={32} variant="destructive-tertiary" aria-label={`Sign Out of ${x.name}`} onClick={() => { setOpen(x); setAsk('one') }}>Sign Out</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={ask === 'one'} onClose={() => setAsk(null)} title={`Sign Out of ${open?.name}?`}
        actions={<><Button block size={40} variant="destructive-secondary" onClick={signOutOne}>Sign Out</Button>
          <Button block size={40} variant="tertiary" onClick={() => setAsk(null)}>Cancel</Button></>}>
        You'll need to sign in again on that device.
      </Dialog>
      <Dialog open={ask === 'all'} onClose={() => setAsk(null)} title="Sign Out of Other Devices?"
        actions={<><Button block size={40} variant="destructive-secondary" onClick={signOutOthers}>Sign Out</Button>
          <Button block size={40} variant="tertiary" onClick={() => setAsk(null)}>Cancel</Button></>}>
        You'll need to sign in again on those devices. You'll stay signed in here.
      </Dialog>
    </div>
  )
}

/** Signing in on a new device when the account already has DEVICE_LIMIT devices: pick one to sign out, then continue. */
export const atLimit = (u: User) => (u.sessions ?? demoSessions(new Date())).filter((x) => !x.current).length >= DEVICE_LIMIT

export function DeviceLimitSheet({ user, onCancel }: { user: User | null; onCancel: () => void }) {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [now] = useState(() => new Date())
  const list = sortSessions(user?.sessions ?? [])
  const [pick, setPick] = useState(() => leastRecent(list)?.id) // the stalest device, so Continue is one tap
  const go = () => {
    const out = list.find((x) => x.id === pick)
    if (!user || !out) return
    const next = { ...user, sessions: [...list.filter((x) => x !== out).map((x) => ({ ...x, current: undefined })), thisDevice(now, Math.max(...list.map((x) => x.id)) + 1)] }
    s.update({ users: s.users.map((x) => (x === user ? next : x)), user: next })
    toast({ tone: 'success', message: `Signed out of ${out.name}` })
    nav('/home', { replace: true })
  }
  return (
    <Modal open={!!user} onClose={onCancel} title="Device Limit Reached"
      footer={<>
        <Button variant="tertiary" onClick={onCancel}>Cancel</Button>
        <Button variant="destructive-primary" disabled={pick === undefined} onClick={go}>Sign Out and Continue</Button>
      </>}>
      <div className="sessions">
        <p className="t-14-regular text-secondary">You can be signed in on up to {DEVICE_LIMIT} devices. Choose one to sign out to continue.</p>
        <div className="menu-list" role="radiogroup" aria-label="Device to Sign Out">
          {list.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={pick === x.id} className="menu-item" onClick={() => setPick(x.id)}>
              <span className="menu-item__content">
                <span className="sessions__icon">{x.kind === 'tablet' ? <TabletIcon /> : <SmartphoneIcon />}</span>
                <span className="menu-item__text"><span className="t-14-semibold">{x.name}</span><span className="t-12-regular menu-item__subtext">{x.city} · {lastActiveLabel(x, now)}</span></span>
              </span>
              {pick === x.id && <span className="option__check" aria-hidden><CheckIcon /></span>}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  )
}
