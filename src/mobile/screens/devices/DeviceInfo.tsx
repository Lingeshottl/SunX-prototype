import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { PenNewSquareIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { useSession } from '../../../app/session'
import { deviceInfo, editForm } from '../../../lib/deviceInfo'
import { useAddDevice } from '../../components/PlantSheet'
import { PhotoGallery, PhotoStack, type PhotoSet } from '../../../components/Photos'
import { useDevices } from './Devices'
import './devices.css'


/** Device details, which the owner edits in the Add Plant form. */
export function DeviceInfo() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = useSession()
  const { kind } = useParams()
  const data = useDevices()
  const openForm = useAddDevice()
  const [view, setView] = useState<PhotoSet | null>(null) // the row whose photos are open
  if (!s.user) return <Navigate to="/sign-in" replace />
  const d = data.list.find((x) => x.id === kind) // the route param is the device id
  if (!d) return <Navigate to="/devices" replace />
  const form = data.plant && editForm(d, data.plant)

  return (
    <div className="screen devices-detail">
      <Header center title="Device Information" onBack={() => (loc.state?.fromDetail ? nav(-1) : nav(`/devices/${d.id}${loc.search}`, { replace: true }))}
        actions={form ? [{ icon: PenNewSquareIcon, label: 'Edit', onClick: () => openForm(data.own, form.route, form.setup) }] : []} />
      <div className="screen__body dev__body dev-info">
        {deviceInfo(d, data.plant).map((g, i) => (
            <MenuList key={i} title={g.title}>
              {g.rows.map(({ label, subtext, value, photos }) => (
                <MenuItem key={label} label={label} subtext={subtext} value={photos?.length ? undefined : value}
                  badge={photos?.length ? <PhotoStack photos={photos} /> : undefined} onClick={photos?.length ? () => setView({ label, photos }) : undefined} />
              ))}
            </MenuList>
          ))}
      </div>
      <PhotoGallery view={view} onClose={() => setView(null)} />
    </div>
  )
}
