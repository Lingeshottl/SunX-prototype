import { HashRouter } from 'react-router'
import { MotionConfig } from 'motion/react'
import { WebApp } from './WebApp'
import { MobileApp } from './mobile/MobileApp'
import { DevFab } from './app/DevFab'
import { PageJump } from './app/PageJump'
import { SessionProvider } from './app/session'
import { useView } from './app/view'

// Two versions of one app. The session sits above both, so switching keeps the account, its data and the current page.
export function App() {
  const v = useView()
  return (
    // reducedMotion="user": motion drops transform animations (keeps opacity) when the OS asks for less motion.
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <SessionProvider>
          {v.view === 'web' ? <WebApp /> : <MobileApp />}
          <DevFab {...v} />
          <PageJump />
        </SessionProvider>
      </HashRouter>
    </MotionConfig>
  )
}
