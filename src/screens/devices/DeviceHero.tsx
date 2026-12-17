import type { CSSProperties } from 'react'

/** Hero: the device image, centred. With `charge` (0–1) the device's own surface fills with green up to that level and
 *  carries the percentage, like a car's body showing its charge. */
export function DeviceHero({ image, charge }: { image: string; charge?: number | null }) {
  return (
    <div className="dev-hero" aria-hidden>
      <span className="dev-hero__device" style={charge == null ? undefined : { '--charge': charge, '--img': `url(${image})` } as CSSProperties}>
        <img className="dev-hero__img" src={image} alt="" />
        {charge != null && <>
          <span className="dev-hero__fill" />
          <span className="dev-hero__pct">{Math.round(charge * 100)}<small>%</small></span>
        </>}
      </span>
    </div>
  )
}
