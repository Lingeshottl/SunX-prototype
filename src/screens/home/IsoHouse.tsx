import { useId, type ReactNode } from 'react'
import { useTheme } from '../../app/theme'
import { skyAt } from '../../lib/daylight'
import { roofLight, type Pt } from '../../lib/houseShadow'
import type { Broken } from '../../lib/houseFaults'
import { CEMENT, EnergyFlow, FaultBlink, InverterFace, PORCELAIN, route } from './HouseDevices'
import { PANEL_DARK, PANEL_LIGHT } from './House'

/** A point in the drawing: x runs down to the right, y down to the left, z up. */
const at = (x: number, y: number, z = 0): Pt => [500 + x - y, (x + y) / 2 - z]
type Spot = [x: number, y: number, z?: number]
export const outlineOf = (...points: Pt[]) => `M${points.map((p) => p.map((n) => +n.toFixed(1)).join(' ')).join(' L')} Z`
const shape = (...spots: Spot[]) => outlineOf(...spots.map((s) => at(...s)))
const seg = (a: Spot, b: Spot) => `M${at(...a).join(' ')} L${at(...b).join(' ')}`
/** An upright rectangle facing down-left (at a fixed y) or down-right (at a fixed x). */
const facingLeft = (y: number, x0: number, x1: number, z0: number, z1: number) => shape([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1])
const facingRight = (x: number, y0: number, y1: number, z0: number, z1: number) => shape([x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1])
const flat = (x0: number, x1: number, y0: number, y1: number, z = 0) => shape([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z])
const count = (n: number) => Array.from({ length: n }, (_, i) => i)

type Size = { x0: number; x1: number; y0: number; y1: number; z0?: number; z1: number }
/** A block with its three visible faces: top, left and right. */
const Block = ({ x0, x1, y0, y1, z0 = 0, z1, colors: [top, left, right] }: Size & { colors: readonly string[] }) => <>
  <path d={facingLeft(y1, x0, x1, z0, z1)} fill={left} />
  <path d={facingRight(x1, y0, y1, z0, z1)} fill={right} />
  <path d={flat(x0, x1, y0, y1, z1)} fill={top} />
</>

const LIFT = 10 // the height of the bases; everything stands on top
const BASES = {
  grid: { x0: 0, x1: 72, y0: 346, y1: 418, z1: LIFT },
  house: { x0: 244, x1: 454, y0: 521, y1: 683, z1: LIFT },
  solar: { x0: 160, x1: 410, y0: -60, y1: 122, z1: LIFT },
  battery: { x0: 520, x1: 700, y0: 347, y1: 417, z1: LIFT },
}
// Along the ground, from the middle of one base's side to the middle of another's, each end tucked in under it. All three come in side by side at the battery's, where the inverter is; the home's sets off behind the house
const WIRES: Record<'panels' | 'home' | 'grid', Pt[]> = {
  panels: [at(285, 110), at(285, 364), at(535, 364)],
  home: [at(535, 400), at(349, 400), at(349, 535)],
  grid: [at(535, 382), at(60, 382)],
}

const HOME = { x0: 270, x1: 428, y0: 543, y1: 657, eave: 100, ridge: 152 }, MIDDLE = (HOME.y0 + HOME.y1) / 2
const OVER = 9 // how far the roof runs past the walls
const PITCH = (HOME.ridge - HOME.eave) / (HOME.y1 - MIDDLE)
const ROOF = { x0: HOME.x0 - OVER, x1: HOME.x1 + OVER, y0: HOME.y0 - OVER, y1: HOME.y1 + OVER, low: HOME.eave - OVER * PITCH }
/** A point on the front roof slope: a runs left to right, b from the eave (0) to the ridge (1), lift above the tiles. */
const onRoof = (a: number, b: number, lift = 0): Spot => [ROOF.x0 + a * (ROOF.x1 - ROOF.x0), ROOF.y1 + b * (MIDDLE - ROOF.y1), ROOF.low + b * (HOME.ridge - ROOF.low) + lift]
const TILES = 14, TILE_ROWS = 12
const VALLEYS = count(TILES - 1).map((i) => seg(onRoof((i + 1) / TILES, 0), onRoof((i + 1) / TILES, 1))).join(' ')
/** The wavy lower edge of a row of tiles. */
const wave = (b: number) => count(TILES * 6 + 1).map((k) => onRoof(k / (TILES * 6), b + 0.016 * Math.sin((k / 6) * 2 * Math.PI)))
const SLOPE = shape(...wave(0), onRoof(1, 1), onRoof(0, 1))
const TILE_EDGES = count(TILE_ROWS - 1).map((i) => `M${wave((i + 1) / TILE_ROWS).map((p) => at(...p).map((n) => n.toFixed(1)).join(' ')).join(' L')}`).join(' ')
/** The roof's edge board on the side wall, from the ridge down to y. */
const rake = (y: number) => shape([ROOF.x1, MIDDLE, HOME.ridge], [ROOF.x1, y, ROOF.low], [ROOF.x1, y, ROOF.low - 8], [ROOF.x1, MIDDLE, HOME.ridge - 8])
const FRONT_WINDOW = [356, 402, 32, 66] as const, SIDE_WINDOW = [588, 612, 80, 112] as const
const PANES = [facingLeft(HOME.y1, 359, 377.5, 35, 63), facingLeft(HOME.y1, 380.5, 399, 35, 63), facingRight(HOME.x1, 590.5, 599, 83, 109), facingRight(HOME.x1, 601, 609.5, 83, 109)].join(' ')

