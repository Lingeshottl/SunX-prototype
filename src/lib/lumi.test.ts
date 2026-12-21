import { expect, test } from 'vitest'
import { MORE_SUGGESTIONS, answer, classify, diagnose, inferCategory } from './lumi'
import { demoDevices } from './devices'

const plant = { inverter: '12ABCDEF123456', datalogger: 'SXDL2026A1B2C3D4E5F6', ssid: 'Home', battery: true }
const now = new Date(2026, 11, 18, 13, 0)

test('messages map to the right branch', () => {
  expect(classify('Run a health check')).toBe('diagnostics')
  expect(classify('Raise a service request')).toBe('service')
  expect(classify('My inverter keeps beeping')).toBe('service')
  expect(classify('Why is my generation low today?')).toBe('generation')
  expect(classify('How much did I save this month?')).toBe('savings')
  expect(classify('How long will my battery last?')).toBe('battery')
  expect(classify('Tell me a joke')).toBe('fallback')
  expect(MORE_SUGGESTIONS.map(classify)).toEqual(['battery', 'service', 'diagnostics', 'generation', 'savings', 'battery'])
})

test('a request draft gets a category from the message', () => {
  expect(inferCategory('My inverter keeps beeping')).toBe('Inverter')
  expect(inferCategory('battery drains overnight')).toBe('Battery')
  expect(inferCategory('a panel has a crack')).toBe('Solar Panels')
  expect(inferCategory("The app won't log me in")).toBe('Application')
  expect(inferCategory('something smells odd')).toBe('Others')
})

test('the health check passes a normal plant and flags a fault', () => {
  const ok = diagnose(demoDevices(plant, 'normal', now).list)
  expect(ok.map((c) => c.label)).toEqual(['Inverter', 'Solar Panels', 'Battery', 'Data Logger', 'Grid'])
  expect(ok.every((c) => c.result === 'pass')).toBe(true)

  const fault = diagnose(demoDevices(plant, 'fault', now).list)
  expect(fault.find((c) => c.label === 'Inverter')).toMatchObject({ result: 'fail', category: 'Inverter' })

  const off = diagnose(demoDevices({ ...plant, battery: false }, 'offline', now).list)
  expect(off.some((c) => c.label === 'Battery')).toBe(false)
  expect(off.find((c) => c.label === 'Data Logger')?.result).toBe('fail')
})

test('answers use the plant data', () => {
  const devices = demoDevices(plant, 'normal', now).list
  expect(answer('generation', devices)).toContain('14.2 kWh')
  expect(answer('battery', devices)).toMatch(/~\d+h/)
})
