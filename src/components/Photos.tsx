import { useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { CloseIcon } from '@solar-icons/react/linear'
import { haptic } from '../lib/haptics'
import { useLayer } from './Overlay'
import './photos.css' // used by both versions

export type PhotoSet = { label: string; photos: string[] }

/** Small preview of the photos: up to three, overlapping, the first on top. Decorative: the row around it names them. */
export const PhotoStack = ({ photos }: { photos: string[] }) => <span className="photo-stack" aria-hidden>{photos.slice(0, 3).map((x) => <img key={x} src={x} alt="" />)}</span>

/** Full-screen gallery, open while `view` is set. */
export function PhotoGallery({ view, onClose }: { view: PhotoSet | null; onClose: () => void }) {
  const root = document.getElementById('overlay-root')
  return root && createPortal(<AnimatePresence>{view && <Gallery {...view} onClose={onClose} />}</AnimatePresence>, root)
}

/** One photo at a time: swipe, drag, use the arrow keys, or pick one from the cards along the bottom. A single photo has no cards. */
function Gallery({ photos, label, onClose }: PhotoSet & { onClose: () => void }) {
  const panel = useLayer(true, onClose)
  const [at, setAt] = useState(0)
  const n = photos.length, go = (i: number) => { const to = Math.max(0, Math.min(n - 1, i)); if (to !== at) { haptic('tap'); setAt(to) } }
  return (
    <motion.div ref={panel} tabIndex={-1} role="dialog" aria-modal aria-label={label} className="gallery" style={{ '--at': at } as CSSProperties}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1) }}>
      <button type="button" className="gallery__close" aria-label="Close" onClick={onClose}><CloseIcon /></button>
      {/* The drag moves the track and springs back to 0, while --at slides it a whole photo along. */}
      <motion.div className="gallery__track" drag={n > 1 ? 'x' : false} dragSnapToOrigin dragMomentum={false}
        onDragEnd={(_, { offset, velocity }) => { if (Math.abs(offset.x) > 60 || Math.abs(velocity.x) > 300) go(at - Math.sign(offset.x)) }}>
        {photos.map((x, i) => <img key={x} src={x} alt={n > 1 ? `${label}, ${i + 1} of ${n}` : label} aria-hidden={i !== at || undefined} draggable={false} />)}
      </motion.div>
      {n > 1 && <div className="gallery__cards">{photos.map((x, i) => (
        <button key={x} type="button" aria-label={`Photo ${i + 1} of ${n}`} aria-current={i === at || undefined} onClick={() => go(i)}><img src={x} alt="" draggable={false} /></button>))}</div>}
    </motion.div>
  )
}
