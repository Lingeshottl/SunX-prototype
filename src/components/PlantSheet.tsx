import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { AddCircleIcon, CheckIcon } from '@solar-icons/react/linear'
import { AltArrowDownIcon, WiFiIcon } from '@solar-icons/react/bold'
import inverterImg from '../assets/device-inverter.png'
import { Badge, Banner } from './Display'
import { Button } from './Button'
import { BottomSheet, useToast } from './Overlay'
import { saveUser, useSession } from '../app/session'
import { haptic } from '../lib/haptics'
import { batteriesOf, hasInverter, isHelios } from '../lib/onboarding'
import { draftOwner, loadDraft, resumeRoute } from '../lib/draft'
import '../screens/addplant/addplant.css' // .plant-pick
import '../screens/profile/profile.css' // .option__check, shared with the Language sheet

/** The user's own plants (Owner) then plants shared with them (Guest), and which one is selected. */
export function usePlants() {
  const s = useSession()
  const user = s.user
  const list = [
    // shortcut: plants carry no live connection state yet, so every active plant's data logger shows as connected; read it from the plant once it reports.
    ...(user?.plants ?? []).map((p, i) => ({ key: `own:${i}`, name: p.name ?? p.model, photo: p.photo, sub: undefined as string | undefined, online: !p.deactivated, guest: false })),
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

/** Starts Add Plant at Plant Details. No device chooser: people don't know which device to add first (plan 2026-12-18-add-plant-onboarding §4). */
/** The Add Plant draft kept on this device (plan Phase 6), and a way to pick it up where it stopped. */
export function useResumePlant() {
  const s = useSession()
  const nav = useNavigate()
  const draft = s.user ? loadDraft(draftOwner(s.user)) : null
  const resume = () => {
    if (!draft) return
    s.update({ setup: { ...draft, startIdx: (window.history.state?.idx as number | undefined) ?? 0 } })
    nav(resumeRoute(draft))
  }
  return { draft, resume }
}

/** Adds a device to an existing plant from the Devices page (flow v2): the scan or form saves onto that plant and comes back here. */
export function useAddDevice() {
  const s = useSession()
  const nav = useNavigate()
  return (own: number, route: string) => {
    const idx = (window.history.state?.idx as number | undefined) ?? 0
    s.update({ setup: { ...s.user!.plants![own]!, startIdx: idx, listIdx: idx, edit: own } })
    nav(route)
  }
}

/** Pauses one of the user's plants, or brings it back. */
export function useSetActive() {
  const s = useSession()
  const toast = useToast()
  return (own: number, active: boolean) => {
    const u = s.user!
    s.update(saveUser(s, { ...u, plants: u.plants!.map((p, i) => (i === own ? { ...p, deactivated: !active } : p)) }))
    toast({ tone: 'success', message: active ? 'Plant Activated' : 'Plant Deactivated' })
  }
}

/** In place of readings on a deactivated plant, or one with no Luminous data logger: a battery (or nothing) without an inverter, a skipped data logger, or another brand's inverter. */
export function NoLiveData({ own }: { own: number }) {
  const s = useSession()
  const addDevice = useAddDevice()
  const setActive = useSetActive()
  const p = s.user!.plants![own]!
  const add = (route: string) => () => { haptic('tap'); addDevice(own, route) }
  if (p.deactivated) return (
    <Banner title="This Plant Is Deactivated" action={{ label: 'Activate Plant', onClick: () => { haptic('tap'); setActive(own, true) } }}>
      Activate it to see its readings again.</Banner>
  )
  if (p.inverter && !p.inverterBrand) return (
    <Banner title="Add Your Data Logger to See Live Data" action={{ label: 'Scan Data Logger', onClick: add('/add/datalogger') }}>
      It sends your inverter’s readings to the app.</Banner>
  )
  if (!hasInverter(p) && batteriesOf(p).some(isHelios)) return p.datalogger
    ? <Banner title="Live Data Isn’t Available">This plant’s readings come from its Helios battery.</Banner>
    : <Banner title="Add a Data Logger to See Your Battery From Anywhere" action={{ label: 'Scan Data Logger', onClick: add('/add/datalogger') }}>
        Without one, your Helios battery updates when your phone is near it.</Banner>
  return hasInverter(p)
    ? <Banner title="Live Data Isn’t Available">Your {p.inverterBrand} inverter can’t send readings to this app.</Banner>
    : <Banner title="Add Your Inverter to See Live Data" action={{ label: 'Scan Inverter', onClick: add('/add/inverter') }}>
        This plant’s readings come from your inverter and its data logger.</Banner>
}

export function useAddPlant() {
  const s = useSession()
  const nav = useNavigate()
  return () => {
    // Remember where the flow started so finishing it can pop every setup screen off the history.
    s.update({ setup: { startIdx: (window.history.state?.idx as number | undefined) ?? 0 } })
    nav('/add/plant')
  }
}

/** "Your plants" sheet: owned plants, then shared ones marked Guest. Picking one selects it app-wide; Add Plant opens the chooser. */
export function PlantSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { list, current, choose } = usePlants()
  const addPlant = useAddPlant()
  return <>
    <BottomSheet open={open} onClose={onClose} title="Your Plants"
      footer={<Button block variant="secondary" leadingIcon={AddCircleIcon} onClick={() => { onClose(); addPlant() }}>Add Plant</Button>}>
      <ul className="plant-pick" role="radiogroup" aria-label="Your Plants">
        {list.map((x) => (
          <li key={x.key}>
            <button type="button" role="radio" aria-checked={x.key === current?.key} className="plant-pick__item" onClick={() => { choose(x.key); onClose() }}>
              <img src={inverterImg} alt="" className="plant-pick__img" />
              <span className="menu-item__text">
                <span className="plant-pick__name"><span className="t-17-semibold">{x.name}</span>
                  <WiFiIcon className="plant-pick__wifi" data-online={x.online || undefined} role="img" aria-label={x.online ? 'Data Logger Connected' : 'Data Logger Not Connected'} />
                  {x.guest && <Badge showIcon={false}>Guest</Badge>}
                  {!x.online && <Badge showIcon={false}>Deactivated</Badge>}</span>
                {x.sub && <span className="t-14-regular menu-item__subtext">{x.sub}</span>}
              </span>
              {x.key === current?.key && <span className="option__check" aria-hidden><CheckIcon /></span>}
            </button>
          </li>
        ))}
      </ul>
    </BottomSheet>
  </>
}
