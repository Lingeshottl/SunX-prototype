import { expect, test } from 'vitest'
import { clearDraft, loadDraft, resumeRoute, saveDraft } from './draft'

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
const details = { name: 'Rooftop Home', type: 'residential' as const, address: { pin: '560038', city: 'Bengaluru', state: 'Karnataka', line: '12 MG Road' } }

test('a saved draft comes back for the same owner only, without history or local-only fields', () => {
  const s = store()
  saveDraft('9876543210', { startIdx: 4, logger: 1, ...details, batteries: [{ brand: 'Exide', type: 'Tubular', count: 1, capacity: 2, serials: [], bill: 'bill.pdf', images: ['blob:x', 'blob:y'] }] }, s)
  expect(loadDraft('someone@else.com', s)).toBeNull()
  const d = loadDraft('9876543210', s)!
  expect(d).not.toHaveProperty('startIdx')
  expect(d).not.toHaveProperty('logger')
  expect(d.name).toBe('Rooftop Home')
  expect(d.batteries?.[0]).toMatchObject({ bill: 'bill.pdf', images: [] }) // photo previews don't survive a reload
})

test('clearDraft removes it; a broken entry reads as no draft', () => {
  const s = store()
  saveDraft('a@b.com', { startIdx: 0, ...details }, s)
  clearDraft(s)
  expect(loadDraft('a@b.com', s)).toBeNull()
  s.setItem('sunx.addPlantDraft', '{not json')
  expect(loadDraft('a@b.com', s)).toBeNull()
})

test('resumeRoute: Plant Details until they are filled, then the next unfinished step', () => {
  expect(resumeRoute({ type: 'residential' })).toBe('/add/plant')
  expect(resumeRoute({ ...details })).toBe('/add/devices')
  expect(resumeRoute({ ...details, datalogger: 'SXDL2026A1B2C3D4E5F6', loggerType: 'wifi', inverter: '12ABCDEF123456' })).toBe('/add/wifi')
  expect(resumeRoute({ ...details, inverter: '12ABCDEF123456' })).toBe('/add/datalogger')
})
