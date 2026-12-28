import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { AddIcon, AddSquareIcon, EraserIcon, LinkIcon, MinusIcon, QrCodeIcon, RestartIcon, UndoLeftIcon, UndoRightIcon } from '@solar-icons/react/linear'
import { IconButton } from './Button'
import { useTheme } from '../app/theme'
import { haptic } from '../lib/haptics'
import { addCols, addRows, allPanels, cellAt, clampView, colName, countPanels, deleteCols, deleteRows, H, HEAD_H, HEAD_W, MAX_SIDE, panelBox, setPanels, setSerial, setString, spanOf, stringFill, stringName, stringsOf, turnPanels, W, withoutString, zoomAt, type Cell, type Grid, type Span, type View } from '../lib/siteLayout'
import { panelWorks } from '../lib/onboarding'
import '../styles/site-layout.css'

const MAP = 92 // the minimap's longer side, px
const GRIP = 6 // dot on the selection's corner; drag it to select more
type Point = { x: number; y: number }
/** What a drag does: move the page, stretch the selection over cells, rows or columns, or nothing yet. */
type Drag = { kind: 'pan' | 'cells' | 'rows' | 'cols'; from: Point; last: Point; moved: boolean }
type Picked = Span & { by?: 'rows' | 'cols' } // by: picked by its row number or column letter, so it's always the whole row or column
/** One panel's serial number, asked for or shown by the version's own scanner and sheet. */
export type PanelAsk = { name: string; serial?: string; onSave: (serial: string | undefined) => void; onClose: () => void }

