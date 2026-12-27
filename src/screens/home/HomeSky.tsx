import { useMemo, type CSSProperties } from 'react'
import { ShaderFill, type Shader } from '@figma/expressive-components'
import { setup, render, manifest } from '../../lib/custom-effects/CodeComponentId_d56ec91cd4391861fc67e6ba0236e8768d38a728_8340'
import { skyAt, type Sky } from '../../lib/daylight'
import { useTheme } from '../../app/theme'

const rgb = ([r, g, b]: number[]) => ({ r, g, b, a: 1 })
const css = ([r, g, b]: number[]) => `rgb(${r * 255} ${g * 255} ${b * 255})`
const PAGE = [0.9529411792755127, 0.9647058844566345, 0.9882352948188782] // Figma bottom stop (#f3f6fc)
const PAGE_DARK = [0.03, 0.05, 0.1] // dark theme: the sky deepens toward a navy horizon instead of ending in a bright band

// Figma "Clouds" params for Home (node 1931:29616); only the colours follow the clock.
function clouds(s: Sky, bottom: number[]): Shader {
  return {
    setup, render, manifest,
    params: {
      warpScale: 6,
      globalTransform: { x: 45.56996536254883, y: 7.440329074859619, radius: 86.23773193359375, angle: 133.1039581298828 },
      coverage: 0, warpAmount: 17, globalDetail: 29, stretch: 47, shadingVariation: 39, density: 0, brightness: 0, evolution: 54,
      cloudColor: rgb(s.cloud), cloudShadowColor: rgb(s.shadow),
      skyColor: { stops: [{ position: 0, color: rgb(s.sky) }, { position: 1, color: rgb(bottom) }] },
    },
  }
}

// The arc's 412×423 units, spread over the sky's own size (it is a size container).
const place = (at: { x: number; y: number } | null) => `${((at?.x ?? 206) / 412) * 100}cqw ${((at?.y ?? 190) / 423) * 100}cqh`

/** Home sky (Figma 412×423): cloud shader, sun by day, moon and stars by night, all from the local hour. */
export function HomeSky({ hour, live }: { hour: number; live: boolean }) {
  const sky = skyAt(hour)
  // A new shader object re-runs the shader's setup, so colours step every 5 minutes, not every tick.
  // shortcut: each setup allocates a few small GPU buffers the runtime never frees; fine at 5-min steps, revisit if the sky animates per frame.
  const step = Math.round(hour * 12) / 12
  const dark = useTheme().resolved === 'dark'
  const shader = useMemo(() => clouds(skyAt(step), dark ? PAGE_DARK : PAGE), [step, dark])
  return (
    <div className="home-sky" aria-hidden data-live={live || undefined}
      style={{ '--night': sky.night, '--sun': css(sky.sunColor), background: `linear-gradient(${css(sky.sky)}, var(--bg-page))` } as CSSProperties}>
      <ShaderFill shader={shader} className="home-sky__clouds" />
      <div className="home-sky__stars" />
      <div className="home-sky__moon" style={{ translate: place(sky.moon), opacity: sky.moon?.opacity ?? 0 }} />
      <div className="home-sky__sun" style={{ translate: place(sky.sun), opacity: sky.sun?.opacity ?? 0 }}>
        <span className="sun-glow" style={{ opacity: sky.sunGlow }} />
      </div>
    </div>
  )
}
