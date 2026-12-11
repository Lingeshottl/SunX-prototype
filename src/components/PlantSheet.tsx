import { useState, type ReactNode } from 'react'
import { CheckIcon } from '@solar-icons/react/linear'
import { AltArrowDownIcon } from '@solar-icons/react/bold'
import { Badge } from './Display'
import { BottomSheet } from './Overlay'
import { saveUser, useSession } from '../app/session'
import { haptic } from '../lib/haptics'
import '../screens/addplant/addplant.css' // .plant-pick
import '../screens/profile/profile.css' // .option__check, shared with the Language sheet

/** The user's own plants (Owner) then plants shared with them (Guest), and which one is selected. */
export function usePlants() {
  const s = useSession()
  const user = s.user
  const list = [
    ...(user?.plants ?? []).map((p, i) => ({ key: `own:${i}`, name: p.name ?? p.model, sub: `Inverter ${p.inverter}`, guest: false })),
    ...(user?.guestOf ?? []).map((g, i) => ({ key: `guest:${i}`, name: g.name, sub: `Shared by ${g.owner}`, guest: true })),
  ]
  const current = list.find((x) => x.key === user?.current) ?? list[0]
  const choose = (key: string) => { haptic('tap'); if (user) s.update(saveUser(s, { ...user, current: key })) }
  return { list, current, choose }
}

/**
 * Tab-page header (Devices, Energy): the selected plant's name with a chevron, as on Home, opening the plant picker.
 * shortcut: no "Add Plant" footer here (Home owns the add flow); add it if people need to add a plant from these tabs.
 */
export function PlantHeader({ actions }: { actions?: ReactNode }) {
  const { list, current } = usePlants()
  const [open, setOpen] = useState(false)
  return <>
    <header className="header header--home">
      <button type="button" className="home__plant" aria-haspopup="dialog" disabled={!list.length} onClick={() => { haptic('tap'); setOpen(true) }}>
        <span className="header__title t-19-semibold">{current?.name ?? 'Your Plant'}</span>{list.length > 0 && <AltArrowDownIcon />}
      </button>
      {actions && <div className="header__actions">{actions}</div>}
    </header>
    <PlantSheet open={open} onClose={() => setOpen(false)} />
  </>
}

/** "Your plants" sheet: picking a plant selects it app-wide and closes the sheet. */
export function PlantSheet({ open, onClose, footer }: { open: boolean; onClose: () => void; footer?: ReactNode }) {
  const { list, current, choose } = usePlants()
  return (
    <BottomSheet open={open} onClose={onClose} title="Your Plants" footer={footer}>
      <ul className="plant-pick" role="radiogroup" aria-label="Your plants">
        {list.map((x) => (
          <li key={x.key}>
            <button type="button" role="radio" aria-checked={x.key === current?.key} className="plant-pick__item" onClick={() => { choose(x.key); onClose() }}>
              <span className="placeholder-img plant-pick__img" aria-hidden />
              <span className="menu-item__text">
                <span className="plant-pick__name"><span className="t-14-semibold">{x.name}</span>
                  <Badge tone={x.guest ? 'neutral' : 'info'} showIcon={false}>{x.guest ? 'Guest' : 'Owner'}</Badge></span>
                <span className="t-12-regular menu-item__subtext">{x.sub}</span>
              </span>
              {x.key === current?.key && <span className="option__check" aria-hidden><CheckIcon /></span>}
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}
