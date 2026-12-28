import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { AddCircleIcon, AltArrowDownIcon, CheckIcon } from '@solar-icons/react/linear'
import { WiFiIcon } from '@solar-icons/react/bold'
import inverterImg from '../assets/device-inverter.png'
import { Badge, Banner } from './Display'
import { MenuPopover, PopoverItem, useToast } from './Overlay'
import { saveUser, useSession } from '../app/session'
import { haptic } from '../lib/haptics'
import { batteriesOf, hasInverter, isHelios, type PlantSetup } from '../lib/onboarding'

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

/** Adds a device to an existing plant from the Devices page (flow v2): the scan or form saves onto that plant and comes back here. With a `draft` from `editForm` it edits one it has. */
export function useAddDevice() {
  const s = useSession()
  const nav = useNavigate()
  return (own: number, route: string, draft?: Partial<PlantSetup>) => {
    const idx = (window.history.state?.idx as number | undefined) ?? 0
    s.update({ setup: { ...s.user!.plants![own]!, startIdx: idx, listIdx: idx, edit: own, ...draft } })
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
    nav('/add/start')
  }
}

/** The selected plant, opening a menu of owned plants, then shared ones marked Guest. Picking one selects it app-wide. */
export function PlantSwitcher() {
  const { list, current, choose } = usePlants()
  const addPlant = useAddPlant()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const pic = (photo?: string) => <img src={photo ?? inverterImg} alt="" className="plant-btn__img" data-device={photo ? undefined : true} />
  return <>
    <button ref={button} type="button" className="plant-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`Plant: ${current?.name ?? 'None'}. Switch Plant`}
      title={current?.name} onClick={() => { haptic('tap'); setOpen(!open) }}>
      {pic(current?.photo)}
      <span className="plant-btn__text"><span className="t-14-semibold">{current?.name ?? 'No Plant Yet'}</span></span>
      <AltArrowDownIcon className="plant-btn__chevron" />
    </button>
    <MenuPopover open={open} onClose={() => setOpen(false)} anchor={button} label="Your Plants" className="plant-menu">
      {list.map((x) => (
        <button key={x.key} type="button" role="menuitemradio" aria-checked={x.key === current?.key} className="popover__item" onClick={() => { choose(x.key); setOpen(false) }}>
          {pic(x.photo)}
          <span className="plant-btn__text"><span className="t-14-medium">{x.name}</span>{x.sub && <span className="t-12-regular text-secondary">{x.sub}</span>}</span>
          {x.guest && <Badge showIcon={false}>Guest</Badge>}
          {!x.online && <Badge showIcon={false}>Deactivated</Badge>}
          <WiFiIcon className="plant-menu__wifi" data-online={x.online || undefined} role="img" aria-label={x.online ? 'Data Logger Connected' : 'Data Logger Not Connected'} />
          {x.key === current?.key && <CheckIcon />}
        </button>
      ))}
      {list.length > 0 && <hr className="popover__sep" />}
      <PopoverItem icon={AddCircleIcon} label="Add Plant" onClick={() => { setOpen(false); addPlant() }} />
    </MenuPopover>
  </>
}
