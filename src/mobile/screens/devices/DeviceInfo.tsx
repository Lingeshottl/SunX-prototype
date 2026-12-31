import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { PenNewSquareIcon } from '@solar-icons/react/linear'
import { Banner, Header, MenuItem, MenuList } from '../../components/Display'
import { Input } from '../../components/Field'
import { BottomSheet, Dialog, useToast } from '../../components/Overlay'
import { Button } from '../../../components/Button'
import { saveUser, useSession } from '../../../app/session'
import { deviceInfo, editForm, serialEditError, withSerial } from '../../../lib/deviceInfo'
import { APPROVE_MS, editAccess } from '../../../lib/siPlants'
import { haptic } from '../../../lib/haptics'
import type { Device as SerialDevice } from '../../../lib/plant'
import { useAddDevice } from '../../components/PlantSheet'
import { PhotoGallery, PhotoStack, type PhotoSet } from '../../../components/Photos'
import { useDevices } from './Devices'
import './devices.css'


const NAME: Record<SerialDevice, string> = { inverter: 'inverter', datalogger: 'data logger' }

/** Device details, edited in the Add Plant form or, for a Luminous inverter or data logger, by their serial number.
 *  The owner always can; their partner (SI) asks them first. */
export function DeviceInfo() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = useSession()
  const { kind } = useParams()
  const data = useDevices()
  const openForm = useAddDevice()
  const toast = useToast()
  const [view, setView] = useState<PhotoSet | null>(null) // the row whose photos are open
  const [asking, setAsking] = useState(false)
  const [edit, setEdit] = useState<{ open: boolean; kind: SerialDevice; serial: string; error?: string }>({ open: false, kind: 'inverter', serial: '' })
  const { customer } = data, askedAt = customer?.askedAt
  const access = editAccess(askedAt, Date.now())
  const [, refresh] = useState(0)
  const owner = s.user?.guestOf?.find((g) => g.partner && g.partner === customer?.id)?.owner ?? 'the owner'
  useEffect(() => { // the page opens up as soon as the customer approves
    if (askedAt === undefined || Date.now() >= askedAt + APPROVE_MS) return
    const t = setTimeout(() => { refresh((n) => n + 1); setAsking(false); toast({ tone: 'success', message: `${owner} approved. You have 24 hours to make changes` }) }, askedAt + APPROVE_MS - Date.now())
    return () => clearTimeout(t)
  }, [askedAt]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!s.user) return <Navigate to="/sign-in" replace />
  const d = data.list.find((x) => x.id === kind) // the route param is the device id
  if (!d) return <Navigate to="/devices" replace />
  const plant = data.plant ?? (access === 'allowed' ? customer?.plant : undefined) // whoever may edit sees everything that can be
  const u = s.user

  const onEdit = () => {
    if (!plant) return setAsking(true)
    const form = editForm(d, plant)
    if ('serial' in form) setEdit({ open: true, kind: form.serial, serial: plant[form.serial] })
    else openForm(data.own, form.route, customer ? { ...plant, ...form.setup, managed: customer.id } : form.setup)
  }
  const ask = () => {
    s.update(saveUser(s, { ...u, managed: { ...u.managed, [customer!.id]: { plant: customer!.plant, askedAt: Date.now() } } }))
    setAsking(false); toast({ tone: 'success', message: `Request sent to ${owner}` })
  }
  const closeEdit = () => setEdit((x) => ({ ...x, open: false }))
  const saveSerial = () => {
    const { kind: k, serial } = edit
    if (serial.trim() === plant![k]) return closeEdit() // nothing changed
    const error = serialEditError(k, serial, (customer ? [] : u.plants!.filter((_p, i) => i !== data.own)).map((p) => p[k]))
    if (error) { setEdit({ ...edit, error }); haptic('error'); return }
    const next = withSerial(plant!, k, serial)
    s.update(saveUser(s, customer ? { ...u, managed: { ...u.managed, [customer.id]: { ...u.managed![customer.id]!, plant: next } } }
      : { ...u, plants: u.plants!.map((p, i) => (i === data.own ? next : p)) }))
    closeEdit(); toast({ tone: 'success', message: 'Details saved' })
  }

  return (
    <div className="screen devices-detail">
      <Header center title="Device Information" onBack={() => (loc.state?.fromDetail ? nav(-1) : nav(`/devices/${d.id}${loc.search}`, { replace: true }))}
        actions={data.plant || customer ? [{ icon: PenNewSquareIcon, label: 'Edit', onClick: onEdit }] : []} />
      <div className="screen__body dev__body dev-info">
        {customer && access === 'asked' && <Banner title={`Waiting for ${owner}`}>You can edit this plant's devices once they approve your request.</Banner>}
        {deviceInfo(d, plant).map((g, i) => (
            <MenuList key={i} title={g.title}>
              {g.rows.map(({ label, subtext, value, photos }) => (
                <MenuItem key={label} label={label} subtext={subtext} value={photos?.length ? undefined : value}
                  badge={photos?.length ? <PhotoStack photos={photos} /> : undefined} onClick={photos?.length ? () => setView({ label, photos }) : undefined} />
              ))}
            </MenuList>
          ))}
      </div>
      <PhotoGallery view={view} onClose={() => setView(null)} />

      <Dialog open={asking} onClose={() => setAsking(false)} title={access === 'asked' ? 'Waiting for Approval' : `Ask ${owner} First`}
        actions={access === 'asked' ? <Button block size={40} onClick={() => setAsking(false)}>Got It</Button>
          : <><Button block size={40} onClick={ask}>Send Request</Button>
              <Button block size={40} variant="tertiary" onClick={() => setAsking(false)}>Cancel</Button></>}>
        <p>{access === 'asked' ? `We've sent your request to ${owner}. Once they approve it, you'll have 24 hours to make changes.`
          : `This plant belongs to ${owner}, so you'll need their permission to edit its device details. Once they approve, you'll have 24 hours to make changes.`}</p>
      </Dialog>
      <BottomSheet open={edit.open} onClose={closeEdit} title={edit.kind === 'datalogger' ? 'Edit Data Logger' : 'Edit Inverter'} footer={<Button block onClick={saveSerial}>Save</Button>}>
        <form className="onb__form" onSubmit={(e) => { e.preventDefault(); saveSerial() }} noValidate>
          <p className="t-14-regular text-secondary">Enter the serial number on the label of the {NAME[edit.kind]}. The other details are filled in from it.</p>
          <Input label="Serial Number" placeholder="Enter Serial Number" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40}
            value={edit.serial} error={edit.error} onChange={(e) => setEdit({ ...edit, serial: e.target.value.toUpperCase(), error: undefined })} />
        </form>
      </BottomSheet>
    </div>
  )
}
