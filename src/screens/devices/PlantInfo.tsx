import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { InfoCircleIcon } from '@solar-icons/react/linear'
import { Avatar, Header, MenuItem, MenuList } from '../../components/Display'
import { PartnerRequestSheet } from './PartnerRequest'
import { EditPhoto } from '../profile/EditPhoto'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { Modal, Dialog, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { day, na } from '../../lib/devices'
import { infoError, type InfoField } from '../../lib/plant'
import { useDevices } from './Devices'
import '../onboarding/onboarding.css'
import '../profile/profile.css'
import '../settings/settings.css'

// shortcut: the plant record has no address yet; demo values stand in until the plant API sends them.
const DEMO_PLACE = { location: '12, 4th Cross, Indiranagar, Bengaluru, Karnataka 560038, India', pincode: '560038', timeZone: 'India (IST)', currency: 'INR (₹)' }

type Field = InfoField | 'name'
const FIELD: Record<Field, { label: string; prefix?: string; inputMode?: 'numeric' | 'tel'; note?: string }> = {
  name: { label: 'Name' },
  investment: { label: 'Total Investment', prefix: '₹', inputMode: 'numeric' },
  integratorPhone: { label: 'System Integrator Number', prefix: '+91', inputMode: 'tel' },
  thirdPartyId: { label: 'Third Party ID', note: 'Format ABCDE1234. Adding it lets a service partner see your system data.' },
  integratorId: { label: 'System Integrator ID', note: 'The company that installs and looks after your system. Adding it lets them see your system data.' },
}

/** General Information (reference: Plant Info): plant details; the owner edits the ones the system can't know, each in a dialog. */
export function PlantInfo() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  const [editing, setEditing] = useState<Field | null>(null)
  const [draft, setDraft] = useState('')
  const [tried, setTried] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [request, setRequest] = useState(false)
  const toast = useToast()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // family plants are view-only

  const p = d.plant, a = p.address
  const inv = d.list.find((x) => x.kind === 'inverter'), panels = d.list.find((x) => x.kind === 'panels')
  const integrator = inv?.kind === 'inverter' ? inv.installer : undefined
  const saved = (f: Field) => (f === 'name' ? p.name ?? p.model : p.info?.[f] ?? (f === 'integratorPhone' ? integrator?.phone ?? '' : ''))
  const shown = (f: Field) => {
    const v = saved(f).trim()
    return !v ? 'Add' : f === 'investment' ? `₹${Number(v.replace(/,/g, '')).toLocaleString('en-IN')}` : f === 'integratorPhone' ? `+91 ${v}` : f === 'thirdPartyId' ? v.toUpperCase() : v
  }
  const open = (f: Field) => { setDraft(saved(f)); setTried(false); setEditing(f) }
  const err = editing && tried ? infoError(editing, draft) : undefined
  const save = () => {
    if (!editing) return
    setTried(true)
    if (infoError(editing, draft)) { haptic('error'); return }
    const v = draft.trim(), user = s.user!
    s.update(saveUser(s, { ...user, plants: user.plants!.map((x, i) => (i !== d.own ? x
      : editing === 'name' ? { ...x, name: v } : { ...x, info: { ...x.info, [editing]: v } })) }))
    setEditing(null)
  }
  // SX-078. shortcut: demo partner (the installer) until the plant API sends the real association.
  const partner = p.partner === undefined ? { name: integrator?.name ?? 'SunPower Solutions', since: inv ? new Date(inv.installedOn).getTime() : Date.now() } : p.partner
  const removePartner = () => {
    const user = s.user!
    s.update(saveUser(s, { ...user, plants: user.plants!.map((x, i) => (i === d.own ? { ...x, partner: null } : x)) }))
    setRemoving(false)
    toast({ tone: 'success', message: 'System integrator removed' })
  }
  const row = (f: Field, label = FIELD[f].label) => <MenuItem label={label} value={shown(f)} onClick={() => open(f)} />

  return (
    <div className="screen">
      <Header title="General Information" onBack={() => nav(-1)} />
      <div className="screen__body settings plant-info">
        <MenuList title="Plant">
          {/* The plant's photo: shown in Home's header ring. */}
          <EditPhoto title="Plant Photo" photo={p.photo} onChange={(photo) => {
            const user = s.user!
            s.update(saveUser(s, { ...user, plants: user.plants!.map((x, i) => (i === d.own ? { ...x, photo } : x)) }))
          }} trigger={(open) => <MenuItem label="Plant Photo" trailing={<Avatar name={p.name ?? p.model} size={48} src={p.photo} />} onClick={open} />} />
          {row('name')}
          {p.type && <MenuItem label="Plant Type" value={p.type[0]!.toUpperCase() + p.type.slice(1)} />}
          <MenuItem label="Location" value={a ? [a.house, a.line, a.city, `${a.state} ${a.pin}`, 'India'].filter(Boolean).join(', ') : DEMO_PLACE.location} />
          <MenuItem label="Pincode" value={a?.pin ?? DEMO_PLACE.pincode} />
          <MenuItem label="Time Zone" value={DEMO_PLACE.timeZone} />
          <MenuItem label="Currency" value={DEMO_PLACE.currency} />
          <MenuItem label="Installed On" value={inv ? day(inv.installedOn) : 'Not available'} />
          <MenuItem label="System Size" value={panels?.kind === 'panels' ? na(d.list.reduce((t, x) => t + (x.kind === 'panels' ? x.capacityKwp ?? 0 : 0), 0), 'kWp') : 'Not available'} />
          {row('investment')}
          <MenuItem label="Device Names" onClick={() => nav('/devices/rename')} />
        </MenuList>
        {/* One place for the installer: who they are, how to reach them, their access. The number comes from them, so it isn't editable.
            Built by hand rather than MenuList so a pending request can sit under the title, above the rows. */}
        <section className="menu-section">
          <h2 className="menu-section__title t-14-medium text-secondary">System Integrator</h2>
          {partner && <div className="banner" data-tone="info" data-fill="subtle" role="status">
            <InfoCircleIcon className="banner__icon" aria-hidden />
            <div className="banner__content">
              <p className="banner__title t-14-semibold">{partner.name} Wants to Make Changes</p>
              <p className="banner__text t-12-regular">They're asking for permission to edit this plant's devices and settings.</p>
              <Button size={32} variant="secondary" className="banner__btn" onClick={() => setRequest(true)}>Review Request</Button>
            </div>
          </div>}
          <div className="menu-list">
          {partner ? <>
            <MenuItem label={partner.name} subtext={`Can see this plant since ${day(new Date(partner.since))}`} />
            <MenuItem label="Phone Number" value={shown('integratorPhone')} /> {/* the section title already says whose */}
            {row('integratorId', 'ID')}
            <MenuItem label="Remove System Integrator" tone="danger" onClick={() => setRemoving(true)} />
          </> : <>
            <MenuItem label="No system integrator has access to this plant" />
            {row('integratorId', 'ID')}
          </>}
          </div>
        </section>
      </div>
      <PartnerRequestSheet open={request} onClose={() => setRequest(false)} partner={partner?.name ?? ''} plant={p.name ?? p.model} />

      <Dialog open={removing} onClose={() => setRemoving(false)} title="Remove System Integrator?"
        actions={<><Button block size={40} variant="destructive-primary" onClick={removePartner}>Remove</Button>
          <Button block size={40} variant="tertiary" onClick={() => setRemoving(false)}>Cancel</Button></>}>
        <p>{partner?.name} will lose access to this plant and your contact details straight away, on every device.</p>
      </Dialog>

      <Modal size="sm" open={editing !== null} onClose={() => setEditing(null)} title={editing ? FIELD[editing].label : ''}
        footer={<Button block disabled={editing !== null && draft.trim() === saved(editing).trim()} onClick={save}>Save</Button>}>
        {editing && <form className="onb__form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
          <Input label={FIELD[editing].label} prefix={FIELD[editing].prefix} inputMode={FIELD[editing].inputMode} maxLength={editing === 'name' ? 30 : 20}
            value={draft} onChange={(e) => setDraft(e.target.value)} error={err} helper={FIELD[editing].note} />
        </form>}
      </Modal>
    </div>
  )
}
