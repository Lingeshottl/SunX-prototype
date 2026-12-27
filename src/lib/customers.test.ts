import { expect, test } from 'vitest'
import { activeCustomers, canAddPlant, expiresIn, isExpired, isInvited, isWaiting, openInvite, plantAdded, searchCustomers, type SiRequest } from './customers'
import type { SiPlant } from './siPlants'

const A = { name: 'Asha Rao', email: 'asha@gmail.com', phone: '9845012345' }, B = { name: 'Bala Iyer', email: 'bala@gmail.com', phone: '9880123456' }

const reg: SiRequest = { id: 1, ...A, at: [1] }, approved: SiRequest = { id: 2, ...B, at: [1, 2] }

test('the plant can be added once the partner accepts, and only once', () => {
  expect([canAddPlant(reg), canAddPlant(approved), canAddPlant({ ...approved, at: [1, 2, 3] }), canAddPlant({ ...approved, cancelledAt: 3 }), canAddPlant({ ...approved, declinedAt: 3 })]).toEqual([false, true, false, false, false])
})

test('plantAdded marks that step once, with the address, on its own request', () => {
  const address = { house: '12', line: '4th Cross', city: 'Bengaluru', state: 'Karnataka', pin: '560038' }
  expect(plantAdded([reg, approved], 2, address, 9)).toEqual([reg, { ...approved, at: [1, 2, 9], address: '12, 4th Cross, Bengaluru 560038' }])
})

const plant = (id: string, c: typeof A, status: SiPlant['status'] = 'Normal') => ({ id, name: `Plant ${id}`, customer: c.name, phone: c.phone, email: c.email, status }) as SiPlant

test('invited until the plant is added, unless either side called it off', () => {
  expect([reg, approved].map((r) => isInvited(r, 5))).toEqual([true, true])
  expect([{ ...reg, at: [1, 2, 3] }, { ...reg, cancelledAt: 2 }, { ...reg, declinedAt: 2 }].map((r) => isInvited(r, 5))).toEqual([false, false, false])
})

test('an unanswered invitation expires after 24 hours; an accepted one does not', () => {
  const H = 3_600_000, sent = { ...reg, at: [0] }, end = 24 * H
  expect([isWaiting(sent, end - 1), isWaiting(sent, end), isExpired(sent, end - 1), isExpired(sent, end)]).toEqual([true, false, false, true])
  expect([isInvited(sent, end), openInvite([sent], A.phone, end)]).toEqual([false, undefined]) // gone from Invites, and they can invite again
  expect([isInvited({ ...sent, at: [0, 1] }, 9 * end), isExpired({ ...sent, at: [0, 1] }, 9 * end), isExpired({ ...sent, declinedAt: 1 }, end), isExpired({ ...sent, cancelledAt: 1 }, end)]).toEqual([true, false, false, false])
  expect([-5000 /* a clock that hasn't ticked since it was sent */, 0, 30 * 60_000, 22.5 * H, 23 * H + 1, end - 1].map((t) => expiresIn(sent, t))).toEqual(['24 hr', '24 hr', '24 hr', '2 hr', '60 min', '1 min'])
})

test('openInvite: a customer has one until its plant is added, or it is cancelled or declined', () => {
  expect([[reg], [{ ...reg, at: [1, 2] }], [{ ...reg, id: 3, declinedAt: 2 }, reg]].map((l) => openInvite(l, A.phone, 5)?.id)).toEqual([1, 1, 1])
  expect([[approved], [{ ...reg, at: [1, 2, 3] }], [{ ...reg, cancelledAt: 2 }], [{ ...reg, declinedAt: 2 }]].map((l) => openInvite(l, A.phone, 5))).toEqual([undefined, undefined, undefined, undefined])
})

test('activeCustomers: one entry per customer A-Z with all their plants, plus those whose plant was just added', () => {
  const added: SiRequest = { ...approved, at: [1, 2, 3] }
  const list = activeCustomers([plant('1', B), plant('2', A), plant('3', B, 'Fault')], [reg])
  expect(list.map((c) => [c.name, c.plants.map((p) => p.id), c.request])).toEqual([['Asha Rao', ['2'], undefined], ['Bala Iyer', ['1', '3'], undefined]])
  expect(activeCustomers([plant('2', A)], [added, reg]).map((c) => [c.name, c.plants.length, c.request?.id])).toEqual([['Asha Rao', 1, undefined], ['Bala Iyer', 0, 2]])
  expect(activeCustomers([plant('1', B)], [added])).toHaveLength(1) // already listed with a plant
  expect(activeCustomers([], [{ ...reg, declinedAt: 2 }, { ...approved, cancelledAt: 3 }])).toEqual([]) // no plant was added
})

test('searchCustomers: name, email, or a mobile number typed with spaces or +91', () => {
  const find = (q: string) => searchCustomers([A, B], q).map((c) => c.name)
  expect([find(' asha '), find('bala@'), find('98450 123'), find('+91 98801 23456'), find('zz'), find('')])
    .toEqual([['Asha Rao'], ['Bala Iyer'], ['Asha Rao'], ['Bala Iyer'], [], ['Asha Rao', 'Bala Iyer']])
})
