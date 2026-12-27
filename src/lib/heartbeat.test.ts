import { expect, test } from 'vitest'
import { demoDevices, type Logger } from './devices'
import { heartbeat, since } from './heartbeat'

const NOW = new Date(2026, 11, 10, 11, 0)
const back = (min: number) => new Date(NOW.getTime() - min * 60_000)
/** An hour of signals, the newest `last` minutes ago, without the ones `missed` steps before it. */
const hour = (last = 2, missed: number[] = []) => Array.from({ length: 12 }, (_, i) => i).filter((i) => !missed.includes(i)).map((i) => back(last + i * 5)).reverse()

test('an hour with every signal is connected, with 12 beats', () => {
  expect(heartbeat(hour(), NOW)).toMatchObject({ offline: false, beats: Array(12).fill(true) })
})

test('one missed signal leaves a flat beat, but is not offline', () => {
  const h = heartbeat(hour(2, [3]), NOW)!
  expect(h.offline).toBe(false)
  expect(h.beats.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0)).toEqual([8])
})

test('goes offline after 15 minutes of silence, and is flat for as long as it stays silent', () => {
  expect(heartbeat(hour(14), NOW)!.offline).toBe(false)
  const h = heartbeat(hour(15), NOW)!
  expect(h.offline).toBe(true)
  expect(h.beats.slice(-4)).toEqual([true, false, false, false])
  expect(heartbeat(hour(24 * 60 + 5), NOW)).toMatchObject({ offline: true, beats: Array(12).fill(false) })
})

test('no signals ever: nothing to show', () => expect(heartbeat([], NOW)).toBeNull())

test('times are in minutes: "just now", "2m ago", "1h 35m ago"', () => {
  expect([since(-500), since(59_000), since(179_000), since(95 * 60_000)]).toEqual(['just now', 'just now', '2m ago', '1h 35m ago'])
})

test('the demo logger matches its state', () => {
  const plant = { inverter: 'INV', datalogger: 'DL', ssid: 'Home Wifi', battery: true }
  const beat = (state: 'normal' | 'offline') => heartbeat((demoDevices(plant, state, NOW).list.find((d) => d.kind === 'logger') as Logger).signals, NOW)
  expect(beat('normal')).toMatchObject({ offline: false })
  expect(beat('offline')).toMatchObject({ offline: true, beats: Array(12).fill(false) })
})