/** The site as a spreadsheet drawn on a canvas: select cells, then add panels to them. Used by both versions. */
export function SiteLayoutEditor({ grid, onChange, target, ask }: {
  grid: Grid; onChange: (g: Grid) => void; ask: (p: PanelAsk) => ReactNode
  target?: number // the number of panels entered in the form
}) {
  const canvas = useRef<HTMLCanvasElement>(null), map = useRef<HTMLCanvasElement>(null)
  useTheme() // draws again in the new colours when the theme changes
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [raw, setView] = useState<View>({ x: 0, y: 0, z: 1 })
  const [picked, setPicked] = useState<Picked>({ r0: 0, c0: 0, r1: 0, c1: 0 }) // r0, c0: where it started; r1, c1: where it ends
  const [past, setPast] = useState<Grid[]>([]), [next, setNext] = useState<Grid[]>([]) // for Undo and Redo
  const [asking, setAsking] = useState<Cell | null>(null)
  const [stringing, setStringing] = useState(false) // the row of strings to choose from is open
  const rows = grid.length, cols = grid[0]!.length
  // Undo and deleting can leave the selection or the view past the edge.
  const { by } = picked
  const sel: Span = { r0: by === 'cols' ? 0 : Math.min(picked.r0, rows - 1), c0: by === 'rows' ? 0 : Math.min(picked.c0, cols - 1),
    r1: by === 'cols' ? rows - 1 : Math.min(picked.r1, rows - 1), c1: by === 'rows' ? cols - 1 : Math.min(picked.c1, cols - 1) }
  const span = spanOf(sel), view = clampView(raw, grid, size.w, size.h)
  const total = countPanels(grid), full = allPanels(grid, span), cells = (span.r1 - span.r0 + 1) * (span.c1 - span.c0 + 1)
  const mapScale = MAP / Math.max(cols * W, rows * H), mapW = Math.max(12, cols * W * mapScale), mapH = Math.max(12, rows * H * mapScale)

  const change = (g: Grid) => { setPast((p) => [...p.slice(-49), grid]); setNext([]); onChange(g) }
  const undo = () => { const g = past.at(-1); if (g) { setPast(past.slice(0, -1)); setNext([...next, grid]); onChange(g) } }
  const redo = () => { const g = next.at(-1); if (g) { setNext(next.slice(0, -1)); setPast([...past, grid]); onChange(g) } }
  const move = (to: (v: View) => View) => setView((v) => clampView(to(clampView(v, grid, size.w, size.h)), grid, size.w, size.h))
  const zoom = (k: number, p: Point = { x: size.w / 2, y: size.h / 2 }) => move((v) => zoomAt(v, v.z * k, p.x, p.y))

  useLayoutEffect(() => {
    const el = canvas.current!, measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The wheel scrolls the grid, and zooms with Ctrl or a trackpad pinch. React's own wheel listener can't stop the page from moving too.
  const onWheel = useRef<(e: WheelEvent) => void>(() => {})
  onWheel.current = (e) => {
    e.preventDefault()
    if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY / 300), local(e))
    else move((v) => ({ ...v, x: v.x + (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX), y: v.y + (e.shiftKey ? 0 : e.deltaY) }))
  }
  useEffect(() => {
    const el = canvas.current!, on = (e: WheelEvent) => onWheel.current(e)
    el.addEventListener('wheel', on, { passive: false })
    return () => el.removeEventListener('wheel', on)
  }, [])

  useEffect(() => {
    if (!size.w) return
    const css = getComputedStyle(canvas.current!), color = (name: string) => css.getPropertyValue(name).trim()
    // Real screen pixels per canvas px, more when the phone preview is scaled up, so nothing is stretched and blurred.
    const dpr = (window.devicePixelRatio || 1) * Math.max(1, canvas.current!.getBoundingClientRect().width / canvas.current!.offsetWidth)
    const snap = (n: number) => Math.round(n * dpr) / dpr // onto a whole pixel, for crisp edges
    const start = (el: HTMLCanvasElement, w: number, h: number) => {
      const c = el.getContext('2d')!
      el.width = Math.round(w * dpr); el.height = Math.round(h * dpr)
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      return c
    }
    const brand = color('--border-brand'), line = color('--border-default'), surface = color('--bg-surface')
    const faint = document.documentElement.dataset.theme === 'dark' ? 0.2 : 0.3 // the same line colour stands out more on dark
    const { x, y, z } = view, cw = W * z, ch = H * z
    const c = start(canvas.current!, size.w, size.h)
    const left = (i: number) => HEAD_W + i * cw - x, top = (i: number) => HEAD_H + i * ch - y
    // Only what's on screen is drawn, so a big site stays smooth.
    const r0 = Math.floor(y / ch), r1 = Math.min(rows - 1, Math.floor((y + size.h - HEAD_H) / ch))
    const c0 = Math.floor(x / cw), c1 = Math.min(cols - 1, Math.floor((x + size.w - HEAD_W) / cw))
    c.lineWidth = 1
    for (let r = r0; r <= r1; r++) for (let k = c0; k <= c1; k++) {
      c.fillStyle = surface; c.fillRect(left(k), top(r), cw, ch)
      c.globalAlpha = faint; c.fillStyle = line // faint, so the panels stand out
      c.fillRect(snap(left(k) + cw) - snap(1), top(r), snap(1), ch); c.fillRect(left(k), snap(top(r) + ch) - snap(1), cw, snap(1))
      c.globalAlpha = 1
      const panel = grid[r]![k]
      if (!panel) continue
      const b = panelBox(panel), px = snap(left(k) + b.x * z), py = snap(top(r) + b.y * z), pw = snap(b.w * z), ph = snap(b.h * z)
      c.fillStyle = stringFill(panel.string); c.fillRect(px, py, pw, ph)
      c.fillStyle = 'rgba(255, 255, 255, 0.14)' // the lines between the panel's own cells
      const nx = panel.flat ? 4 : 2, ny = panel.flat ? 2 : 4
      for (let i = 1; z >= 0.5 && i < nx; i++) c.fillRect(snap(px + (pw * i) / nx), py, snap(1), ph)
      for (let i = 1; z >= 0.5 && i < ny; i++) c.fillRect(px, snap(py + (ph * i) / ny), pw, snap(1))
      if (panel.string && z >= 0.5) { // in the corner, clear of the serial number's tick
        c.font = `500 ${9 * z}px ${color('--font-family-body') || 'sans-serif'}`; c.textAlign = 'left'; c.textBaseline = 'top'
        c.fillStyle = '#fff'; c.fillText(stringName(panel.string), px + 3 * z, py + 3 * z)
      }
      if (!panel.serial) continue
      // It has its serial number: a green tick if it works, a red cross if not, a plain tick if we can't tell.
      const ox = px + pw / 2, oy = py + ph / 2, works = panelWorks(panel.serial)
      const dot = (radius: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(ox, oy, radius * z, 0, 7); c.fill() }
      dot(9, '#fff')
      if (works !== undefined) dot(7.75, works ? '#15803d' : '#d42a2a')
      c.strokeStyle = works === undefined ? '#1f4a8a' : '#fff'; c.lineWidth = 1.75 * z; c.beginPath()
      if (works === false) { c.moveTo(ox - 2.75 * z, oy - 2.75 * z); c.lineTo(ox + 2.75 * z, oy + 2.75 * z); c.moveTo(ox + 2.75 * z, oy - 2.75 * z); c.lineTo(ox - 2.75 * z, oy + 2.75 * z) }
      else { c.moveTo(ox - 3.5 * z, oy); c.lineTo(ox - z, oy + 2.75 * z); c.lineTo(ox + 3.75 * z, oy - 2.75 * z) }
      c.stroke(); c.lineWidth = 1
    }
    const sx = left(span.c0), sy = top(span.r0), sw = (span.c1 - span.c0 + 1) * cw, sh = (span.r1 - span.r0 + 1) * ch
    c.save(); c.globalAlpha = 0.18; c.fillStyle = brand; c.fillRect(sx, sy, sw, sh); c.restore()
    c.strokeStyle = brand; c.lineWidth = 2; c.strokeRect(sx + 1, sy + 1, sw - 1, sh - 1)
    c.fillStyle = brand; c.beginPath(); c.arc(sx + sw, sy + sh, GRIP, 0, 7); c.fill()
    c.strokeStyle = surface; c.stroke()

    // Row numbers and column letters, over the cells.
    c.font = `400 10px ${color('--font-family-body') || 'sans-serif'}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 1
    const head = (on: boolean, hx: number, hy: number, hw: number, hh: number, text: string) => {
      c.fillStyle = color(on ? '--bg-brand-subtle' : '--bg-surface-secondary'); c.fillRect(hx, hy, hw, hh)
      c.globalAlpha = 0.5; c.strokeStyle = line; c.strokeRect(hx + 0.5, hy + 0.5, hw, hh); c.globalAlpha = 1
      c.fillStyle = color(on ? '--texts-primary' : '--texts-secondary'); c.fillText(text, hx + hw / 2, hy + hh / 2 + 1)
    }
    const every = Math.ceil((cols > 26 ? 20 : 12) / cw) // zoomed out, only some letters fit
    for (let k = c0; k <= c1; k++) head(k >= span.c0 && k <= span.c1, left(k), 0, cw, HEAD_H, k % every ? '' : colName(k))
    for (let r = r0; r <= r1; r++) head(r >= span.r0 && r <= span.r1, 0, top(r), HEAD_W, ch, String(r + 1))
    head(false, 0, 0, HEAD_W, HEAD_H, '')

    const m = start(map.current!, mapW, mapH), mw = W * mapScale, mh = H * mapScale
    m.fillStyle = '#3f7be0'
    grid.forEach((row, r) => row.forEach((v, k) => { if (v) m.fillRect(k * mw + 0.5, r * mh + 0.5, Math.max(2, mw - 1), Math.max(2, mh - 1)) })) // never too small to see
    const s = mapScale / z
    m.strokeStyle = brand; m.lineWidth = 2
    m.strokeRect(x * s + 1, y * s + 1, Math.min(mapW - x * s, (size.w - HEAD_W) * s) - 2, Math.min(mapH - y * s, (size.h - HEAD_H) * s) - 2)
  })

  // The phone preview is CSS-scaled; pointers arrive in screen px, the canvas is laid out in CSS px.
  const within = (el: HTMLElement, e: { clientX: number; clientY: number }): Point => {
    const r = el.getBoundingClientRect(), u = r.width / el.offsetWidth
    return { x: (e.clientX - r.left) / u, y: (e.clientY - r.top) / u }
  }
  const local = (e: { clientX: number; clientY: number }) => within(canvas.current!, e)

  const pointers = useRef(new Map<number, Point>())
  const drag = useRef<Drag | null>(null)
  const tap = useRef<{ at: number; r: number; c: number } | null>(null) // the last tap, to spot a double one

  const down = (e: RPointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p = local(e)
    pointers.current.set(e.pointerId, p)
    if (pointers.current.size > 1) { drag.current = null; return } // two fingers: move and zoom
    const grip = { x: HEAD_W + (span.c1 + 1) * W * view.z - view.x, y: HEAD_H + (span.r1 + 1) * H * view.z - view.y }
    const at = cellAt(p.x, p.y, view, grid)
    const start = (kind: Drag['kind']) => { drag.current = { kind, from: p, last: p, moved: false } }
    if (Math.hypot(p.x - grip.x, p.y - grip.y) < (e.pointerType === 'mouse' ? 10 : 22)) { setPicked({ r0: span.r0, c0: span.c0, r1: span.r1, c1: span.c1 }); return start('cells') }
    if (!at) return start('pan')
    if (at.r < 0 && at.c < 0) return setPicked({ r0: 0, c0: 0, r1: rows - 1, c1: cols - 1 }) // the corner selects everything
    if (at.r < 0) { setPicked({ r0: 0, c0: e.shiftKey ? sel.c0 : at.c, r1: rows - 1, c1: at.c, by: 'cols' }); return start('cols') }
    if (at.c < 0) { setPicked({ r0: e.shiftKey ? sel.r0 : at.r, c0: 0, r1: at.r, c1: cols - 1, by: 'rows' }); return start('rows') }
    if (e.pointerType !== 'mouse') return start('pan') // a finger scrolls; the dot stretches the selection
    setPicked(e.shiftKey ? { ...sel, r1: at.r, c1: at.c } : { r0: at.r, c0: at.c, r1: at.r, c1: at.c })
    start('cells')
  }

  const onMove = (e: RPointerEvent) => {
    const before = pointers.current.get(e.pointerId)
    if (!before) return
    const p = local(e)
    if (pointers.current.size === 2) {
      const other = [...pointers.current].find(([id]) => id !== e.pointerId)![1]
      const dist = (a: Point) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y))
      const k = dist(p) / dist(before), mid = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 }
      move((v) => { const n = zoomAt(v, v.z * k, mid.x, mid.y); return { ...n, x: n.x - (p.x - before.x) / 2, y: n.y - (p.y - before.y) / 2 } })
    }
    pointers.current.set(e.pointerId, p)
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.hypot(p.x - d.from.x, p.y - d.from.y) < 6) return
    d.moved = true
    const dx = p.x - d.last.x, dy = p.y - d.last.y
    d.last = p
    if (d.kind === 'pan') return move((v) => ({ ...v, x: v.x - dx, y: v.y - dy }))
    // Near an edge the grid follows, so a selection can go past what's on screen.
    const push = (n: number, lo: number, hi: number) => (n > hi - 16 ? 14 : n < lo + 8 ? -14 : 0)
    move((v) => ({ ...v, x: v.x + (d.kind === 'rows' ? 0 : push(p.x, HEAD_W, size.w)), y: v.y + (d.kind === 'cols' ? 0 : push(p.y, HEAD_H, size.h)) }))
    const c = Math.min(cols - 1, Math.max(0, Math.floor((p.x - HEAD_W + view.x) / (W * view.z)))), r = Math.min(rows - 1, Math.max(0, Math.floor((p.y - HEAD_H + view.y) / (H * view.z))))
    setPicked((s) => ({ ...s, ...(d.kind !== 'cols' && { r1: r }), ...(d.kind !== 'rows' && { c1: c }) }))
  }

  const up = (e: RPointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return
    const d = drag.current
    drag.current = null
    if (!d || d.moved || e.type === 'pointercancel') { tap.current = null; return }
    const at = cellAt(d.from.x, d.from.y, view, grid)
    if (!at || at.r < 0 || at.c < 0) return
    if (e.pointerType !== 'mouse') { haptic('tap'); setPicked({ r0: at.r, c0: at.c, r1: at.r, c1: at.c }) }
    const last = tap.current, twice = last && last.r === at.r && last.c === at.c && e.timeStamp - last.at < 350
    tap.current = twice ? null : { ...at, at: e.timeStamp }
    if (twice) change(setPanels(grid, { r0: at.r, c0: at.c, r1: at.r, c1: at.c }, !grid[at.r]![at.c])) // double tap: add or remove one panel
  }

  const key = (e: KeyboardEvent) => {
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]
    const cmd = e.ctrlKey || e.metaKey, k = e.key.toLowerCase()
    if (step) {
      const r = Math.min(rows - 1, Math.max(0, sel.r1 + step[0]!)), c = Math.min(cols - 1, Math.max(0, sel.c1 + step[1]!))
      setPicked(e.shiftKey ? { ...sel, r1: r, c1: c } : { r0: r, c0: c, r1: r, c1: c })
      move((v) => { // keep that cell on screen
        const cw = W * v.z, ch = H * v.z
        return { ...v, x: Math.min(c * cw, Math.max(v.x, (c + 1) * cw - (size.w - HEAD_W))), y: Math.min(r * ch, Math.max(v.y, (r + 1) * ch - (size.h - HEAD_H))) }
      })
    } else if (e.key === ' ' && (e.shiftKey || cmd)) setPicked({ ...sel, by: e.shiftKey ? 'rows' : 'cols' }) // as in a spreadsheet
    else if (e.key === 'Enter' || e.key === ' ') change(setPanels(grid, span, !full))
    else if (e.key === 'Delete' || e.key === 'Backspace') change(setPanels(grid, span, false))
    else if (cmd && (k === 'y' || (k === 'z' && e.shiftKey))) redo()
    else if (cmd && k === 'z') undo()
    else if (cmd && k === 'a') setPicked({ r0: 0, c0: 0, r1: rows - 1, c1: cols - 1 })
    else return
    e.preventDefault()
  }

  const centreOn = (e: RPointerEvent<HTMLCanvasElement>) => {
    const p = within(e.currentTarget, e)
    move((v) => ({ ...v, x: (p.x / mapScale) * v.z - (size.w - HEAD_W) / 2, y: (p.y / mapScale) * v.z - (size.h - HEAD_H) / 2 }))
  }

  const only = cells === 1 ? grid[span.r0]![span.c0] : null, some = grid.some((row, r) => r >= span.r0 && r <= span.r1 && row.some((p, c) => p && c >= span.c0 && c <= span.c1))
  const works = only?.serial ? panelWorks(only.serial) : undefined
  const first = `${colName(span.c0)}${span.r0 + 1}`
  const strings = stringsOf(grid), left = withoutString(grid)
  const nRows = span.r1 - span.r0 + 1, nCols = span.c1 - span.c0 + 1, many = (n: number, one: string) => (n > 1 ? `${n} ${one}s` : one)
  return (
    <div className="site-layout">
      <div className="site-layout__status t-14-medium">
        <span role="status">{cells > 1 ? `${first}:${colName(span.c1)}${span.r1 + 1} · ${cells} cells` : [first, only ? only.string && stringName(only.string) : 'Empty', only?.serial].filter(Boolean).join(' · ')}
          {/* The picture shows these; a screen reader can't see it. */}
          {only && <span className="visually-hidden">{only.flat ? ', Horizontal' : ', Vertical'}{works === undefined ? '' : works ? ', Working' : ', Not Working'}</span>}</span>
        <span>{target ? `${total} of ${target} panels placed` : `${total} ${total === 1 ? 'panel' : 'panels'}`}</span>
      </div>
      <div className="site-layout__stage">
        <canvas ref={canvas} className="site-layout__grid" tabIndex={0} role="application"
          aria-label={`Panel layout, ${rows} rows and ${cols} columns. Arrow keys move, Shift and arrows select more, Enter adds or removes panels.`}
          onPointerDown={down} onPointerMove={onMove} onPointerUp={up} onPointerCancel={up} onKeyDown={key} />
        <div className="site-layout__zoom">
          <IconButton size={32} icon={MinusIcon} label="Zoom Out" onClick={() => zoom(1 / 1.3)} />
          <IconButton size={32} icon={AddIcon} label="Zoom In" onClick={() => zoom(1.3)} />
        </div>
        <canvas ref={map} className="site-layout__map" style={{ width: mapW, height: mapH }} aria-hidden
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); centreOn(e) }} onPointerMove={(e) => { if (e.buttons) centreOn(e) }} />
      </div>
      {stringing && (
        <div className="site-layout__strings" role="group" aria-label="Strings">
          <p className="t-12-regular text-secondary" role="status">{!strings.length ? 'A string is a group of panels wired together. Select its panels, then tap its name.'
            : left ? `${left} ${left === 1 ? 'panel has' : 'panels have'} no string yet` : 'Every panel has a string'}</p>
          <div>
            {Array.from({ length: Math.max(2, (strings.at(-1) ?? 0) + 1) }, (_, i) => i + 1).map((n) => (
              <button key={n} type="button" className="site-layout__string t-14-medium" style={{ background: stringFill(n) }} disabled={!some}
                onClick={() => { haptic('tap'); change(setString(grid, span, n)) }}>{stringName(n)}</button>
            ))}
            <button type="button" className="site-layout__string t-14-medium" disabled={!some} onClick={() => { haptic('tap'); change(setString(grid, span, undefined)) }}>None</button>
          </div>
        </div>
      )}
      <div className="site-layout__tools" role="toolbar" aria-label="Layout Tools">
        <Tool icon={<UndoLeftIcon />} label="Undo" disabled={!past.length} onClick={undo} />
        <Tool icon={<UndoRightIcon />} label="Redo" disabled={!next.length} onClick={redo} />
        <span className="site-layout__divider" aria-hidden />
        <Tool icon={full ? <EraserIcon /> : <AddSquareIcon />} label={`${full ? 'Remove' : 'Add'} ${cells > 1 ? 'Panels' : 'Panel'}`} tone={full ? 'danger' : 'brand'} onClick={() => change(setPanels(grid, span, !full))} />
        <Tool icon={<RestartIcon />} label={cells > 1 ? 'Rotate Panels' : 'Rotate Panel'} disabled={!some} onClick={() => change(turnPanels(grid, span))} />
        <Tool icon={<LinkIcon />} label="Set String" pressed={stringing} disabled={!total} onClick={() => setStringing(!stringing)} />
        {!by && <Tool icon={<QrCodeIcon />} label={only?.serial ? 'Panel Info' : 'Scan QR'} disabled={cells > 1} onClick={() => setAsking({ r: span.r0, c: span.c0 })} />}
        {by !== 'cols' && <Tool icon={<LineIcon />} label={`Add ${many(nRows, 'Row')}`} disabled={rows >= MAX_SIDE} onClick={() => change(addRows(grid, span))} />}
        {by !== 'rows' && <Tool icon={<LineIcon column />} label={`Add ${many(nCols, 'Column')}`} disabled={cols >= MAX_SIDE} onClick={() => change(addCols(grid, span))} />}
        {by === 'rows' && <Tool icon={<LineIcon minus />} label={`Delete ${many(nRows, 'Row')}`} tone="danger" disabled={nRows === rows} onClick={() => change(deleteRows(grid, span))} />}
        {by === 'cols' && <Tool icon={<LineIcon column minus />} label={`Delete ${many(nCols, 'Column')}`} tone="danger" disabled={nCols === cols} onClick={() => change(deleteCols(grid, span))} />}
      </div>
      {asking && ask({ name: `${colName(asking.c)}${asking.r + 1}`, serial: grid[asking.r]?.[asking.c]?.serial, onSave: (x) => change(setSerial(grid, asking, x)), onClose: () => setAsking(null) })}
    </div>
  )
}

/** A toolbar button: icon over its name, which breaks before its last word so every name takes two short lines. */
function Tool({ icon, label, tone, pressed, disabled, onClick }: { icon: ReactNode; label: string; tone?: 'brand' | 'danger'; pressed?: boolean; disabled?: boolean; onClick: () => void }) {
  const at = label.lastIndexOf(' ')
  return (
    <button type="button" className="site-layout__tool t-12-medium" data-tone={tone} aria-expanded={pressed} disabled={disabled} onClick={() => { haptic('tap'); onClick() }}>
      {icon}<span>{at < 0 ? label : <>{label.slice(0, at)} <br />{label.slice(at + 1)}</>}</span>
    </button>
  )
}

/** A row or column with a plus or minus beside it; the icon set has none. */
const LineIcon = ({ column, minus }: { column?: boolean; minus?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden>
    <g transform={column ? 'rotate(-90 12 12)' : undefined}><rect x={3} y={3.5} width={18} height={7} rx={2} /><path d={minus ? (column ? 'M12 14v6' : 'M9 17h6') : 'M9 17h6M12 14v6'} /></g>
  </svg>
)
