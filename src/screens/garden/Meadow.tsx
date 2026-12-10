import { useMemo, type CSSProperties } from 'react'

// A flat, illustrated meadow in the style of the footer on portfolio-27.bimanshuvatsa.workers.dev (shapes are our
// own, generated here). Back to front: hairline wisps and tall pale blades, feathery plumes, seed-head grasses,
// sprigs, arching blades, olive tufts, sunflowers, dark tufts (some two-tone), round leafy clumps, clover. Blades skew from their roots; flowers sway and their heads nod.
const W = 400, H = 150

const PALE = ['#c9ddb5', '#b7d1a2', '#adcd97', '#c0d59e']
const SAGE = ['#a3c68f', '#91b981', '#b7d1a2', '#accd95', '#c6ddaf']
const OLIVE = ['#9abd6f', '#adcc82', '#799f3b', '#658b32', '#88ab48', '#598132']
const DARK = ['#2c6334', '#36703c', '#245630', '#437f44', '#316838']
const CLUMP = ['#427c4d', '#2a5d34', '#397142', '#265430', '#316639', '#46824e']

// Seeded so the meadow looks the same on every visit.
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}
type R = () => number
const pick = <T,>(r: R, a: T[]) => a[Math.floor(r() * a.length)]
const between = (r: R, [a, b]: number[]) => a + r() * (b - a)

type Blade = { d: string; half?: string; fill: string; amp: number; delay: number }

/** A straight, sharp blade rooted at (x, H), leaning by `angle` (radians), with the faintest bow. */
function blade(x: number, w: number, h: number, angle: number) {
  const tx = x + Math.sin(angle) * h, ty = H - Math.cos(angle) * h
  const bow = Math.sin(angle) * h * 0.06
  return `M${x - w / 2} ${H} Q${(x + tx) / 2 - w / 4 + bow} ${(H + ty) / 2} ${tx} ${ty} Q${(x + tx) / 2 + w / 4 + bow} ${(H + ty) / 2} ${x + w / 2} ${H}Z`
}
/** The same blade's sunlit half: from the midrib (root to tip, straight) out to its right edge. */
function bladeHalf(x: number, w: number, h: number, angle: number) {
  const tx = x + Math.sin(angle) * h, ty = H - Math.cos(angle) * h
  const bow = Math.sin(angle) * h * 0.06
  return `M${x} ${H} L${tx} ${ty} Q${(x + tx) / 2 + w / 4 + bow} ${(H + ty) / 2} ${x + w / 2} ${H}Z`
}

/** A long blade that rises and curls over, tip hanging to one side (dir ±1). */
function arch(x: number, w: number, h: number, dir: number) {
  const X = (dx: number) => x + dir * dx
  // The inner edge hugs the outer one, so the blade stays a thin ribbon as it curls over.
  return `M${X(-w / 2)} ${H} C${X(-w / 2)} ${H - h * 0.95} ${X(h * 0.4)} ${H - h * 1.08} ${X(h * 0.8)} ${H - h * 0.55} C${X(h * 0.38)} ${H - h * 1.0} ${X(w / 2)} ${H - h * 0.88} ${X(w / 2)} ${H}Z`
}

/** Tufts: several blades fanning out from one root, the way the reference's grass grows. */
function tufts(r: R, n: number, per: number[], colors: string[], h: number[], w: number[], amp: number, twoTone = 0): Blade[] {
  const out: Blade[] = []
  for (let t = 0; t < n; t++) {
    const x = -10 + ((t + r() * 0.8) / n) * (W + 20), lean = (r() - 0.5) * 0.3
    const count = Math.round(between(r, per)), delay = -r() * 6
    for (let k = 0; k < count; k++) {
      const spread = count > 1 ? (k / (count - 1) - 0.5) * 0.7 : 0
      const bx = x + (r() - 0.5) * 6, bw = between(r, w), bh = between(r, h), ba = lean + spread + (r() - 0.5) * 0.15
      out.push({
        d: blade(bx, bw, bh, ba), half: r() < twoTone ? bladeHalf(bx, bw, bh, ba) : undefined,
        fill: pick(r, colors), amp: amp * (0.6 + r() * 0.8), delay: delay - r() * 0.6,
      })
    }
  }
  return out
}

const shade = (hex: string, v = '--shade') => `color-mix(in oklab, ${hex}, #050906 var(${v}))`
// The sunlit half of a two-tone blade: the same green, lifted toward a warm light.
const lit = (hex: string) => shade(`color-mix(in oklab, ${hex}, #f4f1d0 22%)`)

/** A pointed petal from the centre outwards, pointing up in local coordinates. */
const petal = (len: number, w: number) => `M0 0 Q${w} ${-len * 0.55} 0 ${-len} Q${-w} ${-len * 0.55} 0 0Z`

