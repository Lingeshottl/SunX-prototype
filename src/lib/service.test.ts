import { expect, test } from 'vitest'
import { VISITS, newRequest, visitsFor } from './service'

test('visits filter by plant and type, newest first', () => {
  expect(visitsFor(null, null)).toHaveLength(VISITS.length)
  const v = visitsFor(1, 'Cleaning')
  expect(v.every((x) => x.plant === 1 && x.type === 'Cleaning')).toBe(true)
  expect(v.map((x) => x.at.getTime())).toEqual([...v].map((x) => x.at.getTime()).sort((a, b) => b - a))
  expect(visitsFor(5, null)).toEqual([])
  expect(visitsFor(null, null)[0].status).toBe('Pending') // booked visits are the newest, so they lead
})

test('a sent issue becomes a pending request', () => {
  const at = new Date(2026, 11, 17, 10, 0)
  const r = newRequest(0, 'Others', 'Callback', 'Display is blank.', at, 'SR-12345')
  expect(r).toMatchObject({ type: 'Request', status: 'Pending', title: 'Other Issue', notes: 'Callback requested. Display is blank.', ref: 'SR-12345' })
  expect(newRequest(1, 'Inverter', 'Callback', 'Beeping.', at, 'SR-1').title).toBe('Inverter Issue')
  expect(visitsFor(null, 'Request', [...VISITS, r])).toEqual([r])
})
