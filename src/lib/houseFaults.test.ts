import { expect, test } from 'vitest'
import { brokenParts } from './houseFaults'

const day = { produced: 25, consuming: 3, grid: 19, battery: 3 }, night = { produced: 0, consuming: 3, grid: 2, battery: 1 }, none = { produced: 0, consuming: 0, grid: 0, battery: 0 }
const well = [{ kind: 'inverter' as const, status: 'Working' }, { kind: 'battery' as const, status: 'Charging' }]

test('nothing is broken while energy moves, or at night when the panels rest', () => {
  expect(brokenParts(day, true, well)).toEqual({ parts: [], wires: [] })
  expect(brokenParts(night, false, well)).toEqual({ parts: [], wires: [] })
  expect(brokenParts({ ...night, grid: 0 }, false, well).parts).toEqual([]) // the battery alone can carry the home
  expect(brokenParts(undefined, true, well)).toEqual({ parts: [], wires: [] }) // no readings
})

test('no energy when there should be: panels in the sun, and whatever left the home without power', () => {
  expect(brokenParts(night, true, well)).toEqual({ parts: ['panels'], wires: ['panels'] })
  expect(brokenParts(none, false, well)).toEqual({ parts: ['battery', 'grid'], wires: ['battery', 'grid', 'home'] })
  expect(brokenParts(none, true, well).parts).toEqual(['panels', 'battery', 'grid'])
})

test('a faulty inverter stops every wire but is the only device blamed', () => {
  const faulty = [{ kind: 'inverter' as const, status: 'Fault' }]
  expect(brokenParts(none, true, faulty)).toEqual({ parts: ['inverter'], wires: ['panels', 'battery', 'grid', 'home'] })
  expect(brokenParts(none, false, faulty).wires).not.toContain('panels') // nothing to carry at night
  expect(brokenParts(day, true, [{ kind: 'battery', status: 'Fault' }])).toEqual({ parts: ['battery'], wires: ['battery'] })
})
