import type { CSSProperties } from 'react'
import { ThermometerIcon } from '@solar-icons/react/linear'

/** Hero: the device image, centred. With `charge` (0–1) a bar stands beside it, filled to that level like the battery's on Home, with the percentage pointing at it and the temperature (`tempC`) under that. */
export function DeviceHero({ image, charge, tempC }: { image: string; charge?: number | null; tempC?: number | null }) {
  const pct = charge == null ? null : Math.round(charge * 100)
  return (
    <div className="dev-hero" {...(pct === null ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `${pct}% charged${tempC == null ? '' : `, ${tempC} °C`}` })}>
      <span className="dev-hero__device">
        <img className="dev-hero__img" src={image} alt="" />
        {pct !== null && <span className="dev-hero__bar" style={{ '--charge': charge } as CSSProperties}><span className="dev-hero__pct">{pct}<small>%</small>{tempC != null && <span className="dev-hero__temp t-12-regular text-secondary"><ThermometerIcon size={14} />{tempC} °C</span>}</span></span>}
      </span>
    </div>
  )
}
