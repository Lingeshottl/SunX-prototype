import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { animate, AnimatePresence, motion, useDragControls, useMotionValue, useReducedMotion, useSpring, useTransform, type PanInfo } from 'motion/react'
import { useLocation, useNavigate } from 'react-router'
import { PanelLosses, PanelRoof, PickedFacts, TodayCard } from '../../../components/PanelsView'
import { DRAWER } from '../../components/Overlay'
import { Stat } from '../home/Home'
import { haptic } from '../../../lib/haptics'
import type { Panels } from '../../../lib/devices'
import { usePanelSerial } from '../../../screens/devices/usePanelSerial'
import { PanelSerial } from '../addplant/parts'
import { Section, type useDevices } from './Devices'

const TEASER = 98 // px of the next card left showing while the sheet is down: today's energy, and that there is more under it
const BEND = 20 // degrees each half of the handle turns to make a chevron
const FIRST_HINT = 800, IDLE_HINT = 10_000 // ms before the drag hint: for someone who hasn't raised the sheet yet, and after a quiet spell
let raisedBefore = false // shortcut: forgotten on reload, like the rest of the prototype; save it on the phone once the app keeps settings

/** Whether the sheet is up. It's in the address, so coming back from Device Information keeps it up, and raising it is a step in the history, so the phone's back button lowers it. */
export function useSheetUp() {
  const nav = useNavigate(), loc = useLocation(), params = new URLSearchParams(loc.search), up = params.get('view') === 'details'
  const setUp = (v: boolean) => {
    if (v === up) return
    if (!v && loc.state?.raised) { nav(-1); return }
    if (v) params.set('view', 'details'); else params.delete('view')
    nav({ search: params.toString() }, { replace: !v, state: v ? { ...loc.state, raised: true } : loc.state })
  }
  return [up, setUp] as const
}

