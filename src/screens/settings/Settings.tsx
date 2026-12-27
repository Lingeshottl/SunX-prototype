import { useContext, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { MonitorIcon, MoonIcon, PaletteIcon, SmartphoneVibrationIcon, SunIcon, TranslateIcon, VolumeLoudIcon, WidgetAddIcon } from '@solar-icons/react/linear'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { SegmentedControl, Toggle } from '../../components/Controls'
import { Button } from '../../components/Button'
import { Select, useToast } from '../../components/Overlay'
import { useSession, type Prefs } from '../../app/session'
import { Partner } from '../../app/nav'
import { useTheme, type ThemePref } from '../../app/theme'
import { setHapticsEnabled } from '../../lib/haptics'
import { WidgetSheet } from './WidgetSheet'
import './settings.css'

const LANGS: { value: Prefs['language']; label: string }[] = [{ value: 'en', label: 'English' }, { value: 'hi', label: 'Hindi - हिंदी' }]
const THEMES: { value: ThemePref; label: string; icon: typeof SunIcon }[] = [
  { value: 'system', label: 'Auto', icon: MonitorIcon }, { value: 'light', label: 'Light', icon: SunIcon }, { value: 'dark', label: 'Dark', icon: MoonIcon },
]

/** The heading every Settings page shares: the title, and a tab for each page. */
export function SettingsHeader() {
  const { pathname } = useLocation()
  const partner = useContext(Partner)
  if (!useSession().user) return <Header title="About" /> // a policy opened while signing up
  const tabs = [
    ['Preferences', partner ? '/si/menu' : '/profile'], partner ? ['Profile', '/si/profile'] : ['Account', '/account'],
    ['Notifications', '/notifications/settings'], ['About', '/about'],
  ] as const
  return <>
    <Header title="Settings" />
    <nav className="line-tabs" aria-label="Settings">
      {tabs.map(([label, to]) => <Link key={to} to={to} className="line-tabs__item t-14-semibold" aria-current={pathname === to ? 'page' : undefined}>{label}</Link>)}
    </nav>
  </>
}

/** Preferences: language, appearance and feedback. The homeowner's also has the phone widget, which belongs to their plant. */
export function Preferences() {
  const partner = useContext(Partner)
  const toast = useToast()
  const s = useSession()
  const theme = useTheme()
  const [widget, setWidget] = useState(false)
  const setPref = (p: Partial<Prefs>) => s.update({ prefs: { ...s.prefs, ...p } })
  const setLang = (language: Prefs['language']) => {
    setPref({ language })
    // shortcut: no Hindi strings exist yet; the choice is kept and the app stays in English until translations land.
    if (language === 'hi') toast({ tone: 'info', message: 'Hindi is coming soon', description: 'The app stays in English for now.' })
  }

  return <>
    <MenuList title="Display">
      <MenuItem icon={TranslateIcon} label="Language" trailing={<span className="settings__control"><Select ariaLabel="Language" value={s.prefs.language} onChange={setLang} options={LANGS} /></span>} />
      <MenuItem icon={PaletteIcon} label="Appearance" trailing={<span className="settings__control settings__control--wide"><SegmentedControl label="Appearance" options={THEMES} value={theme.pref} onChange={theme.setPref} /></span>} />
    </MenuList>
    <MenuList title="Feedback">
      <MenuItem icon={SmartphoneVibrationIcon} label="Haptic Feedback" subtext="On phones and tablets that vibrate"
        trailing={<Toggle hideLabel label="Haptic Feedback" checked={s.prefs.haptics} onChange={(v) => { setHapticsEnabled(v); setPref({ haptics: v }) }} />} />
      {/* shortcut: the app plays no sounds yet, so this only stores the choice. */}
      <MenuItem icon={VolumeLoudIcon} label="App Sound"
        trailing={<Toggle hideLabel label="App Sound" checked={s.prefs.sound} onChange={(v) => setPref({ sound: v })} />} />
    </MenuList>
    {!partner && <MenuList title="Mobile">
      <MenuItem icon={WidgetAddIcon} label="Home Screen Widget" subtext="See your plant on your phone's home screen" trailing={<Button size={32} variant="tertiary" onClick={() => setWidget(true)}>Add Widget</Button>} />
    </MenuList>}
    <WidgetSheet open={widget} onClose={() => setWidget(false)} />
  </>
}
