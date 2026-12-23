import { expect, test } from 'vitest'
import { activeCustomers, canAddPlant, canEdit, findCustomer, isInvited, plantAdded, searchCustomers, type SiRequest } from './customers'
import type { SiPlant } from './siPlants'

const A = { name: 'Asha Rao', email: 'asha@gmail.com', phone: '9845012345' }, B = { name: 'Bala Iyer', email: 'bala@gmail.com', phone: '9880123456' }

test('findCustomer: only when the email and mobile number belong to the same account', () => {
  expect(findCustomer([A, B], ' ASHA@gmail.com ', A.phone)).toBe(A)
  const none = [['new@gmail.com', '9000000001'], [A.email, B.phone], [A.email, '9000000001'], ['new@gmail.com', B.phone]] // neither exists, two accounts, only one exists
  expect(none.map(([e, p]) => findCustomer([A, B], e, p))).toEqual([undefined, undefined, undefined, undefined])
})

const reg: SiRequest = { id: 1, ...A, at: [1] }, approved: SiRequest = { id: 2, ...B, at: [1, 2] }

test('the plant can be added once the customer approves, and only once', () => {
  expect([canAddPlant(reg), canAddPlant(approved), canAddPlant({ ...approved, at: [1, 2, 3] }), canAddPlant({ ...approved, cancelledAt: 3 })]).toEqual([false, true, false, false])
})

test('the contact can be corrected until the customer approves, also after a decline', () => {
  expect([canEdit(reg), canEdit({ ...reg, declinedAt: 2 }), canEdit(approved), canEdit({ ...reg, cancelledAt: 2 })]).toEqual([true, true, false, false])
})

test('plantAdded marks that step once, with the address, on its own request', () => {
  const address = { house: '12', line: '4th Cross', city: 'Bengaluru', state: 'Karnataka', pin: '560038' }
  expect(plantAdded([reg, approved], 2, address, 9)).toEqual([reg, { ...approved, at: [1, 2, 9], address: '12, 4th Cross, Bengaluru 560038' }])
})

const plant = (id: string, c: typeof A, status: SiPlant['status'] = 'Normal') => ({ id, name: `Plant ${id}`, customer: c.name, phone: c.phone, email: c.email, status }) as SiPlant

test('invited until the plant is added: waiting, approved or declined, but not cancelled', () => {
  expect([reg, approved, { ...reg, declinedAt: 2 }].map(isInvited)).toEqual([true, true, true])
  expect([{ ...reg, at: [1, 2, 3] }, { ...reg, cancelledAt: 2 }].map(isInvited)).toEqual([false, false])
})

test('activeCustomers: one entry per customer A-Z with all their plants, plus those whose plant was just added', () => {
  const added: SiRequest = { ...approved, at: [1, 2, 3] }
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