/** What hides the wires going in under or behind it: the bases, and the house with its own. */
const outline = (...spots: Spot[]) => shape(...spots).slice(1, -2).replaceAll(' L', ' ')
const { house } = BASES
const OUTLINES = [
  ...[BASES.grid, BASES.solar, BASES.battery].map(({ x0, x1, y0, y1, z1 }) => outline([x0, y0, z1], [x1, y0, z1], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0], [x0, y1, z1])),
  outline([house.x0, house.y1, LIFT], [ROOF.x0, ROOF.y1, ROOF.low], [ROOF.x0, MIDDLE, HOME.ridge], [ROOF.x1, MIDDLE, HOME.ridge], [ROOF.x1, ROOF.y0, ROOF.low], [house.x1, house.y0, LIFT], [house.x1, house.y0, 0], [house.x1, house.y1, 0], [house.x0, house.y1, 0]),
]

type Look = typeof PANEL_LIGHT
const COLS = 5, PANEL_ROWS = 2, CELLS = 4 // each table is 2 rows of 5 panels, each of 4 × 4 cells
/** One table of solar panels, detailed as on House: `spot` places a point of it on the drawing, a and b running from 0 to 1 along and up it. */
export function Sheet({ spot, look, glass, sheen }: { spot: (a: number, b: number) => Pt; look: Look; glass: string; sheen: string }) {
  const outline = outlineOf(spot(0, 0), spot(1, 0), spot(1, 1), spot(0, 1))
  const seg = (p: Pt, q: Pt) => `M${p.join(' ')} L${q.join(' ')}`
  const c = COLS * CELLS, r = PANEL_ROWS * CELLS
  const grid = (c: number, r: number) => [...count(c - 1).map((i) => seg(spot((i + 1) / c, 0), spot((i + 1) / c, 1))), ...count(r - 1).map((i) => seg(spot(0, (i + 1) / r), spot(1, (i + 1) / r)))].join(' ')
  // The gap where the cut corners of four cells meet
  const corners = count(c).flatMap((i) => count(r).filter((k) => i % CELLS && k % CELLS).map((k) => outlineOf(spot((i - 0.17) / c, k / r), spot(i / c, (k - 0.17) / r), spot((i + 0.17) / c, k / r), spot(i / c, (k + 0.17) / r)))).join(' ')
  return <>
    <path d={outline} fill={glass} />
    <path d={grid(c, r)} stroke={look.cells} strokeOpacity="0.22" strokeWidth="0.6" />
    <path d={corners} fill={look.cells} fillOpacity="0.45" />
    <path d={grid(COLS, PANEL_ROWS)} stroke={look.sheet} strokeOpacity="0.75" strokeWidth="1.3" />
    <path d={outline} fill={sheen} opacity={look.sheen} />
    <path d={outline} fill="none" stroke={look.rim} strokeWidth="1.6" strokeLinejoin="round" />
  </>
}

const ROWS = count(3).map((i) => 177 + i * 78) // where each row of panels starts, at its high back edge
const ROW = { y0: -44, y1: 106, deep: 60, low: LIFT + 24, high: LIFT + 50 }

