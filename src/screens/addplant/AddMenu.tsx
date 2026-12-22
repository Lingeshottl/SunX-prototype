import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AddIcon, BatteryChargeIcon, CpuBoltIcon, SunIcon, WiFiRouterMinimalisticIcon } from '@solar-icons/react/linear'
import type { IconType } from '../../components/Button'
import type { DeviceKind } from '../../lib/devices'
import { haptic } from '../../lib/haptics'
import './addplant.css'

export const DEVICE_ICON: Record<DeviceKind, IconType> = { inverter: CpuBoltIcon, logger: WiFiRouterMinimalisticIcon, battery: BatteryChargeIcon, panels: SunIcon }
const ITEMS: { kind: DeviceKind; label: string }[] = [
  { kind: 'inverter', label: 'Inverter' }, { kind: 'logger', label: 'Data Logger' }, { kind: 'battery', label: 'Battery' }, { kind: 'panels', label: 'Solar Panels' },
]
const SPRING = { type: 'spring', duration: 0.35, bounce: 0.2 } as const
const STAGGER = [0, 0.03, 0.05, 0.07] // short and uneven, so the tiles read as one spread rather than a queue

/** The + that spreads into a glass grid of device types (reference: feralui.dev Tab Bar — glass, pinch, spread, spring).
 *  `added` kinds are at their limit (one inverter, one data logger) and are disabled. `hero`: the empty state's large +. */
// header: a header + that drops the same grid down from the top right (Devices).
export function AddMenu({ added, onPick, hero, header }: { added: DeviceKind[]; onPick: (k: DeviceKind) => void; hero?: boolean; header?: boolean }) {
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const fab = useRef<HTMLButtonElement>(null), grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    grid.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); fab.current?.focus() } }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open])
  const pick = (k: DeviceKind) => { haptic('tap'); setOpen(false); onPick(k) }

  return <>
    <AnimatePresence>
      {open && <motion.div key="scrim" className="add-menu__scrim" aria-hidden onClick={() => setOpen(false)}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }} transition={{ duration: 0.2 }} />}
    </AnimatePresence>
    <div className={`add-menu${hero ? ' add-menu--hero' : ''}${header ? ' add-menu--header' : ''}`} data-open={open || undefined}>
      <AnimatePresence>
        {open && (
          <motion.div key="grid" ref={grid} className="add-menu__grid" role="menu" aria-label="Add a Device"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5, y: header ? -24 : 24, filter: 'blur(6px)' }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: 'blur(0px)', transition: reduce ? { duration: 0.15 } : SPRING }}
            exit={reduce ? { opacity: 0, transition: { duration: 0.1 } } : { opacity: 0, scale: 0.7, y: header ? -16 : 16, filter: 'blur(4px)', transition: { duration: 0.16, ease: [0.23, 1, 0.32, 1] } }}>
            {ITEMS.map((x, i) => {
              const I = DEVICE_ICON[x.kind], done = added.includes(x.kind)
              return (
                <motion.button key={x.kind} type="button" role="menuitem" className="add-menu__tile" disabled={done} onClick={() => pick(x.kind)}
                  initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: done ? 0.4 : 1, y: 0, transition: { ...SPRING, delay: STAGGER[i] } }}> {/* dimmed here: motion's inline opacity beats CSS */}
                  <I />
                  <span className="t-12-medium">{x.label}</span>
                </motion.button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
      <button ref={fab} type="button" className={header ? 'header__action' : 'add-menu__fab'} data-filled={header || undefined} aria-haspopup="menu" aria-expanded={open} aria-label={open ? 'Close' : 'Add Device'}
        onClick={() => { haptic('tap'); setOpen(!open) }}>
        <AddIcon />
      </button>
    </div>
  </>
}
