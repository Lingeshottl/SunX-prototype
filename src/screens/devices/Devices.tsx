import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { AltArrowRightIcon, SettingsIcon } from '@solar-icons/react/linear'
import { BoltIcon, DangerCircleIcon, WiFiIcon } from '@solar-icons/react/bold'
import type { IconType } from '../../components/Button'
import { HeaderAction, Badge, Banner } from '../../components/Display'
import { Button } from '../../components/Button'
import { BottomNav } from '../../components/BottomNav'
import { PlantHeader, usePlants } from '../../components/PlantSheet'
import { useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { STATUS, clock, demoDevices, sortDevices, type DemoState, type DeviceKind } from '../../lib/devices'
import inverterImg from '../../assets/device-inverter.png'
import batteryImg from '../../assets/device-battery.webp'
import tariffImg from '../../assets/tariff.png'
import '../onboarding/onboarding.css'
import '../home/home.css' // .home-card
import './devices.css'

// shortcut: only the inverter has a product image; every device uses it until the others arrive.
export const IMAGE: Record<DeviceKind, string> = { inverter: inverterImg, panels: inverterImg, battery: batteryImg, logger: inverterImg }

// Status pills that carry an icon (alongside their text, never instead of it).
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
  const now = useMemo(() => new Date(), [])
  const data = useMemo(() => demoDevices(plant, state, now), [plant, state, now])
  return { ...data, now, state, plant, own, guest: !!current?.guest, phoneOffline: state === 'phone-offline' || !online, loading: state === 'loading' }
}

/** Shared banners: phone offline, then plant offline (last data and its time). */
export function StateBanners({ updated, phoneOffline, plantOffline }: { updated: Date; phoneOffline: boolean; plantOffline: boolean }) {
  return <>
    {phoneOffline && <Banner tone="info" title={`You're offline. Showing data from ${clock(updated)}.`} />}
    {plantOffline && <Banner tone="warning" title={`Your system hasn't sent data since ${clock(updated)}`}>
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
  if (!s.user) return <Navigate to="/sign-in" replace />

  const devices = sortDevices(d.list)
  const plantOffline = d.state === 'offline'
  const owner = !d.guest && d.plant // family (guest) plants are view-only: no rename

  return (
    <div className="screen dev-list">
      <PlantHeader actions={owner && <HeaderAction filled icon={SettingsIcon} label="Device settings" onClick={() => nav('/devices/rename')} />} />
      <div className="screen__body dev__body">
        <StateBanners updated={d.updated} phoneOffline={d.phoneOffline} plantOffline={plantOffline} />

        <div className="dev-grid">
          {d.loading ? <Skeleton heights={[248, 248, 248, 248]} /> : devices.map((x) => {
            const st = STATUS[x.status]!
            return (
              <button key={x.kind} type="button" className="dev-tile" onClick={() => { haptic('tap'); nav(`/devices/${x.kind}${d.state === 'normal' ? '' : `?state=${d.state}`}`, { state: { fromList: true } }) }}>
                <span className="dev-tile__media"><img src={IMAGE[x.kind]} alt="" /></span>
                <span className="dev-tile__body">
                  <Badge tone={st.tone} icon={BADGE_ICON[x.status]} showIcon={!!BADGE_ICON[x.status]}>{x.status}</Badge>
                  <span className="t-17-semibold dev-tile__name">{d.plant?.deviceNames?.[x.kind]?.trim() || x.model}
                    {x.kind === 'inverter' && <span className="t-17-regular text-secondary"> (Inverter)</span>}</span>
                </span>
              </button>
            )
          })}
        </div>

        {/* Figma 1992:36346: owners edit the plant's tariff (it prices savings and grid cost on Energy) */}
        {owner && !d.loading && (
          <button type="button" className="dev-tariff" onClick={() => { haptic('tap'); nav('/devices/tariff') }}>
            <span className="dev-tariff__art"><img src={tariffImg} alt="" /></span>
            <span className="t-19-semibold dev-tariff__title">Your Electricity Tariff</span>
            <AltArrowRightIcon className="menu-item__chevron" />
          </button>
        )}
      </div>
      <BottomNav />

    </div>
  )
}
