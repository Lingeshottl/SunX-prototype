import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { LumiMascot } from './LumiMascot'
import { draw } from './LumiComet'
import './lumi-flight.css'

// In ms from the tap.
const BURST = 400 // the beam has opened up behind the star
const SWELL = 900 // it starts to widen
const FULL = 1800 // the star has left at the bottom right, and the beam fills the screen
const END = 2350 // the beam has faded away, leaving the page
/** How far along the path the star is, 0 to 1. One curve for the whole flight: fast in, easing through the centre to about two thirds of its average
 *  speed, then faster again. Stages with their own speeds made it look as if it stopped. */
const travel = (p: number) => 0.3 * p + 0.45 * (1 - (1 - p) ** 4) + 0.25 * p ** 4

// The path, as fractions of the screen: one arc that drops steeply from the top left and levels out towards the bottom right,
// always bending the same way. Halfway along it is the centre of the screen.
const FROM = [-0.1, -0.25], TO = [1.45, 0.95]
const BEND = FROM.map((a, i) => 1 - (a + TO[i]) / 2) // the curve's control point that puts its middle at 0.5, 0.5
const N = 57 // points drawn along it; odd, so one is the exact middle

// The beam bends with the path. Each pixel's place along (S) and beside (v) it is a weighted average over the whole path,
// which stays smooth on the inside of the bends, where a plain nearest point would leave a seam.
// grow: how wide the beam is; fill: 1 when it covers everything.
const MAIN = `uniform vec2 pts[${N}]; uniform float len[${N}]; uniform float head; uniform float unit; uniform float grow; uniform float fill;
void main() {
  vec2 p = gl_FragCoord.xy; float W = 0., S = 0., v = 0.;
  for (int i = 0; i < ${N - 1}; i++) {
    float l = len[i + 1] - len[i]; vec2 dir = (pts[i + 1] - pts[i]) / l, off = p - (pts[i] + pts[i + 1]) * .5;
    float k = l * exp(-30. * dot(off, off) / (unit * unit));
    W += k; S += k * (len[i] + l * .5 + dot(off, dir)); v += k * (dir.x * off.y - dir.y * off.x);
  }
  W = max(W, 1e-30); S /= W * unit; v /= W * unit;
  float u = head / unit - S, s = S - t * 2.4; // the light races towards the star, like a laser
  float x = v / (.05 + .55 * pow(max(u, .02), .8)) + (fbm(vec2(s * 2., 3.)) - .5) * .35;
  float mask = smoothstep(1., .5, abs(x) / grow) * smoothstep(-.02, .06, u);
  float n = fbm(vec2(x * 1.7 + 5., s * 1.1)), fine = fbm(vec2(x * 6., s * 1.7));
  float core = exp(-x * x * 16.) * (1. - .8 * smoothstep(1.2, 5., grow)); // the white heart cools as the beam fills the screen, so it ends gold, not white
  float i = .3 + pow(1. - abs(2. * n - 1.), 3.5) * .8 + fine * fine * .9 + core;
  float tint = mix(noise(vec2(x * 1.3 + 31., s * 1.3 + x * .8)), n, .35);
  vec3 c = palette(clamp(min(x * x, 1.) * .3 + (tint - .5) * 1.4 + .1, 0., 1.));
  c = mix(c, light > .5 ? vec3(1., .93, .62) : vec3(1., .99, .94), clamp(core * 1.1, 0., 1.));
  c *= mix(1., min(.55 + .45 * i, 1.08), light > .5 ? .3 : 1.);
  float a = max(clamp(mask * i, 0., 1.), fill);
  gl_FragColor = vec4(min(soften(c), 1.) * a, a);
}`

/** The path in pixels from the top left, with the distance travelled at each point. */
function route(w: number, h: number) {
  const pts = Array.from({ length: N }, (_, k) => {
    const f = k / (N - 1)
    return [w, h].map((size, i) => size * ((1 - f) ** 2 * FROM[i] + 2 * f * (1 - f) * BEND[i] + f * f * TO[i]))
  })
  const len = [0]
  for (let i = 1; i < N; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  return { pts, len }
}

let tapped = 0
/** Call when LumiAI is opened from the navigation; the screen that opens next plays the flight. */
export const startFlight = () => { tapped = Date.now() }
/** True when this screen was just opened from the navigation (never with reduced motion). */
export function useFlight() {
  const reduce = useReducedMotion()
  return useState(() => !reduce && Date.now() - tapped < 1000)[0]
}

const ease = (p: number) => 1 - (1 - p) ** 3 // fast, then settling
const part = (ms: number, from: number, to: number) => Math.max(0, Math.min(1, (ms - from) / (to - from)))

/** LumiAI's opening: a beam of light blasts in behind the star, eases through the centre, then drives down to the bottom right
 *  while it widens to fill the screen. The page is put in place behind it (onReveal) and shows as the beam fades. */
export function LumiFlight({ onReveal }: { onReveal: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const star = useRef<HTMLDivElement>(null)
  const reveal = useRef(onReveal)
  reveal.current = onReveal
  const [over, setOver] = useState(false)
  useEffect(() => {
    if (over) return
    const el = box.current!, w = el.offsetWidth, h = el.offsetHeight
    const size = Math.min(150, Math.min(w, h) * 0.3)
    const { pts, len } = route(w, h)
    const total = len[N - 1]
    star.current!.style.setProperty('--size', `${size}px`)
    const scale = Math.min(1, Math.sqrt(6e5 / (w * h))) // soft light needs no more pixels than this, and big screens stay smooth
    let start = 0, head = 0, grow = 0, fill = 0, raf = 0, shown = false
    const move = (now: number) => {
      start ||= now
      const ms = now - start
      const burst = ease(part(ms, 0, BURST))
      head = total * travel(part(ms, 0, FULL))
      grow = 0.15 + 0.85 * burst + 6 * part(ms, SWELL, FULL) ** 2
      fill = part(ms, FULL - 200, FULL)
      const i = Math.min(N - 2, Math.max(0, len.findIndex((l) => l >= head) - 1)), f = (head - len[i]) / (len[i + 1] - len[i])
      star.current!.style.transform = `translate(${pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f}px, ${pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f}px)`
      el.style.opacity = `${1 - part(ms, FULL + 50, END)}`
      if (ms >= FULL && !shown) { shown = true; reveal.current() }
      if (ms < END) raf = requestAnimationFrame(move)
      else setOver(true)
    }
    raf = requestAnimationFrame(move) // before draw(), so each frame moves the star first and the beam never lags it
    let ready = false
    const stop = draw(el, { main: MAIN, scale, each: (gl, prog) => {
      const at = (n: string) => gl.getUniformLocation(prog, n)
      if (!ready) { // the path doesn't change during the flight
        gl.uniform2fv(at('pts'), pts.flatMap(([x, y]) => [x * scale, (h - y) * scale]))
        gl.uniform1fv(at('len'), len.map((l) => l * scale))
        gl.uniform1f(at('unit'), size * 4.2 * scale)
        ready = true
      }
      gl.uniform1f(at('head'), head * scale)
      gl.uniform1f(at('grow'), grow)
      gl.uniform1f(at('fill'), fill)
    } })
    return () => { cancelAnimationFrame(raf); stop?.() }
  }, [over])
  return over ? null : <div ref={box} className="lumi-flight" aria-hidden="true"><div ref={star} className="lumi-flight__star"><LumiMascot /></div></div>
}
