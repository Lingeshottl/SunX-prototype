import { useEffect, useRef } from 'react'
import { motion, useAnimate, useMotionValue, useSpring } from 'motion/react'
import './lumi-eyes.css'

const GAZE = 0.11 // how far the eyes travel from rest, as a fraction of the orb's width

// 4-point star, slightly tall so it reads like upright eyes.
const Star = () => (
  <svg viewBox="-10 -12 20 24" aria-hidden="true">
    <path d="M0 -12 Q1.6 -1.6 10 0 Q1.6 1.6 0 12 Q-1.6 1.6 -10 0 Q-1.6 -1.6 0 -12Z" />
  </svg>
)

/** Saved variant (Dec 2026, replaced by the single-star LumiMascot): a yellow orb with star eyes that follow the pointer and blink. Size it by setting --lumi-s (1px = 200px wide); bump `pokes` to play the tap reaction; `busy` makes it glance around quickly (thinking). */
export function LumiEyes({ pokes = 0, busy = false }: { pokes?: number; busy?: boolean }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  const gx = useMotionValue(0)
  const gy = useMotionValue(0)
  const x = useSpring(gx, { stiffness: 180, damping: 18 })
  const y = useSpring(gy, { stiffness: 180, damping: 18 })
  const lastMove = useRef(0)

  // Gaze: follow the pointer anywhere on the page; after 2.5s idle (or while busy), glance around on its own.
  useEffect(() => {
    const max = () => (scope.current?.offsetWidth ?? 0) * GAZE
    const onMove = (e: PointerEvent) => {
      lastMove.current = Date.now()
      const r = scope.current?.getBoundingClientRect()
      if (!r) return
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
      const k = Math.min(1, Math.hypot(dx, dy) / 240) / (Math.hypot(dx, dy) || 1)
      gx.set(dx * k * max()); gy.set(dy * k * max())
    }
    const wander = setInterval(() => {
      if (!busy && Date.now() - lastMove.current < 2500) return
      const a = Math.random() * Math.PI * 2, d = Math.random() < 0.3 ? 0 : 0.5 + Math.random() * 0.5
      gx.set(Math.cos(a) * d * max()); gy.set(Math.sin(a) * d * max() * 0.7)
    }, busy ? 450 : 1600)
    window.addEventListener('pointermove', onMove)
    return () => { window.removeEventListener('pointermove', onMove); clearInterval(wander) }
  }, [gx, gy, scope, busy])

  // Blink at random 2–5s gaps; one in four is a double blink.
  useEffect(() => {
    let t: number
    const blink = async () => {
      const once = () => animate('.lumi-eyes__eye', { scaleY: [1, 0.08, 1] }, { duration: 0.18, ease: 'easeInOut' })
      await once()
      if (Math.random() < 0.25) await once()
      t = window.setTimeout(blink, 2000 + Math.random() * 3000)
    }
    t = window.setTimeout(blink, 1500)
    return () => clearTimeout(t)
  }, [animate])

  // Tap: squash-and-stretch, eyes spin a half turn and flare.
  useEffect(() => {
    if (!pokes) return
    animate(scope.current, { scaleX: [1, 1.12, 0.94, 1.03, 1], scaleY: [1, 0.88, 1.08, 0.98, 1] }, { duration: 0.6, ease: 'easeOut' })
    animate('.lumi-eyes__eye', { rotate: [0, 180], scale: [1, 1.3, 1] }, { duration: 0.5, ease: [0.34, 1.56, 0.64, 1] })
  }, [pokes, animate, scope])

  return (
    <span ref={scope} className="lumi-eyes__orb" aria-hidden="true">
      <motion.span className="lumi-eyes__eyes" style={{ x, y }}>
        <span className="lumi-eyes__eye"><Star /></span>
        <span className="lumi-eyes__eye"><Star /></span>
      </motion.span>
    </span>
  )
}
