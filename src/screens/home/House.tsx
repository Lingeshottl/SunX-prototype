import { useId, type ReactNode } from 'react'
import { useTheme } from '../../app/theme'
import { skyAt } from '../../lib/daylight'
import { houseShadow, roofLight, sunAcross } from '../../lib/houseShadow'
import type { Broken } from '../../lib/houseFaults'
import { DEVICE_SHAPES, EnergyFlow, FaultBlink, GridPole, HouseDevices, PanelWire } from './HouseDevices'

const at = (pts: string, fill: string) => <polygon points={pts} fill={fill} />
const line = (d: string, stroke = '#8f9095', width = 1.4) => <path d={d} stroke={stroke} strokeWidth={width} fill="none" />

/** A point on the front roof slope in the drawing's perspective: a runs left to right, b from the eave (0) to the ridge (1). */
const roofPoint = (a: number, b: number) => {
  const u = 1.094 - 1.146 * a, v = 0.54 * b - 0.04, w = 1 + 0.1123 * u + 0.1003 * v
  return [(640 - 551 * u + 472.4 * v) / w, (862.5 + 34 * u + 30.4 * v - 275.6 - 241.4 * b) / w]
}
const xy = (p: number[]) => p.map((n) => n.toFixed(2)).join(' ')
const onRoof = (a: number, b: number) => xy(roofPoint(a, b))
/** A rectangle lying on the slope, from l to r along the roof and b to t up it. */
const patch = (l: number, r: number, b: number, t: number) => `M${onRoof(l, b)} L${onRoof(r, b)} L${onRoof(r, t)} L${onRoof(l, t)} Z`
const ROWS = 12, TILES = 20
const ROOF_END = 1.0079 // the tiles run on over the roof's thin right edge, down to the white board
const TILE_W = ROOF_END / (TILES - 0.5) // the last tile is only its raised half, so the roof ends on a ridge at both sides
const EAVE = -0.1 // the tiles run this far down the slope, out past the white fascia at 0
/** The wavy lower edge of a tile row that sits at height b on the slope: up over each tile's ridge, down into the valley beside it. */
const wave = (b: number) => {
  const pts = Array.from({ length: TILES * 8 - 3 }, (_, k) => {
    const t = (k / 8) * 2 * Math.PI
    return roofPoint((k / 8) * TILE_W, b + 0.014 * (Math.sin(t) + 0.15 * Math.sin(2 * t)))
  })
  // Curves that bend at each point and join halfway between them, so the edge has no corners
  return `M${xy(pts[0])} ` + pts.slice(1, -1).map((p, k) => `Q${xy(p)} ${xy(p.map((n, c) => (n + pts[k + 2][c]) / 2))}`).join(' ') + ` L${xy(pts[pts.length - 1])}`
}
const SLOPE = `${wave(EAVE - 0.012)} L866.5 350.4 L${onRoof(1, 1)} L${onRoof(0, 1)} Z`
/** One strip down the slope per tile, with the line straight across it that its shading follows. */
const TILE_STRIPS = Array.from({ length: TILES }, (_, j) => {
  const [x1, y1] = roofPoint(j * TILE_W, 0.45), [x2, y2] = roofPoint((j + 1) * TILE_W, 0.45)
  const [tx, ty] = roofPoint((j + 0.5) * TILE_W, 1), [bx, by] = roofPoint((j + 0.5) * TILE_W, EAVE)
  const len = Math.hypot(tx - bx, ty - by), nx = (by - ty) / len, ny = (tx - bx) / len, across = (x2 - x1) * nx + (y2 - y1) * ny
  return { d: patch(j * TILE_W, (j + 1) * TILE_W, EAVE - 0.05, 1), x1, y1, x2: x1 + nx * across, y2: y1 + ny * across }
})
/** The light shading across one tile, laid over the roof's own terracotta: a warm tint on the raised half, a faint shade in the dip, nothing where tiles meet. */
const TILE_SHADING: [offset: number, color: string, opacity: number][] = [
  [0, '#dd5a20', 0], [0.12, '#dd5a20', 0.1], [0.38, '#dd5a20', 0.1], [0.5, '#dd5a20', 0], [0.7, '#ad3c10', 0.12], [0.87, '#ad3c10', 0.12], [1, '#ad3c10', 0],
]
const ROW_H = 0.0905, TOP_EDGE = 0.908 // even rows, placed so the panels cut through none of the row edges along their top and bottom
const edges = (down: number) => Array.from({ length: ROWS - 1 }, (_, i) => wave(TOP_EDGE - i * ROW_H - down)).join(' ')
const EDGE_SHADE = edges(0.01), EDGES = edges(0), EDGE_LIPS = edges(-0.008)

