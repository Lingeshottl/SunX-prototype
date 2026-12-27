import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { RestartIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button } from '../../components/Button'
import { Modal, Dialog } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { DEFAULT_NAME, type DeviceKind } from '../../lib/devices'
import { useDevices } from './Devices'
import '../onboarding/onboarding.css'
import '../profile/profile.css'
import '../settings/settings.css'

/** Rename Devices: one row per device (Account's pattern); choosing a row edits that name in a dialog. */
export function DeviceNames() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  const [editing, setEditing] = useState<string | null>(null) // a device id
  const [draft, setDraft] = useState('')
  const [confirm, setConfirm] = useState(false)
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (d.guest || !d.plant) return <Navigate to="/devices" replace /> // family plants are view-only

  const saved = (id: string) => d.plant?.deviceNames?.[id] ?? ''
  const open = (id: string) => { setDraft(saved(id)); setEditing(id) }
  // "Battery 2" when the plant has several of a kind
  const label = (x: { kind: DeviceKind; entry?: number }) => (d.list.filter((y) => y.kind === x.kind).length > 1 ? `${DEFAULT_NAME[x.kind]} ${(x.entry ?? 0) + 1}` : DEFAULT_NAME[x.kind])
  const editingDevice = d.list.find((x) => x.id === editing)
  const setNames = (deviceNames: Partial<Record<string, string>>) => {
    const user = s.user!
    s.update(saveUser(s, { ...user, plants: user.plants!.map((p, i) => (i === d.own ? { ...p, deviceNames } : p)) }))
  }
  const save = () => { setNames({ ...d.plant?.deviceNames, [editing!]: draft.trim() }); setEditing(null) }
  const reset = () => { setNames({}); setConfirm(false) }

  return (
    <div className="screen">
      <Header title="Rename Devices" onBack={() => nav(-1)} end={<Button size={40} variant="tertiary" leadingIcon={RestartIcon} onClick={() => setConfirm(true)}>Reset to Default Names</Button>} />
      <div className="screen__body settings">
        <MenuList>
          {d.list.map((x) => (
            <MenuItem key={x.id} label={label(x)} value={saved(x.id).trim() || x.model} onClick={() => open(x.id)} />
          ))}
        </MenuList>
      </div>

      <Modal size="sm" open={editing !== null} onClose={() => setEditing(null)} title={editingDevice ? label(editingDevice) : ''}
        footer={<Button block disabled={editing !== null && draft.trim() === saved(editing).trim()} onClick={save}>Save</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
          <Input label="Name" placeholder={editingDevice?.model} maxLength={30} value={draft} onChange={(e) => setDraft(e.target.value)} />
        </form>
      </Modal>

      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Reset All Device Names?"
        actions={<><Button block size={40} variant="destructive-secondary" onClick={reset}>Reset</Button>
          <Button block size={40} variant="tertiary" onClick={() => setConfirm(false)}>Cancel</Button></>}>
        Every device goes back to its model name.
      </Dialog>
    </div>
  )
}
