import { useEffect } from 'react'
import { useAnimate } from 'motion/react'
import './lumi-mascot.css'

const Star = () => (
  <svg viewBox="-12 -12 24 24" aria-hidden="true">
    <path d="M0 -12 Q1.8 -1.8 12 0 Q1.8 1.8 0 12 Q-1.8 1.8 -12 0 Q-1.8 -1.8 0 -12Z" />
  </svg>
)

/** The LumiAI mascot: a pearly yellow orb with colours swirling inside and one still star at the centre.
 * Size it with --lumi-s (1px = 200px wide); bump `pokes` to play the tap reaction.
 * The earlier two-eyed version is kept as LumiEyes. */
export function LumiMascot({ pokes = 0 }: { pokes?: number }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>()
  // Tap: squash-and-stretch of the orb; the star itself never moves.
  useEffect(() => {
    if (!pokes) return
    animate(scope.current, { scaleX: [1, 1.12, 0.94, 1.03, 1], scaleY: [1, 0.88, 1.08, 0.98, 1] }, { duration: 0.6, ease: 'easeOut' })
  }, [pokes, animate, scope])

  return (
    <span ref={scope} className="lumi__orb" aria-hidden="true">
      <span className="lumi__swirl" />
      <span className="lumi__face">
        <span className="lumi__star"><Star /></span>
      </span>
    </span>
  )
}
