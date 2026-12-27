import { expect, test } from 'vitest'
import { isBare, isCurrent, trail } from './nav'

test('one navigation link is current per page', () => {
  expect(isCurrent('/home', '/home', '?goal=reached')).toBe(true)
  expect(isCurrent('/devices', '/devices/battery/info', '')).toBe(true)
  expect(isCurrent('/notifications', '/notifications/settings', '')).toBe(false)
  expect(isCurrent('/si/dashboard', '/si/dashboard', '?tab=customers')).toBe(false)
  expect(isCurrent('/si/dashboard?tab=customers', '/si/dashboard', '?tab=customers')).toBe(true)
  expect(['/si/dashboard', '/si/dashboard?tab=customers', '/si/dashboard?tab=invites'].map((to) => isCurrent(to, '/si/dashboard', '?tab=invites'))).toEqual([false, false, true])
  expect(isCurrent('/report', '/report-issue', '')).toBe(false)
})

test('breadcrumbs: none at the top level, parents below it, Back in a flow', () => {
  expect(trail('/devices')).toEqual([])
  expect(trail('/devices/panels/info')?.map((c) => c.label)).toEqual(['Devices', 'Solar Panels'])
  expect(trail('/devices/tariff')?.map((c) => c.label)).toEqual(['Devices', 'Plant Settings'])
  expect(trail('/add/plant')).toBeUndefined()
})

test('no app navigation before sign-in or on an invitation', () => {
  expect(isBare('/about/privacy', false)).toBe(true)
  expect(isBare('/invited', true)).toBe(true)
  expect(isBare('/invite', true)).toBe(true)
  expect(isBare('/verify-email', true)).toBe(true)
})