const LOOKS = {
  light: { base: ['#eef1f6', '#d6dce7', '#c0c9d9'], wall: ['#f3f5f9', '#dde2eb', '#b9c4d5'], pane: '#c9bbb0', leg: '#97a2b6', shade: '#4d5c7c' },
  dark: { base: ['#48494b', '#353638', '#29292b'], wall: ['#a8a9ab', '#898a8c', '#68696b'], pane: '#4c4d50', leg: '#808183', shade: '#08090d' },
}
const CASE = ['#7680b6', '#434c85', '#2b3260'] // the devices' blue, as on the house
const BATTERY = { x0: 622, x1: 676, y0: 373, y1: 401, z0: LIFT, z1: 122 }, INVERTER = { x0: 546, x1: 608, y0: 373, y1: 393, z0: 66, z1: 122 } // the two tops line up
const INVERTER_FACE = [(INVERTER.x1 - INVERTER.x0) / 100, (INVERTER.x1 - INVERTER.x0) / 200, 0, (INVERTER.z1 - INVERTER.z0) / 84, ...at(INVERTER.x0, INVERTER.y1, INVERTER.z1)] // lays the flat front onto the case
const BAR = { x: 646, z0: 30, z1: 104 }
const POLE = { x: 36, y: 382, top: 222 }, ARMS = [204, 180]

/** The utility pole, its lines running off into the distance in the given stroke. */
const Pole = ({ line }: { line?: string }) => <>
  <Block x0={POLE.x - 4} x1={POLE.x + 4} y0={POLE.y - 4} y1={POLE.y + 4} z0={LIFT} z1={POLE.top} colors={CEMENT} />
  {ARMS.map((z) => (
    <g key={z}>
      <Block x0={POLE.x + 4} x1={POLE.x + 9} y0={POLE.y - 44} y1={POLE.y + 44} z0={z} z1={z + 7} colors={CEMENT} />
      {[-38, -18, 18, 38].map((d) => <g key={d}>
        <path d={seg([POLE.x + 6, POLE.y + d, z + 15], [POLE.x - 170, POLE.y + d, z + 15])} stroke={line} strokeWidth="1.4" />
        <Block x0={POLE.x + 4} x1={POLE.x + 9} y0={POLE.y + d - 2.5} y1={POLE.y + d + 2.5} z0={z + 7} z1={z + 15} colors={PORCELAIN} />
      </g>)}
    </g>
  ))}
</>
/** A point of the table of panels whose back edge is at x: a and b run from 0 to 1 along and up it. */
const onTable = (x: number) => (a: number, b: number): Spot => [x + ROW.deep - b * ROW.deep, ROW.y1 - a * (ROW.y1 - ROW.y0), ROW.low + b * (ROW.high - ROW.low)]
/** Each device's shape, for FaultBlink. */
const SHAPES = {
  panels: ROWS.map((x) => { const p = onTable(x); return <path key={x} d={shape(p(0, 0), p(1, 0), p(1, 1), p(0, 1))} /> }),
  inverter: <Block {...INVERTER} colors={CASE} />,
  battery: <Block {...BATTERY} colors={CASE} />,
  grid: <Pole />,
}

/** Where the readings stand around this drawing, as in HouseReadings; the two in the sky come first. */
export const ISO_VIEW = {
  box: [0, 0, 993, 636],
  spots: {
    grid: { x: 154, y: -93, side: 'center', line: 'M154 -83 V-29' },
    produced: { x: 754, y: -93, side: 'center', line: 'M754 -83 V28' },
    consuming: { x: 259, y: 682, side: 'center', line: 'M259 672 V590' },
    battery: { x: 748, y: 682, side: 'center', line: 'M748 672 V566' },
  },
} as const

