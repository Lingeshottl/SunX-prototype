import { ShaderFill, type Shader } from '@figma/expressive-components'
import { setup, render, manifest } from '../../lib/custom-effects/CodeComponentId_d56ec91cd4391861fc67e6ba0236e8768d38a728_8340'
import rooftop from '../../assets/rooftop-solar.png'
import logo from '../../assets/luminous-logo.png'
import sunHalo from '../../assets/sun-halo.svg'
import glowOuter from '../../assets/sun-glow-outer.svg'
import glowInner from '../../assets/sun-glow-inner.svg'
import './weather-scene.css'

// Figma "Clouds" shader params, verbatim (node 1904:21638). Module-scope so ShaderFill keeps one WebGPU setup.
const clouds: Shader = {
  setup, render, manifest,
  params: {
    warpScale: 6,
    globalTransform: { x: 50, y: 8.331326484680176, radius: 86.23773193359375, angle: 133.1039581298828 },
    coverage: 0,
    warpAmount: 17,
    globalDetail: 28,
    cloudColor: { r: 1, g: 1, b: 1, a: 1 },
    stretch: 47,
    shadingVariation: 39,
    density: 0,
    cloudShadowColor: { r: 1, g: 1, b: 1, a: 1 },
    brightness: 25,
    skyColor: {
      stops: [
        { position: 0, color: { r: 0.5955784320831299, g: 0.7741070985794067, b: 0.9781394004821777, a: 1 } },
        { position: 1, color: { r: 0.9529411792755127, g: 0.9647058844566345, b: 0.9882352948188782, a: 1 } },
      ],
    },
    evolution: 54,
  },
}

/** Sign-in "Weather Scene" (Figma 412x644): shader sky, sun, rooftop render, logo, fade into the page. */
export function WeatherScene() {
  return (
    <div className="weather-scene" aria-hidden>
      <ShaderFill shader={clouds} className="weather-scene__sky" />
      <div className="weather-scene__space">
        <div className="weather-scene__tint" />
        <img className="weather-scene__roof" src={rooftop} alt="" />
        <div className="weather-scene__sun">
          <img className="weather-scene__halo" src={sunHalo} alt="" />
          <img className="weather-scene__glow-outer" src={glowOuter} alt="" />
          <img className="weather-scene__glow-inner" src={glowInner} alt="" />
        </div>
      </div>
      <img className="weather-scene__logo" src={logo} alt="" />
      <div className="weather-scene__fade" />
    </div>
  )
}
