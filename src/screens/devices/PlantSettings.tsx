import { Navigate, useNavigate } from 'react-router'
import { BillListIcon, InfoCircleIcon, UsersGroupRoundedIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { useSession } from '../../app/session'
import { useDevices } from './Devices'
import '../profile/profile.css'

/** Plant Settings (gear on Devices): the owner's settings for the selected plant, in the Profile menu pattern. */
export function PlantSettings() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // family plants are view-only

  return (
    <div className="screen">
      <Header center title="Plant Settings" onBack={() => nav(-1)} />
      <div className="screen__body profile">
        <MenuList>
          <MenuItem icon={InfoCircleIcon} label="General Information" onClick={() => nav('/devices/general')} />
          <MenuItem icon={BillListIcon} label="Tariff" onClick={() => nav('/devices/tariff')} />
          <MenuItem icon={UsersGroupRoundedIcon} label="Plant Access" onClick={() => nav(`/family?plant=${d.own}`)} />
        </MenuList>
      </div>
    </div>
  )
}
