import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Header } from '../../components/Display'
import { Button } from '../../../components/Button'
import { centredBox, clampBox, imageRect, source, visible, type Box } from '../../../lib/crop'

const OUT = 256 // saved photo, px
const MIN_BOX = 64 // smallest crop square, stage px
const MAX_ZOOM = 4
type Corner = 'tl' | 'tr' | 'bl' | 'br'
type Grab =
  | { kind: 'box'; px: number; py: number; box: Box }
  | { kind: 'corner'; corner: Corner; box: Box }
  | { kind: 'image'; px: number; py: number; pan: { x: number; y: number } }

// Grid cropper after taking or picking a photo: the whole photo is shown with a square 3×3 grid on top.
// Drag the grid to move it, drag a corner to resize it, drag the photo to move it, pinch or scroll to zoom.
export function PhotoCrop({ file, onCancel, onSave }: { file: File; onCancel: () => void; onSave: (dataUrl: string) => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 }) // stage, layout px
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [box, setBox] = useState<Box | null>(null)
  const grab = useRef<Grab | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ dist: number; zoom: number } | null>(null)

  useEffect(() => {
    const url = URL.createObjectURL(file)
    const i = new Image()
    i.onload = () => setImg(i)
    i.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  useLayoutEffect(() => { const el = stage.current; if (el) setSize({ w: el.clientWidth, h: el.clientHeight }) }, [])

  const iw = img?.naturalWidth ?? 1, ih = img?.naturalHeight ?? 1
  const rect = (z = zoom, p = pan) => imageRect(iw, ih, size.w, size.h, z, p.x, p.y)
  const vis = (z = zoom, p = pan) => visible(rect(z, p), size.w, size.h)
  useEffect(() => { if (img && size.w) setBox(centredBox(vis(1, { x: 0, y: 0 }))) }, [img, size.w]) // eslint-disable-line react-hooks/exhaustive-deps

  // The phone preview is CSS-scaled; pointer deltas arrive in screen px, layout is in CSS px.
  const unit = () => { const el = stage.current!; return el.getBoundingClientRect().width / el.offsetWidth }
  const local = (e: RPointerEvent) => { const r = stage.current!.getBoundingClientRect(), u = unit(); return { x: (e.clientX - r.left) / u, y: (e.clientY - r.top) / u } }

  const applyView = (z: number, p: { x: number; y: number }) => {
    if (!box) return
    const v = vis(z, p)
    if (v.w < MIN_BOX || v.h < MIN_BOX) return // never let the photo leave the stage
    setZoom(z); setPan(p); setBox(clampBox(box, v, MIN_BOX))
  }
  const zoomTo = (z: number) => { const nz = Math.min(MAX_ZOOM, Math.max(1, z)); applyView(nz, { x: pan.x * nz / zoom, y: pan.y * nz / zoom }) }

  const down = (e: RPointerEvent, g: Grab) => {
    e.stopPropagation()
    stage.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    if (pointers.current.size === 2) { // second finger: pinch zoom
      const [a, b] = [...pointers.current.values()]
      pinch.current = { dist: Math.hypot(a!.x - b!.x, a!.y - b!.y), zoom }; grab.current = null; return
    }
    grab.current = g
  }
  const move = (e: RPointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !box) return
    const p = local(e); pointers.current.set(e.pointerId, p)
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      return zoomTo(pinch.current.zoom * Math.hypot(a!.x - b!.x, a!.y - b!.y) / pinch.current.dist)
    }
    const g = grab.current
    if (!g) return
    if (g.kind === 'box') return setBox(clampBox({ ...g.box, x: g.box.x + p.x - g.px, y: g.box.y + p.y - g.py }, vis(), MIN_BOX))
    if (g.kind === 'image') return applyView(zoom, { x: g.pan.x + p.x - g.px, y: g.pan.y + p.y - g.py })
    // Corner resize: the opposite corner stays put, the box stays square and inside the photo.
    const v = vis(), b = g.box, right = b.x + b.size, bottom = b.y + b.size
    const west = g.corner === 'tl' || g.corner === 'bl', north = g.corner === 'tl' || g.corner === 'tr'
    const ax = west ? right : b.x, ay = north ? bottom : b.y // anchor
    const room = Math.min(west ? ax - v.x : v.x + v.w - ax, north ? ay - v.y : v.y + v.h - ay)
    const want = Math.max(west ? ax - p.x : p.x - ax, north ? ay - p.y : p.y - ay)
    const s = Math.max(Math.min(MIN_BOX, room), Math.min(room, want))
    setBox({ size: s, x: west ? ax - s : ax, y: north ? ay - s : ay })
  }
  const up = (e: RPointerEvent) => { pointers.current.delete(e.pointerId); if (pointers.current.size < 2) pinch.current = null; if (!pointers.current.size) grab.current = null }

  const save = () => {
    if (!img || !box) return
    const { sx, sy, size: ss } = source(box, rect(), iw)
    const c = document.createElement('canvas'); c.width = c.height = OUT
    c.getContext('2d')!.drawImage(img, sx, sy, ss, ss, 0, 0, OUT, OUT)
    onSave(c.toDataURL('image/jpeg', 0.85))
  }

  const r = rect()
  return (
    <div className="crop" role="dialog" aria-modal="true" aria-label="Crop Photo">
      <Header center title="Crop Photo" onBack={onCancel} />
      <div ref={stage} className="crop__stage" onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        onPointerDown={(e) => { const p = local(e); down(e, { kind: 'image', px: p.x, py: p.y, pan }) }}
        onWheel={(e) => zoomTo(zoom * (1 - e.deltaY / 500))}>
        {img && <img src={img.src} alt="" draggable={false} style={{ width: r.w, height: r.h, translate: `${r.x}px ${r.y}px` }} />}
        {box && (
          <div className="crop__box" style={{ width: box.size, height: box.size, translate: `${box.x}px ${box.y}px` }}
            onPointerDown={(e) => { const p = local(e); down(e, { kind: 'box', px: p.x, py: p.y, box }) }}>
            {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
              <span key={c} className="crop__handle" data-corner={c} onPointerDown={(e) => down(e, { kind: 'corner', corner: c, box })} />
            ))}
          </div>
        )}
      </div>
      <p className="t-14-regular crop__hint">Drag the grid to move it, or a corner to resize. Drag or pinch the photo to zoom.</p>
      <div className="screen__footer crop__actions">
        <Button variant="secondary" block onClick={onCancel}>Cancel</Button>
        <Button block disabled={!box} onClick={save}>Save</Button>
      </div>
    </div>
  )
}
