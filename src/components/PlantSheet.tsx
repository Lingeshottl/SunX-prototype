import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { AddCircleIcon, CheckIcon } from '@solar-icons/react/linear'
import { AltArrowDownIcon, WiFiIcon } from '@solar-icons/react/bold'
import inverterImg from '../assets/device-inverter.png'
import batteryImg from '../assets/device-battery.png'
import { Badge } from './Display'
import { Button } from './Button'
import { BottomSheet, useToast } from './Overlay'
import { saveUser, useSession } from '../app/session'
import { haptic } from '../lib/haptics'
import '../screens/addplant/addplant.css' // .plant-pick
import '../screens/profile/profile.css' // .option__check, shared with the Language sheet

/** The user's own plants (Owner) then plants shared with them (Guest), and which one is selected. */
export function usePlants() {
  const s = useSession()
  const user = s.user
  const list = [
    // shortcut: plants carry no live connection state yet, so every data logger shows as connected; read it from the plant once it reports.
    ...(user?.plants ?? []).map((p, i) => ({ key: `own:${i}`, name: p.name ?? p.model, photo: p.photo, sub: undefined as string | undefined, online: true, guest: false })),
    ...(user?.guestOf ?? []).map((g, i) => ({ key: `guest:${i}`, name: g.name, photo: undefined as string | undefined, sub: `Shared by ${g.owner}` as string | undefined, online: true, guest: true })),
  ]
  const current = list.find((x) => x.key === user?.current) ?? list[0]
  const choose = (key: string) => { haptic('tap'); if (user) s.update(saveUser(s, { ...user, current: key })) }
  return { list, current, choose }
}

/** Tab-page header (Devices, Energy): the selected plant's name with a chevron, as on Home, opening the plant picker. */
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

/** "Add Plant" chooser: an inverter starts the setup flow; the battery isn't designed yet. */
export function AddPlantSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useSession()
  const nav = useNavigate()
  const toast = useToast()
  const addInverter = () => {
    // Remember where the flow started so finishing it can pop every setup screen off the history.
    s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0 } })
    onClose()
    nav('/add/inverter')
  }
  return (
    <BottomSheet open={open} onClose={onClose} title="Add Plant">
      <div className="device-pick">
        <button type="button" className="device-pick__item" onClick={() => { haptic('tap'); addInverter() }}>
          <img src={inverterImg} alt="" className="device-pick__img" /><span className="t-17-medium">Inverter</span>
        </button>
        {/* shortcut: Helios battery has no setup designs; a toast stands in until they exist. */}
        <button type="button" className="device-pick__item" onClick={() => toast({ tone: 'info', message: 'Helios battery setup is coming soon' })}>
          <img src={batteryImg} alt="" className="device-pick__img" /><span className="t-17-medium">Helios Battery</span>
        </button>
      </div>
    </BottomSheet>
  )
}

/** "Your plants" sheet: owned plants, then shared ones marked Guest. Picking one selects it app-wide; Add Plant opens the chooser. */
export function PlantSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { list, current, choose } = usePlants()
  const [adding, setAdding] = useState(false)
  return <>
    <BottomSheet open={open} onClose={onClose} title="Your Plants"
      footer={<Button block variant="secondary" leadingIcon={AddCircleIcon} onClick={() => { onClose(); setAdding(true) }}>Add Plant</Button>}>
      <ul className="plant-pick" role="radiogroup" aria-label="Your Plants">
        {list.map((x) => (
          <li key={x.key}>
            <button type="button" role="radio" aria-checked={x.key === current?.key} className="plant-pick__item" onClick={() => { choose(x.key); onClose() }}>
              <img src={inverterImg} alt="" className="plant-pick__img" />
              <span className="menu-item__text">
                <span className="plant-pick__name"><span className="t-17-semibold">{x.name}</span>
                  <WiFiIcon className="plant-pick__wifi" data-online={x.online || undefined} role="img" aria-label={x.online ? 'Data Logger Connected' : 'Data Logger Not Connected'} />
                  {x.guest && <Badge showIcon={false}>Guest</Badge>}</span>
                {x.sub && <span className="t-14-regular menu-item__subtext">{x.sub}</span>}
              </span>
              {x.key === current?.key && <span className="option__check" aria-hidden><CheckIcon /></span>}
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
    <AddPlantSheet open={adding} onClose={() => setAdding(false)} />
  </>
}
