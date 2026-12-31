import { useId, type CSSProperties, type ReactNode } from 'react'
import { ground, type Pt } from '../../lib/houseShadow'
import type { Broken, Part } from '../../lib/houseFaults'

type Spot = [u: number, v: number, height: number]
const sub = (p: Pt, q: Pt): Pt => [p[0] - q[0], p[1] - q[1]]
const pts = (...spots: Spot[]) => spots.map((s) => ground(...s).map((n) => n.toFixed(1)).join()).join(' ')

/**
 * A case against a wall. `corner` places its corners on the drawing: right or left, top or bottom, at the front or against the wall.
 * Its front is then drawn flat, w × h, and laid onto the drawing by `front`; `back` is the way to the wall in the same units. `outline` is its shape on the drawing.
 */
export function boxOf(w: number, h: number, corner: (right: boolean, top: boolean, front: boolean) => Pt) {
  const o = corner(false, true, true), z = sub(corner(false, true, false), o)
  const x = sub(corner(true, true, true), o).map((n) => n / w), y = sub(corner(false, false, true), o).map((n) => n / h)
  const det = x[0] * y[1] - x[1] * y[0]
  const back: Pt = [(z[0] * y[1] - z[1] * y[0]) / det, (x[0] * z[1] - x[1] * z[0]) / det]
  const outline = [corner(false, false, false), corner(false, true, false), corner(true, true, false), corner(true, true, true), corner(true, false, true), corner(false, false, true)].map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')
  return { w, h, back, outline, front: `matrix(${[...x, ...y, ...o].map((n) => n.toFixed(4)).join(' ')})` }
}
/** A case against the house's side wall: from v0 to v1 along it, bottom to top up it, standing `out` from it. */
const box = ({ v0, v1, bottom, top, out }: Record<'v0' | 'v1' | 'bottom' | 'top' | 'out', number>) =>
  boxOf((v1 - v0) * 400, top - bottom, (right, up, front) => ground(front ? -out : 0, right ? v1 : v0, up ? top : bottom))
const INVERTER = box({ v0: 0.12, v1: 0.37, bottom: 96, top: 180, out: 0.045 }) // the two tops line up
const BATTERY = box({ v0: 0.55, v1: 0.78, bottom: 0, top: 180, out: 0.05 })

/** The path through the given points, its corners rounded. */
export const route = (points: Pt[]) => points.map((p, i) => {
  if (!i || i === points.length - 1) return `${i ? 'L' : 'M'}${p}`
  const toward = (q: Pt) => { const [x, y] = sub(q, p), k = 12 / Math.hypot(x, y); return `${p[0] + x * k},${p[1] + y * k}` }
  return `L${toward(points[i - 1])} Q${p} ${toward(points[i + 1])}`
}).join(' ')

/** A wire, red when it is `broken`, with a soft shadow on the wall behind it (none where it hangs in the air). */
export function Wire({ along, inAir, broken }: { along: Pt[]; inAir?: boolean; broken: boolean }) {
  const d = route(along)
  return <g fill="none" strokeWidth="3.2">{!inAir && <path d={d} stroke="#1c2740" strokeOpacity="0.22" transform="translate(2 3)" />}<path className="house__wire" data-broken={broken || undefined} d={d} /></g>
}

const CORNER = 9
/** A case's sides, swept back to the wall behind its front. */
const Sides = ({ of: { w, h, back: [bx, by] } }: { of: ReturnType<typeof box> }) => {
  const r = CORNER, len = Math.hypot(bx, by), nx = -by / len, ny = bx / len // across the sweep, pointing up and to the right
  return <>
    <rect x={bx} y={by} width={w} height={h} rx={r} />
    <path d={`M${w - r + nx * r} ${r + ny * r} l${bx} ${by} L${r - nx * r + bx} ${h - r - ny * r + by} l${-bx} ${-by} Z`} />
  </>
}
/** A whole case's shape on the drawing, for FaultBlink. */
export const Silhouette = ({ of }: { of: ReturnType<typeof box> }) => <g transform={of.front}><Sides of={of} /><rect width={of.w} height={of.h} rx={CORNER} /></g>

