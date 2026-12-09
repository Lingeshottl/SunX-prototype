import { expect, test } from 'vitest'
import { centredBox, clampBox, imageRect, source, visible } from './crop'

test('portrait photo: whole image fits, box starts as a centred square, crop maps back to image px', () => {
  const img = imageRect(300, 600, 300, 300, 1, 0, 0) // portrait in a 300px stage → 150×300, centred
  expect(img).toEqual({ x: 75, y: 0, w: 150, h: 300 })
  const box = centredBox(visible(img, 300, 300))
  expect(box).toEqual({ size: 150, x: 75, y: 75 })
  expect(source(box, img, 300)).toEqual({ sx: 0, sy: 150, size: 300 }) // middle square of the photo
})

test('box stays square, inside the image, and above the minimum size', () => {
  const bounds = { x: 0, y: 0, w: 200, h: 100 }
  expect(clampBox({ x: 180, y: -10, size: 50 }, bounds, 40)).toEqual({ size: 50, x: 150, y: 0 })
  expect(clampBox({ x: 0, y: 0, size: 500 }, bounds, 40).size).toBe(100)
  expect(clampBox({ x: 0, y: 0, size: 5 }, bounds, 40).size).toBe(40)
})
