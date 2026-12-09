import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react'
import { AltArrowDownIcon, CheckIcon, CheckCircleIcon, DangerCircleIcon, InfoCircleIcon, DangerTriangleIcon } from '@solar-icons/react/linear'
import { haptic } from '../lib/haptics'
import { Header } from './Display'
import type { IconType } from './Button'

const DRAWER = [0.32, 0.72, 0, 1] as const // iOS-like drawer curve
const EASE_OUT = [0.23, 1, 0.32, 1] as const // matches --ease-out
// overlay-root lives inside PhoneFrame's viewport; it exists after first commit, and overlays only open after that.
const portal = (node: ReactNode) => { const el = document.getElementById('overlay-root'); return el ? createPortal(node, el) : null }

// Shared modal behaviour: portal into the phone viewport, Escape closes, focus moves in and returns on close.
function useModal(open: boolean, onClose: () => void) {
  const panel = useRef<HTMLDivElement>(null)
  // Callers pass inline onClose; reading it through a ref keeps the effect to open/close, so a re-render never steals focus.
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true }) // the panel starts off-screen; a plain focus() scrolls the screen behind it
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); prev?.focus({ preventScroll: true }) }
  }, [open])
  return panel
}

const Scrim = ({ onClick, className = '' }: { onClick: () => void; className?: string }) => (
  <motion.div className={`scrim ${className}`} onClick={onClick}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
)

// label: accessible name for sheets that show no title (Figma picker and member sheets).
type SheetProps = { open: boolean; onClose: () => void; title?: string; label?: string; children: ReactNode; footer?: ReactNode; className?: string }

export function BottomSheet({ open, onClose, title, label, children, footer, className = '' }: SheetProps) {
  const panel = useModal(open, onClose)
  const titleId = useId()
  const drag = useDragControls()
  const onDragEnd = (_: unknown, i: PanInfo) => { if (i.offset.y > 100 || i.velocity.y > 500) onClose() }
  return portal(
    <AnimatePresence>
      {open && <div className="overlay overlay--sheet">
        <Scrim onClick={onClose} />
        <motion.div ref={panel} tabIndex={-1} role="dialog" aria-modal aria-labelledby={title ? titleId : undefined} aria-label={title ? undefined : label}
          className={`sheet ${className}`}
          initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ duration: 0.4, ease: DRAWER }}
          drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }} onDragEnd={onDragEnd}>
          {/* Drag only from the header so scrolling content (lists, date wheel) never moves the sheet. */}
          <div className="sheet__grip" onPointerDown={(e) => drag.start(e)}>
            {title !== undefined && <div id={titleId}><Header variant="sheet" title={title} onClose={onClose} /></div>}
          </div>
          <div className="sheet__content">{children}</div>
          {footer && <div className="sheet__footer">{footer}</div>}
        </motion.div>
      </div>}
    </AnimatePresence>,
  )
}

type DialogProps = { open: boolean; onClose: () => void; title: string; children?: ReactNode; actions: ReactNode; center?: boolean }

export function Dialog({ open, onClose, title, children, actions, center }: DialogProps) {
  const panel = useModal(open, onClose)
  const titleId = useId(), bodyId = useId()
  return portal(
    <AnimatePresence>
      {open && <div className="overlay overlay--dialog">
        <Scrim onClick={onClose} />
        <motion.div ref={panel} tabIndex={-1} role="alertdialog" aria-modal aria-labelledby={titleId} aria-describedby={children ? bodyId : undefined}
          className="dialog" data-center={center || undefined} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}>
          <div className="dialog__text">
            <h2 id={titleId} className="t-19-semibold">{title}</h2>
            {children && <div id={bodyId} className="t-14-regular text-secondary">{children}</div>}
          </div>
          <div className="dialog__actions">{actions}</div>
        </motion.div>
      </div>}
    </AnimatePresence>,
  )
}

// ---- Toast ----
type ToastTone = 'info' | 'success' | 'warning' | 'error'
type ToastItem = { id: number; tone: ToastTone; message: string; description?: string }
const TOAST_ICON: Record<ToastTone, IconType> = { info: InfoCircleIcon, success: CheckCircleIcon, warning: DangerTriangleIcon, error: DangerCircleIcon }
const ToastCtx = createContext<(t: Omit<ToastItem, 'id'>) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

// Render as a direct child of the app viewport (no portal) so the live region exists before the first toast.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null)
  const show = useCallback((t: Omit<ToastItem, 'id'>) => {
    haptic(t.tone === 'error' ? 'error' : t.tone === 'success' ? 'success' : 'tap')
    setToast({ ...t, id: Date.now() })
  }, [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(id)
  }, [toast])
  const I = toast && TOAST_ICON[toast.tone]
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        <AnimatePresence mode="popLayout">
          {toast && I && <motion.div key={toast.id} className="toast" data-tone={toast.tone}
            initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '100%', opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE_OUT }} onClick={() => setToast(null)}>
            <I className="toast__icon" />
            <div className="toast__content">
              <p className="t-14-medium">{toast.message}</p>
              {toast.description && <p className="t-12-regular toast__desc">{toast.description}</p>}
            </div>
          </motion.div>}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}

// ---- Select (dropdown) ----
type Option = { value: string; label: string }
// Pass an array value for multi-select: the menu stays open and each pick toggles; the last ticked option cannot be unticked.
type SelectProps = { label?: string; value: string | string[] | null; onChange: (v: any) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  options: Option[]; placeholder?: string; error?: string }

export function Select({ label, value, onChange, options, placeholder = 'Select', error }: SelectProps) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown); window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open])
  const multi = Array.isArray(value)
  const on = (v: string) => (multi ? value.includes(v) : v === value)
  const picked = options.filter((o) => on(o.value))
  const text = multi && picked.length > 1 ? (picked.length === options.length ? 'All' : `${picked.length} selected`) : picked[0]?.label
  const pick = (v: string) => {
    haptic('tap')
    if (!multi) { onChange(v); setOpen(false); return }
    const next = on(v) ? value.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || value.includes(x))
    if (next.length) onChange(next)
  }
  return (
    <div className="field select" ref={box} data-error={!!error || undefined}>
      {label && <span id={`${id}-l`} className="field__label t-14-semibold">{label}</span>}
      <button type="button" className="field__box field__box--48 select__trigger" aria-haspopup="listbox" aria-expanded={open}
        aria-labelledby={label ? `${id}-l ${id}-v` : undefined} onClick={() => { haptic('tap'); setOpen(!open) }}>
        <span id={`${id}-v`} className="field__input t-17-medium" data-placeholder={!text || undefined}>{text ?? placeholder}</span>
        <AltArrowDownIcon className="select__chevron" data-open={open || undefined} />
      </button>
      {error && <p className="field__note t-12-regular" role="alert">{error}</p>}
      <AnimatePresence>
        {open && <motion.ul role="listbox" aria-multiselectable={multi || undefined} className="select__menu" aria-labelledby={label ? `${id}-l` : undefined}
          initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.15, ease: EASE_OUT }}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={on(o.value)}>
              <button type="button" className="select__option t-14-medium" autoFocus={on(o.value) && o.value === picked[0].value}
                onClick={() => pick(o.value)}>
                {o.label}{on(o.value) && <CheckIcon />}
              </button>
            </li>
          ))}
        </motion.ul>}
      </AnimatePresence>
    </div>
  )
}