/** A plain case with rounded corners, the finish both devices share: its shadow on the wall, the sides swept back to the wall (lit top, shaded left), then the front. */
function Case({ of, children }: { of: ReturnType<typeof box>; children?: ReactNode }) {
  const { w, h, back: [bx, by], front } = of
  const id = useId(), r = CORNER
  const len = Math.hypot(bx, by), nx = -by / len, ny = bx / len // as in Sides
  return (
    <g transform={front}>
      <defs>
        <linearGradient id={id + 'side'} gradientUnits="userSpaceOnUse" x1={r - nx * nx * r} y1={r - nx * ny * r} x2={r - ny * nx * r} y2={r - ny * ny * r}><stop stopColor="#232a50" /><stop offset="1" stopColor="#7680b6" /></linearGradient>
        <linearGradient id={id + 'front'} x1="0.8" y1="0" x2="0.3" y2="1"><stop stopColor="#4d5794" /><stop offset="1" stopColor="#343c6e" /></linearGradient>
        <linearGradient id={id + 'edge'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#a3acd8" stopOpacity="0.8" /><stop offset="0.5" stopColor="#a3acd8" stopOpacity="0.15" /></linearGradient>
        <filter id={id + 'soft'} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      <rect x={bx + 8} y={by + 8} width={w} height={h} rx={r} fill="#1c2740" opacity="0.3" filter={`url(#${id}soft)`} />
      <g fill={`url(#${id}side)`}><Sides of={of} /></g>
      <rect width={w} height={h} rx={r} fill={`url(#${id}front)`} />
      <rect x="0.5" y="0.5" width={w - 1} height={h - 1} rx={r - 0.5} fill="none" stroke={`url(#${id}edge)`} />
      {children}
    </g>
  )
}

/** The inverter's front, 100 × 84: a black control strip outlined in yellow, with a light that is green while there is power, over a groove. */
export const InverterFace = ({ powered }: { powered: boolean }) => <>
  <rect x="10" y="15" width="80" height="31" rx="5" fill="#12141c" stroke="#f5cf1b" strokeWidth="2.6" />
  {powered && <circle cx="76" cy="30.5" r="9" fill="#2fe07a" opacity="0.28" />}
  <circle cx="76" cy="30.5" r="5" fill={powered ? '#5cf09a' : '#5b5f6b'} />
  <path d="M0.5 62 H99.5" stroke="#262d57" strokeWidth="1.4" />
  <path d="M0.5 63.3 H99.5" stroke="#8b95c8" strokeOpacity="0.45" />
</>

/** The inverter and the battery, whose light bar fills up to its charge (0 to 100; null leaves it dark). */
export function DeviceCases({ inverter, battery, charge, powered }: Record<'inverter' | 'battery', ReturnType<typeof boxOf>> & { charge: number | null; powered: boolean }) {
  const id = useId()
  const bar = { x: battery.w / 2 - 6, y: 30, w: 12, h: battery.h - 60 }, lit = (bar.h * (charge ?? 0)) / 100
  return <>
    <defs>
      <linearGradient id={id + 'charge'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#5be59a" /><stop offset="1" stopColor="#1fbf66" /></linearGradient>
      <clipPath id={id + 'bar'}><rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} rx={bar.w / 2} /></clipPath>
    </defs>
    <Case of={battery}>
      <g clipPath={`url(#${id}bar)`}>
        <rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} fill="#1b2146" />
        <rect x={bar.x} y={bar.y + bar.h - lit} width={bar.w} height={lit} fill={`url(#${id}charge)`} />
      </g>
    </Case>
    <Case of={inverter}>
      <InverterFace powered={powered} />
    </Case>
  </>
}

/** The inverter and battery side by side on the side wall, wired to each other, the grid and the home. */
export function HouseDevices({ charge, powered, broken }: { charge: number | null; powered: boolean; broken: Broken['wires'] }) {
  const id = useId()
  return (
    <>
      <defs>
        <filter id={id + 'soft'} x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      {/* The wires go in behind the cases, so none ends short of its device */}
      <Wire along={[ground(0, 0.25, 200.8), ground(0, 0.25, 170)]} broken={broken.includes('panels')} />
      <Wire along={WIRES.grid.slice(0, 3)} broken={broken.includes('grid')} />
      <Wire along={WIRES.battery} broken={broken.includes('battery')} />
      <Wire along={WIRES.home} broken={broken.includes('home')} />
      <polygon points={pts([0, 0.53, 0], [-0.065, 0.53, 0], [-0.065, 0.8, 0], [0, 0.8, 0])} fill="#1c2740" opacity="0.4" filter={`url(#${id}soft)`} />
      <DeviceCases inverter={INVERTER} battery={BATTERY} charge={charge} powered={powered} />
    </>
  )
}

