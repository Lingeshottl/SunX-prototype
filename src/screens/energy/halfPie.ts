/** Right-half ring (Figma 1964:34385): centred on the card's left edge, slices run from 12 o'clock clockwise to 6 o'clock,
 *  from fractions that sum to 1. Pure, so it's testable. */
export type Ring = { cx: number; cy: number; r: number; R: number } // cx ≤ 0 on a narrow card: the ring slides off the edge

const at = (rad: number, f: number, { cx, cy }: Ring) => { const t = Math.PI / 2 - Math.PI * f; return { x: cx + rad * Math.cos(t), y: cy - rad * Math.sin(t) } }

/** SVG path of the ring slice between fractions f0 and f1 (a slice never exceeds 180°). */
export function slicePath(f0: number, f1: number, g: Ring) {
  const { r, R } = g, a = at(R, f0, g), b = at(R, f1, g), c = at(r, f1, g), d = at(r, f0, g)
  return `M${a.x} ${a.y}A${R} ${R} 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A${r} ${r} 0 0 0 ${d.x} ${d.y}Z`
}

/** Middle of a slice's outer edge: where its connector starts. */
export const sliceTip = (f0: number, f1: number, g: Ring) => at(g.R, (f0 + f1) / 2, g)

/** Ring size for a card: as tall as the list allows (rows × height), anchored to the card's left edge. When the space left
 *  of the list is too narrow, the ring first slides off the edge (cx < 0), then shrinks, so the hole keeps `hole` px visible
 *  for the total (or as much as the space allows). `avail` is the x where the ring must end (list's left edge minus the connector gap). */
export function fitRing(avail: number, listH: number, hole: number, ratio = 0.7): Pick<Ring, 'cx' | 'r' | 'R'> {
  // Visible hole = min(avail − R, 0) + ratio·R: grows until R = avail, then shrinks as the ring slides off the edge.
  // The largest R that still shows `hole` is (avail − hole)/(1 − ratio); if even R = avail can't, R = avail shows the most.
  const R = Math.max(0, Math.min(listH / 2, Math.max(avail, (avail - hole) / (1 - ratio))))
  return { R, r: R * ratio, cx: Math.min(0, avail - R) }
}
