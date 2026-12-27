import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { BellIcon, InfoCircleIcon, DocumentTextIcon, Logout2Icon, QuestionCircleIcon, UsersGroupRoundedIcon } from '@solar-icons/react/linear'
import { Avatar, Header, MenuItem, MenuList } from '../../components/Display'
import { Dialog } from '../../components/Overlay'
import { Button } from '../../../components/Button'
import { LumiMascot } from '../../../components/LumiMascot'
import { useSession } from '../../../app/session'
import { SettingsMenu } from '../settings/Settings'
import '../onboarding/onboarding.css'
import './profile.css'

// Profile / Menu (Figma 1904:22477)
export function Profile() {
  const nav = useNavigate()
  const s = useSession()
  const [ask, setAsk] = useState<'signout' | null>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  const name = `${s.user.firstName} ${s.user.lastName}`
  const close = () => setAsk(null)
  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} actions={[
        { icon: BellIcon, label: s.notices.some((n) => !n.read) ? 'Notifications, unread' : 'Notifications', onClick: () => nav('/notifications') },
      ]} />
      <div className="screen__body profile">
        <div className="profile__head"><Avatar name={name} src={s.user.photo} /><h1 className="t-23-semibold">{name}</h1></div>
        <div className="profile__menu">
          <MenuList>
            <MenuItem icon={UsersGroupRoundedIcon} label="Family Sharing" onClick={() => nav('/family')} />
            <MenuItem icon={DocumentTextIcon} label="Report" onClick={() => nav('/report')} />
          </MenuList>
          <SettingsMenu />
          <MenuList title="Help Centre">
            <MenuItem leading={<LumiMascot />} label="Ask LumiAI" onClick={() => nav('/ai')} />
            <MenuItem icon={QuestionCircleIcon} label="Help & Support" onClick={() => nav('/support')} />
          </MenuList>
          <MenuList><MenuItem icon={InfoCircleIcon} label="About" onClick={() => nav('/about')} /></MenuList>
          <MenuList>
            <MenuItem icon={Logout2Icon} label="Sign Out" tone="danger" trailing={null} onClick={() => setAsk('signout')} />
          </MenuList>
        </div>
        <p className="profile__foot t-12-regular text-secondary">SunX by Luminous</p>
      </div>

      <Dialog open={ask === 'signout'} onClose={close} title="Are You Sure You Want to Sign Out?"
        actions={<><Button block size={40} variant="destructive-secondary" onClick={() => { s.update({ user: null }); nav('/sign-in', { replace: true }) }}>Sign Out</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>} />
    </div>
  )
}
