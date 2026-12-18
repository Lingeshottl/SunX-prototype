import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { AddIcon, EyeClosedIcon, EyeIcon, QrCodeIcon, RefreshIcon, WiFiIcon, WiFiLowIcon } from '@solar-icons/react/linear'
import wifiArt from '../../assets/wifi-3d.png'
import { Badge, Banner, Header } from '../../components/Display'
import { Input } from '../../components/Field'
import { Button, Spinner } from '../../components/Button'
import { Dialog, useToast } from '../../components/Overlay'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { MAX_NETWORKS, WIFI_MIN, addNetwork, forgetNetwork, savedNetworks, type Plant } from '../../lib/plant'
import { ScanArea } from './ScanArea'
import '../onboarding/onboarding.css'
import './addplant.css'

// shortcut: two sample networks. Browsers have no API to scan nearby Wi-Fi, so the real list must come from the
// datalogger (or a native app) once that integration exists.
const NETWORKS = [{ ssid: 'John Wifi 007', band: '2.4/5Ghz', weak: false }, { ssid: 'PRIVATE', weak: true }]
const DEMO_WIFI_QR = 'SunX Home 2.4G' // what the simulated Wi-Fi QR scan "reads"
const SIMULATED_MS = { refresh: 1200, connect: 2000, scan: 2500 }

// Every Wi-Fi screen needs an inverter and datalogger from the earlier steps, or a plant whose data logger is getting a network (Data Logger Settings).
function useSetup() {
  const s = useSession()
  const logger = s.setup?.logger !== undefined ? s.user?.plants?.[s.setup.logger] : undefined
  const ok = !!s.user && (!!logger || (!!s.setup?.inverter && !!s.setup.datalogger))
  const saved = logger ? savedNetworks(logger) : []
  return { s, logger, saved, full: saved.length >= MAX_NETWORKS, redirect: ok ? null : <Navigate to={s.user ? '/home' : '/sign-in'} replace /> }
}

const FULL = `Your data logger can save up to ${MAX_NETWORKS} networks. Tap a saved one to change its password.`

