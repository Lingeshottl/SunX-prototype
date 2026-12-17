import type { ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { Header, MenuItem } from '../../components/Display'
import { useSession } from '../../app/session'
import { day, na, type Device } from '../../lib/devices'
import { useDevices } from './Devices'
import './devices.css'


/** Device details, or its settings when the device page's settings button opened it. Settings are shown, not changed (the app is view-only). */
export function DeviceInfo() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = useSession()
  const { kind } = useParams()
  const data = useDevices()
  if (!s.user) return <Navigate to="/sign-in" replace />
  const d = data.list.find((x) => x.kind === kind)
  if (!d) return <Navigate to="/devices" replace />
  const set = settings(d)
  const showSettings = loc.state?.tab === 'settings' && set // one page each: the header button opens Settings, the Details row (or a direct link) the details

  return (
    <div className="screen devices-detail">
      <Header center title={showSettings ? `${d.name} Settings` : 'Device Information'} onBack={() => (loc.state?.fromDetail ? nav(-1) : nav(`/devices/${d.kind}${loc.search}`, { replace: true }))} />
      <div className="screen__body dev__body">
        {showSettings
          ? <section className="menu-section">
              <p className="menu-section__title t-12-regular text-secondary">Your system integrator sets these. Call them if something needs to change.</p>
              <div className="menu-list">{set}</div>
            </section>
          : <div className="menu-list"><Details d={d} /></div>}
      </div>
    </div>
  )
}

/** Settings a device has, or null when it has none (then no settings button). */
export function settings(d: Device): ReactNode | null {
  switch (d.kind) {
    case 'battery': return <MenuItem label="Reserve Level" subtext="Kept for power cuts" value={d.reservePct === null ? 'Not available' : `${d.reservePct}%`} />
    default: return null // the data logger's Wi-Fi lives in Plant Settings › Wi-Fi Configuration
  }
}

/** Model, serial, capacity, firmware, install. */
function Details({ d }: { d: Device }) {
  const firmware = <MenuItem label="Firmware Version" subtext="The software inside the device" value={na('firmware' in d ? d.firmware : null)} />
  switch (d.kind) {
    case 'inverter': return <>
      <MenuItem label="Model" value={d.model} />
      <MenuItem label="Serial Number" value={d.serial} />
      <MenuItem label="Capacity" subtext="Most power it can handle at once" value={na(d.capacityKva, 'kVA')} />
      {firmware}
      <MenuItem label="Installed On" value={day(d.installedOn)} />
      <MenuItem label="System Integrator" subtext={d.installer.phone} value={d.installer.name} onClick={() => { location.href = `tel:${d.installer.phone.replace(/\s/g, '')}` }} />
    </>
    case 'panels': return <>
      <MenuItem label="Panel Model" value={d.model} />
      <MenuItem label="Number of Panels" value={na(d.count, '', 0)} />
      <MenuItem label="Total Capacity" subtext="Most power in full sun" value={na(d.capacityKwp, 'kWp')} />
      <MenuItem label="Installed On" value={day(d.installedOn)} />
    </>
    case 'battery': return <>
      <MenuItem label="Model" value={d.model} />
      <MenuItem label="Capacity" subtext="How much energy it can store" value={na(d.capacityKwh, 'kWh')} />
      {d.healthPct !== null && <MenuItem label="Battery Health" subtext="Capacity it still holds vs. new" value={`${d.healthPct}%`} />}
      {d.tempC !== null && <MenuItem label="Temperature" value={`${d.tempC} °C`} />}
      <MenuItem label="Installed On" value={day(d.installedOn)} />
    </>
    case 'logger': return <>
      <MenuItem label="Model" value={d.model} />
      <MenuItem label="Serial Number" value={d.serial} />
      {firmware}
    </>
  }
}
