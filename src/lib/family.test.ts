import { expect, test } from 'vitest'
import { inviteStatus, isExpired, nameFromEmail } from './family'

const DAY = 86_400_000
test('invite expiry', () => {
  const now = 100 * DAY
  expect(inviteStatus({ email: 'a@b.co', sentAt: now, accepted: false }, now)).toBe('Invite expires in 7 days')
  expect(inviteStatus({ email: 'a@b.co', sentAt: now - 6.5 * DAY, accepted: false }, now)).toBe('Invite expires in 1 day')
  expect(isExpired({ email: 'a@b.co', sentAt: now - 7 * DAY, accepted: false }, now)).toBe(true)
  expect(isExpired({ email: 'a@b.co', sentAt: now - 30 * DAY, accepted: true }, now)).toBe(false)
})

test('nameFromEmail', () => {
  expect(nameFromEmail('james.smith@email.com')).toBe('James Smith')
  expect(nameFromEmail('jamessmith@email.com')).toBe('Jamessmith')
})
