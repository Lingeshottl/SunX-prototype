import { SUNRISE, SUNSET } from './daylight'

export type Pt = [x: number, y: number]
/** The house drawing's own perspective, on the ground: u runs left along the front wall, v back along the side wall (0 to 1 each). A height lifts the point above the ground. */
export const ground = (u: number, v: number, height = 0): Pt => {
  const w = 1 + 0.1123 * u + 0.1003 * v
  return [(640 - 551 * u + 472.4 * v) / w, (898.5 + 34 * u + 30.4 * v - height) / w]
}
const EAVE = 329, RIDGE = 553 // heights above the ground, in drawing pixels at the near corner
const FACES: [u: number, v: number, height: number][][] = [
  ...[0, 1].map((u): [number, number, number][] => [[u, 0, 0], [u, 0, EAVE], [u, 0.5, RIDGE], [u, 1, EAVE], [u, 1, 0]]), // gables
  ...[0, 1].map((v): [number, number, number][] => [[0, v, 0], [1, v, 0], [1, v, EAVE], [0, v, EAVE]]), // front and back walls
  ...[-0.094, 1.094].map((v): [number, number, number][] => [[-0.052, v, EAVE - 42], [1.094, v, EAVE - 42], [1.094, 0.5, RIDGE], [-0.052, 0.5, RIDGE]]), // roof slopes, out past the walls all round
]

/** Where the sun stands across the sky, as HomeSky draws it: -1 rising on the left, 0 at the top, 1 setting on the right. */
export const sunAcross = (hour: number) => (hour - (SUNRISE + SUNSET) / 2) / ((SUNSET - SUNRISE) / 2)

/** The house's shadow on the ground: each face's own shadow, which together cover the whole. It falls away from the sun, longest when the sun is low. */
export function houseShadow(hour: number): Pt[][] {
  const t = Math.min(1, Math.max(-1, sunAcross(hour)))
  const right = (-1.2 * t) / (Math.sqrt(1 - t * t) + 0.5) // shadow length to the right per unit of height; negative is left
  const near = 0.45 // toward the viewer, since the sun is in the sky behind the house
  const du = -right / 1081 - near * 0.000925, dv = (right * 1.122) / 1081 - near * 0.001437
  return FACES.map((f) => f.map(([u, v, h]) => ground(u + du * h, v + dv * h)))
}

type Light = [r: number, g: number, b: number]
// Light on the roof tiles by hour, multiplied over their midday terracotta. The hours follow the sky's own keys in daylight.ts.
const NIGHT: Light = [0.66, 0.7, 0.84] // moonlight; the whole house is dimmed on top of this
const LIGHT: [hour: number, light: Light][] = [
  [0, NIGHT], [4.5, NIGHT], [6, [0.96, 0.8, 0.8]], [8, [1, 0.95, 0.9]], [10, [1, 1, 1]], [15, [1, 1, 1]],
  [17, [1.04, 0.89, 0.74]], [18.5, [0.94, 0.68, 0.66]], [20, NIGHT], [24, NIGHT],
]

/** Red, green and blue strength of the light on the roof: neutral around midday, golden before sunset, pink at dawn and dusk, blue at night. */
export function roofLight(hour: number): Light {
  const h = ((hour % 24) + 24) % 24
  const i = LIGHT.findIndex(([k]) => k > h)
  const [h0, a] = LIGHT[i - 1], [h1, b] = LIGHT[i]
  return a.map((v, c) => v + ((b[c] - v) * (h - h0)) / (h1 - h0)) as Light
}
