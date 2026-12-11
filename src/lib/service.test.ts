import { expect, test } from 'vitest'
import { VISITS, visitsFor } from './service'

test('visits filter by plant and type, newest first', () => {
  expect(visitsFor(null, null)).toHaveLength(VISITS.length)
  const v = visitsFor(1, 'Cleaning')
  expect(v.every((x) => x.plant === 1 && x.type === 'Cleaning')).toBe(true)
  expect(v.map((x) => x.at.getTime())).toEqual([...v].map((x) => x.at.getTime()).sort((a, b) => b - a))
  expect(visitsFor(5, null)).toEqual([])
  expect(visitsFor(null, null)[0].status).toBe('Pending') // booked visits are the newest, so they lead
})
