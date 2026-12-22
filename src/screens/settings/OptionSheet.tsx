import type { ReactNode } from 'react'
import { CheckIcon } from '@solar-icons/react/linear'
import { BottomSheet } from '../../components/Overlay'
import { Header } from '../../components/Display'
import type { IconType } from '../../components/Button'
import { haptic } from '../../lib/haptics'
import '../profile/profile.css'

type Option<T> = { id: T; label: string; icon?: IconType }

// Figma Language / Appearance sheets: back arrow header, 19 title, single-choice list with a round check.
// plain: rows straight on the sheet, no card box (filters and sorts).
export function OptionSheet<T extends string>({ open, onClose, title, options, value, onPick, footer, plain }: {
  open: boolean; onClose: () => void; title: string; options: Option<T>[]; value: T; onPick: (v: T) => void; footer?: ReactNode; plain?: boolean
}) {
  return (
    <BottomSheet open={open} onClose={onClose} className={`option-sheet${plain ? ' option-sheet--plain' : ''}`} footer={footer}>
      <Header onBack={onClose} />
      <div className="option-sheet__body">
        <h2 className="t-19-semibold">{title}</h2>
        <div className="option-list" role="radiogroup" aria-label={title}>
          {options.map(({ id, label, icon: I }) => (
            <button key={id} type="button" role="radio" aria-checked={value === id} className="option" onClick={() => { haptic('tap'); onPick(id) }}>
              {I && <I />}<span className="option__label t-14-regular">{label}</span>
              {value === id && <span className="option__check" aria-hidden><CheckIcon /></span>}
            </button>
          ))}
        </div>
      </div>
    </BottomSheet>
  )
}