// The grid pole stands behind the house, squared to it, so its faces take the light the way the walls do
const U = 0.025, V = 1.125, REACH = 0.082, ARMS = [708, 658] // the heights of the two cross arms
export const CEMENT = ['#b3b0a9', '#8a8780', '#6b6963'], PORCELAIN = ['#e6e7ea', '#b4b8c2', '#8f949f'] // front, shaded end, underside

/** A square-cut block from u0 to u1, v0 to v1 and h0 to h1: its shaded end, its underside (seen when it is overhead), then its lit front. */
const Block = ({ u0, u1, v0, v1, h0, h1, colors: [lit, shade, under] = CEMENT }: Record<'u0' | 'u1' | 'v0' | 'v1' | 'h0' | 'h1', number> & { colors?: string[] }) => <>
  <polygon points={pts([u0, v0, h0], [u0, v1, h0], [u0, v1, h1], [u0, v0, h1])} fill={shade} />
  {h0 > 0 && <polygon points={pts([u0, v0, h0], [u1, v0, h0], [u1, v1, h0], [u0, v1, h0])} fill={under} />}
  <polygon points={pts([u0, v0, h0], [u1, v0, h0], [u1, v0, h1], [u0, v0, h1])} fill={lit} />
</>

/** The grid's cement utility pole: two cross arms with their porcelain insulators, in the same flat matte finish as the walls. */
const Pole = () => <>
  <Block u0={U - 0.011} u1={U + 0.011} v0={V} v1={V + 0.02} h0={0} h1={745} />
  {ARMS.map((h) => (
    <g key={h}>
      <polygon points={pts([U - 0.011, V, h - 9], [U + 0.011, V, h - 9], [U + 0.011, V, h], [U - 0.011, V, h])} fill={CEMENT[1]} /> {/* the arm's shadow on the post */}
      <Block u0={U - REACH} u1={U + REACH} v0={V - 0.014} v1={V} h0={h} h1={h + 13} />
      {[-0.9, -0.48, 0.48, 0.9].map((k) => <Block key={k} u0={U + k * REACH - 0.005} u1={U + k * REACH + 0.005} v0={V - 0.012} v1={V - 0.002} h0={h + 13} h1={h + 26} colors={PORCELAIN} />)}
    </g>
  ))}
</>

/** The power grid: its pole, the shadow at its foot and the wire up it. */
export function GridPole({ broken }: { broken: boolean }) {
  const id = useId()
  const [x, y] = ground(U, V + 0.01)
  return (
    <g>
      <filter id={id} x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="3" /></filter>
      <ellipse cx={x} cy={y} rx="18" ry="5" fill="#1c2740" opacity="0.25" filter={`url(#${id})`} />
      <Pole />
      <Wire inAir along={WIRES.grid.slice(2)} broken={broken} />
    </g>
  )
}

const RUN = 138, OVERHEAD = 236 // the heights the wires run along the walls: across to the battery and home, and over the battery to the grid
const PANEL_X = ground(0, 0.25)[0]
type Wires = { panels: Pt[]; home: Pt[]; grid: Pt[]; battery?: Pt[] }
/** Every wire, starting at the inverter (the panels' at the panels), so energy going out runs forward along it. Their ends are tucked in behind the devices. */
const WIRES: Required<Wires> = {
  panels: [[690, 489.2], [PANEL_X, 490.7], ground(0, 0.25, 170)], // from under the panels, over the roof's edge and down the side wall
  grid: [ground(0, 0.32, 170), ground(0, 0.32, OVERHEAD), ground(0, 1, OVERHEAD), ground(U, V, OVERHEAD), ground(U, V, ARMS[1])], // along the wall, across to the pole and up it
  battery: [ground(0, 0.43, RUN), ground(0, 0.58, RUN)],
  home: [ground(0, 0.14, RUN), ground(0, 0, RUN), ground(0.264, 0, RUN)], // around the corner to the front window
}

/** The panels' wire, drawn apart from the rest because it lies on the roof; HouseDevices takes it on into the inverter. */
export const PanelWire = ({ broken }: { broken: boolean }) => <Wire along={[...WIRES.panels.slice(0, 2), ground(0, 0.25, 200)]} broken={broken} />

