import { useEffect, useRef, useState, type RefObject } from 'react'
import { haptic } from '../../lib/haptics'

/** How far past the end (after damping) counts as "enter". */
export const PULL_ENTER = 80

// Rubber band: the further you pull, the less it moves, so it never runs away.
const damp = (raw: number) => raw / (1 + raw / 220)

/**
 * Elastic overscroll at the bottom of a scroller (touch drag or wheel). Returns the damped distance and whether a
 * gesture is live; past PULL_ENTER on release it calls onEnter, otherwise it springs back.
 */
export function usePullUp(scroller: RefObject<HTMLElement | null>, onEnter: () => void) {
  const [pull, setPull] = useState(0)
  const [live, setLive] = useState(false)
  const enter = useRef(onEnter)
  enter.current = onEnter

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    let raw = 0, startY = 0, idle = 0, armed = false
    const atEnd = () => el.scrollTop + el.clientHeight >= el.scrollHeight - 2
    const set = (r: number) => {
      raw = Math.max(0, r)
      const d = damp(raw)
      if (d >= PULL_ENTER !== armed) { armed = !armed; if (armed) haptic() } // a tick when it would enter
      setPull(d)
      setLive(raw > 0)
    }
    const release = () => {
      const go = damp(raw) >= PULL_ENTER
      armed = false
      set(0)
      if (go) enter.current()
    }

    const onTouchStart = (e: TouchEvent) => { startY = e.touches[0].clientY }
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0].clientY
      if (raw === 0 && (!atEnd() || y > startY)) { startY = y; return } // still scrolling normally
      e.preventDefault()
      set(startY - y)
    }
    const onTouchEnd = () => { if (raw > 0) release() }
    // Wheel/trackpad: pulls while the wheel keeps going past the end, releases once it stops.
    const onWheel = (e: WheelEvent) => {
      if (raw === 0 && (!atEnd() || e.deltaY <= 0)) return
      e.preventDefault()
      set(raw + e.deltaY * 0.5)
      clearTimeout(idle)
      idle = window.setTimeout(release, 180)
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      clearTimeout(idle)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
      el.removeEventListener('wheel', onWheel)
    }
  }, [scroller])

  return { pull, live }
}
