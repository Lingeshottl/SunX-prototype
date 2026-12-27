import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { AddIcon, AltArrowDownIcon, RefreshIcon, TrashBinMinimalisticIcon, UserRoundedIcon } from '@solar-icons/react/linear'
import { Avatar, Badge, Header } from '../../components/Display'
import { SegmentedControl } from '../../components/Controls'
import { InviteList, liveInvites } from './Invitations'
import { Button } from '../../../components/Button'
import { BottomSheet, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { formatDate } from '../../../lib/date'
import { FAMILY_SLOTS, daysLeft, isExpired, nameFromEmail, type Invite } from '../../../lib/family'
import '../onboarding/onboarding.css'
import './family.css'

// Family sharing is per plant and view-only (Figma 1904:23171 etc. for the member rows and sheets).
// Each plant row expands in place to show its people side by side (one plant open at a time).
export function Family() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [params, setParams] = useSearchParams()
  const opened = params.get('plant') // Plant Settings opens this page on its plant
  const tab = params.get('tab') === 'invites' ? 'invites' : 'plants' // in the URL so the invited page can come back to this tab
  const [at, setAt] = useState<number | null>(opened === null ? null : Number(opened)) // index of the expanded plant
  const [open, setOpen] = useState<string | null>(null) // email of the member whose sheet is open
  if (!s.user) return <Navigate to="/sign-in" replace />
  const u = s.user
  const plants = u.plants ?? []
  const plant = at === null ? undefined : plants[at]
  const family = plant?.family ?? []
  const member = family.find((m) => m.email === open)
  const setFamily = (next: Invite[]) => s.update(saveUser(s, { ...u, plants: plants.map((p, k) => (k === at ? { ...p, family: next } : p)) }))

  const again = (m: Invite) => {
    setFamily(family.map((x) => (x === m ? { ...x, sentAt: Date.now() } : x)))
    setOpen(null); toast({ tone: 'success', message: `Invite sent again to ${m.email}` })
  }
  const remove = (m: Invite) => {
    setFamily(family.filter((x) => x !== m))
    setOpen(null); toast({ tone: 'success', message: `${m.accepted ? nameFromEmail(m.email) : m.email} removed` })
  }
  const waiting = liveInvites(u).length
  const summary = (f: Invite[] = []) => f.length ? `Shared with ${f.length} · ${FAMILY_SLOTS - f.length} ${FAMILY_SLOTS - f.length === 1 ? 'Invite' : 'Invites'} Left` : 'Not Shared Yet'

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body family">
        <div className="onb__intro">
          <h1 className="t-23-semibold">Family Sharing</h1>
          <p className="t-14-regular text-secondary">Let your family see how much energy each plant makes and how much you're saving together. They can view, but not change anything.</p>
        </div>
        <SegmentedControl label="Family Sharing" value={tab} onChange={(v) => setParams(v === 'invites' ? { tab: v } : {}, { replace: true })}
          options={[{ value: 'plants', label: 'My Plants' }, { value: 'invites', label: waiting ? `Invitations (${waiting})` : 'Invitations' }]} />
        {tab === 'invites' ? <InviteList /> : <>
          {plants.length ? (
            <ul className="plants">
              {plants.map((p, k) => {
                const f = p.family ?? [], free = FAMILY_SLOTS - f.length, on = at === k
                return (
                  <li key={p.inverter} className="plants__item">
                    <button type="button" className="plants__head" aria-expanded={on} onClick={() => { haptic('tap'); setAt(on ? null : k) }}>
                      <span className="placeholder-img family__plant" aria-hidden />
                      <span className="menu-item__text">
                        <span className="t-14-semibold">{p.name ?? p.model}</span>
                        <span className="t-12-regular menu-item__subtext">{summary(f)}</span>
                      </span>
                      <AltArrowDownIcon className="select__chevron" data-open={on || undefined} />
                    </button>
                    <AnimatePresence initial={false}>
                      {on && <motion.div className="plants__panel" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
                        <ul className="people__row" aria-label={`People who can view ${p.name ?? p.model}`}>
                          <li className="people__item">
                            <Avatar size={56} name={`${u.firstName} ${u.lastName}`} src={u.photo} />
                            <span className="t-14-semibold people__name">{u.firstName} (You)</span><Badge tone="info" showIcon={false}>Owner</Badge>
                          </li>
                          {f.map((m) => (
                            <li key={m.email}><button type="button" className="people__item" onClick={() => setOpen(m.email)}>
                              {m.accepted ? <Avatar size={56} name={nameFromEmail(m.email)} /> : <Avatar size={56} name={m.email} icon={UserRoundedIcon} />}
                              <span className="t-14-semibold people__name">{m.accepted ? nameFromEmail(m.email).split(' ')[0] : m.email.split('@')[0]}</span>
                              <StatusBadge m={m} />
                            </button></li>
                          ))}
                          {free > 0 && <li><button type="button" className="people__item" onClick={() => nav(`/family/invite?plant=${k}`)}>
                            <span className="avatar avatar--56 people__add" aria-hidden><AddIcon /></span>
                            <span className="t-14-semibold">Add Member</span><span className="t-12-regular text-secondary">{free} {free === 1 ? 'invite' : 'invites'} left</span>
                          </button></li>}
                        </ul>
                      </motion.div>}
                    </AnimatePresence>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="t-14-regular text-secondary">Add a plant first, then you can share it with your family.</p>
          )}
        </>}
      </div>

      <BottomSheet open={!!member} onClose={() => setOpen(null)} title="" label={member && (member.accepted ? nameFromEmail(member.email) : member.email)}>
        {member && <div className="member">
          <div className="member__who">
            {member.accepted ? <Avatar name={nameFromEmail(member.email)} /> : <Avatar name={member.email} icon={UserRoundedIcon} />}
            <div className="member__text">
              <h2 className="t-19-semibold">{member.accepted ? nameFromEmail(member.email) : member.email}</h2>
            </div>
          </div>
          <dl className="member__info">
            <div><dt className="t-14-regular text-secondary">Email</dt><dd className="t-14-medium">{member.email}</dd></div>
            <div><dt className="t-14-regular text-secondary">Plant</dt><dd className="t-14-medium">{plant?.name ?? plant?.model}</dd></div>
            <div><dt className="t-14-regular text-secondary">Invited On</dt><dd className="t-14-medium">{formatDate(new Date(member.sentAt))}</dd></div>
            <div><dt className="t-14-regular text-secondary">Status</dt><dd><StatusBadge m={member} /></dd></div>
          </dl>
          <div className="member__actions">
            {!member.accepted && <Button block variant="tertiary" leadingIcon={RefreshIcon} onClick={() => again(member)}>Invite Again</Button>}
            <Button block variant="destructive-tertiary" leadingIcon={TrashBinMinimalisticIcon} onClick={() => remove(member)}>Remove</Button>
          </div>
        </div>}
      </BottomSheet>
    </div>
  )
}

// Invite state at a glance: accepted members, live invites with days left, and expired ones that need Invite Again.
function StatusBadge({ m }: { m: Invite }) {
  if (m.accepted) return <Badge tone="success" showIcon={false}>Member</Badge>
  if (isExpired(m)) return <Badge tone="error" showIcon={false}>Expired</Badge>
  return <Badge tone="warning" showIcon={false}>{`Expires in ${daysLeft(m)}d`}</Badge>
}