/** The plant from above at an angle: grid, house, solar panels and battery, each on its own base, joined by wires along the ground. Same colours, lights, moving energy and faults as House. */
export function IsoHouse({ hour, charge, powered, broken, children }: { hour: number; charge: number | null; powered: boolean; broken: Broken; children?: ReactNode }) {
  const sky = skyAt(hour)
  const dark = useTheme().resolved === 'dark', panel = dark ? PANEL_DARK : PANEL_LIGHT, look = dark ? LOOKS.dark : LOOKS.light
  const [lr, lg, lb] = roofLight(hour).map((l) => (dark ? 0.7 * l : l)) // as on House
  const id = useId(), url = (n: string) => `url(#${id}${n})`
  const level = BAR.z0 + ((BAR.z1 - BAR.z0) * (charge ?? 0)) / 100
  const shade = (d: string, opacity = 0.22) => <path d={d} fill={look.shade} opacity={dark ? opacity * 1.8 : opacity} filter={url('soft')} />
  const sheet = { look: panel, glass: url('glass'), sheen: url('sheen') }
  return (
    <div className="house">
      <svg viewBox="0 0 993 636" aria-hidden fill="none">
        <defs>
          <linearGradient id={id + 'glass'} x1="0" y1="1" x2="1" y2="0">{panel.glass.map((c, i) => <stop key={c} offset={i / 2} stopColor={c} />)}</linearGradient>
          <linearGradient id={id + 'sheen'} x1="0" y1="0" x2="1" y2="0.6">{[[0.3, 0], [0.48, 0.2], [0.56, 0.2], [0.75, 0]].map(([o, a]) => <stop key={o} offset={o} stopColor="#e3ebff" stopOpacity={a} />)}</linearGradient>
          <linearGradient id={id + 'line'} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="150" y2="0"><stop stopColor="#8a8f9c" stopOpacity="0" /><stop offset="1" stopColor="#8a8f9c" /></linearGradient>
          <linearGradient id={id + 'roof'} x1="0" y1="0" x2="0.3" y2="1"><stop stopColor="#d58a69" /><stop offset="1" stopColor="#df9a7b" /></linearGradient>
          <filter id={id + 'roofLight'} colorInterpolationFilters="sRGB"><feColorMatrix values={`${lr} 0 0 0 0  0 ${lg} 0 0 0  0 0 ${lb} 0 0  0 0 0 1 0`} /></filter>
          <filter id={id + 'soft'} x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="4" /></filter>
          <filter id={id + 'ground'} x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="9" /></filter>
          <filter id={id + 'halo'} x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="6" /></filter>
        </defs>
        <g style={{ filter: dark ? undefined : `brightness(${1 - 0.22 * sky.night})` }}> {/* pale walls would glare on the night sky */}
          {Object.values(BASES).map(({ x0, x1, y0, y1 }) => <path key={x0} d={flat(x0 + 8, x1 + 16, y0 + 4, y1 + 12)} fill={look.shade} opacity={dark ? 0.5 : 0.2} filter={url('ground')} />)}
          {(['panels', 'home', 'grid'] as const).map((w) => <path key={w} d={route(WIRES[w])} className="house__wire" data-broken={broken.wires.includes(w) || undefined} strokeWidth="2.2" />)}
          {Object.values(BASES).map((b) => <Block key={b.x0} {...b} colors={look.base} />)}

          {/* Grid: the pole from the house */}
          {shade(flat(POLE.x - 4, POLE.x + 26, POLE.y - 5, POLE.y + 5, LIFT))}
          <Pole line={url('line')} />

          {/* House: the first view's, with its tiled roof, door and windows, but shorter; the panels have their own base here */}
          {shade(flat(HOME.x0 + 6, HOME.x1 + 16, HOME.y0, HOME.y1 + 10, LIFT))}
          <path d={shape([HOME.x1, HOME.y0, LIFT], [HOME.x1, HOME.y1, LIFT], [HOME.x1, HOME.y1, HOME.eave], [HOME.x1, MIDDLE, HOME.ridge], [HOME.x1, HOME.y0, HOME.eave])} fill={look.wall[2]} />
          <path d={facingLeft(HOME.y1, HOME.x0, HOME.x1, LIFT, HOME.eave)} fill={look.wall[1]} />
          <path d={facingLeft(HOME.y1, HOME.x0, HOME.x1, 70, HOME.eave)} fill={look.shade} opacity="0.12" />
          <path d={facingLeft(HOME.y1, 286, 316, LIFT, 64)} fill={look.wall[0]} />
          <path d={facingLeft(HOME.y1, 289, 313, LIFT, 61)} fill={look.wall[1]} stroke={look.wall[2]} />
          <path d={seg([308, HOME.y1, 33], [308, HOME.y1, 39])} stroke={look.leg} strokeWidth="2.4" />
          <path d={facingLeft(HOME.y1, ...FRONT_WINDOW)} fill={look.wall[0]} stroke={look.leg} strokeOpacity="0.6" />
          <path d={facingRight(HOME.x1, ...SIDE_WINDOW)} fill={look.wall[0]} stroke={look.leg} strokeOpacity="0.6" />
          <path d={PANES} fill={look.pane} />
          <path d={rake(ROOF.y0)} fill={look.wall[1]} />
          <path d={rake(ROOF.y1)} fill={look.wall[1]} />
          <path d={facingLeft(ROOF.y1, ROOF.x0, ROOF.x1, ROOF.low - 8, ROOF.low)} fill={look.wall[0]} />
          <g filter={url('roofLight')}>
            <path d={shape([ROOF.x0, MIDDLE, HOME.ridge], [ROOF.x1, MIDDLE, HOME.ridge], [ROOF.x1, ROOF.y0, ROOF.low], [ROOF.x0, ROOF.y0, ROOF.low])} fill="#a55c41" />
            <path d={SLOPE} fill={url('roof')} />
            <path d={VALLEYS} stroke="#ad3c10" strokeOpacity="0.22" strokeWidth="3" />
            <path d={TILE_EDGES} stroke="#9a4e34" strokeOpacity="0.75" strokeWidth="1.1" />
            <path d={seg(onRoof(0, 1), onRoof(1, 1))} stroke="#a55c41" strokeWidth="6" strokeLinecap="round" />
            <path d={seg(onRoof(0, 1, 1), onRoof(1, 1, 1))} stroke="#ecb097" strokeWidth="2.4" strokeLinecap="round" />
          </g>

          {/* Solar panels: three tilted tables on poles set in concrete blocks, the far one first */}
          {ROWS.map((x) => {
            const { y0, y1, deep, low, high } = ROW, front = x + deep
            return (
              <g key={x}>
                {shade(flat(x + 6, front + 8, y0, y1 + 4, LIFT))}
                {[[x + 9, high - 5], [front - 9, low + 3]].map(([px, top]) => [y0 + 14, (y0 + y1) / 2, y1 - 14].map((y) => (
                  <g key={`${px} ${y}`}>
                    <Block x0={px - 5} x1={px + 5} y0={y - 5} y1={y + 5} z0={LIFT} z1={LIFT + 8} colors={look.wall} />
                    <path d={seg([px, y, LIFT + 8], [px, y, top])} stroke={look.leg} strokeWidth="2.6" />
                  </g>
                )))}
                <path d={shape([x, y1, high], [front, y1, low], [front, y1, low - 4], [x, y1, high - 4])} fill={panel.front} />
                <path d={facingRight(front, y0, y1, low - 4, low)} fill={panel.side} />
                <Sheet {...sheet} spot={(a, b) => at(...onTable(x)(a, b))} />
              </g>
            )
          })}

          {/* Inverter and battery, side by side on a short wall */}
          {shade(flat(540, 700, 363, 409, LIFT))}
          <Block x0={534} x1={688} y0={361} y1={373} z0={LIFT} z1={142} colors={look.wall} />
          <g strokeLinejoin="round">
            <path d={shape([INVERTER.x0 + 8, 373, 60], [INVERTER.x1 + 8, 373, 60], [INVERTER.x1 + 8, 373, 116], [INVERTER.x0 + 8, 373, 116])} fill={look.shade} opacity="0.3" filter={url('soft')} />
            <Block {...INVERTER} colors={CASE} />
            <g transform={`matrix(${INVERTER_FACE})`}><InverterFace powered={powered} /></g>
            <path d={shape([BATTERY.x0 + 8, 373, LIFT], [BATTERY.x1 + 8, 373, LIFT], [BATTERY.x1 + 8, 373, 116], [BATTERY.x0 + 8, 373, 116])} fill={look.shade} opacity="0.3" filter={url('soft')} />
            <Block {...BATTERY} colors={CASE} />
          </g>
          <path d={seg([BAR.x + 3, BATTERY.y1, BAR.z0], [BAR.x + 3, BATTERY.y1, BAR.z1])} stroke="#1b2146" strokeWidth="8" strokeLinecap="round" />
          {!!charge && <path d={seg([BAR.x + 3, BATTERY.y1, BAR.z0], [BAR.x + 3, BATTERY.y1, level])} stroke="#35d47c" strokeWidth="8" strokeLinecap="round" />}
        </g>

        {/* Lit windows */}
        {powered && <>
          <path d={PANES} fill="#ffc9a0" opacity="0.8" filter={url('halo')} />
          <path d={PANES} fill="#ffeed6" stroke="#e8b08a" />
        </>}
      </svg>
      {powered && <EnergyFlow sunUp={(sky.sun?.opacity ?? 0) > 0} broken={broken.wires} wires={WIRES} hidden={OUTLINES} seconds={4.8} viewBox="0 0 993 636" />}
      {!!broken.parts.length && <FaultBlink parts={broken.parts} shapes={SHAPES} viewBox="0 0 993 636" />}
      {children}
    </div>
  )
}
