import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { RestartIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { BottomSheet, Dialog } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { DEFAULT_NAME, type DeviceKind } from '../../lib/devices'
import { useDevices } from './Devices'
import '../onboarding/onboarding.css'
import '../profile/profile.css'

/** Rename Devices: one row per device (Account's pattern); tapping a row edits that name in a sheet. */
export function DeviceNames() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  const [editing, setEditing] = useState<DeviceKind | null>(null)
  const [draft, setDraft] = useState('')
  const [confirm, setConfirm] = useState(false)
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // family plants are view-only

  const saved = (k: DeviceKind) => d.plant?.deviceNames?.[k] ?? ''
  const open = (k: DeviceKind) => { setDraft(saved(k)); setEditing(k) }
  const setNames = (deviceNames: Partial<Record<DeviceKind, string>>) => {
    const user = s.user!
    s.update(saveUser(s, { ...user, plants: user.plants!.map((p, i) => (i === d.own ? { ...p, deviceNames } : p)) }))
  }
  const save = () => { setNames({ ...d.plant?.deviceNames, [editing!]: draft.trim() }); setEditing(null) }
  const reset = () => { setNames({}); setConfirm(false) }

  return (
    <div className="screen">
      <Header center title="Rename Devices" onBack={() => nav(-1)} actions={[{ icon: RestartIcon, label: 'Reset to default names', onClick: () => setConfirm(true) }]} />
      <div className="screen__body profile">
        <MenuList>
          {d.list.map((x) => (
            <MenuItem key={x.kind} label={DEFAULT_NAME[x.kind]} value={saved(x.kind).trim() || x.model} onClick={() => open(x.kind)} />
          ))}
        </MenuList>
      </div>

      <BottomSheet open={editing !== null} onClose={() => setEditing(null)} title={editing ? DEFAULT_NAME[editing] : ''}
        footer={<Button block disabled={editing !== null && draft.trim() === saved(editing).trim()} onClick={save}>Save</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
          <Input label="Name" placeholder={editing ? d.list.find((x) => x.kind === editing)?.model : ''} maxLength={30} value={draft} onChange={(e) => setDraft(e.target.value)} />
        </form>
      </BottomSheet>

      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Reset all device names?"
        actions={<><Button block size={40} variant="destructive-secondary" onClick={reset}>Reset</Button>
          <Button block size={40} variant="tertiary" onClick={() => setConfirm(false)}>Cancel</Button></>}>
        Every device goes back to its model name.
      </Dialog>
    </div>
  )
}
