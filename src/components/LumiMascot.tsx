import './lumi-mascot.css'

const Star = () => (
  <svg viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M0 -12 Q1.8 -1.8 12 0 Q1.8 1.8 0 12 Q-1.8 1.8 -12 0 Q-1.8 -1.8 0 -12Z" />
  </svg>
)

/** The LumiAI mascot: a pearly yellow orb with colours swirling inside and one still star at the centre.
 * Size it with --lumi-s (1px = 200px wide).
 * The earlier two-eyed version is kept as LumiEyes. */
export function LumiMascot() {
  return (
    <span className="lumi__orb" aria-hidden="true">
      <span className="lumi__swirl" />
      <span className="lumi__face">
        <span className="lumi__star"><Star /></span>
      </span>
    </span>
  )
}
