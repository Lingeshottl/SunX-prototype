import { expect, test } from 'vitest'
import { verify, mmss, LOCK_SECONDS, type OtpState } from './otp'
import { parseContact, isName, phoneField } from './validate'

test('fifth wrong code locks for 14:59, correct code resets', () => {
  let s: OtpState = { attempts: 0, lockedUntil: null }
  let r = verify(s, '111111', 0); expect(r.result).toBe('wrong'); s = r.state
  r = verify(s, '222222', 0); expect(r.result).toBe('wrong'); s = r.state
  r = verify(s, '333333', 0); expect(r.result).toBe('wrong'); s = r.state
  r = verify(s, '444444', 0); expect(r.result).toBe('wrong'); s = r.state
  r = verify(s, '555555', 0); expect(r.result).toBe('locked'); s = r.state
  expect(s.lockedUntil).toBe(LOCK_SECONDS * 1000)
  expect(verify(s, '123456', 1000).result).toBe('locked') // even the right code waits out the lock
  expect(verify(s, '123456', LOCK_SECONDS * 1000).result).toBe('ok')
  expect(verify({ attempts: 2, lockedUntil: null }, '123456', 0).state.attempts).toBe(0)
})

test('mmss', () => { expect(mmss(899)).toBe('14:59'); expect(mmss(59)).toBe('00:59'); expect(mmss(0)).toBe('00:00') })

test('parseContact accepts Indian mobiles and emails only', () => {
  expect(parseContact('98765 43210')).toEqual({ kind: 'phone', value: '9876543210' })
  expect(parseContact('+91 9876543210')).toEqual({ kind: 'phone', value: '9876543210' })
  expect(parseContact('09876543210')).toEqual({ kind: 'phone', value: '9876543210' })
  expect(parseContact(' JohnDoe@Email.com ')).toEqual({ kind: 'email', value: 'johndoe@email.com' })
  expect(parseContact('5876543210')).toBeNull()
  expect(parseContact('987654321')).toBeNull()
  expect(parseContact('john@email')).toBeNull()
  expect(phoneField('9876543211')).toBe('98765 43211')
})

test('isName', () => {
  expect(isName('Arjun')).toBe(true)
  expect(isName("O'Brien-Smith")).toBe(true)
  expect(isName('अर्जुन')).toBe(true)
  expect(isName('')).toBe(false)
  expect(isName('J0hn')).toBe(false)
})
