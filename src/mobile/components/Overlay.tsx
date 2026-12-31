import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react'
import { AltArrowDownIcon, CheckIcon, CheckCircleIcon, DangerCircleIcon, InfoCircleIcon, DangerTriangleIcon, MagnifierIcon } from '@solar-icons/react/linear'
import { haptic } from '../../lib/haptics'
import { Header } from './Display'
import { Button, type IconType } from '../../components/Button'
import { Input } from './Field'

export const DRAWER = [0.32, 0.72, 0, 1] as const // iOS-like drawer curve
const EASE_OUT = [0.23, 1, 0.32, 1] as const // matches --ease-out
// overlay-root lives inside PhoneFrame's viewport; it exists after first commit, and overlays only open after that.
export const portal = (node: ReactNode) => { const el = document.getElementById('overlay-root'); return el ? createPortal(node, el) : null }

// Shared modal behaviour: portal into the phone viewport, Escape closes, focus moves in and returns on close.
export function useModal(open: boolean, onClose: () => void) {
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

// ---- Dropdowns: a form field (Select: a menu, or a PickSheet when long or multi-select) or a filter chip (FilterChip: always a PickSheet) ----
type Option = { value: string; label: string }
const DROPDOWN_MAX = 10 // more options than this open in a sheet with a search box

/** Options in a bottom sheet: radio rows (tick boxes when `multi`), applied only by Done. `reset`: the value Reset goes back to; no Reset button without it. */
export function PickSheet({ open, onClose, title, options, value, onDone, multi, reset }: {
  open: boolean; onClose: () => void; title: string; options: Option[]; value: string[]; onDone: (v: string[]) => void; multi?: boolean; reset?: string
}) {
  const [draft, setDraft] = useState(value)
  const [query, setQuery] = useState('')
  const [was, setWas] = useState(open)
  if (open !== was) { setWas(open); if (open) { setDraft(value); setQuery('') } } // every opening starts from the applied value
  const pick = (v: string) => {
    haptic('tap')
    if (!multi) { setDraft([v]); return }
    const next = draft.includes(v) ? draft.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || draft.includes(x))
    if (next.length) setDraft(next) // the last ticked option stays on
  }
  const long = options.length > DROPDOWN_MAX
  const q = query.trim().toLowerCase(), found = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  return (
    <BottomSheet open={open} onClose={onClose} title={title} footer={<>
      {reset !== undefined && <Button variant="secondary" disabled={draft[0] === reset} onClick={() => setDraft([reset])}>Reset</Button>}
      <Button disabled={!draft.length} onClick={() => { onDone(draft); onClose() }}>Done</Button>
    </>}>
      {long && <Input aria-label="Search" placeholder="Search" type="search" autoComplete="off" leadingIcon={MagnifierIcon} value={query} onChange={(e) => setQuery(e.target.value)} />}
      <div className={long ? 'select__results' : undefined}>
        {found.length > 0
          ? <div className="pick-list" role={multi ? 'group' : 'radiogroup'} aria-label={title}>
              {found.map((o) => {
                const on = draft.includes(o.value)
                return (
                  <button key={o.value} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={on} className="pick-list__item t-17-medium" onClick={() => pick(o.value)}>
                    {o.label}
                    {multi ? <span className="checkbox checkbox--20" aria-hidden><span className="checkbox__box" data-checked={on || undefined}><CheckIcon /></span></span> : <i className="pick-list__radio" />}
                  </button>
                )
              })}
            </div>
          : <p className="t-14-regular text-secondary" role="status">No results for “{query.trim()}”</p>}
      </div>
    </BottomSheet>
  )
}

/** A small filter dropdown. The first option means "no filter": Reset goes back to it, and any other turns the chip blue. */
export function FilterChip({ title, value, onChange, options }: { title: string; value: string; onChange: (v: string) => void; options: Option[] }) {
  const [open, setOpen] = useState(false)
  const all = options[0].value
  return <>
    <button type="button" className="chip chip--filter" aria-haspopup="dialog" aria-expanded={open} data-on={value !== all || undefined} onClick={() => { haptic('tap'); setOpen(true) }}>
      <span>{options.find((o) => o.value === value)?.label}</span><AltArrowDownIcon />
    </button>
    <PickSheet open={open} onClose={() => setOpen(false)} title={title} options={options} value={[value]} reset={all} onDone={([v]) => onChange(v)} />
  </>
}

// Pass an array value for multi-select.
type SelectProps = { label?: string; value: string | string[] | null; onChange: (v: any) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  options: Option[]; placeholder?: string; error?: string; disabled?: boolean }

/** A form field that picks from a list. Up to 10 options drop down from the field; more, or any multi-select, open a PickSheet. For filters use FilterChip. */
export function Select({ label, value, onChange, options, placeholder = 'Select', error, disabled }: SelectProps) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLUListElement>(null)
  const id = useId()
  const multi = Array.isArray(value), current = multi ? value : value === null ? [] : [value]
  const sheet = multi || options.length > DROPDOWN_MAX
  useEffect(() => {
    if (!open || sheet) return
    menu.current?.scrollIntoView({ block: 'nearest' }) // a field low on the page: bring its whole menu into view
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown); window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open, sheet])
  const picked = options.filter((o) => current.includes(o.value))
  const text = picked.length > 1 ? (picked.length === options.length ? 'All' : `${picked.length} selected`) : picked[0]?.label
  return (
    <div className="field select" ref={box} data-error={!!error || undefined} data-disabled={disabled || undefined}>
      {label && <span id={`${id}-l`} className="field__label t-14-semibold">{label}</span>}
      <button type="button" role="combobox" disabled={disabled} className="field__box field__box--48 select__trigger" aria-haspopup={sheet ? 'dialog' : 'listbox'} aria-expanded={open}
        aria-invalid={!!error || undefined} aria-labelledby={label ? `${id}-l ${id}-v` : undefined} onClick={() => { haptic('tap'); setOpen(!open) }}>
        <span id={`${id}-v`} className="field__input t-17-medium" data-placeholder={!text || undefined}>{text ?? placeholder}</span>
        <AltArrowDownIcon className="select__chevron" data-open={open || undefined} />
      </button>
      {error && <p className="field__note t-12-regular" role="alert">{error}</p>}
      <AnimatePresence>
        {open && !sheet && <motion.ul ref={menu} role="listbox" className="select__menu" aria-labelledby={label ? `${id}-l` : undefined}
          initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.15, ease: EASE_OUT }}>
          {options.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" className="select__option t-14-medium" autoFocus={o.value === value} onClick={() => { haptic('tap'); onChange(o.value); setOpen(false) }}>
                {o.label}{o.value === value && <CheckIcon />}
              </button>
            </li>
          ))}
        </motion.ul>}
      </AnimatePresence>
      {sheet && <PickSheet open={open} onClose={() => setOpen(false)} title={label ?? placeholder} options={options} value={current} multi={multi} onDone={(v) => onChange(multi ? v : v[0])} />}
    </div>
  )
}