// Solar array: one seamless sheet of blue glass, 2 rows of 5 upright panels (l to r along the roof, b to t up it).
// It fills the slope, leaving the same band of bare tiles (22px of the drawing, about one tile) on every side as seen on screen; perspective, the lift and the ridge cap make the numbers uneven.
const ARRAY = { l: 0.078, r: 0.9792, b: -0.0616, t: 0.7993 }
const COLS = 5, PANEL_ROWS = 2, PANEL_W = (ARRAY.r - ARRAY.l) / COLS, PANEL_H = (ARRAY.t - ARRAY.b) / PANEL_ROWS
const ARRAY_SHEET = patch(ARRAY.l, ARRAY.r, ARRAY.b, ARRAY.t)
const LIFT = 15, FRAME = 6 // the glass stands this far above the tiles, in a frame this deep, so there is open air under it
/** The frame's side along the array's edge from one corner to another. */
const side = (...ends: [a: number, b: number][]) => {
  const [p, q] = ends.map(([a, b]) => roofPoint(a, b))
  return `M${xy([p[0], p[1] - LIFT])} L${xy([q[0], q[1] - LIFT])} v${FRAME} L${xy([p[0], p[1] - LIFT + FRAME])} Z`
}
const FRAME_FRONT = side([ARRAY.l, ARRAY.b], [ARRAY.r, ARRAY.b]), FRAME_RIGHT = side([ARRAY.r, ARRAY.b], [ARRAY.r, ARRAY.t])
const PANELS = Array.from({ length: COLS * PANEL_ROWS }, (_, n) => ({ l: ARRAY.l + (n % COLS) * PANEL_W, b: ARRAY.b + Math.floor(n / COLS) * PANEL_H }))
const PANEL_GLASS = PANELS.map(({ l, b }) => patch(l + 0.002, l + PANEL_W - 0.002, b + 0.005, b + PANEL_H - 0.005)).join(' ')
// Each panel holds 5 × 7 cells: hairlines between them, and a small diamond where four cut cell corners meet.
const CELL_LINES = PANELS.flatMap(({ l, b }) => [
  ...[1, 2, 3, 4].map((k) => l + (PANEL_W * k) / 5).map((a) => `M${onRoof(a, b)} L${onRoof(a, b + PANEL_H)}`),
  ...[1, 2, 3, 4, 5, 6].map((k) => b + (PANEL_H * k) / 7).map((y) => `M${onRoof(l, y)} L${onRoof(l + PANEL_W, y)}`),
]).join(' ')
const CELL_DOTS = PANELS.flatMap(({ l, b }) => [1, 2, 3, 4].flatMap((i) => [1, 2, 3, 4, 5, 6].map((k) => {
  const a = l + (PANEL_W * i) / 5, y = b + (PANEL_H * k) / 7
  return `M${onRoof(a - 0.005, y)} L${onRoof(a, y - 0.011)} L${onRoof(a + 0.005, y)} L${onRoof(a, y + 0.011)} Z`
}))).join(' ')

/** The glass in both windows: two panes in the gable, two in the front wall. */
const panes = (fill: string) => ['818.7,496.6 839.2,495.6 839.2,580.2 818.7,581.7', '843.6,495.4 863.7,494.4 863.7,578.5 843.6,579.9',
  '380.6,671.6 422.3,674.5 422.3,770.6 380.6,766.6', '428.5,675 468.7,677.8 468.7,775 428.5,771.1'].map((pts) => <polygon key={pts} points={pts} fill={fill} />)

