import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { BellIcon, ClipboardListIcon, InfoCircleIcon, Logout2Icon, QuestionCircleIcon, SettingsIcon, UserCircleIcon, UserPlusIcon } from '@solar-icons/react/linear'
import { Avatar, Badge, Header, MenuItem, MenuList } from '../../components/Display'
import { Dialog } from '../../components/Overlay'
import { Button } from '../../components/Button'
import { useSession } from '../../app/session'
import '../profile/profile.css'

/** The installer's menu as a page, laid out like the homeowner's Profile: their own work and help only, none of the homeowner's settings. */
export function SiMenu() {
  const nav = useNavigate()
  const s = useSession()
  const unread = s.notices.filter((n) => !n.read).length
  const [ask, setAsk] = useState(false)
  if (!s.user) return <Navigate to="/sign-in" replace />
  const name = `${s.user.firstName} ${s.user.lastName}`
  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <div className="screen__body profile">
        <div className="profile__head"><Avatar name={name} src={s.user.photo} /><h1 className="t-23-semibold">{name}</h1></div>
        <div className="profile__menu">
          <MenuList>
            <MenuItem icon={UserCircleIcon} label="Partner Profile" onClick={() => nav('/si/profile')} />
            <MenuItem icon={BellIcon} label="Notifications" badge={unread > 0 && <Badge tone="info" showIcon={false}>{unread}</Badge>} onClick={() => nav('/notifications')} />
            <MenuItem icon={UserPlusIcon} label="Add Customer" onClick={() => nav('/si/customer')} />
            <MenuItem icon={ClipboardListIcon} label="Onboarding Requests" onClick={() => nav('/si/requests')} />
          </MenuList>
          <MenuList title="Settings">
            <MenuItem icon={SettingsIcon} label="Notification Settings" onClick={() => nav('/notifications/settings')} />
          </MenuList>
          <MenuList title="Help Centre">
            <MenuItem icon={QuestionCircleIcon} label="Support & FAQ" onClick={() => nav('/faq')} />
            <MenuItem icon={InfoCircleIcon} label="About" onClick={() => nav('/about')} />
          </MenuList>
          <MenuList>
            <MenuItem icon={Logout2Icon} label="Sign Out" tone="danger" trailing={null} onClick={() => setAsk(true)} />
          </MenuList>
        </div>
        <p className="profile__foot t-12-regular text-secondary">SunX by Luminous</p>
      </div>
      <Dialog open={ask} onClose={() => setAsk(false)} title="Are You Sure You Want to Sign Out?"
        actions={<><Button block size={40} variant="destructive-secondary" onClick={() => { s.update({ user: null }); nav('/sign-in', { replace: true }) }}>Sign Out</Button>
          <Button block size={40} variant="tertiary" onClick={() => setAsk(false)}>Cancel</Button></>} />
    </div>
  )
}
