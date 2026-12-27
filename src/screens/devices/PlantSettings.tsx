import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { BillListIcon, InfoCircleIcon, PauseCircleIcon, PlayCircleIcon, TrashBinMinimalisticIcon, UsersGroupRoundedIcon, WiFiRouterIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../components/Button'
import { Dialog, useToast } from '../../components/Overlay'
import { useSetActive } from '../../components/PlantSwitcher'
import { saveUser, useSession, withoutPlant } from '../../app/session'
import { useDevices } from './Devices'
import '../onboarding/onboarding.css'
import '../profile/profile.css'
import '../settings/settings.css'

/** Plant Settings (gear on Devices): the owner's settings for the selected plant, in the Profile menu pattern. */
export function PlantSettings() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  const toast = useToast()
  const setActive = useSetActive()
  const [ask, setAsk] = useState<'deactivate' | 'delete' | null>(null)
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // family plants are view-only
  // Add Plant's Wi-Fi screens, told to save to this plant's data logger and come back here.
  const wifi = () => { s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0, logger: d.own } }); nav('/add/wifi') }
  const name = d.plant.name ?? d.plant.model
  const close = () => setAsk(null)
  const remove = () => {
    s.update(saveUser(s, withoutPlant(s.user!, d.own)))
    toast({ tone: 'success', message: 'Plant Deleted' })
    nav('/devices', { replace: true })
  }

  return (
    <div className="screen">
      <Header title="Plant Settings" onBack={() => nav(-1)} />
      <div className="screen__body settings">
        <MenuList>
          <MenuItem icon={InfoCircleIcon} label="General Information" onClick={() => nav('/devices/general')} />
          <MenuItem icon={BillListIcon} label="Tariff" onClick={() => nav('/devices/tariff')} />
          {(d.live || d.plant.datalogger) && d.plant.loggerType !== 'lte' && <MenuItem icon={WiFiRouterIcon} label="Wi-Fi Configuration" onClick={wifi} />} {/* LTE loggers use the mobile network */}
          {/* hidden: SX-066 Plant Files <MenuItem icon={FolderIcon} label="Plant Files" onClick={() => nav('/devices/files')} /> */}
          <MenuItem icon={UsersGroupRoundedIcon} label="Plant Access" onClick={() => nav(`/family?plant=${d.own}`)} />
        </MenuList>
        <MenuList>
          {d.plant.deactivated
            ? <MenuItem icon={PlayCircleIcon} label="Activate Plant" trailing={null} onClick={() => setActive(d.own, true)} />
            : <MenuItem icon={PauseCircleIcon} label="Deactivate Plant" trailing={null} onClick={() => setAsk('deactivate')} />}
          <MenuItem icon={TrashBinMinimalisticIcon} label="Delete Plant" tone="danger" trailing={null} onClick={() => setAsk('delete')} />
        </MenuList>
      </div>

      <Dialog open={ask === 'deactivate'} onClose={close} title={`Deactivate ${name}?`}
        actions={<><Button block size={40} onClick={() => { setActive(d.own, false); close() }}>Deactivate Plant</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>}>
        <p>You won't see its readings until you activate it again. Its devices and settings are kept.</p>
      </Dialog>
      <Dialog open={ask === 'delete'} onClose={close} title={`Delete ${name}?`}
        actions={<><Button block size={40} variant="destructive-primary" onClick={remove}>Delete Plant</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>}>
        <p>Its devices, settings and service requests will be removed, and anyone you shared it with will lose access. You can't undo this.</p>
      </Dialog>
    </div>
  )
}
