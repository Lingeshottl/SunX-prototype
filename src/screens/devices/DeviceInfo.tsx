import { useState, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { Header, MenuItem } from '../../components/Display'
import { LineTabs } from '../../components/Controls'
import { useSession } from '../../app/session'
import { day, na, type Device } from '../../lib/devices'
import { useDevices } from './Devices'
import './devices.css'

type Tab = 'info' | 'settings'
const TABS: { value: Tab; label: string }[] = [{ value: 'settings', label: 'Settings' }, { value: 'info', label: 'Device Info' }]

/** Device info page (from the info button). Devices that have settings get a second tab; settings are shown, not changed (the app is view-only). */
export function DeviceInfo() {
  const nav = useNavigate()
  const loc = useLocation()
  const s = useSession()
  const { kind } = useParams()
  const data = useDevices()
  const [tab, setTab] = useState<Tab>('settings')
  if (!s.user) return <Navigate to="/sign-in" replace />
  const d = data.list.find((x) => x.kind === kind)
  if (!d) return <Navigate to="/devices" replace />
  const set = settings(d)

  return (
    <div className="screen devices-detail">
      <Header center title={d.name} onBack={() => (loc.state?.fromDetail ? nav(-1) : nav(`/devices/${d.kind}${loc.search}`, { replace: true }))} />
      {/* Figma Tabs (1390:566): full width under the header, so outside the padded body. */}
      {set && <LineTabs label="Section" options={TABS} value={tab} onChange={setTab} />}
      <div className="screen__body dev__body">
        {tab === 'settings' && set
          ? <section className="menu-section">
              <p className="menu-section__title t-12-regular text-secondary">Your system integrator sets these. Call them if something needs to change.</p>
              <div className="menu-list">{set}</div>
            </section>
          : <div className="menu-list"><Details d={d} /></div>}
      </div>
    </div>
  )
}

/** Settings a device has, or null when it has none (then no tabs). */
function settings(d: Device): ReactNode | null {
  switch (d.kind) {
    case 'battery': return <MenuItem label="Reserve Level" subtext="Kept for power cuts" value={d.reservePct === null ? 'Not available' : `${d.reservePct}%`} />
    case 'logger': return <>
      <MenuItem label="Connection Type" value={d.type} />
      {d.type === 'Wi-Fi' && <MenuItem label="Wi-Fi Network" value={na(d.ssid)} />}
    </>
    default: return null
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