/** The raised array's shape, for FaultBlink. */
const ARRAY_SHAPE = <><path d={ARRAY_SHEET} transform={`translate(0 ${-LIFT})`} /><path d={FRAME_FRONT} /><path d={FRAME_RIGHT} /></>
export const PART_NAME = { panels: 'Solar Panels', inverter: 'Inverter', battery: 'Battery', grid: 'Grid' }

/** Colour matrix for the dark-mode walls: each colour's brightness, lowered by `drop` and tinted a near-neutral grey. */
const slate = (drop: number, tint: number[]) => tint.map((t) => `${0.17 * t} ${0.572 * t} ${0.058 * t} 0 ${-drop * t}  `).join('') + '0 0 0 1 0'
const SLATE_FRONT = slate(0.11, [0.993, 1, 1.015]), SLATE_SIDE = slate(0.16, [0.99, 1, 1.02]) // the front catches the light, the gable is in shade
export const PANEL_LIGHT = { glass: ['#2a3b72', '#374c8a', '#475f9f'], sheet: '#d3dbea', rim: '#c3cddf', front: '#aeb9cc', side: '#8794ac', cells: '#dbe6ff', shade: '#1a0d0c', sheen: 1 }
export const PANEL_DARK = { glass: ['#242c50', '#303a68', '#3f4b82'], sheet: '#96a1c4', rim: '#8791b2', front: '#3d4252', side: '#2a2e3b', cells: '#c9d4f7', shade: '#050507', sheen: 0.6 }

/** The house: roof with solar panels, gable, door and window. Points are pixels of the 1108×1066 reference render, so parts can be placed straight from it;
 * in dark mode the walls are toned to neutral greys, the roof is dimmed and the panels are a deep blue;
 * the windows are lit at any hour while the home is `powered`, and no energy moves along the wires when it isn't; `broken` wires are red and the devices behind them blink;
 * the walls are taller, and the side wall and roof edges are squared to the same perspective. The viewBox crops the left eave so the house fills the screen.
 * `alone` leaves out the panels, devices, wires and grid pole. */
