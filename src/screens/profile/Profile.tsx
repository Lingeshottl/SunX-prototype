import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { BellIcon, HistoryIcon, InfoCircleIcon, DocumentTextIcon, Logout2Icon, QuestionCircleIcon, RefreshCircleIcon, StarsIcon, UsersGroupRoundedIcon } from '@solar-icons/react/linear'
import { Avatar, Header, MenuItem, MenuList } from '../../components/Display'
import { Dialog, useToast } from '../../components/Overlay'
import { Button } from '../../components/Button'
import { useSession } from '../../app/session'
import { SettingsMenu } from '../settings/Settings'
import '../onboarding/onboarding.css'
import './profile.css'

// Profile / Menu (Figma 1904:22477)
export function Profile() {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const [ask, setAsk] = useState<'signout' | 'switch' | null>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  const name = `${s.user.firstName} ${s.user.lastName}`
  // shortcut: LumiAI and the System Integrator profile have no designs; a toast confirms the tap until they do.
  const soon = (what: string) => toast({ tone: 'info', message: `${what} is coming soon` })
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
            <MenuItem icon={DocumentTextIcon} label="Generate Report" onClick={() => nav('/report')} />
          </MenuList>
          <SettingsMenu />
          <MenuList title="Help Centre">
            <MenuItem icon={StarsIcon} label="Ask LumiAI" onClick={() => soon('LumiAI')} />
            <MenuItem icon={QuestionCircleIcon} label="Support & FAQ" onClick={() => nav('/faq')} />
            <MenuItem icon={HistoryIcon} label="Service History" onClick={() => nav('/service-history')} />
          </MenuList>
          <MenuList><MenuItem icon={InfoCircleIcon} label="About" onClick={() => nav('/about')} /></MenuList>
          <MenuList>
            <MenuItem icon={RefreshCircleIcon} label="Switch Profile" tone="brand" trailing={null} onClick={() => setAsk('switch')} />
            <MenuItem icon={Logout2Icon} label="Sign Out" tone="danger" trailing={null} onClick={() => setAsk('signout')} />
          </MenuList>
        </div>
        <p className="profile__foot t-12-regular text-secondary">SunX by Luminous</p>
      </div>

      <Dialog open={ask === 'signout'} onClose={close} title="Are you sure you want to sign out?"
        actions={<><Button block size={40} variant="destructive-secondary" onClick={() => { s.update({ user: null }); nav('/sign-in', { replace: true }) }}>Sign Out</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>} />
      <Dialog open={ask === 'switch'} onClose={close} title="Switch to System Integrator profile?"
        actions={<><Button block size={40} onClick={() => { close(); soon('System Integrator profile') }}>Switch to SI</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>}>
        You'll see the sites and customers you manage. Your home system stays available in your customer profile.
      </Dialog>
    </div>
  )
}
