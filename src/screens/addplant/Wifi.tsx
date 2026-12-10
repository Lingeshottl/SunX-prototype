import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AddIcon, EyeClosedIcon, EyeIcon, QrCodeIcon, RefreshIcon, WiFiIcon, WiFiLowIcon } from '@solar-icons/react/linear'
import wifiArt from '../../assets/wifi-3d.png'
import { Badge, Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button, Spinner } from '../../components/Button'
import { useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { WIFI_MIN, type Plant } from '../../lib/plant'
import { ScanArea } from './ScanArea'
import '../onboarding/onboarding.css'
import './addplant.css'

// shortcut: two sample networks. Browsers have no API to scan nearby Wi-Fi, so the real list must come from the
// datalogger (or a native app) once that integration exists.
const NETWORKS = [{ ssid: 'John Wifi 007', band: '2.4/5Ghz', weak: false }, { ssid: 'PRIVATE', weak: true }]
const DEMO_WIFI_QR = 'SunX Home 2.4G' // what the simulated Wi-Fi QR scan "reads"
const SIMULATED_MS = { refresh: 1200, connect: 2000, scan: 2500 }

// Every Wi-Fi screen needs an inverter and datalogger from the earlier steps.
function useSetup() {
  const s = useSession()
  const ok = !!s.user && !!s.setup?.inverter && !!s.setup.datalogger
  return { s, redirect: ok ? null : <Navigate to={s.user ? '/home' : '/sign-in'} replace /> }
}

function Intro({ title, children }: { title: string; children?: string }) {
  return (
    <div className="wifi__intro">
      <img className="wifi__icon" src={wifiArt} alt="" /> {/* Figma 1904:24228 */}
      <h1 className="t-23-semibold">{title}</h1>
      {children && <p className="t-14-regular text-secondary">{children}</p>}
    </div>
  )
}

// Wi-Fi setup (Figma 1904:24222)
export function WifiList() {
  const nav = useNavigate()
  const { s, redirect } = useSetup()
  const [refreshing, setRefreshing] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (redirect) return redirect
  const pick = (ssid: string) => { s.update({ setup: { ...s.setup!, ssid } }); nav('/add/wifi/password') }
  const refresh = () => { setRefreshing(true); timer.current = window.setTimeout(() => setRefreshing(false), SIMULATED_MS.refresh) }
  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} actions={[{ icon: RefreshIcon, label: 'Refresh networks', filled: false, onClick: refresh }]} />
      <div className="screen__body wifi">
        <Intro title="Wi-Fi Setup">Choose the Wi-Fi network your datalogger should use. Only 2.4 GHz networks or above can be used for this setup.</Intro>
        <div className="wifi__list" aria-busy={refreshing}>
          {refreshing ? <div className="wifi__loading" role="status" aria-label="Searching for networks"><Spinner /></div>
            : NETWORKS.map((n) => (
              <button key={n.ssid} type="button" className="wifi__row" aria-label={n.weak ? `${n.ssid}, weak signal` : undefined} onClick={() => { haptic('tap'); pick(n.ssid) }}>
                {n.weak ? <WiFiLowIcon /> : <WiFiIcon />}
                <span className="t-17-semibold">{n.ssid}</span>
                {n.band && <Badge showIcon={false}>{n.band}</Badge>}
              </button>
            ))}
          <button type="button" className="wifi__row" onClick={() => { haptic('tap'); nav('/add/wifi/other') }}>
            <AddIcon /><span className="t-17-medium">Add Other Network</span>
          </button>
        </div>
      </div>
    </div>
  )
}

