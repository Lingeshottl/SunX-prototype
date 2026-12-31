import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { LumiMascot } from './LumiMascot'
import './lumi-comet.css'

// Light theme only: how far the trail's colours are softened towards cream (0 = full colour, 1 = cream), and how solid the trail is.
const LIGHT_SOFT = 0.45, LIGHT_ALPHA = 0.7

const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }'
// trail(u, v): the light at u behind the star and v to its side. Noise stretched along it and scrolling away from the star makes the ribbons.
const TRAIL = `precision highp float;
uniform vec2 res; uniform float t; uniform float light;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 19.) * .15; }
vec3 palette(float k) { // mostly yellow; then through pink into violet and blue, because yellow straight to blue turns grey
  vec3 c = mix(vec3(1., .72, .08), vec3(1., .69, .03), smoothstep(0., .4, k));
  c = mix(c, vec3(.95, .34, .62), smoothstep(.42, .72, k));
  c = mix(c, vec3(.5, .22, 1.), smoothstep(.6, .85, k));
  return mix(c, vec3(.08, .45, 1.), smoothstep(.8, 1., k));
}
vec3 soften(vec3 c) { return light > .5 ? mix(c, vec3(1., .97, .89), ${LIGHT_SOFT}) : c; }
vec4 trail(float u, float v, float edge) {
  float s = u - t * 1.25; // flow speed measured from the reference: about 11 star radii a second
  float w = .04 + .5 * pow(max(u, 0.), .85);
  float x = v / w + (fbm(vec2(s * 3., 3.)) - .5) * .9 * smoothstep(0., .4, u);
  float n = fbm(vec2(x * 1.7 + 5., s * 1.6));
  float fine = fbm(vec2(x * 6., s * 2.2));
  float ribbon = pow(1. - abs(2. * n - 1.), 3.5);
  float body = smoothstep(1., .15, abs(x)) * smoothstep(-.01, .05, u) * smoothstep(.7 + .3 * n, .1, u);
  float i = body * (ribbon * 1.1 + fine * fine * 1.1);
  float core = exp(-max(u, 0.) * 11.) * smoothstep(1., 0., abs(x)) * smoothstep(-.02, .03, u);
  float tint = mix(noise(vec2(x * 1.3 + 31., s * 1.6 + x * .8)), n, .35); // drifts away from the star with the ribbons
  vec3 col = palette(clamp(u * .55 + x * x * .4 + (tint - .5) * 1.4 + .1, 0., 1.));
  float a = clamp(i * 1.15 + core, 0., 1.) * edge;
  // The trail leaves the star white and takes its colour further out. On a light page white would look like a gap, so it starts pale yellow.
  vec3 c = mix(col, light > .5 ? vec3(1., .86, .42) : vec3(1.), smoothstep(.34, .06, u));
  // Dark: light added on top of the page, going white where it is strongest. Light: plain colour, since white light can't show on white.
  vec3 glow = (c * a * 1.25 + vec3(1., .92, .65) * pow(a, 3.) * .45);
  return light > .5 ? vec4(soften(c), 1.) * a * ${LIGHT_ALPHA} : vec4(min(glow, 1.), a * .6);
}
`
// Straight, to the top right. Fades before the canvas ends so no edge ever shows.
const STRAIGHT = `uniform float power;
void main() {
  vec2 e = gl_FragCoord.xy / res, q = e - .2; // the star's centre, see lumi-comet.css
  vec2 fade = smoothstep(0., .12, e) * smoothstep(1., .85, e);
  q /= min(1., .2 + .8 * power); // a weaker trail is smaller; 1 already fills the canvas
  gl_FragColor = trail((q.x + q.y) * .7071, (q.y - q.x) * .7071, fade.x * fade.y);
}`

/** Puts a canvas in `host` running a shader built on trail(). `each` runs before every frame, to set the shader's own values. */
export function draw(host: HTMLElement, { main = STRAIGHT, scale = Math.min(devicePixelRatio, 2), still = false, each }: { main?: string; scale?: number; still?: boolean; each?: (gl: WebGLRenderingContext, prog: WebGLProgram, ms: number) => void }) {
  const canvas = document.createElement('canvas') // made here, not in JSX: a canvas can't get a new context after its old one is released
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false })
  if (!gl) return // no WebGL: just the star
  host.append(canvas)
  canvas.width = Math.round(host.offsetWidth * scale)
  canvas.height = Math.round(host.offsetHeight * scale)
  gl.viewport(0, 0, canvas.width, canvas.height)
  const prog = gl.createProgram()!
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, TRAIL + main]] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (import.meta.env.DEV && !gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
    gl.attachShader(prog, s)
  }
  gl.bindAttribLocation(prog, 0, 'p')
  gl.linkProgram(prog)
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.uniform2f(gl.getUniformLocation(prog, 'res'), canvas.width, canvas.height)
  const t = gl.getUniformLocation(prog, 't'), light = gl.getUniformLocation(prog, 'light')
  let raf = 0
  const frame = (ms: number) => {
    gl.uniform1f(t, still ? 4 : (ms / 1000) % 600) // wraps every 10 minutes: large times lose precision and make the noise blocky
    gl.uniform1f(light, host.closest('[data-theme]')?.getAttribute('data-theme') === 'dark' ? 0 : 1)
    each?.(gl, prog, ms)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => { cancelAnimationFrame(raf); gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove() }
}

/** The LumiAI star as a comet: it spins while a trail of coloured light streams off it to the top right.
 * `power` is how strong the trail is: 1 is normal, less is smaller and slower, more is faster. A change eases in.
 * Sized by the star (--lumi-s). For moments when Lumi is the focus or working; elsewhere use the plain LumiMascot. */
export function LumiComet({ power = 1 }: { power?: number }) {
  const tail = useRef<HTMLSpanElement>(null)
  const still = !!useReducedMotion()
  const target = useRef(power)
  target.current = power
  useEffect(() => {
    let now = target.current, flow = 0, last = 0
    return draw(tail.current!, { still, each: (gl, prog, ms) => {
      const dt = last ? Math.min((ms - last) / 1000, 0.1) : 0
      last = ms
      now = still ? target.current : now + (target.current - now) * (1 - Math.exp(-dt * 4)) // most of the way in half a second
      flow = still ? 4 : (flow + dt * now) % 600 // added up frame by frame, so a new speed never makes the ribbons jump
      gl.uniform1f(gl.getUniformLocation(prog, 't'), flow)
      gl.uniform1f(gl.getUniformLocation(prog, 'power'), now)
    } })
  }, [still])
  return <span className="lumi-comet" aria-hidden="true"><span ref={tail} className="lumi-comet__tail" /><LumiMascot /></span>
}
