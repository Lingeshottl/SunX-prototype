import { Navigate } from 'react-router'
import { useSession } from '../../app/session'
import { Preferences, SettingsHeader } from '../settings/Settings'
import '../onboarding/onboarding.css'

/** Settings › Preferences, for homeowners (/profile) and installers (/si/menu). Log Out is in the avatar's menu. */
export function Profile() {
  if (!useSession().user) return <Navigate to="/sign-in" replace />
  return (
    <div className="screen">
      <SettingsHeader />
      <div className="screen__body settings"><Preferences /></div>
    </div>
  )
}
