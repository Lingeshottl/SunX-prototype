import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CloseIcon } from '@solar-icons/react/linear'
import { haptic } from '../../lib/haptics'
import { useSize } from './charts'

/**
 * Full-screen landscape chart. Shares every bit of state with the Energy screen (the parent renders the pieces).
 * Android Chrome: real fullscreen + orientation lock. Elsewhere on a phone held upright (iOS) the overlay is laid
 * out landscape by rotating it 90°; the rotation is applied before first paint, never tweened.
 * Back (hardware or browser) closes it: opening pushes a history entry, ✕ and Esc go back through it.
 */
export function ChartFullscreen({ origin, onClosed, controls, toggles, chart }: {
  origin: { x: number; y: number }; onClosed: () => void
  controls: ReactNode; toggles: ReactNode; chart: (height: number) => ReactNode
}) {
  const host = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [hostSize, setHostSize] = useState<{ w: number; h: number } | null>(null)
  const [closing, setClosing] = useState(false)
  const [plotRef, plot] = useSize<HTMLDivElement>()

  useLayoutEffect(() => {
    const el = host.current!
    const measure = () => setHostSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    window.history.pushState({ ...window.history.state, energyFs: true }, '') // keep the router's idx/key so it sees no navigation
    const onPop = () => setClosing(true)
    window.addEventListener('popstate', onPop)
    const touch = window.matchMedia('(pointer: coarse)').matches
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    if (touch && document.fullscreenEnabled && orientation?.lock)
      document.documentElement.requestFullscreen().then(() => orientation.lock!('landscape')).catch(() => {})
    return () => {
      window.removeEventListener('popstate', onPop)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [])

  useEffect(() => { if (!closing) return; const t = setTimeout(onClosed, 260); return () => clearTimeout(t) }, [closing, onClosed]) // if transitionend never fires
  const ready = !!hostSize
  useEffect(() => { if (ready) closeBtn.current?.focus() }, [ready]) // focus ✕ once the frame exists
  const close = () => { haptic('tap'); window.history.back() }
  const rotate = !!hostSize && hostSize.w < 600 && hostSize.h > hostSize.w
  const size = hostSize && (rotate ? { width: hostSize.h, height: hostSize.w } : { width: hostSize.w, height: hostSize.h })

  return createPortal(
    <div ref={host} className="chart-fs" data-closing={closing || undefined} style={{ transformOrigin: `${origin.x}px ${origin.y}px` }}
            onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); close() }
        if (e.key !== 'Tab') return
        const f = [...frame.current!.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]')]
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
      }}>
      {size && (
        <div ref={frame} className="chart-fs__frame" role="dialog" aria-modal="true" aria-label="Energy Chart, Full Screen"
          data-rotated={rotate || undefined} style={{ width: size.width, height: size.height, transform: rotate ? `translateX(${hostSize!.w}px) rotate(90deg)` : undefined }}>
          <div className="chart-fs__top">
            {controls}
            <button ref={closeBtn} type="button" className="header__action" data-filled aria-label="Close Full Screen" onClick={close}><CloseIcon /></button>
          </div>
          <div className="chart-fs__body">
            {/* Left column carries everything, like portrait: each series' checkbox and value, filling the height. */}
            <div className="chart-fs__toggles">{toggles}</div>
            <div ref={plotRef} className="chart-fs__plot">{plot.height > 0 && chart(plot.height)}</div>
          </div>
        </div>
      )}
    </div>, document.getElementById('overlay-root')!)
}
