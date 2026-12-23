import { Navigate, useNavigate } from 'react-router'
import { BillListIcon, InfoCircleIcon, UsersGroupRoundedIcon, WiFiRouterIcon } from '@solar-icons/react/linear'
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
  // Add Plant's Wi-Fi screens, told to save to this plant's data logger and come back here.
  const wifi = () => { s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0, logger: d.own } }); nav('/add/wifi') }

  return (
    <div className="screen">
      <Header center title="Plant Settings" onBack={() => nav(-1)} />
      <div className="screen__body profile">
        <MenuList>
          <MenuItem icon={InfoCircleIcon} label="General Information" onClick={() => nav('/devices/general')} />
          <MenuItem icon={BillListIcon} label="Tariff" onClick={() => nav('/devices/tariff')} />
          {(d.live || d.plant.datalogger) && d.plant.loggerType !== 'lte' && <MenuItem icon={WiFiRouterIcon} label="Wi-Fi Configuration" onClick={wifi} />} {/* LTE loggers use the mobile network */}
          {/* hidden: SX-066 Plant Files <MenuItem icon={FolderIcon} label="Plant Files" onClick={() => nav('/devices/files')} /> */}
          <MenuItem icon={UsersGroupRoundedIcon} label="Plant Access" onClick={() => nav(`/family?plant=${d.own}`)} />
        </MenuList>
      </div>
    </div>
  )
}
