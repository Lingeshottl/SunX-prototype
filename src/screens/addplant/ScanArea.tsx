import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FlashlightOffIcon, FlashlightOnIcon } from '@solar-icons/react/bold'
import { haptic } from '../../lib/haptics'
import './addplant.css'

// Camera viewfinder (Figma "Scan Area" 1904:24313): live camera feed, instructions, scan frame with a sweeping line, torch toggle.
export function ScanArea({ children, active = true, status, stream }: { children: ReactNode; active?: boolean; status?: ReactNode; stream?: MediaStream | null }) {
  const [torch, setTorch] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => { if (video.current) video.current.srcObject = stream ?? null }, [stream])
  const toggleTorch = () => {
    haptic('tap'); setTorch(!torch)
    // Real flashlight where the phone supports it (Android Chrome); elsewhere only the on-screen glow shows.
    stream?.getVideoTracks()[0]?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] }).catch(() => {})
  }
  return (
    <div className="scan__area" data-torch={torch || undefined}>
      {stream && <video ref={video} className="scan__video" autoPlay playsInline muted aria-hidden />}
      <p className="scan__hint t-14-regular">{children}</p>
      <div className="scan__frame" aria-hidden>
        <svg viewBox="0 0 223.66 223.66" fill="none" className="scan__corners">
          <path d="M175 1H222.66V48.66M48.66 1H1V48.66M48.66 222.66H1V175" strokeWidth="2" stroke="var(--scan-corner)" />
          <path d="M222.66 175V222.66H175" strokeWidth="2" stroke="var(--scan-corner-accent)" />
        </svg>
        {active && <span className="scan__line" />}
      </div>
      {status && <p className="scan__status t-14-medium" role="status">{status}</p>}
      <button type="button" className="scan__torch" aria-label="Flashlight" aria-pressed={torch} onClick={toggleTorch}>
        {torch ? <FlashlightOnIcon /> : <FlashlightOffIcon />}
      </button>
    </div>
  )
}
