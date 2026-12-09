// Demo verification rules (no backend): 123456 is the only valid code.
export const DEMO_CODE = '123456'
export const RESEND_SECONDS = 59
export const MAX_ATTEMPTS = 5
export const LOCK_SECONDS = 14 * 60 + 59 // Figma: "Try again in 14:59"

export type OtpState = { attempts: number; lockedUntil: number | null }
export type OtpResult = 'ok' | 'wrong' | 'locked'

export function verify(s: OtpState, code: string, now: number): { state: OtpState; result: OtpResult } {
  if (s.lockedUntil && now < s.lockedUntil) return { state: s, result: 'locked' }
  if (code === DEMO_CODE) return { state: { attempts: 0, lockedUntil: null }, result: 'ok' }
  const attempts = s.attempts + 1
  return attempts >= MAX_ATTEMPTS
    ? { state: { attempts: 0, lockedUntil: now + LOCK_SECONDS * 1000 }, result: 'locked' }
    : { state: { attempts, lockedUntil: null }, result: 'wrong' }
}

export const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
