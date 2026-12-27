import { useEffect, useState, type ReactNode } from 'react'
import { StatusBar } from './StatusBar'
import './phone-frame.css'

const FRAME_W = 412, FRAME_H = 917, MARGIN = 48
// Desktop: Android-style 412x917 frame (Figma size) scaled to fit. Phone-sized viewports: full bleed.
const isDesktop = () => window.innerWidth > 600

export function PhoneFrame({ children }: { children: ReactNode }) {
  const [desktop, setDesktop] = useState(isDesktop)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const fit = () => {
      setDesktop(isDesktop())
      setScale(Math.min(1, (window.innerHeight - MARGIN) / FRAME_H, (window.innerWidth - MARGIN) / FRAME_W))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // Same element tree in both modes: switching (e.g. rotating a phone) must not remount the app and wipe in-memory state.
  return (
    <div className={desktop ? 'shell' : 'shell shell--bleed'}>
      <div className="phone" style={desktop ? { transform: `translate(-50%, -50%) scale(${scale})` } : undefined}>
        <div className="app-viewport">
          {desktop && <StatusBar />}
          {children}
          <div id="overlay-root" />
          {desktop && <div className="gesture-bar" aria-hidden />}
        </div>
      </div>
    </div>
  )
}
