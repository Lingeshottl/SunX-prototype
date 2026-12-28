import './lumi-mascot.css'

/** The LumiAI mascot: a rounded four-point star with brand yellows drifting inside. Size it with --lumi-s (1px = 200px wide).
 * The earlier two-eyed orb is kept as LumiEyes. */
export function LumiMascot() {
  return <span className="lumi__star" aria-hidden="true"><span className="lumi__face"><span className="lumi__swirl" /></span></span>
}
