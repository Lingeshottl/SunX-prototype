// Grid cropper maths. Everything is in stage px except `source`, which is in image px.
export type Rect = { x: number; y: number; w: number; h: number }
export type Box = { x: number; y: number; size: number } // the square crop box

// Where the image sits on the stage: fitted whole at zoom 1, then zoomed and panned.
export function imageRect(iw: number, ih: number, sw: number, sh: number, zoom: number, px: number, py: number): Rect {
  const d = Math.min(sw / iw, sh / ih) * zoom
  return { x: (sw - iw * d) / 2 + px, y: (sh - ih * d) / 2 + py, w: iw * d, h: ih * d }
}

// The part of the image that is visible on the stage: the box must stay inside it.
export function visible(img: Rect, sw: number, sh: number): Rect {
  const x = Math.max(0, img.x), y = Math.max(0, img.y)
  return { x, y, w: Math.min(sw, img.x + img.w) - x, h: Math.min(sh, img.y + img.h) - y }
}

// Keep the box square, at least `min` px, no bigger than the bounds, and fully inside them.
export function clampBox(b: Box, bounds: Rect, min: number): Box {
  const size = Math.max(Math.min(min, bounds.w, bounds.h), Math.min(b.size, bounds.w, bounds.h))
  return {
    size,
    x: Math.min(bounds.x + bounds.w - size, Math.max(bounds.x, b.x)),
    y: Math.min(bounds.y + bounds.h - size, Math.max(bounds.y, b.y)),
  }
}

// Largest square centred on the visible image: the starting box, so a portrait photo gets a centred square.
export function centredBox(bounds: Rect): Box {
  const size = Math.min(bounds.w, bounds.h)
  return { size, x: bounds.x + (bounds.w - size) / 2, y: bounds.y + (bounds.h - size) / 2 }
}

// The square of the original image under the box.
export function source(b: Box, img: Rect, iw: number) {
  const k = iw / img.w // image px per stage px
  return { sx: (b.x - img.x) * k, sy: (b.y - img.y) * k, size: b.size * k }
}