function Sunflower({ x, h, R: rad, delay }: { x: number; h: number; R: number; delay: number }) {
  const top = H - h
  const leafY = top + h * 0.5, leaf = rad * 1.5
  return (
    <g className="meadow__flower" style={{ animationDelay: `${delay}s` } as CSSProperties}>
      <path d={`M${x - 1.3} ${H} L${x - 0.9} ${top} L${x + 0.9} ${top} L${x + 1.3} ${H}Z`} fill={shade('#508d57')} />
      {/* two big lens-shaped leaves, drooping slightly */}
      <path d={`M${x} ${leafY} Q${x - leaf * 0.5} ${leafY - leaf * 0.32} ${x - leaf} ${leafY + 2} Q${x - leaf * 0.5} ${leafY + leaf * 0.22} ${x} ${leafY}Z`} fill={shade('#4d8852')} />
      <path d={`M${x} ${leafY - 3} Q${x + leaf * 0.5} ${leafY - 3 - leaf * 0.32} ${x + leaf} ${leafY - 1} Q${x + leaf * 0.5} ${leafY - 3 + leaf * 0.22} ${x} ${leafY - 3}Z`} fill={shade('#609a5d')} />
      <g className="meadow__head" style={{ transformOrigin: `${x}px ${top}px`, animationDelay: `${delay * 0.6}s` } as CSSProperties}>
        <g transform={`translate(${x} ${top})`}>
          {/* back ring: deeper orange; front ring: yellows, offset half a petal */}
          {Array.from({ length: 20 }, (_, i) => <path key={`b${i}`} d={petal(rad, rad * 0.2)} transform={`rotate(${i * 18})`} fill={shade(i % 2 ? '#d98e17' : '#e8a21a', '--flower-shade')} />)}
          {Array.from({ length: 20 }, (_, i) => <path key={`f${i}`} d={petal(rad * 0.86, rad * 0.19)} transform={`rotate(${i * 18 + 9})`} fill={shade(['#f2b51f', '#fbcf3a', '#f6c12c'][i % 3], '--flower-shade')} />)}
          <circle r={rad * 0.44} fill={shade('#7a5a3a', '--flower-shade')} />
          <circle r={rad * 0.37} fill={shade('#5b6aa8', '--flower-shade')} />
          <circle cx={-rad * 0.11} cy={-rad * 0.11} r={rad * 0.17} fill={shade('#7b88c4', '--flower-shade')} />
        </g>
      </g>
    </g>
  )
}

function Sprig({ x, h, lean, delay }: { x: number; h: number; lean: number; delay: number }) {
  const tx = x + lean * h
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const t = 0.28 + i * 0.1, side = i % 2 ? 1 : -1
    return { cx: x + (tx - x) * t + side * 4.2, cy: H - h * t, side }
  })
  return (
    <g className="meadow__blade" style={{ '--amp': '3deg', animationDelay: `${delay}s` } as CSSProperties}>
      <path d={`M${x} ${H} L${tx} ${H - h}`} stroke={shade('#a9cc94')} strokeWidth={1.4} strokeLinecap="round" fill="none" />
      {leaves.map((l, i) => <ellipse key={i} cx={l.cx} cy={l.cy} rx={4.2} ry={2.5} transform={`rotate(${l.side * -28} ${l.cx} ${l.cy})`} fill={shade(i % 3 ? '#b7d1a2' : '#a3c68f')} />)}
    </g>
  )
}

/** Grass gone to seed: a thin stem topped with a spike of grains. */
function SeedHead({ x, h, lean, delay }: { x: number; h: number; lean: number; delay: number }) {
  const tx = x + lean * h, ty = H - h
  const grains = Array.from({ length: 9 }, (_, i) => {
    const t = 1 - i * 0.045, side = i % 2 ? 1 : -1
    return { cx: x + (tx - x) * t + side * 1.6, cy: H - h * t, side }
  })
  return (
    <g className="meadow__blade" style={{ '--amp': '4deg', animationDelay: `${delay}s` } as CSSProperties}>
      <path d={`M${x} ${H} Q${x + (tx - x) * 0.4} ${H - h * 0.5} ${tx} ${ty}`} stroke={shade('#a8c888')} strokeWidth={0.9} fill="none" />
      {grains.map((g, i) => <ellipse key={i} cx={g.cx} cy={g.cy} rx={1.3} ry={3.2} transform={`rotate(${g.side * 24} ${g.cx} ${g.cy})`} fill={shade(i % 3 ? '#cfd2a2' : '#bed298')} />)}
      <ellipse cx={tx} cy={ty - 2} rx={1.2} ry={3} fill={shade('#d9d6a8')} />
    </g>
  )
}

