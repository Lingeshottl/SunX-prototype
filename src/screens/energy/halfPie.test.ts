import { expect, test } from 'vitest'
import { DEVICES, deviceSplit } from '../../lib/energy'

test('device split keeps the whole amount', () => {
  expect(DEVICES.reduce((s, d) => s + d.share, 0)).toBeCloseTo(1)
  expect(deviceSplit(250).reduce((s, d) => s + d.value, 0)).toBeCloseTo(250)
})

test('ring slices run top → right → bottom', async () => {
  const { sliceTip } = await import('./halfPie')
  const ring = { cx: 0, cy: 100, r: 60, R: 100 }
  const p = (f0: number, f1: number) => { const t = sliceTip(f0, f1, ring); return [Math.round(t.x), Math.round(t.y)] }
  expect(p(0, 0)).toEqual([0, 0]) // 12 o'clock
  expect(p(0, 1)).toEqual([100, 100]) // the whole half: its middle is 3 o'clock
  expect(p(1, 1)).toEqual([0, 200]) // 6 o'clock
})

test('ring fits the space: full height when wide, slides then shrinks when narrow, hole stays readable', async () => {
  const { fitRing } = await import('./halfPie')
  expect(fitRing(300, 380, 110)).toEqual({ R: 190, r: 133, cx: 0 }) // wide: full height, at the edge
  const mid = fitRing(170, 380, 110) // phone: full height, slid partly off the edge
  expect(mid.R).toBe(190); expect(mid.cx).toBe(-20); expect(mid.cx + mid.r).toBeGreaterThanOrEqual(110)
  const tight = fitRing(130, 380, 110) // too narrow for 110px: shrinks to end at the list, the most hole the space allows
  expect(tight).toEqual({ R: 130, r: 91, cx: 0 })
})
