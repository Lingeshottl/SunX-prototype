import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { BillListIcon, BuildingsIcon, Home2Icon, InfoCircleIcon, PauseCircleIcon, PlayCircleIcon, TrashBinMinimalisticIcon, UsersGroupRoundedIcon, WiFiRouterIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../../components/Button'
import { Input } from '../../components/Field'
import { Dialog, useToast } from '../../components/Overlay'
import { useSetActive } from '../../components/PlantSheet'
import { saveUser, useSession, withoutPlant } from '../../../app/session'
import { useDevices } from './Devices'
import { OptionSheet } from '../settings/OptionSheet'
import { House } from '../../../screens/home/House'
import '../profile/profile.css'
import '../home/house.css' // the Home Type preview

// How Home draws the plant. shortcut: only one view is drawn, so the choice isn't saved; keep it on the plant once Apartment has its own.
const VIEWS = [
  { id: 'house', label: 'Independent House', preview: <House alone hour={12} charge={null} powered broken={{ wires: [], parts: [] }} /> },
  { id: 'apartment', label: 'Apartment', soon: true, preview: <BuildingsIcon size={48} /> },
]

/** Plant Settings (gear on Devices): the owner's settings for the selected plant, in the Profile menu pattern. */
export function PlantSettings() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  const toast = useToast()
  const setActive = useSetActive()
  const [ask, setAsk] = useState<'deactivate' | 'delete' | null>(null)
  const [typed, setTyped] = useState('')
  const [picking, setPicking] = useState(false)
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // family plants are view-only
  // Add Plant's Wi-Fi screens, told to save to this plant's data logger and come back here.
  const wifi = () => { s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0, logger: d.own } }); nav('/add/wifi') }
  const name = d.plant.name ?? d.plant.model
  const close = () => { setAsk(null); setTyped('') }
  const remove = () => {
    s.update(saveUser(s, withoutPlant(s.user!, d.own)))
    toast({ tone: 'success', message: 'Plant Deleted' })
    nav('/devices', { replace: true })
  }

  return (
    <div className="screen">
      <Header center title="Plant Settings" onBack={() => nav(-1)} />
      <div className="screen__body profile">
        <MenuList>
          <MenuItem icon={InfoCircleIcon} label="General Information" onClick={() => nav('/devices/general')} />
          <MenuItem icon={Home2Icon} label="Home Type" value={VIEWS[0].label} onClick={() => setPicking(true)} />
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

      <OptionSheet open={picking} onClose={() => setPicking(false)} title="Select Home Type" options={VIEWS} value={VIEWS[0].id} onPick={() => {}}
        footer={<Button block onClick={() => setPicking(false)}>Save</Button>} />
      <Dialog open={ask === 'deactivate'} onClose={close} title={`Deactivate ${name}?`}
        actions={<><Button block size={40} onClick={() => { setActive(d.own, false); close() }}>Deactivate Plant</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>}>
        <p>You'll stop seeing this plant's readings. Its devices and settings stay saved, and you can activate it again at any time.</p>
      </Dialog>
      <Dialog open={ask === 'delete'} onClose={close} title={`Permanently Delete ${name}?`}
        actions={<><Button block size={40} variant="destructive-primary" disabled={typed !== 'DELETE'} onClick={remove}>Delete Plant</Button>
          <Button block size={40} variant="tertiary" onClick={close}>Cancel</Button></>}>
        <p>This removes the plant and everything saved with it: its devices, settings and service requests. Anyone you've shared it with will lose access too. This can't be undone.</p>
        <Input className="delete__type" label="Type DELETE to Confirm" placeholder="DELETE" autoComplete="off" autoCapitalize="characters" spellCheck={false}
          value={typed} onChange={(e) => setTyped(e.target.value)} />
      </Dialog>
    </div>
  )
}
