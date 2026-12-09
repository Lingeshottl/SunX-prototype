import { expect, test } from 'vitest'
import { searchFaqs, FAQS } from './articles'

test('searchFaqs filters by text and category', () => {
  expect(searchFaqs('', null)).toHaveLength(FAQS.length)
  expect(searchFaqs('  DETERGENT ', null).map((f) => f.id)).toEqual(['clean-how'])
  expect(searchFaqs('', 'Cleaning').every((f) => f.category === 'Cleaning')).toBe(true)
  expect(searchFaqs('roof', 'Cleaning')).toHaveLength(0)
})
