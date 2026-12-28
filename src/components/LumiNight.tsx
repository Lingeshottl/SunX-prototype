import './lumi-night.css'

// Same sky every time: positions come from a fixed scramble, not Math.random, so stars don't move between renders.
const at = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return (v - Math.floor(v)) * 100 }
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: at(i + 1), y: at(i + 101), size: i % 9 === 0 ? 2.5 : i % 3 === 0 ? 1.75 : 1.25, dim: 0.35 + ((i * 7) % 6) / 10, twinkle: i % 4 === 0 }))

/** Night sky behind LumiAI in dark mode: still and twinkling stars, with a shooting star every few seconds. Hidden in light mode. */
export function LumiNight() {
  return (
    <div className="lumi-night" aria-hidden="true">
      {STARS.map((s, i) => (
        <i key={i} className="lumi-night__star" data-twinkle={s.twinkle || undefined}
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, opacity: s.dim, animationDelay: `${-i * 0.7}s` }} />
      ))}
      <i className="lumi-night__shot" /><i className="lumi-night__shot" /><i className="lumi-night__shot" />
    </div>
  )
}