/** Solar Panels: the roof fills the page. The figures sit in a sheet that is always there, unlike BottomSheet, whose look and motion it shares; dragged up, it shows today's energy, dust and shade. */
export function PanelsPage({ d, data, banners, children }: { d: Panels; data: ReturnType<typeof useDevices>; banners: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useSheetUp()
  const [picked, setPicked] = useState<string[]>([])
  const { onAdd, ask } = usePanelSerial(d, data)

  const sheet = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null), content = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ peek: 0, down: 0 }) // peek: what shows when it's down; down: how far that is from the top
  const y = useMotionValue(2000), placed = useRef(false), drag = useDragControls(), dragged = useRef(false), still = useReducedMotion()
  useLayoutEffect(() => {
    const measure = () => { const peek = head.current!.offsetTop + head.current!.offsetHeight + TEASER; setSize({ peek, down: Math.max(0, sheet.current!.offsetHeight - peek) }) }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(sheet.current!); ro.observe(head.current!)
    return () => ro.disconnect()
  }, [])
  const settle = (up: boolean) => animate(y, up ? 0 : size.down, { duration: still ? 0 : 0.4, ease: DRAWER })
  useEffect(() => {
    if (!size.peek) return
    if (!placed.current) { placed.current = true; y.set(open ? 0 : size.down); return } // no slide when the page opens
    if (!open) content.current!.scrollTop = 0
    const a = settle(open)
    return () => a.stop()
  }, [open, size.down]) // eslint-disable-line react-hooks/exhaustive-deps

  const bend = useSpring(0, { stiffness: 500, damping: 32 }), left = useTransform(bend, (b) => -b * BEND), right = useTransform(bend, (b) => b * BEND) // 1: up chevron, -1: down
  const bendTo = (b: number) => { if (!still) bend.set(b) }

  const [hint, setHint] = useState(false), raised = useRef(false)
  useEffect(() => {
    if (open) { raisedBefore = raised.current = true; setHint(false); return }
    if (raised.current) return // they've found it on this visit
    let t = setTimeout(() => setHint(true), raisedBefore ? IDLE_HINT : FIRST_HINT)
    const touched = () => { setHint(false); clearTimeout(t); t = setTimeout(() => setHint(true), IDLE_HINT) }
    window.addEventListener('pointerdown', touched); window.addEventListener('keydown', touched)
    return () => { clearTimeout(t); window.removeEventListener('pointerdown', touched); window.removeEventListener('keydown', touched) }
  }, [open])
  useEffect(() => { bendTo(hint ? 1 : 0) }, [hint]) // eslint-disable-line react-hooks/exhaustive-deps

  const onDragEnd = (_: unknown, i: PanInfo) => {
    setTimeout(() => { dragged.current = false }, 50) // after the click the drag ends in, so a key press on the handle still works
    bendTo(0)
    const up = Math.abs(i.velocity.y) > 400 ? i.velocity.y < 0 : y.get() < size.down / 2
    if (up === open) settle(up); else { haptic('tap'); setOpen(up) }
  }
  const toggle = () => { if (dragged.current) return; haptic('tap'); setOpen(!open) }
  const start = (e: PointerEvent) => drag.start(e)
  // Up and at its top, a pull down lowers the sheet; anywhere else the cards scroll. The charts keep their own touch.
  const pull = (e: PointerEvent) => { if (content.current!.scrollTop <= 0 && !(e.target as Element).closest('.pv-plot')) start(e) }
  const losses = <PanelLosses set={d.panels} />

  return <>
    <div className="panels-canvas" style={{ '--peek': `${size.peek}px` } as CSSProperties} onClick={(e) => { if (!(e.target as Element).closest('button')) setPicked([]) }}>
      {banners}
      <PanelRoof set={d.panels} picked={picked} onPick={setPicked} />
    </div>
    <motion.section ref={sheet} className="sheet panels-sheet" aria-label="Panel Details" style={{ y }}
      drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: size.down }} dragElastic={0.05} dragMomentum={false}
      onDragStart={() => { dragged.current = true }} onDrag={(_, i) => { if (Math.abs(i.delta.y) >= 1) bendTo(i.delta.y < 0 ? 1 : -1) }} onDragEnd={onDragEnd}
      onPointerUp={() => { if (!dragged.current) settle(open) }}>{/* touching a moving sheet stops it; letting go sends it on */}
      <button type="button" className="sheet__grip panels-sheet__grip" aria-expanded={open} aria-label={open ? 'Show Less' : 'Show More'} onPointerDown={start} onClick={toggle}>
        <span><motion.i style={{ rotate: left }} /><motion.i style={{ rotate: right }} /></span>
      </button>
      <AnimatePresence>
        {hint && <motion.p className="panels-hint t-14-medium" aria-hidden initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.2 }}>Drag up to see more details</motion.p>}
      </AnimatePresence>
      {/* While it's down, the part showing pulls the sheet up instead of scrolling. */}
      <div ref={content} className="panels-sheet__content" data-open={open || undefined} data-top="" onScroll={(e) => e.currentTarget.toggleAttribute('data-top', e.currentTarget.scrollTop <= 0)}
        onPointerDown={open ? pull : start} onClick={open ? undefined : (e) => { if (!(e.target as Element).closest('button')) toggle() }}>
        <div ref={head} aria-live="polite">
          {picked.length ? <PickedFacts set={d.panels} picked={picked} onAdd={onAdd} /> : (
            <div className="home-card"><div className="home-card__text">
              {d.powerKw === null ? <span className="t-17-semibold">Not available</span> : <Stat value={d.powerKw.toFixed(1)} unit="kW" size="t-32-semibold" unitSize="t-17-regular" />}
              <span className="t-14-regular text-secondary">Being Produced Now</span>
            </div></div>
          )}
        </div>
        <div className="pv-stack" inert={!open}>
          <TodayCard day={d.panels.day} todayKwh={d.todayKwh} />
          {d.failed ? <Section failed>{losses}</Section> : losses}
          <div className="menu-list">{children}</div>
        </div>
      </div>
    </motion.section>
    {ask && <PanelSerial {...ask} />}
  </>
}
