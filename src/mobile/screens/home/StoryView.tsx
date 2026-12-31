import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { motion, useIsPresent, useMotionValue, useTransform } from 'motion/react'
import { CloseIcon } from '@solar-icons/react/linear'
import { Button } from '../../../components/Button'
import { useModal } from '../../components/Overlay'
import { haptic } from '../../../lib/haptics'
import { useStoriesMotion } from './Stories'

export type Story = { label: string; tint: string; art: ReactNode; value: string; text: string; cta: string; to: string }
const HOLD = 250 // ms: a longer press is a pause, not a tap

/** A story over the whole phone. It grows out of its circle in the row and goes back into it. Tap the right side for the next one, the left for the one before; hold to pause; pull down to close. */
export function StoryView({ list, at, origin, onGo, onOpen, onClose }: {
  list: Story[]; at: number; origin: string; onGo: (i: number) => void; onOpen: (to: string) => void; onClose: () => void
}) {
  const present = useIsPresent(), panel = useModal(present, onClose), move = useStoriesMotion()
  const y = useMotionValue(0), scale = useTransform(y, [0, 600], [1, 0.75]), radius = useTransform(y, [0, 80], [0, 32])
  const [held, setHeld] = useState(false), press = useRef({ at: 0, dragged: false })
  const story = list[at]
  const go = (d: 1 | -1) => (at + d >= list.length ? onClose() : onGo(Math.max(0, at + d)))
  const tap = (d: 1 | -1) => (e: { detail: number; timeStamp: number }) => { // detail 0: from the keyboard, which has no press to measure
    if (e.detail && (press.current.dragged || e.timeStamp - press.current.at > HOLD)) return
    haptic('tap'); go(d)
  }
  const hold = (e: PointerEvent) => {
    press.current = { at: e.timeStamp, dragged: false }
    setHeld(true)
    const off = () => { setHeld(false); window.removeEventListener('pointerup', off); window.removeEventListener('pointercancel', off) }
    window.addEventListener('pointerup', off); window.addEventListener('pointercancel', off)
  }
  return (
    <motion.div className="story-view" data-theme="dark" style={{ transformOrigin: origin, pointerEvents: present ? 'auto' : 'none' }}
      initial={{ opacity: 0, scale: 0.1, borderRadius: 240 }} animate={{ opacity: 1, scale: 1, borderRadius: 0 }} exit={{ opacity: 0, scale: 0.1, borderRadius: 240 }} transition={move}>
      <motion.div ref={panel} tabIndex={-1} role="dialog" aria-modal aria-label={`${story.label} Story`} className="story-view__page" data-held={held || !present || undefined}
        style={{ y, scale, borderRadius: radius, '--tint': story.tint } as object} onPointerDown={hold}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1) }}
        drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }} dragTransition={{ bounceStiffness: 300, bounceDamping: 35 }}
        onDragStart={() => { press.current.dragged = true }}
        onDragEnd={(_, i) => { if (i.offset.y > 0 && i.offset.y + i.velocity.y / 2 > 200) onClose() }}> {/* where the flick would come to rest */}
        <button type="button" className="story-view__tap" aria-label="Previous Story" onClick={tap(-1)} />
        <button type="button" className="story-view__tap story-view__tap--next" aria-label="Next Story" onClick={tap(1)} />
        <div className="story-view__bars" aria-hidden>
          {list.map((s, i) => <i key={s.label}>{i <= at && <b key={at} data-on={i === at || undefined} onAnimationEnd={() => present && go(1)} />}</i>)}
        </div>
        <div className="story-view__top">
          <span className="t-17-semibold">{story.label}</span>
          <button type="button" className="header__action" aria-label="Close" onClick={() => { haptic('tap'); onClose() }}><CloseIcon /></button>
        </div>
        <div key={story.label} className="story-view__body">
          <div className="story-view__art" aria-hidden>{story.art}</div>
          <div className="story-view__text" aria-live="polite">
            <p className="story-view__value">{story.value}</p>
            <p className="t-17-regular">{story.text}</p>
          </div>
        </div>
        <Button block onClick={() => onOpen(story.to)}>{story.cta}</Button>
      </motion.div>
    </motion.div>
  )
}
