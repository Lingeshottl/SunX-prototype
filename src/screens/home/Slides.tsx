import { Children, useRef, useState, type ReactNode } from 'react'
import { haptic } from '../../lib/haptics'

/** Views side by side, with a dot for each; a single slide stays put and shows no dots. */
export function Slides({ children }: { children: ReactNode }) {
  const slides = Children.toArray(children)
  const track = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(0)
  return (
    <section className="slides" aria-label="Energy Views">
      <div ref={track} className="slides__track" onScroll={(e) => setShown(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {slides.map((slide, i) => <div key={i} className="slides__item">{slide}</div>)}
      </div>
      {slides.length > 1 && <div className="slides__dots">
        {slides.map((_, i) => (
          <button key={i} type="button" className="slides__dot" aria-label={`View ${i + 1} of ${slides.length}`} aria-current={i === shown || undefined}
            onClick={() => { haptic('tap'); track.current!.scrollTo({ left: i * track.current!.clientWidth }) }} />
        ))}
      </div>}
    </section>
  )
}