const FRONT = '105 330 993 636' // the house drawing's viewBox
const lengthOf = (points: Pt[]) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(...sub(p, points[i])), 0)
const GLOW = 36 // length of one glow
const SECONDS = 3.2 // per lap
// The glow's layers from its soft edge to its light centre: width, length, color, opacity
const LAYERS: [number, number, string, number][] = [[22, GLOW, '#2fe07a', 0.08], [16, GLOW, '#2fe07a', 0.16], [11, GLOW, '#2fe07a', 0.38], [7, GLOW, '#35e27c', 1], [3.4, GLOW * 0.72, '#dcffe9', 1]]
// What the glow passes behind: the devices, the panels' edge, the window's frame, the roof's end and the pole's arm
const HIDDEN = [INVERTER.outline, BATTERY.outline, '743.6,460 660,551 400,551 400,460', '480,650 480,800 300,800 300,650', '1011,543 1200,543 1200,587 1011,587', '960,100 1120,100 1120,247 960,247']

/**
 * Energy moving along the wires, laid over the house as its own drawing so that only this redraws on each frame.
 * It is a relay: as a glow is about to end at the inverter, the next ones leave it. By day the panels feed the home, battery and grid; at night, or when the panels are down, the battery and grid feed the home. Nothing moves along `broken` wires.
 */
export function EnergyFlow({ sunUp, broken, wires = WIRES, hidden = HIDDEN, seconds = SECONDS, viewBox = FRONT }: { sunUp: boolean; broken: Broken['wires']; wires?: Wires; hidden?: string[]; seconds?: number; viewBox?: string }) {
  const id = useId()
  const day = sunUp && !broken.includes('panels')
  const lap = lengthOf(wires.panels) + lengthOf(wires.home) // from the panels to the home; then the next glow sets off
  const handover = (day ? lengthOf(wires.panels) : lap - GLOW) - 20 // how far into the lap a glow touches the inverter; the 20 are the hidden ends of the wire in and the wire out
  const flows: { points: Pt[]; start: number; back?: boolean }[] = [
    ...(day ? [{ points: wires.panels, start: 0 }] : []),
    { points: wires.home, start: handover },
    ...(['battery', 'grid'] as const).filter((w) => !broken.includes(w)).flatMap((w) => (wires[w] ? [wires[w]] : [])).map((points) => (day ? { points, start: handover } : { points, start: 0, back: true })),
  ]
  return (
    <svg key={String(day)} className="house__flow" viewBox={viewBox} aria-hidden> {/* the key restarts all the glows together */}
      <clipPath id={id}><path clipRule="evenodd" d={`M0 0 H1200 V1000 H0 Z ${hidden.map((p) => `M${p} Z`).join(' ')}`} /></clipPath>
      <g clipPath={`url(#${id})`}>
        {flows.map(({ points, start, back }, i) => LAYERS.map(([width, length, color, opacity]) => (
          <path key={`${i} ${width}`} d={route(points)} stroke={color} strokeWidth={width} strokeOpacity={opacity} strokeDasharray={`${length} ${lap - length}`}
            style={{ '--from': `${(GLOW + length) / 2}px`, '--to': `${(GLOW + length) / 2 - lap}px`, animationDuration: `${seconds}s`, animationDelay: `${(start / lap - 1) * seconds}s`, animationDirection: back && 'reverse' } as CSSProperties} />
        )))}
      </g>
    </svg>
  )
}

/** A mild red coming and going over the faulty devices, whose shapes are given. It is its own drawing, so the blink only fades it and redraws nothing. */
export const FaultBlink = ({ parts, shapes, viewBox = FRONT }: { parts: Part[]; shapes: Record<Part, ReactNode>; viewBox?: string }) => (
  <svg className="house__fault" viewBox={viewBox} aria-hidden>{parts.map((p) => <g key={p}>{shapes[p]}</g>)}</svg>
)

/** The first view's inverter, battery and pole for FaultBlink; the pole passes behind the roof's end. */
export const DEVICE_SHAPES = {
  inverter: <Silhouette of={INVERTER} />,
  battery: <Silhouette of={BATTERY} />,
  grid: <><clipPath id="pole-clear"><path clipRule="evenodd" d="M0 0 H1200 V1000 H0 Z M866.5,343.7 1073.9,582.1 1073.9,588.5 811,575.9 Z" /></clipPath><g clipPath="url(#pole-clear)"><Pole /></g></>,
}