// Wi-Fi password (Figma 1904:24259). Connecting saves the plant and returns to where Add plant started.
export function WifiPassword() {
  const nav = useNavigate()
  const toast = useToast()
  const { s, redirect } = useSetup()
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (redirect) return redirect
  if (!s.setup!.ssid) return <Navigate to="/add/wifi" replace />
  const setup = s.setup!

  const connect = () => {
    if (pw.length < WIFI_MIN) { setError(`Wi-Fi passwords have at least ${WIFI_MIN} characters`); haptic('error'); return }
    setBusy(true)
    // shortcut: any password of 8+ characters "connects"; a real datalogger reports auth failures.
    timer.current = window.setTimeout(() => {
      const plant: Plant = { model: setup.model!, inverter: setup.inverter!, datalogger: setup.datalogger!, ssid: setup.ssid! }
      const u = s.user!
      s.update(saveUser(s, { ...u, plants: [...(u.plants ?? []), plant] })) // keep `setup`: see the navigation note in Verify.tsx
      toast({ tone: 'success', message: 'Your plant has been added' })
      const idx = (window.history.state?.idx as number | undefined) ?? 0
      nav(setup.startIdx - idx)
    }, SIMULATED_MS.connect)
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form className="screen__body wifi" onSubmit={(e) => { e.preventDefault(); if (!busy) connect() }} noValidate>
        <Intro title={setup.ssid!} />
        <div className="onb__form">
          <Input label="Wi-Fi Password" placeholder="Enter Wi-Fi password" type={show ? 'text' : 'password'} autoComplete="off" autoFocus
            value={pw} error={error} disabled={busy} onChange={(e) => { setPw(e.target.value); setError(undefined) }}
            trailing={<button type="button" className="field__action" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
              onClick={() => setShow(!show)}>{show ? <EyeIcon /> : <EyeClosedIcon />}</button>} />
          <Button type="submit" block loading={busy}>Connect</Button>
        </div>
      </form>
    </div>
  )
}

// Add other network (Figma 1904:24296)
export function WifiOther() {
  const nav = useNavigate()
  const { s, redirect } = useSetup()
  const [ssid, setSsid] = useState(s.setup?.ssid === DEMO_WIFI_QR ? DEMO_WIFI_QR : '')
  const [error, setError] = useState<string>()
  if (redirect) return redirect
  const save = () => {
    const v = ssid.trim()
    // 802.11 allows up to 32 bytes per network name.
    const err = !v ? 'Enter the network name' : new TextEncoder().encode(v).length > 32 ? 'Network names have at most 32 characters' : undefined
    if (err) { setError(err); haptic('error'); return }
    s.update({ setup: { ...s.setup!, ssid: v } })
    nav('/add/wifi/password', { replace: true })
  }
  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} actions={[{ icon: QrCodeIcon, label: 'Scan Wi-Fi QR code', filled: false, onClick: () => nav('/add/wifi/scan') }]} />
      <form className="screen__body wifi" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
        <Intro title="Add Other Network" />
        <div className="onb__form">
          <Input label="Network Name (SSID)" placeholder="Enter network name (SSID)" autoComplete="off" spellCheck={false}
            value={ssid} error={error} onChange={(e) => { setSsid(e.target.value); setError(undefined) }} />
          <Button type="submit" block>Save</Button>
        </div>
      </form>
    </div>
  )
}

// Scan Wi-Fi (Figma 1904:24273): simulated; "finds" a network after a moment and hands it back to Add other network.
export function WifiScan() {
  const nav = useNavigate()
  const { s, redirect } = useSetup()
  const timer = useRef<number>(undefined)
  const ready = !redirect
  useEffect(() => {
    if (!ready) return
    timer.current = window.setTimeout(() => {
      haptic('success')
      s.update({ setup: { ...s.setup!, ssid: DEMO_WIFI_QR } })
      nav(-1)
    }, SIMULATED_MS.scan)
    return () => clearTimeout(timer.current)
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps -- run once per visit
  if (redirect) return redirect
  return (
    <div className="screen scan">
      <Header center title="Scan Wi-Fi" onBack={() => nav(-1)} />
      <ScanArea>Add Wi-Fi by scanning QR code</ScanArea>
    </div>
  )
}
