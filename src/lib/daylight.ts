import { useEffect, useState, useSyncExternalStore } from 'react'

type RGB = [number, number, number]
type Look = { sky: RGB; cloud: RGB; shadow: RGB; sun: RGB; glow: number; night: number }

// Day is the Figma Home sky (node 1931:29616) verbatim; night, dawn and dusk are derived.
const DAY: Look = { sky: [0.5379220843315125, 0.7343665361404419, 0.9588727355003357], cloud: [0.9529411792755127, 0.9647058844566345, 0.9882352948188782], shadow: [1, 1, 1], sun: [1, 1, 1], glow: 1, night: 0 }
const NIGHT: Look = { sky: [0.04, 0.07, 0.18], cloud: [0.32, 0.37, 0.52], shadow: [0.18, 0.22, 0.34], sun: [1, 0.78, 0.6], glow: 0.45, night: 1 }
const DAWN: Look = { sky: [0.98, 0.66, 0.5], cloud: [1, 0.88, 0.8], shadow: [0.93, 0.75, 0.7], sun: [1, 0.93, 0.84], glow: 0.7, night: 0.3 }
const DUSK: Look = { sky: [0.95, 0.52, 0.42], cloud: [1, 0.84, 0.76], shadow: [0.85, 0.62, 0.62], sun: [1, 0.78, 0.6], glow: 0.45, night: 0.3 }
const GOLDEN: Look = { ...DAY, sun: [1, 0.95, 0.88], glow: 0.75 } // late-afternoon sun warms before the sky does
const KEYS: [number, Look][] = [[0, NIGHT], [4.5, NIGHT], [6, DAWN], [8, DAY], [16, DAY], [17, GOLDEN], [18.5, DUSK], [20, NIGHT], [24, NIGHT]]

const SUNRISE = 6, SUNSET = 18.5
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const mixRGB = (a: RGB, b: RGB, t: number) => a.map((v, i) => mix(v, b[i], t)) as RGB

// One arc for both bodies, in px of the 412×423 sky: u = -1 at rise, 0 at the top, 1 at set.
// Solved so 8:30am lands on the Figma sun (centre 26.5, 112) and noon sits at (206, 70).
function body(u: number) {
  return { x: 206 + u * 299, y: 186.7 - (1 - u * u) * 116.7, opacity: Math.min(1, Math.max(0, (1 - Math.abs(u)) / 0.15)) }
}

export function skyAt(hour: number) {
  const h = ((hour % 24) + 24) % 24
  const i = KEYS.findIndex(([k]) => k > h) - 1
  const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1]
  const t = (h - h0) / (h1 - h0)
  const half = (SUNSET - SUNRISE) / 2, nightHalf = (24 - SUNSET + SUNRISE) / 2
  const nh = h < 12 ? h + 24 : h // night runs 18.5 → 30
  return {
    sky: mixRGB(a.sky, b.sky, t), sunColor: mixRGB(a.sun, b.sun, t), cloud: mixRGB(a.cloud, b.cloud, t), shadow: mixRGB(a.shadow, b.shadow, t),
    night: mix(a.night, b.night, t), sunGlow: mix(a.glow, b.glow, t),
    sun: h > SUNRISE && h < SUNSET ? body((h - SUNRISE - half) / half) : null,
    moon: nh > SUNSET && nh < 24 + SUNRISE ? body((nh - SUNSET - nightHalf) / nightHalf) : null,
  }
}
export type Sky = ReturnType<typeof skyAt>

// Dev override (DevFab "Sky time"): a module store so the slider and Home stay in sync without context.
let devHour: number | null = null
const subs = new Set<() => void>()
export function setDevHour(h: number | null) { devHour = h; subs.forEach((f) => f()) }
export function useDevHour() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb) } }, () => devHour)
}

const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 }

/** Local hour (fractional), refreshed each minute and when the app becomes visible again. */
export function useDayHour() {
  const dev = useDevHour()
  const [hour, setHour] = useState(nowHour)
  useEffect(() => {
    const tick = () => setHour(nowHour())
    const id = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [])
  return { hour: dev ?? hour, live: dev === null }
}
