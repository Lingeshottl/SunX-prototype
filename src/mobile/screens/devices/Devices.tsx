import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { SettingsIcon } from '@solar-icons/react/linear'
import { BoltIcon, DangerCircleIcon, WiFiIcon } from '@solar-icons/react/bold'
import type { IconType } from '../../../components/Button'
import { HeaderAction, Banner } from '../../components/Display'
import { Button } from '../../../components/Button'
import { BottomNav } from '../../components/BottomNav'
import { NoPlant } from '../../components/NoPlant'
import { NoLiveData, PlantHeader, useAddDevice, usePlants } from '../../components/PlantSheet'
import { PartnerRequestBanner } from './PartnerRequest'
import { AddMenu } from '../addplant/AddMenu'
import { hasInverter } from '../../../lib/onboarding'
import { useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { STATUS, ago, clock, demoDevices, sortDevices, type DemoState, type DeviceKind } from '../../../lib/devices'
import inverterImg from '../../../assets/device-inverter-3d.png'
import batteryImg from '../../../assets/device-battery.png'
import '../onboarding/onboarding.css'
import '../home/home.css' // .home-card
import './devices.css'


// shortcut: only the inverter has a product image; every device uses it until the others arrive.
export const IMAGE: Record<DeviceKind, string> = { inverter: inverterImg, panels: inverterImg, battery: batteryImg, logger: inverterImg }

// Statuses that carry an icon (alongside their text, never instead of it).
const BADGE_ICON: Partial<Record<string, IconType>> = { Charging: BoltIcon, Generating: BoltIcon, Connected: WiFiIcon, Fault: DangerCircleIcon }

const onlineSub = (cb: () => void) => { addEventListener('online', cb); addEventListener('offline', cb); return () => { removeEventListener('online', cb); removeEventListener('offline', cb) } }

/** The selected plant's devices plus the page-wide states (demo `?state=` or the phone really being offline). */
export function useDevices() {
  const s = useSession()
  const [params] = useSearchParams()
  const { current } = usePlants()
  const online = useSyncExternalStore(onlineSub, () => navigator.onLine)
  const state = (params.get('state') ?? 'normal') as DemoState
  const own = current?.key.startsWith('own:') ? Number(current.key.slice(4)) : -1
  const plant = own >= 0 ? s.user?.plants?.[own] : undefined
  const id = current?.key.startsWith('guest:') ? s.user?.guestOf?.[Number(current.key.slice(6))]?.partner : undefined
  const saved = id ? s.user?.managed?.[id] : undefined
  const customer = id && saved ? { id, ...saved } : undefined // a partner looking at this customer's plant
  const now = useMemo(() => new Date(), [])
  const shown = plant ?? customer?.plant
  const data = useMemo(() => demoDevices(shown, state, now), [shown, state, now])
  return { ...data, now, state, plant, customer, own, guest: !!current?.guest, phoneOffline: state === 'phone-offline' || !online, loading: state === 'loading' }
}

/** How fresh a Helios battery's readings are: from its data logger, or picked up by the phone itself when it's near, so there is nothing to tap. */
export const NearbyNote = ({ readAt, data: { now, plant, updated } }: { readAt: Date; data: ReturnType<typeof useDevices> }) => plant?.datalogger
  ? <p className="t-12-regular text-secondary dev-near">Updated {ago(updated, now)} from your data logger</p>
  : readAt < now
  ? <Banner tone="info" title={`Last Updated ${ago(readAt, now)}`}>Your battery updates on its own whenever your phone is near it.</Banner>
  : <p className="t-12-regular text-secondary dev-near">Updated just now from your battery</p>

/** Shared banners: phone offline, then plant offline (last data and its time). */
export function StateBanners({ updated, phoneOffline, plantOffline }: { updated: Date; phoneOffline: boolean; plantOffline: boolean }) {
  return <>
    {phoneOffline && <Banner tone="info" title={`You're Offline. Showing Data From ${clock(updated)}.`} />}
    {plantOffline && <Banner tone="warning" title={`Your System Hasn't Sent Data Since ${clock(updated)}`}>
      Showing the last data we received. Check that your Wi-Fi router and data logger are switched on.</Banner>}
  </>
}

/** Same markup as MenuList (settings pages), plus an optional one-line explanation and a per-section failure state. */
export function Section({ title, note, failed, children }: { title?: string; note?: string; failed?: boolean; children: ReactNode }) {
  const [retried, setRetried] = useState(false)
  return (
    <section className="dev-group">
      {(title || note) && <span className="dev-group__head">
        {title && <h2 className="t-19-semibold">{title}</h2>}
        {note && <p className="t-12-regular text-secondary">{note}</p>}
      </span>}
      <div className="menu-list">
        {failed && !retried
          ? <div className="dev-failed" role="alert"><span className="t-14-regular">Couldn't load. Try again.</span><Button size={40} variant="tertiary" onClick={() => setRetried(true)}>Try Again</Button></div>
          : children}
      </div>
    </section>
  )
}

export const Skeleton = ({ heights }: { heights: number[] }) => <>{heights.map((h, i) => <div key={i} className="dev-skel" style={{ height: h }} />)}</>

/** Devices (spec §1): every device at the selected plant, issues first. View only. */
export function Devices() {
  const nav = useNavigate()
  const s = useSession()
  const d = useDevices()
  const addDevice = useAddDevice()
  const { list } = usePlants()
  if (!s.user) return <Navigate to="/sign-in" replace />
  if (!list.length) return <NoPlant>Add your solar plant to see its inverter, panels and battery here.</NoPlant>

  const devices = sortDevices(d.list)
  const plantOffline = d.state === 'offline'
  const owner = !d.guest && d.plant // family (guest) plants are view-only: no rename

  return (
    <div className="screen dev-list">
      <PlantHeader actions={owner && <>
        <AddMenu hasInverter={hasInverter(owner)} onPick={(to) => addDevice(d.own, to)} />
        <HeaderAction filled icon={SettingsIcon} label="Plant Settings" onClick={() => nav('/devices/settings')} />
      </>} />
      <div className="screen__body dev__body">
        <StateBanners updated={d.updated} phoneOffline={d.live && d.phoneOffline} plantOffline={plantOffline} />

        {!d.live && !d.loading && (d.plant?.deactivated || !(d.plant?.datalogger && !hasInverter(d.plant))) && <NoLiveData own={d.own} />}
        <PartnerRequestBanner key={d.own} d={d} />

        <div className="dev-grid">
          {d.loading ? <Skeleton heights={[248, 248, 248, 248]} /> : devices.map((x) => {
            const st = STATUS[x.status]!
            const Icon = BADGE_ICON[x.status]
            return (
              <button key={x.id} type="button" className="dev-tile" onClick={() => { haptic('tap'); nav(`/devices/${x.id}${d.state === 'normal' ? '' : `?state=${d.state}`}`, { state: { fromList: true } }) }}>
                <span className="dev-tile__body">
                  <span className="t-17-semibold dev-tile__name">{x.title}
                    {x.kind === 'inverter' && <span className="t-17-regular text-secondary"> (Inverter)</span>}</span>
                  <span className="dev-tile__status t-12-medium" data-tone={st.tone}>{Icon && <Icon />}{x.status}</span>
                </span>
                <img className="dev-tile__img" src={IMAGE[x.kind]} alt="" />
              </button>
            )
          })}
        </div>

      </div>
      <BottomNav />

    </div>
  )
}
