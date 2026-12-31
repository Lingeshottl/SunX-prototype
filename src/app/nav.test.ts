import { expect, test } from 'vitest'
import { findSettings, isBare, isCurrent, isSettings, OWNER_SETTINGS, PARTNER_SETTINGS, trail } from './nav'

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

test('settings pages open in the dialog; pages with similar names do not', () => {
  for (const x of [...OWNER_SETTINGS, ...PARTNER_SETTINGS].flat()) expect(isSettings(x.to)).toBe(true)
  expect(['/account/email', '/about/privacy', '/family/invite'].every(isSettings)).toBe(true)
  expect(['/home', '/report-issue', '/notifications', '/account/restore', '/si/dashboard'].some(isSettings)).toBe(false)
})

test('settings search looks inside the sections', () => {
  const found = (q: string) => findSettings(OWNER_SETTINGS, q).flat().map((x) => x.label)
  expect(found(' Theme ')).toEqual(['Preferences'])
  expect(found('')).toHaveLength(6)
  expect(found('zzz')).toEqual([])
})
