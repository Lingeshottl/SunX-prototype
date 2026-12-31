import { useId, type ReactNode } from 'react'
import { useTheme } from '../../app/theme'
import { skyAt } from '../../lib/daylight'
import type { Pt } from '../../lib/houseShadow'
import type { Broken } from '../../lib/houseFaults'
import { boxOf, CEMENT, DeviceCases, EnergyFlow, FaultBlink, PORCELAIN, Silhouette, Wire } from './HouseDevices'
import { PANEL_DARK, PANEL_LIGHT, PART_NAME } from './House'
import { outlineOf, Sheet } from './IsoHouse'

// Seen from a little above, in perspective: x runs along the long wall to the right, y along the front to the left, both away from the near corner; z is up. Uprights stay upright.
const TURN = (31 * Math.PI) / 180, FAR = 2100, TILT = 0.3, SIZE = 1.12
type Spot = [x: number, y: number, z?: number]
const at = (x: number, y: number, z = 0): Pt => {
  const away = x * Math.sin(TURN) + y * Math.cos(TURN), k = SIZE / (1 + away / FAR)
  return [292 + (x * Math.cos(TURN) - y * Math.sin(TURN)) * k, 622 - (z * 0.95 + away * TILT) * k]
}
const shape = (...spots: Spot[]) => outlineOf(...spots.map((s) => at(...s)))
const seg = (...spots: Spot[]) => `M${spots.map((s) => at(...s).map((n) => +n.toFixed(1)).join(' ')).join(' L')}`
/** An upright rectangle on the long wall's side (at a fixed y), one on the front's side (at a fixed x), and a level one. */
const onSide = (x0: number, x1: number, z0: number, z1: number, y = 0) => shape([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1])
const onFront = (y0: number, y1: number, z0: number, z1: number, x = 0) => shape([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1])
const level = (x0: number, x1: number, y0: number, y1: number, z = 0) => shape([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
const count = (n: number) => Array.from({ length: n }, (_, i) => i)

type Size = { x0: number; x1: number; y0: number; y1: number; z0?: number; z1: number }
/** A block with its three visible faces: top, front and side. */
const Block = ({ x0, x1, y0, y1, z0 = 0, z1, colors: [top, front, side] }: Size & { colors: readonly string[] }) => <>
  <path d={level(x0, x1, y0, y1, z1)} fill={top} />
  <path d={onFront(y0, y1, z0, z1, x0)} fill={front} />
  <path d={onSide(x0, x1, z0, z1, y0)} fill={side} />
</>

const DEEP = 430 // the house from the long wall to its back
const FLOOR = 170, DECK = 186, CEILING = 406 // heights: the top of the ground floor, the floor above it, where everything is, and the underside of the roof
const BACK = 72, END = 560 // the first floor's front and far end, along the long wall
const GROUND = { x0: 20, x1: 640, y0: 0, y1: DEEP, z1: FLOOR }
const SLAB = { x0: -50, x1: 690, y0: -56, y1: DEEP, z0: FLOOR, z1: DECK } // runs out past the walls on three sides as the balcony
const ROOF = { x0: -36, x1: END + 34, y0: -36, y1: DEEP + 30, z0: CEILING, z1: CEILING + 20 }

const DOOR = [168, 262] as const, WINDOW = [424, 548, 232, 356] as const
/** A window's panes, side by side with a bar between them. */
const split = (a: number, b: number, n: number, gap: number) => count(n).map((i) => { const w = (b - a + gap) / n; return [a + i * w, a + (i + 1) * w - gap] })
const PANES = split(WINDOW[0] + 5, WINDOW[1] - 5, 2, 6).map(([a, b]) => onSide(a, b, WINDOW[2] + 5, WINDOW[3] - 5)).join(' ')

// Two rows of panels standing on pillars above the roof, each tilted toward the long wall; the far one first
const ROWS = [{ x0: -8, x1: 400, y: 226 }, { x0: 96, x1: 536, y: 20 }], RISE = 46, RUN = 166, LOW = ROOF.z1 + 62
const onRow = ({ x0, x1, y }: (typeof ROWS)[number]) => (a: number, b: number): Pt => at(x0 + a * (x1 - x0), y + b * RUN, LOW + b * RISE)
const INSET = 36 // from a row's ends to its outer pillars

/** A case on the long wall. */
const box = (x0: number, x1: number, z0: number, z1: number, out: number) => boxOf(x1 - x0, z1 - z0, (right, top, front) => at(right ? x1 : x0, front ? -out : 0, top ? z1 : z0))
const INVERTER = box(270, 370, 260, 344, 26), BATTERY = box(102, 192, DECK, 344, 30) // the two tops line up

const POLE = { x: 868, y: 60, top: 700 }, ARMS = [664, 616], REACH = 78
const RUN_LOW = 296, RUN_HIGH = 380 // the heights the wires run along the wall: across to the battery and the window, and over the window to the grid
const DROP = at(318, 0)[0], PILLAR = (ROWS[1].x0 + ROWS[1].x1) / 2 // the panels' wire comes down their middle pillar, then straight down the wall here
const WIRES: Record<'panels' | 'home' | 'grid' | 'battery', Pt[]> = {
  panels: [at(PILLAR, 28, LOW), at(PILLAR, 28, ROOF.z1), [DROP, at(296, ROOF.y0, ROOF.z1)[1]], at(318, 0, 320)],
  home: [at(358, 0, RUN_LOW), at(WINDOW[0], 0, RUN_LOW)],
  battery: [at(282, 0, RUN_LOW), at(180, 0, RUN_LOW)],
  grid: [at(352, 0, 320), at(352, 0, RUN_HIGH), at(END, 0, RUN_HIGH), at(POLE.x, POLE.y, RUN_HIGH), at(POLE.x, POLE.y, ARMS[1])],
}

type Fading = { id: string; clear: number; gone: number }
/** A mask's shape, solid until `clear` of the way from one point to the other and then easing out to nothing at `gone`. Its fill is an inline style so that FaultBlink's red doesn't replace it. */
const Fade = ({ id, clear, gone, d, from: [x1, y1], to: [x2, y2] }: Fading & { d: string; from: Pt; to: Pt }) => <>
  <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
    {[1, 0.85, 0.5, 0.15, 0].map((a, i) => <stop key={a} offset={clear + ((gone - clear) * i) / 4} stopColor="#000" stopOpacity={a} />)}
  </linearGradient>
  <path d={d} style={{ fill: `url(#${id})` }} />
</>
const MASK = { maskUnits: 'userSpaceOnUse', x: -100, y: -300, width: 1200, height: 1000, style: { maskType: 'alpha' } } as const

/** The utility pole, its foot fading out like the ground floor. */
const Pole = () => {
  const id = useId()
  return <>
  <mask id={id} {...MASK}><Fade id={id + 'fade'} clear={0.1} gone={1} d="M800 -300 H1100 V700 H800 Z" from={at(POLE.x, POLE.y, FLOOR)} to={at(POLE.x, POLE.y)} /></mask>
  <g mask={`url(#${id})`}><Block x0={POLE.x - 7} x1={POLE.x + 7} y0={POLE.y - 7} y1={POLE.y + 7} z1={POLE.top} colors={[CEMENT[0], CEMENT[1], CEMENT[0]]} /></g>
  {ARMS.map((z) => (
    <g key={z}>
      <Block x0={POLE.x - REACH} x1={POLE.x + REACH} y0={POLE.y - 16} y1={POLE.y - 7} z0={z} z1={z + 12} colors={[CEMENT[0], CEMENT[1], CEMENT[0]]} />
      {[-0.9, -0.48, 0.48, 0.9].map((k) => <Block key={k} x0={POLE.x + k * REACH - 5} x1={POLE.x + k * REACH + 5} y0={POLE.y - 15} y1={POLE.y - 8} z0={z + 12} z1={z + 24} colors={[PORCELAIN[0], PORCELAIN[1], PORCELAIN[0]]} />)}
    </g>
  ))}
  </>
}
/** Each device's shape, for FaultBlink. */
const SHAPES = {
  panels: ROWS.map((row) => { const p = onRow(row); return <path key={row.y} d={outlineOf(p(0, 0), p(1, 0), p(1, 1), p(0, 1))} /> }),
  inverter: <Silhouette of={INVERTER} />,
  battery: <Silhouette of={BATTERY} />,
  grid: <Pole />,
}
/** What the glow passes behind: the devices, and the near row of panels. */
const HIDDEN = [INVERTER.outline, BATTERY.outline, [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => onRow(ROWS[1])(a, b).join()).join(' ')]

const LOOKS = {
  light: { side: ['#e3e8f0', '#cbd4e1'], front: ['#f1f3f7', '#dde2eb'], slab: ['#8b94a6', '#5d6678', '#4c5567'], frame: '#3f4656', pane: '#c4cbd8', wood: ['#d0a27c', '#b98560', '#a5734f'], rail: '#8f9bb0', pillar: ['#c6cdd9', '#aab4c4', '#8e99ad'], shade: '#3c4a68' },
  dark: { side: ['#5b5d62', '#45474c'], front: ['#6c6e73', '#55575c'], slab: ['#54565c', '#3a3b40', '#2d2e33'], frame: '#1f2024', pane: '#33353a', wood: ['#a97f5f', '#8a6549', '#74533b'], rail: '#8d9097', pillar: ['#8d9097', '#6d7077', '#595b61'], shade: '#050608' },
}

/** Fades both of the ground floor's walls downward, square to their top edges so that it follows the perspective. The shapes run on past the walls, to leave room for the blur. */
const GroundFade = ({ id, ...fade }: Fading) => {
  const { x0, x1, y0, y1 } = GROUND, corner = at(x0, y0, FLOOR), bottom = at(x0, y0)[1] - corner[1]
  /** From the corner down to where the wall ends, square to its top edge, which runs on to p. */
  const down = (p: Pt): Pt => { const dx = p[0] - corner[0], dy = p[1] - corner[1], t = (bottom * dx) / (dx * dx + dy * dy); return [corner[0] - dy * t, corner[1] + dx * t] }
  return <mask id={id} {...MASK}>
    <Fade {...fade} id={id + 'side'} d={onSide(x0, x1 + 40, -40, FLOOR)} from={corner} to={down(at(x1, y0, FLOOR))} />
    <Fade {...fade} id={id + 'front'} d={onFront(y0, y1 + 40, -40, FLOOR, x0)} from={corner} to={down(at(x0, y1, FLOOR))} />
  </mask>
}

/** Where the readings stand around this drawing, as in HouseReadings; the lower two point up to the window and the battery, far enough apart for their labels on a 320px screen. */
const HOME_AT = at(508, 0, WINDOW[2] + 20), BATTERY_AT = at(147, -30, DECK)
export const MODERN_VIEW = {
  box: [0, 0, 993, 636],
  spots: {
    produced: { x: 330, y: -93, side: 'center', line: 'M330 -83 V24' },
    grid: { x: 770, y: -92, side: 'left', line: 'M785 -92 H884' },
    consuming: { x: HOME_AT[0], y: 682, side: 'center', line: `M${HOME_AT[0]} 672 V${HOME_AT[1]}` },
    battery: { x: BATTERY_AT[0], y: 682, side: 'center', line: `M${BATTERY_AT[0]} 672 V${BATTERY_AT[1]}` },
  },
} as const

/** The contemporary house: a flat-roofed first floor with a balcony around three sides and two rows of panels on pillars above the roof, over a ground floor that gradually blurs away into the page. Same devices, lights, moving energy and faults as House. */
export function ModernHouse({ hour, charge, powered, broken, children }: { hour: number; charge: number | null; powered: boolean; broken: Broken; children?: ReactNode }) {
  const sky = skyAt(hour)
  const dark = useTheme().resolved === 'dark', panel = dark ? PANEL_DARK : PANEL_LIGHT, look = dark ? LOOKS.dark : LOOKS.light
  const id = useId(), url = (n: string) => `url(#${id}${n})`
  const fade = (n: string, [x1, y1]: Pt, [x2, y2]: Pt, stops: [offset: number, color: string, opacity?: number][]) => (
    <linearGradient id={id + n} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>{stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}</linearGradient>
  )
  /** The balcony's glass railing between the given corners, with a slim rail along its top. */
  const railing = (...spots: [number, number][]) => <>
    <path d={shape(...spots.map(([x, y]): Spot => [x, y, DECK]), ...[...spots].reverse().map(([x, y]): Spot => [x, y, DECK + 44]))} fill="#cfe0f5" fillOpacity={dark ? 0.1 : 0.28} />
    <path d={seg(...spots.map(([x, y]): Spot => [x, y, DECK + 44]))} stroke={look.rail} strokeWidth="2.6" strokeLinejoin="round" />
  </>
  /** A slatted wooden door in the front wall that stands at x. */
  const door = (x: number, bottom: number, top: number) => <>
    <path d={onFront(DOOR[0] - 5, DOOR[1] + 5, bottom, top + 5, x)} fill={look.frame} />
    <path d={onFront(...DOOR, bottom, top, x)} fill={look.wood[1]} />
    <path d={count(7).map((i) => seg([x, DOOR[0] + 12 + i * 12, bottom], [x, DOOR[0] + 12 + i * 12, top])).join(' ')} stroke={look.wood[2]} />
    <path d={seg([x, DOOR[0] + 12, bottom + 66], [x, DOOR[0] + 12, bottom + 108])} stroke={look.frame} strokeWidth="3" />
  </>
  const groundFloor = <>
    <Block {...GROUND} colors={[look.slab[0], url('front'), url('side')]} />
    {door(GROUND.x0, 0, 142)}
    <path d={onFront(0, DEEP, 0, FLOOR, GROUND.x0)} fill={url('low')} />
    <path d={onSide(GROUND.x0, GROUND.x1, 0, FLOOR)} fill={url('low')} />
  </>
  return (
    <div className="house">
      <svg viewBox="0 0 993 636" aria-hidden fill="none">
        <defs>
          {fade('side', at(0, 0, 200), at(GROUND.x1, 0, 200), [[0, look.side[0]], [1, look.side[1]]])}
          {fade('front', at(0, 0, 200), at(0, DEEP, 200), [[0, look.front[0]], [1, look.front[1]]])}
          {fade('under', at(200, 0, CEILING), at(200, 0, CEILING - 60), [[0, look.shade, 0.42], [1, look.shade, 0]])}
          {fade('low', at(GROUND.x0, 0, FLOOR), at(GROUND.x0, 0, 40), [[0, look.shade, 0.34], [0.5, look.shade, 0.06], [1, look.shade, 0]])}
          {fade('lamp', at(0, 0, CEILING), at(0, 0, DECK), [[0, '#ffd9a6'], [0.55, '#ffe9c9'], [1, '#ffdcae']])}
          <linearGradient id={id + 'glass'} x1="0" y1="1" x2="1" y2="0">{panel.glass.map((c, i) => <stop key={c} offset={i / 2} stopColor={c} />)}</linearGradient>
          <linearGradient id={id + 'sheen'} x1="0" y1="0" x2="1" y2="0.6">{[[0.3, 0], [0.48, 0.2], [0.56, 0.2], [0.75, 0]].map(([o, a]) => <stop key={o} offset={o} stopColor="#e3ebff" stopOpacity={a} />)}</linearGradient>
          <GroundFade id={id + 'sharp'} clear={0.2} gone={0.65} />
          <GroundFade id={id + 'blurred'} clear={0.35} gone={1} />
          <filter id={id + 'blur'} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="7" /></filter>
          <filter id={id + 'soft'} x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
          <filter id={id + 'halo'} x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="13" /></filter>
        </defs>
        <g style={{ filter: dark ? undefined : `brightness(${1 - 0.22 * sky.night})` }}> {/* pale walls would glare on the night sky */}
          <Pole />
          <Wire inAir along={WIRES.grid.slice(2)} broken={broken.wires.includes('grid')} />

          {/* Ground floor: sharp under the balcony, giving way to a blurred copy that fades into the page */}
          <g mask={url('blurred')}><g filter={url('blur')}>{groundFloor}</g></g>
          <g mask={url('sharp')}>{groundFloor}</g>

          {/* The balcony's floor, with its railing on the far side */}
          <Block {...SLAB} colors={[look.wood[0], look.slab[1], look.slab[2]]} />
          <path d={count(13).map((i) => seg([SLAB.x0, -22 + i * 36, DECK], [SLAB.x1, -22 + i * 36, DECK])).join(' ')} stroke={look.wood[2]} strokeOpacity="0.5" />
          {railing([SLAB.x1, SLAB.y0], [SLAB.x1, DEEP])}

          {/* First floor: the front with its door, then the long wall with its window */}
          <path d={onFront(0, DEEP, DECK, CEILING, BACK)} fill={url('front')} />
          {door(BACK, DECK, DECK + 170)}
          <path d={onSide(BACK, END, DECK, CEILING)} fill={url('side')} />
          <path d={onSide(BACK, END, CEILING - 60, CEILING)} fill={url('under')} />
          <path d={onSide(...WINDOW)} fill={look.frame} />
          <path d={PANES} fill={look.pane} />
        </g>
        {powered && <>
          <path d={PANES} fill="#ffb86b" opacity="0.6" filter={url('halo')} />
          <path d={PANES} fill={url('lamp')} />
        </>}
        <g style={{ filter: dark ? undefined : `brightness(${1 - 0.22 * sky.night})` }}>
          {/* Wires and devices on the long wall */}
          {(['panels', 'grid', 'battery', 'home'] as const).map((w) => <Wire key={w} along={w === 'panels' ? [at(318, 0, CEILING - 20), WIRES.panels[3]] : w === 'grid' ? WIRES.grid.slice(0, 3) : WIRES[w]} broken={broken.wires.includes(w)} />)}
          <DeviceCases inverter={INVERTER} battery={BATTERY} charge={charge} powered={powered} />
          {railing([SLAB.x0, DEEP], [SLAB.x0, SLAB.y0], [SLAB.x1, SLAB.y0])}

          {/* Roof slab and the panels on it */}
          <Block {...ROOF} colors={look.slab} />
          <path d={seg([ROOF.x0, ROOF.y1, ROOF.z1], [ROOF.x0, ROOF.y0, ROOF.z1], [ROOF.x1, ROOF.y0, ROOF.z1])} stroke="#dfe5f0" strokeOpacity={dark ? 0.25 : 0.5} strokeWidth="1.4" />
          {ROWS.map((row, i) => {
            const p = onRow(row), { x0, x1, y } = row
            /** The pillars along one edge of the row, up to its glass. */
            const pillars = (y: number, top: number) => [x0 + INSET, (x0 + x1) / 2, x1 - INSET].map((x) => <Block key={x} x0={x - 5} x1={x + 5} y0={y - 5} y1={y + 5} z0={ROOF.z1} z1={top} colors={look.pillar} />)
            return (
              <g key={y}>
                <path d={level(x0 + 10, x1 + 20, y - 4, y + RUN, ROOF.z1)} fill={look.shade} opacity="0.35" filter={url('soft')} />
                {pillars(y + RUN - 10, LOW + RISE - 8)}
                {pillars(y + 14, LOW)}
                {i === 1 && <Wire inAir along={[...WIRES.panels.slice(0, 3), at(318, 0, CEILING - 20)]} broken={broken.wires.includes('panels')} />}
                <path d={outlineOf(p(0, 0), p(0, 1), at(x0, y + RUN, LOW + RISE - 7), at(x0, y, LOW - 7))} fill={panel.side} />
                <path d={onSide(x0, x1, LOW - 7, LOW, y)} fill={panel.front} />
                <Sheet spot={p} look={panel} glass={url('glass')} sheen={url('sheen')} />
              </g>
            )
          })}
        </g>
      </svg>
      {powered && <EnergyFlow sunUp={(sky.sun?.opacity ?? 0) > 0} broken={broken.wires} wires={WIRES} hidden={HIDDEN} viewBox="0 0 993 636" />}
      {!!broken.parts.length && <>
        <FaultBlink parts={broken.parts} shapes={SHAPES} viewBox="0 0 993 636" />
        <p className="visually-hidden">Not Working: {broken.parts.map((p) => PART_NAME[p]).join(', ')}</p>
      </>}
      {children}
    </div>
  )
}
