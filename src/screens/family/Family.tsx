import { useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { AddIcon, RefreshIcon, TrashBinMinimalisticIcon, UserRoundedIcon } from '@solar-icons/react/linear'
import { Avatar, Badge, Header } from '../../components/Display'
import { LineTabs } from '../../components/Controls'
import { InviteList, liveInvites } from './Invitations'
import { Button } from '../../components/Button'
import { Dialog, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { formatDate } from '../../lib/date'
import { FAMILY_SLOTS, daysLeft, isExpired, nameFromEmail, type Invite } from '../../lib/family'
import '../onboarding/onboarding.css'
import './family.css'

// Family sharing is per plant and view-only (Figma 1904:23171 etc. for the member rows and sheets).
// Each plant is a table of the people who can view it.
const who = (m: Invite) => (m.accepted ? nameFromEmail(m.email) : m.email)
const show = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })
export function Family() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [params, setParams] = useSearchParams()
  const opened = params.get('plant') // Plant Settings opens this page on its plant
  const tab = params.get('tab') === 'invites' ? 'invites' : 'plants' // in the URL so the invited page can come back to this tab
  const [removing, setRemoving] = useState<{ plant: number; m: Invite } | null>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  const u = s.user
  const plants = u.plants ?? []
  const setFamily = (at: number, next: (f: Invite[]) => Invite[]) => s.update(saveUser(s, { ...u, plants: plants.map((p, k) => (k === at ? { ...p, family: next(p.family ?? []) } : p)) }))

  const again = (at: number, m: Invite) => {
    setFamily(at, (f) => f.map((x) => (x === m ? { ...x, sentAt: Date.now() } : x)))
    toast({ tone: 'success', message: `Invite sent again to ${m.email}` })
  }
  const remove = (at: number, m: Invite) => {
    setFamily(at, (f) => f.filter((x) => x !== m))
    setRemoving(null); toast({ tone: 'success', message: `${who(m)} removed` })
  }
  const waiting = liveInvites(u).length

  return (
    <div className="screen screen--wide">
      <Header title="Family Sharing" sub="Let your family see how much energy each plant makes and how much you're saving together. They can view, but not change anything." />
      <LineTabs label="Family Sharing" value={tab} onChange={(v) => setParams(v === 'invites' ? { tab: v } : {}, { replace: true })}
        options={[{ value: 'plants', label: 'My Plants' }, { value: 'invites', label: waiting ? `Invitations (${waiting})` : 'Invitations' }]} />
      <div className="screen__body family">
        {tab === 'invites' ? <InviteList /> : plants.length ? plants.map((p, k) => {
          const f = p.family ?? [], free = FAMILY_SLOTS - f.length, name = p.name ?? p.model
          return (
            <section key={p.inverter} className="family__plant" ref={opened === String(k) ? show : undefined} aria-label={name}>
              <div className="family__head">
                <span className="family__title"><h2 className="t-17-semibold">{name}</h2>
                  <span className="t-12-regular text-secondary">{f.length ? `Shared with ${f.length} · ${free} ${free === 1 ? 'Invite' : 'Invites'} Left` : 'Not Shared Yet'}</span></span>
                {free > 0 && <Button size={32} variant="secondary" leadingIcon={AddIcon} aria-label={`Add Member to ${name}`} onClick={() => nav(`/family/invite?plant=${k}`)}>Add Member</Button>}
              </div>
              <div className="table-wrap">
                <table className="table family__table">
                  <thead><tr><th>Person</th><th>Email</th><th>Invited On</th><th>Status</th><th data-num><span className="visually-hidden">Actions</span></th></tr></thead>
                  <tbody>
                    <tr>
                      <td><span className="table__main"><Avatar size={32} name={`${u.firstName} ${u.lastName}`} src={u.photo} /><span className="t-14-semibold">{u.firstName} {u.lastName} (You)</span></span></td>
                      <td data-label="Email">{u.email}</td><td data-label="Invited On">–</td>
                      <td data-label="Status"><Badge tone="info" showIcon={false}>Owner</Badge></td><td data-num />
                    </tr>
                    {f.map((m) => (
                      <tr key={m.email}>
                        <td><span className="table__main">{m.accepted ? <Avatar size={32} name={nameFromEmail(m.email)} /> : <Avatar size={32} name={m.email} icon={UserRoundedIcon} />}
                          <span className="t-14-semibold">{m.accepted ? nameFromEmail(m.email) : m.email.split('@')[0]}</span></span></td>
                        <td data-label="Email">{m.email}</td>
                        <td data-label="Invited On">{formatDate(new Date(m.sentAt))}</td>
                        <td data-label="Status"><StatusBadge m={m} /></td>
                        <td data-num><span className="family__actions">
                          {!m.accepted && <Button size={32} variant="tertiary" leadingIcon={RefreshIcon} onClick={() => again(k, m)}>Invite Again</Button>}
                          <Button size={32} variant="destructive-tertiary" leadingIcon={TrashBinMinimalisticIcon} aria-label={`Remove ${m.email}`} onClick={() => setRemoving({ plant: k, m })}>Remove</Button>
                        </span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )
        }) : <p className="t-14-regular text-secondary">Add a plant first, then you can share it with your family.</p>}
      </div>

      <Dialog open={!!removing} onClose={() => setRemoving(null)} title={`Remove ${removing ? who(removing.m) : ''}?`}
        actions={<><Button size={40} variant="destructive-primary" onClick={() => remove(removing!.plant, removing!.m)}>Remove</Button>
          <Button size={40} variant="tertiary" onClick={() => setRemoving(null)}>Cancel</Button></>}>
        {removing?.m.accepted ? "They won't be able to see this plant any more." : 'Their invitation will stop working.'}
      </Dialog>
    </div>
  )
}

// Invite state at a glance: accepted members, live invites with days left, and expired ones that need Invite Again.
function StatusBadge({ m }: { m: Invite }) {
  if (m.accepted) return <Badge tone="success" showIcon={false}>Member</Badge>
  if (isExpired(m)) return <Badge tone="error" showIcon={false}>Expired</Badge>
  return <Badge tone="warning" showIcon={false}>{`Expires in ${daysLeft(m)}d`}</Badge>
}
