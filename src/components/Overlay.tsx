import { Children, createContext, Fragment, isValidElement, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AltArrowDownIcon, CheckIcon, CheckCircleIcon, DangerCircleIcon, InfoCircleIcon, DangerTriangleIcon, MagnifierIcon } from '@solar-icons/react/linear'
import { haptic } from '../lib/haptics'
import { Header } from './Display'
import type { IconType } from './Button'
import { Input } from './Field'

const EASE_OUT = [0.23, 1, 0.32, 1] as const // matches --ease-out
// overlay-root is part of AppShell; it exists after first commit, and overlays only open after that.
const portal = (node: ReactNode) => { const el = document.getElementById('overlay-root'); return el ? createPortal(node, el) : null }
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

// Open layers, bottom to top. Only the top one answers Escape and Tab, so a menu inside a dialog closes on its own.
const layers: object[] = []

/** Everything floating over the page: Escape closes the top one, Tab stays inside it, focus moves in and returns on close. */
export function useLayer<T extends HTMLElement = HTMLDivElement>(open: boolean, onClose: () => void) {
  const panel = useRef<T>(null)
  // Callers pass inline onClose; reading it through a ref keeps the effect to open/close, so a re-render never steals focus.
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const self = {}, prev = document.activeElement as HTMLElement | null
    layers.push(self)
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (layers.at(-1) !== self) return
      if (e.key === 'Escape') { e.preventDefault(); close.current() }
      if (e.key !== 'Tab' || !panel.current) return
      const all = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.checkVisibility())
      const first = all[0], last = all.at(-1), at = document.activeElement
      if (!first || !last) { e.preventDefault(); return }
      if (e.shiftKey ? at === first || at === panel.current : at === last) { e.preventDefault(); (e.shiftKey ? last : first).focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); layers.splice(layers.indexOf(self), 1); prev?.focus({ preventScroll: true }) }
  }, [open])
  return panel
}

const Scrim = ({ onClick, className = '' }: { onClick: () => void; className?: string }) => (
  <motion.div className={`scrim ${className}`} onClick={onClick}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
)

// label: accessible name for a modal that shows no title. size: sm 440, md 560, lg 760 wide.
type ModalProps = { open: boolean; onClose: () => void; title?: string; label?: string; children: ReactNode; footer?: ReactNode; className?: string; size?: 'sm' | 'md' | 'lg' }

/** A centred modal. On a phone it sits on the bottom edge, within reach of the thumb. */
export function Modal({ open, onClose, title, label, children, footer, className = '', size = 'sm' }: ModalProps) {
  const panel = useLayer(open, onClose)
  const titleId = useId()
  return portal(
    <AnimatePresence>
      {open && <div className="overlay overlay--modal">
        <Scrim onClick={onClose} />
        <motion.div ref={panel} tabIndex={-1} role="dialog" aria-modal aria-labelledby={title ? titleId : undefined} aria-label={title ? undefined : label}
          className={`modal modal--${size} ${className}`}
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12, transition: { duration: 0.12 } }} transition={{ duration: 0.2, ease: EASE_OUT }}>
          {title !== undefined && <div id={titleId}><Header variant="modal" title={title} onClose={onClose} /></div>}
          <div className="modal__content">{children}</div>
          {footer && <div className="modal__footer">{footer}</div>}
        </motion.div>
      </div>}
    </AnimatePresence>,
  )
}

type DialogProps = { open: boolean; onClose: () => void; title: string; children?: ReactNode; actions: ReactNode }

/** `actions`: the main action first. They show in web order, Cancel then the main action at the end. */
export function Dialog({ open, onClose, title, children, actions }: DialogProps) {
  const panel = useLayer(open, onClose)
  const titleId = useId(), bodyId = useId()
  return portal(
    <AnimatePresence>
      {open && <div className="overlay overlay--dialog">
        <Scrim onClick={onClose} />
        <motion.div ref={panel} tabIndex={-1} role="alertdialog" aria-modal aria-labelledby={titleId} aria-describedby={children ? bodyId : undefined}
          className="dialog" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.15, ease: EASE_OUT }}>
          <div className="dialog__text">
            <h2 id={titleId} className="t-19-semibold">{title}</h2>
            {children && <div id={bodyId} className="t-14-regular text-secondary">{children}</div>}
          </div>
          <div className="dialog__actions">{isValidElement<{ children: ReactNode }>(actions) && actions.type === Fragment ? Children.toArray(actions.props.children).reverse() : actions}</div>
        </motion.div>
      </div>}
    </AnimatePresence>,
  )
}

// ---- Popover ----
type PopoverProps = { open: boolean; onClose: () => void; anchor: RefObject<HTMLElement | null>; label: string; children: ReactNode
  role?: 'menu' | 'listbox' | 'dialog'; className?: string
  matchWidth?: boolean // as wide as its field (Select)
  end?: boolean // right edges line up, for a button at the end of a row
  multi?: boolean }

const GAP = 4, EDGE = 8
/** A menu or list dropping from `anchor`. It's drawn over the whole page, so no scrolling panel cuts it off; it flips up where there's more room.
 *  Arrow keys, Home and End move through its items. */
