import { expect, test } from 'vitest'
import { demoForecast, demoWeek, range } from './weather'

test('demo forecast: 24 hourly steps from this hour, with an afternoon shower', () => {
  const list = demoForecast(new Date(2026, 11, 17, 9, 40))
  expect(list).toHaveLength(24)
  expect(list[0].at.getHours()).toBe(9)
  expect(list[0].at.getMinutes()).toBe(0)
  expect(list.find((x) => x.at.getHours() === 15)?.condition).toBe('rain')
  expect(list.find((x) => x.at.getHours() === 2)?.uv).toBe(0) // no UV at night
  const { high, low } = range(list)
  expect(high).toBeGreaterThan(low)
})

test('dev override only changes the current hour', () => {
  const list = demoForecast(new Date(2026, 11, 17, 9, 0), 'rain')
  expect(list[0].condition).toBe('rain')
  expect(list[1].condition).toBe('clear')
})

test('demo week: seven days from today, today matching the hourly high and low', () => {
  const week = demoWeek(new Date(2026, 11, 31, 22, 0), { high: 34, low: 24 })
  expect(week).toHaveLength(7)
  expect(week[0]).toMatchObject({ high: 34, low: 24 })
  expect(week[1].at.getFullYear()).toBe(2027) // rolls over the month and year
  expect(week.every((d) => d.high > d.low)).toBe(true)
})