export function House({ hour, charge, powered, broken, alone, children }: { hour: number; charge: number | null; powered: boolean; broken: Broken; alone?: boolean; children?: ReactNode }) {
  const sky = skyAt(hour)
  const sun = sky.sun?.opacity ?? 0 // 0 at night, fading in and out at sunrise and sunset
  const fromRight = Math.max(0, sunAcross(hour)) * sun // afternoon sun lights the side wall and leaves the front in shade
  const dark = useTheme().resolved === 'dark', panel = dark ? PANEL_DARK : PANEL_LIGHT
  const [lr, lg, lb] = roofLight(hour).map((l) => (dark ? 0.7 * l : l)) // full-strength terracotta would glare beside the grey walls
  const id = useId(), url = (n: string) => `url(#${id}${n})`
  const fade = (n: string, x1: number, y1: number, x2: number, y2: number, stops: [offset: number, color: string, opacity?: number][]) => (
    <linearGradient key={n} id={id + n} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a} />)}
    </linearGradient>
  )
  return (
    <div className="house">
    <svg viewBox="105 330 993 636" aria-hidden>
      <defs>
        {fade('glassBlue', 180, 560, 760, 370, panel.glass.map((c, i) => [i / 2, c]))}
        {fade('sheen', 330, 380, 600, 560, [[0.2, '#e3ebff', 0], [0.45, '#e3ebff', 0.17], [0.55, '#e3ebff', 0.17], [0.8, '#e3ebff', 0]])}
        {fade('front', 21, 729, 674.5, 774.7, [[0, '#e7e9ef'], [1, '#ebf2f9']])}
        {fade('eave', 166.1, 602.9, 164.6, 629.5, [[0, '#b7bac6'], [0.3, '#c9ccd6'], [0.6, '#dadce4'], ...(dark ? [] : [[0.9, '#e9eaef'] as [number, string]]), [1, '#fbfafc', 0]])}
        {fade('side', 767, 573, 811, 873, [[0, '#bfcada'], [1, '#b3bfd0']])}
        {fade('fascia', 166.1, 570.9, 165.4, 582.8, [[0, '#dcdde4'], [0.5, '#f3f2f5']])}
        {fade('rakeL', 713, 530.7, 719.3, 536.1, [[0, '#c2cadb'], [0.6, '#ccd3e1'], [1, '#d5dbe7']])}
        {fade('rakeR', 1008.6, 525.7, 1014.5, 520.5, [[0, '#d9dee9'], [0.6, '#d2d8e5'], [1, '#c2cadb']])}
        {fade('soffit', 969, 516, 991, 497, [[0, '#8e98ad'], [1, '#a3adc1']])}
        {fade('reveal', 0, 660, 0, 895, [[0, '#c0bdc5'], [1, '#d6d3d8']])}
        {fade('glass', 380, 671, 463, 779, [[0, '#d6c6b9'], [1, '#ebd5c2']])}
        {fade('lamp', 420, 672, 428, 775, [[0, '#fffaf0'], [1, '#ffeed6']])}
        {fade('roof', 250, 345, 330, 590, [[0, '#d58a69'], [1, '#df9a7b']])}
        {TILE_STRIPS.map(({ x1, y1, x2, y2 }, j) => fade('tile' + j, x1, y1, x2, y2, TILE_SHADING))}
        <clipPath id={id + 'slope'}><path d={SLOPE} /></clipPath>
        <filter id={id + 'halo'} x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16" /></filter>
        <filter id={id + 'roofLight'} colorInterpolationFilters="sRGB"><feColorMatrix values={`${lr} 0 0 0 0  0 ${lg} 0 0 0  0 0 ${lb} 0 0  0 0 0 1 0`} /></filter>
        <filter id={id + 'slateFront'} colorInterpolationFilters="sRGB"><feColorMatrix values={SLATE_FRONT} /></filter>
        <filter id={id + 'slateSide'} colorInterpolationFilters="sRGB"><feColorMatrix values={SLATE_SIDE} /></filter>
        <filter id={id + 'lift'}><feGaussianBlur stdDeviation="2" /></filter>
        <filter id={id + 'soft'} x="-10%" y="-20%" width="120%" height="140%"><feGaussianBlur stdDeviation="8" /></filter>
      </defs>

      <g style={{ filter: dark ? undefined : `brightness(${1 - 0.22 * sky.night})` }}> {/* pale walls would glare on the night sky */}
        {/* Ground shadow, thrown away from the sun */}
        <g className="house__shadow" opacity={0.4 * sun} filter={url('soft')}>
          {houseShadow(hour).map((f, i) => <polygon key={i} points={f.map((p) => p.map((n) => n.toFixed(1)).join()).join(' ')} />)}
        </g>

        {!alone && <g style={{ filter: dark ? 'brightness(0.8)' : undefined }}><GridPole broken={broken.wires.includes('grid')} /></g>}

        {/* Underside of the back slope: the tiles that run past the white boards, the overhang itself, then the gable wall */}
        <g filter={url('roofLight')}>{at('1056.0,567.9 1073.9,588.5 811.0,575.9 792.6,556.2', '#8f4c35')}</g>
        <g filter={dark ? url('slateSide') : undefined}>
          {at('866.5,362.9 1056.0,579.6 792.6,567.4 598.9,360.1', url('soffit'))}
          {at('640,589 834.4,362.5 1011,563 1011,844.2 640,898.5', url('side'))}

          {/* Side window, high in the gable, centred between the roof edges as seen on screen, in the shaded wall's own tones; then the afternoon sun over both */}
          {at('810.5,478.8 813.6,481.8 813.6,606.4 883.5,601.0 880.4,598.0 810.5,603.4', '#9ba7bb')}
          {at('810.5,478.8 880.4,475.7 880.4,598.0 810.5,603.4', '#cdd6e3')}
          {at('816.5,489.1 874.7,486.3 874.7,586.2 816.5,590.5', '#2b2a2c')}
          {at('874.7,486.3 874.7,586.2 865.9,582.1 865.9,491.4', '#aeb7c8')}
          {at('816.5,489.1 874.7,486.3 865.9,491.4 816.5,493.9', '#8f98aa')}
          {at('818.7,496.6 839.2,495.6 839.2,580.2 818.7,581.7', '#c9bbb0')}
          {at('843.6,495.4 863.7,494.4 863.7,578.5 843.6,579.9', '#c9bbb0')}
          {at('816.5,590.5 874.7,586.2 865.9,582.1 816.5,585.7', '#c3ccd9')}
          <polygon points="640,589 834.4,362.5 1011,563 1011,844.2 640,898.5" fill="#ebf2f9" opacity={0.25 * fromRight} />
        </g>

        <g filter={dark ? url('slateFront') : undefined}>
          {/* Front wall and its eave shadow */}
          {at('80,560.1 640,589 640,898.5 80,838.4', url('front'))}
          {at('80,561.8 640,590.9 640,658.2 80,624.4', url('eave'))}

          {/* Door */}
          {at('189,653.1 192,655.1 192,850.1 189,850.1', '#d3d6de')}
          {at('115.5,646.1 189.5,652.6 189.5,850.1 115.5,842.1', '#f1f0f3')}
          {at('121,656.6 182.5,661.5 182.5,848.5 121,842.6', '#e1e4eb')}
          {at('121,656.6 127,657.2 127,843.2 121,842.6', '#b7b9c4')}
          {at('121,656.6 182.5,661.5 182.5,666.5 127,662.2', '#b3b2bb')}
          {at('121,841.6 182.5,847.5 182.5,849 121,843.1', '#c0bdc5')}
          {at('175,750 181,749 181,767 175,766', '#85878d')}
          {at('162.5,754.9 177.5,754.5 177.5,760.5 162.5,757.9', '#a4a7b0')}

          {/* Window */}
          {at('363.6,783.9 479,795 481,797.1 481,665.2 475.9,661', '#d3d6de')}
          {at('360,653.6 476.9,662.5 476.9,793.9 360,782.9', '#f1f0f3')}
          {at('365.1,665.9 468.7,672.7 468.7,782.6 365.1,772.7', '#2b2a2c')}
          {at('365.1,665.9 377.5,667 377.5,769.7 365.1,772.7', url('reveal'))}
          {at('365.1,665.9 468.7,672.7 468.7,677.3 377.5,671.1', '#b3b2bb')}
          {at('380.6,671.6 422.3,674.5 422.3,770.6 380.6,766.6', url('glass'))}
          {at('428.5,675 468.7,677.8 468.7,775 428.5,771.1', url('glass'))}
          {at('365.1,772.7 377.5,769.7 468.7,778 468.7,782.6', '#e3e1e4')}
          <polygon points="80,560.1 640,589 640,898.5 80,838.4" fill="#39435a" opacity={0.3 * fromRight} />
        </g>

        <g filter={dark ? url('slateSide') : undefined}>
          {/* Roof edge on the gable: the two rake boards, meeting out in front of the middle of the wall */}
          {at('866.5,348.5 1056.0,566.0 1056.0,579.6 866.5,362.9', url('rakeR'))}
          {at('656.2,594.8 866.5,348.5 866.5,362.9 656.2,609.9', url('rakeL'))}
          {/* Front fascia */}
          {at('16.4,561.2 656.2,594.8 656.2,609.9 16.4,574.6', url('fascia'))}
        </g>
        {dark && panes('#4c4d50')} {/* the toning would swallow unlit glass */}
        {!alone && <HouseDevices charge={charge} powered={powered} broken={broken.wires} />}

        {/* The roof is drawn in its midday terracotta; the filter turns that to the hour's light */}
        <g filter={url('roofLight')}>
          {/* Roof slope, with its darker front edge and the back slope seen edge-on */}
          {at('866.5,343.7 1073.9,582.1 1073.9,588.5 866.5,350.4', '#da9272')}
          {at('-6.5,576.9 633.9,612.8 637,613 637,619.3 633.9,622.9 -6.5,585.9', '#a55c41')}
          {at('-6.5,579.6 633.9,615.8 866.5,343.7 233.1,339.3', url('roof'))}
          {/* Wavy clay-style tiles: light and shade across each tile, then each row's edge with its soft shadow below and lit lip above */}
          <path d={SLOPE} fill={url('roof')} />
          <g clipPath={url('slope')}>
            {TILE_STRIPS.map(({ d }, j) => <path key={j} d={d} fill={url('tile' + j)} />)}
            <g strokeOpacity="0.35">{line(EDGE_SHADE, '#6e2c18', 3.2)}</g>
            {line(EDGES, '#9a4e34', 1.6)}
            <g strokeOpacity="0.55">{line(EDGE_LIPS, '#fcd9c6', 1)}</g>
          </g>
          {/* Ridge cap */}
          <g strokeLinecap="round">
            {line('M233.1 341.3 L866.5 345.7', '#a55c41', 10)}
            {line('M233.1 339.8 L866.5 344.2', '#ecb097', 4)}
          </g>
        </g>
        {!alone && <>
        <PanelWire broken={broken.wires.includes('panels')} />
        {/* Solar array, raised off the tiles: its soft shadow, the frame's two visible sides, then the frame under the glass panels, their cells and one wide sheen */}
        <path d={ARRAY_SHEET} fill={panel.shade} opacity="0.3" transform="translate(0 1)" filter={url('lift')} />
        <path d={FRAME_FRONT} fill={panel.front} />
        <path d={FRAME_RIGHT} fill={panel.side} />
        <g transform={`translate(0 ${-LIFT})`}>
          <path d={ARRAY_SHEET} fill={panel.sheet} />
          <path d={PANEL_GLASS} fill={url('glassBlue')} />
          <g strokeOpacity="0.2">{line(CELL_LINES, panel.cells, 0.8)}</g>
          <path d={CELL_DOTS} fill={panel.cells} fillOpacity="0.38" />
          <path d={ARRAY_SHEET} fill={url('sheen')} opacity={(0.35 + 0.65 * sun) * panel.sheen} />
          <path d={ARRAY_SHEET} fill="none" stroke={panel.rim} strokeWidth="1.8" />
        </g>
        </>}
      </g>

      {/* Lit windows: for each, a halo on the wall, peach light on the frame, then the bright panes */}
      {powered && <g>
        <polygon points="365.1,665.9 468.7,672.7 468.7,782.6 365.1,772.7" fill="#ffc9a0" opacity="0.6" filter={url('halo')} />
        {at('365.1,665.9 377.5,667 377.5,769.7 365.1,772.7', '#a88f95')}
        {at('365.1,772.7 377.5,769.7 468.7,778 468.7,782.6', '#f0c8a8')}
        <polygon points="816.5,489.1 874.7,486.3 874.7,586.2 816.5,590.5" fill="#ffc9a0" opacity="0.6" filter={url('halo')} />
        {at('874.7,486.3 874.7,586.2 865.9,582.1 865.9,491.4', '#a88f95')}
        {at('816.5,590.5 874.7,586.2 865.9,582.1 816.5,585.7', '#f0c8a8')}
        <g stroke="#e8b08a" strokeWidth="2.5">
          {panes(url('lamp'))}
        </g>
      </g>}
    </svg>
    {powered && !alone && <EnergyFlow sunUp={sun > 0} broken={broken.wires} />}
    {!!broken.parts.length && <>
      <FaultBlink parts={broken.parts} shapes={{ ...DEVICE_SHAPES, panels: ARRAY_SHAPE }} />
      <p className="visually-hidden">Not Working: {broken.parts.map((p) => PART_NAME[p]).join(', ')}</p>
    </>}
    {children}
    </div>
  )
}
