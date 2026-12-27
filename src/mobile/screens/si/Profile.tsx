import { Navigate, useNavigate } from 'react-router'
import { Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { useSession } from '../../../app/session'
import { phoneField } from '../../../lib/validate'
import { SI_ID } from '../../../lib/siPlants'
import '../profile/profile.css'

// shortcut: demo partner record; Luminous's partner system sends these once there is an API.
const PARTNER = { channel: 'System Integrator', certification: 'Luminous Certified Installer', validTill: 'Mar 2027' }

/** SX-073: who the partner is to Luminous. Title, channel and certification are Luminous's to change, so all read-only here. */
export function SiProfile() {
  const nav = useNavigate()
  const u = useSession().user
  if (!u) return <Navigate to="/sign-in" replace />

  return (
    <div className="screen">
      <Header center title="Profile" onBack={() => nav(-1)} />
      <div className="screen__body profile">
        <MenuList>
          <MenuItem label="Name" value={`${u.firstName} ${u.lastName}`} />
          <MenuItem label="Partner ID" value={SI_ID} />
          <MenuItem label="Mobile Number" value={`+91 ${phoneField(u.phone)}`} />
          <MenuItem label="Email Address" value={u.email} />
        </MenuList>
        <MenuList title="Verified by Luminous">
          <MenuItem label="Channel" value={PARTNER.channel} />
          <MenuItem label="Certification" subtext={`Valid till ${PARTNER.validTill}`} badge={<Badge tone="success" showIcon={false}>Approved</Badge>} trailing={null} />
        </MenuList>
        <p className="t-12-regular text-secondary">These details are managed by Luminous. To change them, contact your Luminous representative.</p>
      </div>
    </div>
  )
}
