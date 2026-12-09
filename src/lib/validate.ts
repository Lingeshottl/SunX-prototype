export type Contact = { kind: 'phone' | 'email'; value: string }

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const isEmail = (v: string) => EMAIL.test(v.trim())

// Indian mobile: 10 digits starting 6-9, with optional +91 / 0 prefix, spaces or dashes.
export function parseContact(raw: string): Contact | null {
  const v = raw.trim()
  if (isEmail(v)) return { kind: 'email', value: v.toLowerCase() }
  const digits = v.replace(/[\s-]/g, '').replace(/^(\+91|0)/, '')
  return /^[6-9]\d{9}$/.test(digits) ? { kind: 'phone', value: digits } : null
}

// Figma formats: "(+91) 9876543210" in OTP titles, "98765 43211" in the phone field.
export const phoneTitle = (d: string) => `(+91) ${d}`
export const phoneField = (d: string) => `${d.slice(0, 5)} ${d.slice(5)}`
export const contactTitle = (c: Contact) => (c.kind === 'phone' ? phoneTitle(c.value) : c.value)

// Letters and combining marks (any script, e.g. Devanagari matras), spaces, apostrophes, dots, hyphens; 1-50 chars.
export const isName = (v: string) => /^\p{L}[\p{L}\p{M} .'-]{0,49}$/u.test(v.trim())
