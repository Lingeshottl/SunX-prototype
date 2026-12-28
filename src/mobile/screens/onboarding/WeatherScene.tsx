import { ShaderFill } from '@figma/expressive-components'
import { useClouds } from '../home/HomeSky'
import rooftop from '../../../assets/rooftop-solar.png'
import logo from '../../../assets/luminous-logo.png'
import './weather-scene.css'

/** Sign-in "Weather Scene" (Figma 412x644): Home's midday sky with a still sun (whatever the time), rooftop render, logo, fade into the page. */
export function WeatherScene() {
  const sky = useClouds(12, 0.4) // stays bright behind the blue logo
  return <>
    <div className="weather-scene" aria-hidden>
      <ShaderFill shader={sky} className="weather-scene__sky" />
      <img className="weather-scene__roof" src={rooftop} alt="" />
    </div>
    <div className="weather-scene__sun" aria-hidden><span className="sun-glow" /></div>
    <img className="weather-scene__logo" src={logo} alt="" /> {/* outside the scene, so its fade and crop never touch the logo */}
  </>
}
