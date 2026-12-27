import { useState } from 'react'
import { useNavigate } from 'react-router'
import { BellIcon, MonitorIcon, MoonIcon, PaletteIcon, SmartphoneVibrationIcon, SunIcon, TranslateIcon, UserCircleIcon, VolumeLoudIcon, WidgetAddIcon } from '@solar-icons/react/linear'
import { MenuItem, MenuList } from '../../components/Display'
import { Toggle } from '../../components/Controls'
import { Button } from '../../../components/Button'
import { useToast } from '../../components/Overlay'
import { useSession, type Prefs } from '../../../app/session'
import { useTheme, type ThemePref } from '../../../app/theme'
import { setHapticsEnabled } from '../../../lib/haptics'
import { OptionSheet } from './OptionSheet'
import { WidgetSheet } from './WidgetSheet'

const LANGS: { id: Prefs['language']; label: string }[] = [{ id: 'en', label: 'English' }, { id: 'hi', label: 'Hindi - हिंदी' }]
const THEMES: { id: ThemePref; label: string; icon: typeof SunIcon }[] = [
  { id: 'system', label: 'System', icon: MonitorIcon }, { id: 'light', label: 'Light', icon: SunIcon }, { id: 'dark', label: 'Dark', icon: MoonIcon },
]
const THEME_VALUE: Record<ThemePref, string> = { system: 'Auto', light: 'Light', dark: 'Dark' }

// Account & Settings menu (Figma 1904:23145), shown as a section of Profile. Profile guards sign-in.
// partner: the installer's menu, without the homeowner's account and plant widget.
export function SettingsMenu({ partner }: { partner?: boolean }) {
  const nav = useNavigate()
  const toast = useToast()
  const s = useSession()
  const theme = useTheme()
  const [sheet, setSheet] = useState<'language' | 'appearance' | 'widget' | null>(null)
  const [lang, setLang] = useState(s.prefs.language)
  const setPref = (p: Partial<Prefs>) => s.update({ prefs: { ...s.prefs, ...p } })

  const saveLang = () => {
    setPref({ language: lang }); setSheet(null)
    // shortcut: no Hindi strings exist yet; the choice is kept and the app stays in English until translations land.
    if (lang === 'hi') toast({ tone: 'info', message: 'Hindi is coming soon', description: 'The app stays in English for now.' })
  }

  return (
    <>
        <MenuList title={partner ? 'Settings' : 'Account & Settings'}>
          {!partner && <MenuItem icon={UserCircleIcon} label="Account" onClick={() => nav('/account')} />}
          <MenuItem icon={BellIcon} label={partner ? 'Notification Settings' : 'Notifications'} onClick={() => nav('/notifications/settings')} />
          <MenuItem icon={TranslateIcon} label="Language" value={LANGS.find((l) => l.id === s.prefs.language)!.label.split(' ')[0]}
            onClick={() => { setLang(s.prefs.language); setSheet('language') }} />
          <MenuItem icon={PaletteIcon} label="Appearance" value={THEME_VALUE[theme.pref]} onClick={() => setSheet('appearance')} />
          <MenuItem icon={SmartphoneVibrationIcon} label="Haptic Feedback"
            trailing={<Toggle hideLabel label="Haptic Feedback" checked={s.prefs.haptics} onChange={(v) => { setHapticsEnabled(v); setPref({ haptics: v }) }} />} />
          {/* shortcut: the app plays no sounds yet, so this only stores the choice. */}
          <MenuItem icon={VolumeLoudIcon} label="App Sound"
            trailing={<Toggle hideLabel label="App Sound" checked={s.prefs.sound} onChange={(v) => setPref({ sound: v })} />} />
          {!partner && <MenuItem icon={WidgetAddIcon} label="Home Screen Widget" onClick={() => setSheet('widget')} />}
        </MenuList>

      <OptionSheet open={sheet === 'language'} onClose={() => setSheet(null)} title="Select Language"
        options={LANGS} value={lang} onPick={setLang} footer={<Button block onClick={saveLang}>Save</Button>} />
      {/* No Save in Figma: appearance applies on tap and the sheet stays open so the change can be seen. */}
      <OptionSheet open={sheet === 'appearance'} onClose={() => setSheet(null)} title="Select Appearance"
        options={THEMES} value={theme.pref} onPick={(p) => theme.setPref(p)} />
      <WidgetSheet open={sheet === 'widget'} onClose={() => setSheet(null)} />
    </>
  )
}
