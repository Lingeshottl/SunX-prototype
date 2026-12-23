import { expect, test } from 'vitest'
import { withoutPlant, type User } from './session'

test('withoutPlant: later plants move up, and requests follow their plant', () => {
  const u = { plants: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], current: 'own:1', requests: [{ id: 1, plant: 0 }, { id: 2, plant: 1 }, { id: 3, plant: 2 }] } as unknown as User
  const next = withoutPlant(u, 1)
  expect(next.plants!.map((p) => p.name)).toEqual(['A', 'C'])
  expect(next.current).toBe('own:0')
  expect(next.requests!.map((r) => [r.id, r.plant])).toEqual([[1, 0], [3, 1]])
})

test('withoutPlant: the last plant falls back to a shared one, else to none', () => {
  const u = { plants: [{ name: 'A' }], current: 'own:0' } as unknown as User
  expect(withoutPlant(u, 0).current).toBeUndefined()
  expect(withoutPlant({ ...u, guestOf: [{ name: 'G', owner: 'O' }] }, 0).current).toBe('guest:0')
})
