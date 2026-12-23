import { expect, test } from 'vitest'
import { activeCustomers, canAddPlant, canEdit, findCustomer, isInvited, plantAdded, searchCustomers, stepsOf, type SiRequest } from './customers'
import type { SiPlant } from './siPlants'

const A = { name: 'Asha Rao', email: 'asha@gmail.com', phone: '9845012345' }, B = { name: 'Bala Iyer', email: 'bala@gmail.com', phone: '9880123456' }

test('findCustomer: registered only when the email and mobile number belong to the same account', () => {
  expect(findCustomer([A, B], ' ASHA@gmail.com ', A.phone)).toEqual({ kind: 'registered', account: A })
  expect(findCustomer([A, B], 'new@gmail.com', '9000000001')).toEqual({ kind: 'new' })
  expect(findCustomer([A, B], A.email, B.phone)).toEqual({ kind: 'mismatch' }) // two different accounts
  expect(findCustomer([A, B], A.email, '9000000001')).toEqual({ kind: 'mismatch' }) // only the email exists
  expect(findCustomer([A, B], 'new@gmail.com', B.phone)).toEqual({ kind: 'mismatch' }) // only the number exists
})

const reg: SiRequest = { id: 1, ...A, kind: 'registered', at: [1] }, fresh: SiRequest = { id: 2, ...B, kind: 'new', at: [1] }

test('a registered customer approves before the plant is added; a new one needs no approval', () => {
  expect(stepsOf(reg)).toEqual(['Approval Link Sent', 'Customer Approved', 'Plant Added', 'First Reading Received'])
  expect(stepsOf(fresh)).toEqual(['Account Created', 'Plant Added', 'First Reading Received'])
  expect([canAddPlant(reg), canAddPlant({ ...reg, at: [1, 2] }), canAddPlant(fresh)]).toEqual([false, true, true])
  expect([canAddPlant({ ...reg, at: [1, 2, 3] }), canAddPlant({ ...fresh, cancelledAt: 3 })]).toEqual([false, false]) // already added, cancelled
})

test('the contact can be corrected until the customer approves or the plant is added, also after a decline', () => {
  expect([canEdit(reg), canEdit({ ...reg, declinedAt: 2 }), canEdit(fresh)]).toEqual([true, true, true])
  expect([canEdit({ ...reg, at: [1, 2] }), canEdit({ ...fresh, at: [1, 2] }), canEdit({ ...reg, cancelledAt: 2 })]).toEqual([false, false, false])
})

test('plantAdded marks that step once, with the address, on its own request', () => {
  const address = { house: '12', line: '4th Cross', city: 'Bengaluru', state: 'Karnataka', pin: '560038' }
  expect(plantAdded([reg, fresh], 2, address, 9)).toEqual([reg, { ...fresh, at: [1, 9], address: '12, 4th Cross, Bengaluru 560038' }])
})

const plant = (id: string, c: typeof A, status: SiPlant['status'] = 'Normal') => ({ id, name: `Plant ${id}`, customer: c.name, phone: c.phone, email: c.email, status }) as SiPlant

test('invited until the plant is added: waiting, approved, account created or declined, but not cancelled', () => {
  expect([reg, { ...reg, at: [1, 2] }, fresh, { ...reg, declinedAt: 2 }].map(isInvited)).toEqual([true, true, true, true])
  expect([{ ...reg, at: [1, 2, 3] }, { ...fresh, at: [1, 2] }, { ...reg, cancelledAt: 2 }].map(isInvited)).toEqual([false, false, false])
})

test('activeCustomers: one entry per customer A-Z with all their plants, plus those whose plant was just added', () => {
  const added: SiRequest = { ...fresh, at: [1, 2] }
  const list = activeCustomers([plant('1', B), plant('2', A), plant('3', B, 'Fault')], [reg])
  expect(list.map((c) => [c.name, c.plants.map((p) => p.id), c.request])).toEqual([['Asha Rao', ['2'], undefined], ['Bala Iyer', ['1', '3'], undefined]])
  expect(activeCustomers([plant('2', A)], [added, reg]).map((c) => [c.name, c.plants.length, c.request?.id])).toEqual([['Asha Rao', 1, undefined], ['Bala Iyer', 0, 2]])
  expect(activeCustomers([plant('1', B)], [added])).toHaveLength(1) // already listed with a plant
})

test('searchCustomers: name, email, or a mobile number typed with spaces or +91', () => {
  const find = (q: string) => searchCustomers([A, B], q).map((c) => c.name)
  expect([find(' asha '), find('bala@'), find('98450 123'), find('+91 98801 23456'), find('zz'), find('')])
    .toEqual([['Asha Rao'], ['Bala Iyer'], ['Asha Rao'], ['Bala Iyer'], [], ['Asha Rao', 'Bala Iyer']])
})
