import { useEffect, useRef, useState } from 'react'
import { EyeIcon, SunriseIcon, SunsetIcon, Sun2Icon, ThermometerIcon, WaterdropIcon, WindIcon, UmbrellaIcon } from '@solar-icons/react/linear'
import type { IconType } from '../../components/Button'
// Weekly forecast hidden for now; uncomment the lines marked "weekly forecast" to bring the Today / This Week tabs back.
// import { LineTabs } from '../../components/Controls' // weekly forecast
import { BottomSheet } from '../../components/Overlay'
import { SUNRISE, SUNSET } from '../../lib/daylight'
import { haptic } from '../../lib/haptics'
import { CONDITION_LABEL, demoForecast, /* demoWeek, */ range, type Condition, type HourForecast } from '../../lib/weather'

const hourLabel = (d: Date) => `${d.getHours() % 12 || 12} ${d.getHours() < 12 ? 'AM' : 'PM'}` // "3 PM", as elsewhere in the app
const clock = (h: number) => `${Math.floor(h) % 12 || 12}:${String(Math.round((h % 1) * 60)).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
const night = (d: Date) => d.getHours() < SUNRISE || d.getHours() >= Math.floor(SUNSET)
// const DAY = new Intl.DateTimeFormat('en-IN', { weekday: 'short' }) // weekly forecast
const uvLevel = (uv: number) => uv <= 2 ? 'Low' : uv <= 5 ? 'Moderate' : uv <= 7 ? 'High' : 'Very High'

// Colour weather glyphs in the flat style of weather apps (our own drawings, not weather.com's artwork).
const CLOUD = 'M9 27h14a6 6 0 0 0 .5-11.98A8 8 0 0 0 8 17.1 5 5 0 0 0 9 27z'
const Sun = ({ x = 16, y = 16, r = 6 }) => (
  <g>
    <g stroke="#F6B51E" strokeWidth="2" strokeLinecap="round">
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
        const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180)
        return <line key={a} x1={x + c * (r + 3)} y1={y + s * (r + 3)} x2={x + c * (r + 5.5)} y2={y + s * (r + 5.5)} />
      })}
    </g>
    <circle cx={x} cy={y} r={r} fill="#FFC83D" />
  </g>
)
const Moon = ({ x = 16, y = 16 }) => <path transform={`translate(${x - 16} ${y - 16})`} d="M20 6.5a9.5 9.5 0 1 0 5.5 16.2A10 10 0 0 1 20 6.5z" fill="#F2D36B" />

export function WeatherIcon({ condition, at, size = 32 }: { condition: Condition; at: Date; size?: number }) {
  const dark = night(at)
  return (
    <svg className="weather-icon" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      {condition === 'clear' && (dark ? <Moon /> : <Sun />)}
      {condition === 'partly' && (dark ? <Moon x={19} y={12} /> : <Sun x={20} y={11} r={5} />)}
      {condition === 'cloudy' && <path d={CLOUD} transform="translate(9 -6) scale(0.6)" fill="var(--weather-cloud-back)" />}
      {condition !== 'clear' && <path d={CLOUD} transform={condition === 'cloudy' ? undefined : 'translate(-2 1) scale(0.94)'} fill="var(--weather-cloud)" />}
      {condition === 'rain' && (
        <g stroke="#3D8BFD" strokeWidth="2" strokeLinecap="round">
          <line x1="11" y1="29" x2="10" y2="31" /><line x1="16" y1="29" x2="15" y2="31" /><line x1="21" y1="29" x2="20" y2="31" />
        </g>
      )}
    </svg>
  )
}

/** Weather button on the sky: the current condition and temperature. Opens the forecast sheet. */
export function WeatherPill({ now, onClick }: { now: HourForecast; onClick: () => void }) {
  return (
    <button type="button" className="home-weather t-14-semibold" aria-haspopup="dialog"
      aria-label={`${CONDITION_LABEL[now.condition]}, ${now.temp} degrees. Show Forecast`} onClick={() => { haptic('tap'); onClick() }}>
      <WeatherIcon condition={now.condition} at={now.at} size={20} />{now.temp}°C
    </button>
  )
}

type Tab = 'today' | 'week'

/** Forecast sheet: Today (the next 24 hours and conditions now) and This Week (seven days). */
export function WeatherSheet({ open, onClose, list }: { open: boolean; onClose: () => void; list: HourForecast[] }) {
  const [tab, setTab] = useState<Tab>('today')
  // The sheet opens short; the first scroll grows the sheet itself to full height, then the content scrolls.
  const [expanded, setExpanded] = useState(false)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = body.current?.parentElement // .sheet__content, the scroller
    if (!open || !el) return
    const onScroll = () => { if (el.scrollTop > 0) setExpanded(true) }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [open])
  const now = list[0]
  const today = range(list)
  // const week = demoWeek(now.at, today) // weekly forecast
  const tiles: [IconType, string, string, string][] = [
    [ThermometerIcon, 'Feels Like', `${now.feels}°`, now.feels > now.temp ? 'Warmer than actual' : now.feels < now.temp ? 'Cooler than actual' : 'Same as actual'],
    [WaterdropIcon, 'Humidity', `${now.humidity}%`, now.humidity >= 70 ? 'High' : now.humidity >= 40 ? 'Comfortable' : 'Dry'],
    [WindIcon, 'Wind', `${now.windKmh} km/h`, now.windKmh >= 30 ? 'Strong' : now.windKmh >= 12 ? 'Moderate' : 'Light'],
    [UmbrellaIcon, 'Chance of Rain', `${now.rainPct}%`, 'This hour'],
    [Sun2Icon, 'UV Index', String(now.uv), uvLevel(now.uv)],
    [EyeIcon, 'Visibility', `${now.visibilityKm} km`, now.visibilityKm >= 8 ? 'Clear' : 'Reduced'],
  ]
  return (
    <BottomSheet open={open} onClose={() => { onClose(); setTab('today'); setExpanded(false) }} title="Weather"
      className={`weather-sheet${expanded ? ' weather-sheet--full' : ''}`}>
      <div className="weather" ref={body}>
        <div className="weather__now">
          <p className="t-17-regular weather__cond">{CONDITION_LABEL[now.condition]}<WeatherIcon condition={now.condition} at={now.at} size={28} /></p>
          <div className="weather__stats">
            <span className="weather__big">{now.temp}°C</span>
            <span><span className="t-14-regular text-secondary">High</span><span className="t-23-semibold">{today.high}°</span></span>
            <span><span className="t-14-regular text-secondary">Low</span><span className="t-23-semibold">{today.low}°</span></span>
          </div>
        </div>
        {/* weekly forecast
        <LineTabs label="Forecast" value={tab} onChange={setTab} options={[{ value: 'today', label: 'Today' }, { value: 'week', label: 'This Week' }]} />
        */}
        <div className="weather__panels">
        <div className="weather__panel" inert={tab !== 'today'}>
          <ul className="weather__hours" aria-label="Hourly Forecast">
            {/* shortcut: the hour before Now comes from the demo generator; take it from the weather service with the rest once there is one. */}
            {[demoForecast(new Date(now.at.getTime() - 3600e3))[0], ...list].map((x, i) => (
              <li key={x.at.getTime()} className="weather__hour" aria-current={i === 1 ? 'time' : undefined}>
                <span className="t-14-medium">{i === 1 ? 'Now' : hourLabel(x.at)}</span>
                <span className="t-17-semibold">{x.temp}°</span>
                <WeatherIcon condition={x.condition} at={x.at} />
                <span className="t-14-regular weather__rain">{x.rainPct ? <><WaterdropIcon />{x.rainPct}%</> : ' '}</span>
              </li>
            ))}
          </ul>
          <div className="weather__cards">
          <dl className="weather__tiles">
            {tiles.map(([I, label, value, note]) => (
              <div key={label} className="weather__tile">
                <dt className="t-14-regular text-secondary">{label}<I /></dt>
                <dd className="t-23-semibold">{value}</dd>
                <dd className="t-14-regular text-secondary">{note}</dd>
              </div>
            ))}
          </dl>
          <div className="weather__sun">
            <span><SunriseIcon /><span className="t-14-regular text-secondary">Sunrise</span><span className="t-17-semibold">{clock(SUNRISE)}</span></span>
            <span><SunsetIcon /><span className="t-14-regular text-secondary">Sunset</span><span className="t-17-semibold">{clock(SUNSET)}</span></span>
          </div>
          </div>
        </div>
        {/* weekly forecast
        <div className="weather__panel" inert={tab !== 'week'}>
          <ul className="weather__week" aria-label="This Week">
            {week.map((d, i) => (
              <li key={d.at.getTime()} className="weather__day">
                <span className="t-19-semibold">{i === 0 ? 'Today' : DAY.format(d.at)}</span>
                <WeatherIcon condition={d.condition} at={new Date(d.at.getTime() + 12 * 3600e3)} />
                <span className="t-14-regular weather__rain">{d.rainPct ? <><WaterdropIcon />{d.rainPct}%</> : ''}</span>
                <span className="t-17-semibold">{d.high}°</span>
                <span className="t-17-regular text-secondary">{d.low}°</span>
              </li>
            ))}
          </ul>
        </div>
        */}
        </div>
      </div>
    </BottomSheet>
  )
}