const back = (nav: ReturnType<typeof useNavigate>, startIdx: number) => nav(startIdx - ((window.history.state?.idx as number | undefined) ?? 0))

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
  const { s, logger, saved, full, redirect } = useSetup()
  const toast = useToast()
  const [refreshing, setRefreshing] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (redirect) return redirect
  // Saved networks first, even ones out of range, so they can be updated or forgotten; then nearby networks.
  const rows: { ssid: string; band?: string; weak: boolean }[] = [
    ...saved.map((ssid) => NETWORKS.find((n) => n.ssid === ssid) ?? { ssid, weak: false }),
    ...NETWORKS.filter((n) => !saved.includes(n.ssid)),
  ]
  const pick = (ssid: string) => {
    if (full && !saved.includes(ssid)) return toast({ tone: 'error', message: `Up to ${MAX_NETWORKS} networks can be saved` })
    s.update({ setup: { ...s.setup!, ssid } }); nav('/add/wifi/password')
  }
  const refresh = () => { setRefreshing(true); timer.current = window.setTimeout(() => setRefreshing(false), SIMULATED_MS.refresh) }
  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} actions={[{ icon: RefreshIcon, label: 'Refresh Networks', filled: false, onClick: refresh }]} />
      <div className="screen__body wifi">
        <Intro title="Wi-Fi Setup">Choose the Wi-Fi network your datalogger should use. Only 2.4 GHz networks or above can be used for this setup.</Intro>
        {full && <Banner tone="warning" title={FULL} />}
        <div className="wifi__list" aria-busy={refreshing}>
          {refreshing ? <div className="wifi__loading" role="status" aria-label="Searching for Networks"><Spinner /></div>
            : rows.map((n) => (
              <button key={n.ssid} type="button" className="wifi__row" aria-label={n.weak ? `${n.ssid}, weak signal` : undefined} onClick={() => { haptic('tap'); pick(n.ssid) }}>
                {n.weak ? <WiFiLowIcon /> : <WiFiIcon />}
                {saved.includes(n.ssid)
                  ? <span className="wifi__name"><span className="t-17-semibold">{n.ssid}</span>
                      {n.ssid === logger?.ssid
                        ? <span className="t-12-regular wifi__status" data-connected>Connected</span>
                        : <span className="t-12-regular wifi__status">Saved</span>}</span>
                  : <><span className="t-17-semibold">{n.ssid}</span>{n.band && <Badge showIcon={false}>{n.band}</Badge>}</>}
              </button>
            ))}
          <button type="button" className="wifi__row" onClick={() => { haptic('tap'); if (full) toast({ tone: 'error', message: `Up to ${MAX_NETWORKS} networks can be saved` }); else nav('/add/wifi/other') }}>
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
  const { s, logger, saved, redirect } = useSetup()
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [forget, setForget] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (redirect) return redirect
  if (!s.setup!.ssid) return <Navigate to="/add/wifi" replace />
  const setup = s.setup!
  const changing = !!logger && saved.includes(setup.ssid!)
  const inUse = logger?.ssid === setup.ssid
  const next = saved.find((n) => n !== setup.ssid)

  const forgetIt = () => {
    const u = s.user!
    s.update(saveUser(s, { ...u, plants: (u.plants ?? []).map((p, i) => (i === setup.logger ? forgetNetwork(p, setup.ssid!) : p)) }))
    toast({ tone: 'success', message: `${setup.ssid} Forgotten` })
    back(nav, setup.startIdx + 1)
  }

  const connect = () => {
    if (pw.length < WIFI_MIN) { setError(`Wi-Fi passwords have at least ${WIFI_MIN} characters`); haptic('error'); return }
    setBusy(true)
    // shortcut: any password of 8+ characters "connects"; a real datalogger reports auth failures.
    timer.current = window.setTimeout(() => {
      if (logger) { // Plant Settings › Wi-Fi Configuration: save the network (a password change keeps the list) and go back to the network list
        const u = s.user!
        s.update(saveUser(s, { ...u, plants: (u.plants ?? []).map((p, i) => (i === setup.logger ? addNetwork(p, setup.ssid!) : p)) }))
        toast({ tone: 'success', message: changing ? 'Password Updated' : `${setup.ssid} Saved` })
        return back(nav, setup.startIdx + 1) // the list sits one step after where Wi-Fi Configuration started
      }
      const plant: Plant = { model: setup.model!, inverter: setup.inverter!, datalogger: setup.datalogger!, ssid: setup.ssid! }
      const u = s.user!
      s.update(saveUser(s, { ...u, plants: [...(u.plants ?? []), plant] })) // keep `setup`: see the navigation note in Verify.tsx
      toast({ tone: 'success', message: 'Your plant has been added' })
      back(nav, setup.startIdx)
    }, SIMULATED_MS.connect)
  }

  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} />
      <form className="screen__body wifi" onSubmit={(e) => { e.preventDefault(); if (!busy) connect() }} noValidate>
        <Intro title={setup.ssid!} />
        <div className="onb__form">
          <Input label="Wi-Fi Password" placeholder="Enter Wi-Fi Password" type={show ? 'text' : 'password'} autoComplete="off" autoFocus
            value={pw} error={error} disabled={busy} onChange={(e) => { setPw(e.target.value); setError(undefined) }}
            trailing={<button type="button" className="field__action" aria-label={show ? 'Hide Password' : 'Show Password'} aria-pressed={show}
              onClick={() => setShow(!show)}>{show ? <EyeIcon /> : <EyeClosedIcon />}</button>} />
          <Button type="submit" block loading={busy}>{changing ? 'Save' : 'Connect'}</Button>
          {changing && <>
            <Button type="button" block variant="destructive-tertiary" disabled={busy || saved.length < 2} onClick={() => setForget(true)}>Forget Network</Button>
            {saved.length < 2 && <p className="t-12-regular text-secondary">Your data logger needs at least one network.</p>}
          </>}
        </div>
      </form>
      <Dialog open={forget} onClose={() => setForget(false)} title={`Forget ${setup.ssid}?`}
        actions={<><Button block size={40} variant="destructive-secondary" onClick={forgetIt}>Forget</Button>
          <Button block size={40} variant="tertiary" onClick={() => setForget(false)}>Cancel</Button></>}>
        {inUse && next ? `Your data logger will switch to ${next}.` : 'Your data logger will no longer connect to this network.'}
      </Dialog>
    </div>
  )
}

// Add other network (Figma 1904:24296)
export function WifiOther() {
  const nav = useNavigate()
  const { s, saved, full, redirect } = useSetup()
  const [ssid, setSsid] = useState(s.setup?.ssid === DEMO_WIFI_QR ? DEMO_WIFI_QR : '')
  const [error, setError] = useState<string>()
  if (redirect) return redirect
  const save = () => {
    const v = ssid.trim()
    // 802.11 allows up to 32 bytes per network name.
    const err = !v ? 'Enter the network name' : new TextEncoder().encode(v).length > 32 ? 'Network names have at most 32 characters'
      : full && !saved.includes(v) ? FULL : undefined
    if (err) { setError(err); haptic('error'); return }
    s.update({ setup: { ...s.setup!, ssid: v } })
    nav('/add/wifi/password', { replace: true })
  }
  return (
    <div className="screen">
      <Header onBack={() => nav(-1)} actions={[{ icon: QrCodeIcon, label: 'Scan Wi-Fi QR Code', filled: false, onClick: () => nav('/add/wifi/scan') }]} />
      <form className="screen__body wifi" onSubmit={(e) => { e.preventDefault(); save() }} noValidate>
        <Intro title="Add Other Network" />
        <div className="onb__form">
          <Input label="Network Name (SSID)" placeholder="Enter Network Name (SSID)" autoComplete="off" spellCheck={false}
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
