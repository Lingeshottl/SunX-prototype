import { useEffect, useRef, useState } from 'react'
import { SunIcon, MoonIcon, SmartphoneIcon, CodeIcon, CloseIcon, MagicWandIcon } from '@solar-icons/react/linear'
import { useTheme, type ThemePref } from './theme'
import { haptic } from '../lib/haptics'
import { saveUser, useSession, type User } from './session'
import { INVITE_DAYS } from '../lib/family'
import { setDevHour, useDevHour } from '../lib/daylight'
import { fillForm } from './fillForm'
import { DEMO, withPlants } from './PageJump'
import { SegmentedControl } from '../components/Controls'
import type { useView } from './view'
import './dev-fab.css'

const THEMES: { id: ThemePref; label: string; Icon: typeof SunIcon }[] = [
  { id: 'light', label: 'Light', Icon: SunIcon },
  { id: 'dark', label: 'Dark', Icon: MoonIcon },
  { id: 'system', label: 'System', Icon: SmartphoneIcon },
]

// Dev-only floating tools (outside the app's design). Add more tool rows to the panel as needed.
export function DevFab({ view, phone, setView }: ReturnType<typeof useView>) {
  const [open, setOpen] = useState(false)
  const session = useSession()
  const family = (session.user?.plants ?? []).flatMap((p) => p.family ?? [])
  const pending = family.filter((m) => !m.accepted)
  const demo = (patch: Partial<User>) => { session.update(saveUser(session, { ...session.user!, ...patch })); setOpen(false) }
  // View Only = a family-shared plant is selected; the screens' existing guest checks lock editing.
  const viewOnly = !!session.user?.current?.startsWith('guest:')
  const setMode = (m: 'default' | 'view') => {
    const user = withPlants(session.user ?? session.users[0] ?? DEMO)
    const next = { ...user, current: m === 'view' ? 'guest:0' : 'own:0' }
    session.update({ user: next, users: [...session.users.filter((u) => u !== session.user && u.email !== next.email), next] })
  }
  const fill = async () => {
    haptic(); setOpen(false)
    await fillForm()
    // Plant Details' location is set on the map screens, not in a field, so it goes straight onto the draft.
    if (location.hash === '#/add/plant' && session.setup && !session.setup.address)
      session.update({ setup: { ...session.setup, address: { house: '12', line: '4th Cross, Indiranagar', city: 'Bengaluru', state: 'Karnataka', pin: '560038', lat: 12.9784, lng: 77.6408 } } })
  }
  const { pref, setPref } = useTheme()
  const skyHour = useDevHour()
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [open])

  return (
    <div className="dev-fab" ref={root}>
      <div className="dev-fab__panel" data-open={open} role="dialog" aria-label="Dev Tools" aria-hidden={!open} inert={!open}>
        {!phone && <>
          <p className="t-12-semibold text-secondary">Version</p>
          <SegmentedControl label="Version" value={view} onChange={setView} options={[{ value: 'web', label: 'Web' }, { value: 'mobile', label: 'Mobile' }]} />
        </>}
        <p className="t-12-semibold text-secondary">Mode</p>
        <SegmentedControl label="Mode" value={viewOnly ? 'view' : 'default'} onChange={setMode} options={[{ value: 'default', label: 'Default' }, { value: 'view', label: 'View Only' }]} />
        <p className="t-12-semibold text-secondary">Theme</p>
        <div className="dev-fab__seg" role="radiogroup" aria-label="Theme">
          {THEMES.map(({ id, label, Icon }) => (
            <button key={id} role="radio" aria-checked={pref === id} className="dev-fab__opt t-12-medium"
              onClick={() => { setPref(id); haptic() }}>
              <Icon size={18} />{label}
            </button>
          ))}
        </div>
        <p className="t-12-semibold text-secondary">Sky time {skyHour === null ? '(live)' : `${String(Math.floor(skyHour)).padStart(2, '0')}:${String(Math.round((skyHour % 1) * 60)).padStart(2, '0')}`}</p>
        <div className="dev-fab__sky">
          <input type="range" min={0} max={23.75} step={0.25} aria-label="Sky Time" value={skyHour ?? new Date().getHours() + new Date().getMinutes() / 60}
            onChange={(e) => setDevHour(Number(e.target.value))} />
          <button className="dev-fab__opt t-12-medium" aria-pressed={skyHour === null} onClick={() => setDevHour(null)}>Live</button>
        </div>
        <p className="t-12-semibold text-secondary">Screens</p>
        <div className="dev-fab__seg">
          <a className="dev-fab__opt t-12-medium" href="#/" onClick={() => setOpen(false)}>App</a>
          <a className="dev-fab__opt t-12-medium" href="#/kit" onClick={() => setOpen(false)}>Component Kit</a>
          <a className="dev-fab__opt t-12-medium" href="#/lumi" onClick={() => setOpen(false)}>LumiAI Star</a>
        </div>
        {/* No backend: these reach states the app can't produce on its own (lots of notices, invites accepted or expired). */}
        {session.user && <>
          <p className="t-12-semibold text-secondary">Demo State</p>
          <div className="dev-fab__seg">
            <button className="dev-fab__opt t-12-medium" onClick={() => { const at = Math.min(...session.notices.map((n) => n.at), Date.now());
              session.update({ notices: [...session.notices, ...Array.from({ length: 25 }, (_, i) => ({ id: at - i - 1, type: 'info' as const, title: `Daily Generation Report ${i + 1}`, body: 'Your plant generated 18.4 kWh yesterday.', at: at - (i + 1) * 86_400_000, read: true }))] }); setOpen(false) }}>Add 25 Notices</button>
            <a className="dev-fab__opt t-12-medium" href="#/sign-in?signedout=remote" onClick={() => setOpen(false)}>Signed Out Remotely</a>
            {pending.length > 0 && <>
              <button className="dev-fab__opt t-12-medium" onClick={() => demo({ plants: session.user!.plants!.map((p) => ({ ...p, family: p.family?.map((m) => ({ ...m, accepted: true })) })) })}>Accept Invites</button>
              <button className="dev-fab__opt t-12-medium" onClick={() => demo({ plants: session.user!.plants!.map((p) => ({ ...p, family: p.family?.map((m) => (m.accepted ? m : { ...m, sentAt: Date.now() - INVITE_DAYS * 86_400_000 })) })) })}>Expire Invites</button>
            </>}
          </div>
        </>}
      </div>
      <button className="dev-fab__btn" aria-label="Fill Form" title="Fill Form" onClick={fill}><MagicWandIcon size={24} /></button>
      <button className="dev-fab__btn" aria-label={open ? 'Close Dev Tools' : 'Open Dev Tools'} aria-expanded={open}
        onClick={() => { setOpen(o => !o); haptic() }}>
        {open ? <CloseIcon size={24} /> : <CodeIcon size={24} />}
      </button>
    </div>
  )
}