export function MenuPopover({ open, onClose, anchor, label, children, role = 'menu', className = '', matchWidth, end, multi }: PopoverProps) {
  const panel = useLayer(open, onClose)
  useLayoutEffect(() => {
    if (!open) return
    const place = () => {
      const p = panel.current, r = anchor.current?.getBoundingClientRect()
      if (!p || !r) return
      if (matchWidth) p.style.width = `${r.width}px`
      p.style.maxHeight = ''
      const below = innerHeight - r.bottom - GAP - EDGE, above = r.top - GAP - EDGE, up = p.offsetHeight > below && above > below
      p.style.maxHeight = `${up ? above : below}px`
      p.style.top = `${up ? r.top - GAP - p.offsetHeight : r.bottom + GAP}px`
      p.style.left = `${Math.max(EDGE, Math.min(end ? r.right - p.offsetWidth : r.left, innerWidth - p.offsetWidth - EDGE))}px`
    }
    place()
    const size = new ResizeObserver(place) // a search inside it changes its height
    size.observe(panel.current!)
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true)
    return () => { size.disconnect(); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true) }
  }, [open, anchor, matchWidth, end, panel])
  useEffect(() => {
    if (!open) return
    const p = panel.current!
    ;(p.querySelector<HTMLElement>('input') ?? p.querySelector<HTMLElement>('[aria-selected="true"], [aria-checked="true"]') ?? p.querySelector<HTMLElement>('button:not(:disabled)'))?.focus()
    const onDown = (e: PointerEvent) => { const t = e.target as Node; if (!p.contains(t) && !anchor.current?.contains(t)) onClose() }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const onKeyDown = (e: ReactKeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1, Home: 0, End: 0 }[e.key], typing = (e.target as HTMLElement).tagName === 'INPUT'
    if (step === undefined || (typing && (e.key === 'Home' || e.key === 'End'))) return
    e.preventDefault()
    const all = [...panel.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')], i = all.indexOf(document.activeElement as HTMLElement)
    ;(e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : all[(i + step + all.length + (i < 0 && step < 0 ? 1 : 0)) % all.length])?.focus()
  }
  return portal(open && <div ref={panel} className={`popover ${className}`} role={role} aria-label={label} aria-multiselectable={multi || undefined} tabIndex={-1} onKeyDown={onKeyDown}>{children}</div>)
}

export const PopoverItem = ({ icon: I, label, onClick, danger, disabled }: { icon?: IconType; label: string; onClick: () => void; danger?: boolean; disabled?: boolean }) => (
  <button type="button" role="menuitem" className="popover__item t-14-medium" data-danger={danger || undefined} disabled={disabled} onClick={() => { haptic('tap'); onClick() }}>{I && <I />}{label}</button>
)

// ---- Toast ----
type ToastTone = 'info' | 'success' | 'warning' | 'error'
type ToastItem = { id: number; tone: ToastTone; message: string; description?: string }
const TOAST_ICON: Record<ToastTone, IconType> = { info: InfoCircleIcon, success: CheckCircleIcon, warning: DangerTriangleIcon, error: DangerCircleIcon }
const ToastCtx = createContext<(t: Omit<ToastItem, 'id'>) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

// Rendered in place (no portal) so the live region exists before the first toast.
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
            initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 12, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }} onClick={() => setToast(null)}>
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
// Pass an array value for multi-select: the list stays open and each pick toggles; the last ticked option cannot be unticked.
type SelectProps = { label?: string; ariaLabel?: string /* names it where no label shows */; value: string | string[] | null; onChange: (v: any) => void; // eslint-disable-line @typescript-eslint/no-explicit-any
  options: Option[]; placeholder?: string; error?: string; disabled?: boolean }

const SEARCH_FROM = 10

/** A picker field. Its options drop down from the field; more than 10 get a search box. */
export function Select({ label, ariaLabel, value, onChange, options, placeholder = 'Select', error, disabled }: SelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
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
  const toggle = () => { haptic('tap'); setQuery(''); setOpen(!open) }
  const q = query.trim().toLowerCase(), found = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  return (
    <div className="field select" data-error={!!error || undefined} data-disabled={disabled || undefined}>
      {label && <span id={`${id}-l`} className="field__label t-14-semibold">{label}</span>}
      <button ref={trigger} type="button" role="combobox" disabled={disabled} className="field__box field__box--48 select__trigger" aria-haspopup="listbox" aria-expanded={open}
        aria-invalid={!!error || undefined} aria-labelledby={label ? `${id}-l ${id}-v` : undefined} aria-label={ariaLabel && `${ariaLabel}: ${text ?? placeholder}`} onClick={toggle}
        onKeyDown={(e) => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); toggle() } }}>
        <span id={`${id}-v`} className="field__input t-17-medium" data-placeholder={!text || undefined}>{text ?? placeholder}</span>
        <AltArrowDownIcon className="select__chevron" data-open={open || undefined} />
      </button>
      {error && <p className="field__note t-12-regular" role="alert">{error}</p>}
      <MenuPopover open={open} onClose={() => setOpen(false)} anchor={trigger} role="listbox" label={label ?? ariaLabel ?? placeholder} matchWidth multi={multi}>
        {options.length > SEARCH_FROM && <div className="popover__search"><Input aria-label="Search" placeholder="Search" autoComplete="off" leadingIcon={MagnifierIcon} value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) { e.preventDefault(); pick(found[0].value) } }} /></div>}
        {found.map((o) => (
          <button key={o.value} type="button" role="option" aria-selected={on(o.value)} className="popover__item t-14-medium" onClick={() => pick(o.value)}>
            {multi && <span className="checkbox__box checkbox--16" data-checked={on(o.value) || undefined} aria-hidden><CheckIcon /></span>}
            <span className="popover__label">{o.label}</span>{!multi && on(o.value) && <CheckIcon />}
          </button>
        ))}
        {!found.length && <p className="popover__empty t-14-regular text-secondary" role="status">No results for “{query.trim()}”</p>}
      </MenuPopover>
    </div>
  )
}