/** A feathery plume (pampas-style): a soft tapered head of short strands on a tall stem. */
function Plume({ x, h, lean, delay }: { x: number; h: number; lean: number; delay: number }) {
  const tx = x + lean * h, ty = H - h, len = 22
  const bx = x + lean * (h - len), by = H - h + len
  const strands = Array.from({ length: 7 }, (_, i) => {
    const t = 0.15 + i * 0.12, cx = bx + (tx - bx) * t, cy = by + (ty - by) * t, side = i % 2 ? 1 : -1
    return `M${cx} ${cy} q${side * 4} ${-2} ${side * 5.5} ${-6}`
  })
  return (
    <g className="meadow__blade" style={{ '--amp': '5deg', animationDelay: `${delay}s` } as CSSProperties}>
      <path d={`M${x} ${H} L${bx} ${by}`} stroke={shade('#b7d1a2')} strokeWidth={1} fill="none" />
      <path d={`M${bx} ${by} Q${bx - 5} ${by - len * 0.5} ${tx} ${ty} Q${bx + 5} ${by - len * 0.5} ${bx} ${by}Z`} fill={shade('#e6dfc3')} />
      {strands.map((d, i) => <path key={i} d={d} stroke={shade('#efe9d2')} strokeWidth={0.9} strokeLinecap="round" fill="none" />)}
    </g>
  )
}

/** Three-leaf clover on a short stem, low in front. */
function Clover({ x, y, s, fill }: { x: number; y: number; s: number; fill: string }) {
  return (
    <g>
      <path d={`M${x} ${H} L${x} ${y}`} stroke={shade('#407b48')} strokeWidth={0.9} />
      {[-90, 30, 150].map((a) => {
        const rad = (a * Math.PI) / 180
        return <circle key={a} cx={x + Math.cos(rad) * 2.6 * s} cy={y + Math.sin(rad) * 2.6 * s} r={2.5 * s} fill={shade(fill)} />
      })}
      <circle cx={x} cy={y} r={0.9 * s} fill={shade('#306536')} />
    </g>
  )
}

export function Meadow() {
  const art = useMemo(() => {
    const r = rng(23)
    return {
      wisps: Array.from({ length: 16 }, () => ({ d: blade(r() * W, 1 + r() * 1.6, between(r, [80, 128]), (r() - 0.5) * 0.5), fill: pick(r, PALE), amp: 4, delay: -r() * 6 })),
      back: tufts(r, 7, [2, 3], SAGE, [85, 126], [8, 14], 4),
      sprigs: [[34, 62, 0.06], [128, 54, -0.05], [236, 66, 0.08], [318, 58, -0.04], [384, 60, 0.05]].map(([x, h, lean]) => ({ x, h, lean, delay: -r() * 6 })),
      plumes: [[52, 128, 0.08], [178, 120, -0.06], [296, 132, 0.05]].map(([x, h, lean]) => ({ x, h, lean, delay: -r() * 6 })),
      seeds: Array.from({ length: 9 }, (_, i) => ({ x: 14 + i * 45 + r() * 20, h: between(r, [70, 110]), lean: (r() - 0.5) * 0.25, delay: -r() * 6 })),
      arches: Array.from({ length: 9 }, (_, i) => ({ d: arch(10 + i * 46 + r() * 20, between(r, [6, 10]), between(r, [60, 95]), r() < 0.5 ? -1 : 1), fill: pick(r, [...OLIVE, ...SAGE]), amp: 3, delay: -r() * 6 })),
      olive: tufts(r, 8, [3, 4], OLIVE, [60, 104], [7, 12], 5, 0.5),
      flowers: [[78, 96, 22], [214, 78, 18], [330, 104, 24]].map(([x, h, R]) => ({ x, h, R, delay: -r() * 5 })),
      front: tufts(r, 10, [3, 5], DARK, [48, 92], [8, 13], 6, 0.45),
      clovers: Array.from({ length: 14 }, () => ({ x: r() * W, y: H - 10 - r() * 9, s: 0.8 + r() * 0.5, fill: pick(r, ['#508d57', '#609a5d', '#4d8852']) })),
      clumps: [
        ...Array.from({ length: 22 }, (_, i) => ({ cx: i * 19 - 6 + r() * 8, cy: H - 6 + r() * 5, r: 11 + r() * 6, fill: pick(r, CLUMP) })),
        ...Array.from({ length: 26 }, (_, i) => ({ cx: i * 16 + r() * 8, cy: H + 2 + r() * 4, r: 9 + r() * 6, fill: pick(r, CLUMP) })),
      ],
    }
  }, [])

  const blades = (list: Blade[]) => list.map((b, i) => (
    <g key={i} className="meadow__blade" style={{ '--amp': `${b.amp}deg`, animationDelay: `${b.delay}s` } as CSSProperties}>
      <path d={b.d} fill={shade(b.fill)} />
      {b.half && <path d={b.half} fill={lit(b.fill)} />}
    </g>
  ))

  return (
    <svg className="meadow" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden>
      {blades(art.wisps)}
      {blades(art.back)}
      {art.plumes.map((p, i) => <Plume key={i} {...p} />)}
      {art.seeds.map((p, i) => <SeedHead key={i} {...p} />)}
      {art.sprigs.map((s, i) => <Sprig key={i} {...s} />)}
      {blades(art.arches)}
      {blades(art.olive)}
      {art.flowers.map((f, i) => <Sunflower key={i} {...f} />)}
      {blades(art.front)}
      {art.clumps.map((c, i) => <circle key={i} cx={c.cx} cy={c.cy} r={c.r} fill={shade(c.fill)} />)}
      {art.clovers.map((c, i) => <Clover key={i} {...c} />)}
    </svg>
  )
}
