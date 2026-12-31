import { useId } from 'react'
import { AddIcon, MinusIcon } from '@solar-icons/react/linear'
import { IconButton } from './Button'
import '../styles/counter.css'

/** A row with a whole number between minus and plus, which can also be typed. Zero or empty means not given. */
export function Counter({ label, value, onChange, note }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; note?: string }) {
  const id = useId(), n = value ?? 0
  return (
    <div className="counter">
      <label htmlFor={id} className="counter__label t-14-medium">{label}</label>
      <div className="counter__control">
        <IconButton size={40} icon={MinusIcon} label={`Fewer ${label}`} disabled={!n} onClick={() => onChange(n - 1 || undefined)} />
        <input id={id} className="counter__input t-14-semibold" inputMode="numeric" maxLength={4} placeholder="0" autoComplete="off" value={value ?? ''}
          aria-describedby={note ? `${id}-note` : undefined} onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '')) || undefined)} />
        <IconButton size={40} icon={AddIcon} label={`More ${label}`} disabled={n >= 9999} onClick={() => onChange(n + 1)} />
      </div>
      {note && <p id={`${id}-note`} className="counter__note t-12-regular text-secondary" role="status">{note}</p>}
    </div>
  )
}
