import { useSyncExternalStore } from 'react'

// Home weather: a 24-hour forecast for the temperature pill and its forecast sheet.
export type Condition = 'clear' | 'partly' | 'cloudy' | 'rain'
export const CONDITION_LABEL: Record<Condition, string> = { clear: 'Clear', partly: 'Partly Cloudy', cloudy: 'Cloudy', rain: 'Rain' }

export type HourForecast = {
  at: Date; condition: Condition; temp: number; feels: number; rainPct: number
  humidity: number; windKmh: number; uv: number; cloudPct: number; visibilityKm: number
}

const CLOUD_PCT: Record<Condition, number> = { clear: 5, partly: 35, cloudy: 80, rain: 95 }

// shortcut: a fixed demo day (warm, an afternoon shower) built from the clock; fetch from a weather service by the plant's location once there is a backend.
function demoCondition(h: number): Condition {
  if (h >= 15 && h < 17) return 'rain'
  if (h >= 13 && h < 15 || h === 17) return 'cloudy'
  if (h >= 11 && h < 13 || h >= 18 && h < 20) return 'partly'
  return 'clear'
}

/** The next 24 hours from the start of this hour. `now` overrides the first hour's condition (dev tools). */
export function demoForecast(now: Date, nowCondition?: Condition): HourForecast[] {
  const start = new Date(now); start.setMinutes(0, 0, 0)
  return Array.from({ length: 24 }, (_, i) => {
    const at = new Date(start.getTime() + i * 3_600_000)
    const h = at.getHours()
    const condition = i === 0 && nowCondition ? nowCondition : demoCondition(h)
    const wet = condition === 'rain'
    const temp = Math.round(29 + 5 * Math.sin(((h - 9) / 24) * 2 * Math.PI) - (wet ? 3 : 0)) // 24° before dawn, 34° mid-afternoon
    const humidity = wet ? 88 : Math.round(62 - 4 * Math.sin(((h - 9) / 24) * 2 * Math.PI))
    const sunUp = h >= 6 && h < 19
    return {
      at, condition, temp, humidity,
      feels: temp + (humidity > 70 ? 3 : 2),
      rainPct: wet ? 80 : condition === 'cloudy' ? 30 : condition === 'partly' ? 10 : 0,
      windKmh: wet ? 18 : 8 + (h % 5),
      uv: sunUp && !wet ? Math.max(0, Math.round(10 * Math.sin(((h - 6) / 13) * Math.PI) * (condition === 'cloudy' ? 0.5 : 1))) : 0,
      cloudPct: CLOUD_PCT[condition],
      visibilityKm: wet ? 4 : condition === 'cloudy' ? 8 : 10,
    }
  })
}

export type DayForecast = { at: Date; condition: Condition; high: number; low: number; rainPct: number }

// shortcut: a fixed demo week (a wet spell mid-week); comes from the same weather service as the hours once there is a backend.
const WEEK: [Condition, number, number, number][] = [['partly', 34, 24, 10], ['rain', 31, 23, 70], ['rain', 30, 23, 60], ['cloudy', 32, 24, 30], ['clear', 34, 25, 0], ['partly', 35, 25, 10], ['clear', 35, 26, 0]]

/** Today and the next six days. Today's high and low come from the hourly forecast so the two tabs agree. */
export function demoWeek(now: Date, today?: { high: number; low: number }): DayForecast[] {
  return WEEK.map(([condition, high, low, rainPct], i) => {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    return i === 0 && today ? { at, condition, ...today, rainPct } : { at, condition, high, low, rainPct }
  })
}

/** Today's high and low over the forecast. */
export const range = (list: HourForecast[]) => ({ high: Math.max(...list.map((x) => x.temp)), low: Math.min(...list.map((x) => x.temp)) })

// Dev override (DevFab "Weather"): forces the current hour's condition. A module store, like the sky time.
let devWeather: Condition | null = null
const subs = new Set<() => void>()
export function setDevWeather(c: Condition | null) { devWeather = c; subs.forEach((f) => f()) }
export function useDevWeather() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb) } }, () => devWeather)
}
