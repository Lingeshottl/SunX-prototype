import { useRef, useState } from 'react'
import { AddIcon, BatteryChargeIcon, CpuBoltIcon, SunIcon } from '@solar-icons/react/linear'
import { Button } from '../../components/Button'
import { MenuPopover, PopoverItem } from '../../components/Overlay'
import { haptic } from '../../lib/haptics'

// No data logger: it's scanned right after the inverter.
const ITEMS = [
  { to: '/add/inverter', label: 'Inverter', icon: CpuBoltIcon }, { to: '/add/battery', label: 'Battery', icon: BatteryChargeIcon }, { to: '/add/solar', label: 'Solar Panels', icon: SunIcon },
]

/** Add Device on the Devices page: a menu of device types. A plant has one inverter, so `hasInverter` disables that one. `onPick` gets the route that adds the device. */
export function AddMenu({ hasInverter, onPick }: { hasInverter: boolean; onPick: (to: string) => void }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  return (
    <span ref={wrap}>
      <Button size={40} leadingIcon={AddIcon} aria-haspopup="menu" aria-expanded={open} onClick={() => { haptic('tap'); setOpen(!open) }}>Add Device</Button>
      <MenuPopover open={open} onClose={() => setOpen(false)} anchor={wrap} label="Add a Device" end>
        {ITEMS.map((x) => <PopoverItem key={x.to} icon={x.icon} label={x.label} disabled={hasInverter && x.to === '/add/inverter'} onClick={() => { setOpen(false); onPick(x.to) }} />)}
      </MenuPopover>
    </span>
  )
}
