import { Navigate, useNavigate } from 'react-router'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Toggle } from '../../components/Controls'
import { useSession, type NotifyPrefs } from '../../../app/session'
import '../onboarding/onboarding.css'
import './notifications.css'

const KINDS: { key: Exclude<keyof NotifyPrefs, 'push'>; label: string; subtext: string }[] = [
  { key: 'alerts', label: 'Alerts', subtext: 'Issues that need your attention right away' },
  { key: 'general', label: 'General', subtext: 'Updates about your system and its performance.' },
  { key: 'tips', label: 'Tips', subtext: 'Simple ways to get more from your solar system.' },
]

export function NotificationSettings() {
  const nav = useNavigate()
  const s = useSession()
  if (!s.user) return <Navigate to="/sign-in" replace />
  const set = (k: keyof NotifyPrefs, v: boolean) => s.update({ notify: { ...s.notify, [k]: v } })

  return (
    <div className="screen">
      <Header center title="Notification Settings" onBack={() => nav(-1)} />
      <div className="screen__body notif-settings">
        <MenuList>
          <MenuItem label="Push Notifications" trailing={<Toggle hideLabel label="Push Notifications" checked={s.notify.push} onChange={(v) => set('push', v)} />} />
        </MenuList>
        <MenuList>
          {/* With push off nothing is delivered, so the categories can't be changed. */}
          {KINDS.map((k) => <MenuItem key={k.key} label={k.label} subtext={k.subtext}
            trailing={<Toggle hideLabel label={k.label} checked={s.notify[k.key]} disabled={!s.notify.push} onChange={(v) => set(k.key, v)} />} />)}
        </MenuList>
      </div>
    </div>
  )
}
