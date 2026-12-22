import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CameraIcon, FlashlightOffIcon, FlashlightOnIcon } from '@solar-icons/react/bold'
import { GalleryIcon, TextFormatIcon } from '@solar-icons/react/linear'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Overlay'
import { haptic } from '../../lib/haptics'
import './addplant.css'

/** The back camera while mounted. Asking makes the browser show the phone's own permission prompt. Needs HTTPS (or localhost). */
export function useCamera() {
  const [camera, setCamera] = useState<'ask' | 'on' | 'off'>('ask')
  const [stream, setStream] = useState<MediaStream | null>(null)
  useEffect(() => {
    let live: MediaStream | null = null, gone = false
    if (!navigator.mediaDevices?.getUserMedia) { setCamera('off'); return }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((st) => { if (gone) { st.getTracks().forEach((t) => t.stop()); return } live = st; setStream(st); setCamera('on') })
      .catch(() => { if (!gone) setCamera('off') })
    return () => { gone = true; live?.getTracks().forEach((t) => t.stop()) } // turn the camera light off when leaving
  }, [])
  return { camera, stream }
}

/** Buttons under every serial scanner: pick a photo, capture, type the serial number. */
export function ScanControls({ disabled, onCapture, onType }: { disabled: boolean; onCapture: () => void; onType: () => void }) {
  const gallery = useRef<HTMLInputElement>(null)
  const [noQr, setNoQr] = useState(false)
  return <>
    <div className="scan__controls">
      <button type="button" className="scan__tool scan__tool--round" aria-label="Scan from Gallery"
        onClick={() => { haptic('tap'); gallery.current?.click() }}><GalleryIcon /></button>
      {/* Opens the phone's own photo picker. shortcut: no QR decoding, so any photo shows "No valid QR"; add a decoder library to read real codes. */}
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => { if (e.target.files?.length) setNoQr(true); e.target.value = '' }} />
      <button type="button" className="scan__capture" aria-label="Capture" disabled={disabled} onClick={() => { haptic('tap'); onCapture() }}>
        <span><CameraIcon /></span>
      </button>
      <button type="button" className="scan__tool" aria-label="Enter Serial Number" onClick={() => { haptic('tap'); onType() }}><TextFormatIcon /></button>
    </div>
    <Dialog open={noQr} onClose={() => setNoQr(false)} center title="No Valid QR Detected. Please Try Again"
      actions={<Button block size={40} onClick={() => setNoQr(false)}>Ok</Button>} />
  </>
}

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
