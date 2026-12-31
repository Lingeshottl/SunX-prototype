import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { BatteryChargeIcon, HistoryIcon, PiggyBankIcon, SunIcon } from '@solar-icons/react/linear'
import { useNavigate } from 'react-router'
import { Avatar } from '../../components/Display'
import { portal } from '../../components/Overlay'
import { haptic } from '../../../lib/haptics'
import { backup, coverage, hm, na, RECENT_CUT_DAYS } from '../../../lib/devices'
import { energyFor, periodRange, savings } from '../../../lib/energy'
import { hasLiveData } from '../../../lib/onboarding'
import { rateOf } from '../../../lib/tariff'
import type { useDevices } from '../devices/Devices'
import { StoryView, type Story } from './StoryView'
import solarImg from '../../../assets/rooftop-solar.png'
import batteryImg from '../../../assets/device-battery.png'
import moneyImg from '../../../assets/money-notes.svg'

export const STORIES_H = 96 // px the page moves down to make room for the row
/** The header, the row and the page move as one: a spring with no overshoot, which turns round from wherever it is if the user changes their mind. Reduced motion only fades. */
export function useStoriesMotion() {
  return { ...(useReducedMotion() ? { duration: 0 } : { type: 'spring' as const, duration: 0.4, bounce: 0 }), opacity: { duration: 0.2 } }
}

// The story ring draws itself once per app launch (first Home visit), then stays still.
let ringPlayed = false

/** Avatar in a gradient story ring (Figma header 2003:36429). On launch a dashed lead races round and the solid ring fills in behind it. */
export function StoryRing({ children }: { children: ReactNode }) {
  const [play] = useState(() => !ringPlayed)
  useEffect(() => { ringPlayed = true }, [])
  const id = useId(), grad = `${id}g`, lead = `${id}m`
  return (
    <span className="story-ring" data-play={play || undefined}>
      <svg className="story-ring__svg" viewBox="0 0 40 40" aria-hidden>
        <defs>
          {/* Drawn mirrored (starts at 3 o'clock, runs anticlockwise), so these coordinates are flipped: yellow bottom-left, orange top-right on screen. */}
          <linearGradient id={grad} gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="38" y2="38">
            {/* Brand yellow into brand orange (the LumiAI orb's colours). */}
            <stop offset="0" stopColor="var(--energy-solar)" /><stop offset="0.5" stopColor="#ffc21f" /><stop offset="1" stopColor="var(--energy-home)" />
          </linearGradient>
          <mask id={lead}><circle className="story-ring__lead-mask" cx="20" cy="20" r="19" pathLength="100" /></mask>
        </defs>
        <g transform="translate(0 40) scale(1 -1)">
          {play && <circle className="story-ring__lead" cx="20" cy="20" r="19" pathLength="100" stroke={`url(#${grad})`} mask={`url(#${lead})`} />}
          <circle className="story-ring__arc" cx="20" cy="20" r="19" pathLength="100" stroke={`url(#${grad})`} />
        </g>
      </svg>
      {children}
    </span>
  )
}
/** Today's stories, each with the same figures as the page its button opens. One without figures is left out. */
function useStories(data: ReturnType<typeof useDevices>, photo: string, live: boolean) {
  const { list, now, plant } = data, hasBattery = !!plant?.battery // as Energy
  const today = useMemo(() => energyFor(periodRange('day', new Date()), hasBattery).totals, [hasBattery])
  const panels = list.find((d) => d.kind === 'panels'), battery = list.find((d) => d.kind === 'battery')
  const saved = hasLiveData(plant) ? savings(today, rateOf(plant?.tariff)) : null
  const self = today.consumed ? Math.max(0, Math.round((1 - today.imported / today.consumed) * 100)) : 0
  const est = battery?.kind === 'battery' ? backup(battery.capacityKwh, battery.pct, battery.loadKw) : null
  const below = panels?.kind === 'panels' ? panels.panels.day.belowPct : 0
  const stories: (Story & { src?: string; icon?: typeof SunIcon } | false | null | undefined)[] = [
    live && { label: 'Today', src: photo, tint: '#2f6bff', art: <img src={photo} alt="" />, value: `${today.consumed.toFixed(1)} kWh`, text: `Used by your home today. ${self}% of it didn't come from the grid.`, cta: 'See Analytics', to: '/energy' },
    panels?.kind === 'panels' && panels.todayKwh !== null && { label: 'Solar', icon: SunIcon, tint: '#ff9a1f', art: <img className="story-view__roof" src={solarImg} alt="" />, value: na(panels.todayKwh, 'kWh'),
      text: `Made by your panels today${below ? `, ${Math.abs(below)}% ${below > 0 ? 'less' : 'more'} than expected` : ''}.`, cta: 'See Solar Panels', to: `/devices/${panels.id}` },
    battery?.kind === 'battery' && battery.pct !== null && est && { label: 'Battery', icon: BatteryChargeIcon, tint: '#1fbf66', art: <img src={batteryImg} alt="" />, value: na(battery.pct, '', 0) + '%',
      text: 'time' in est ? `Enough to run your home for about ${est.time.replace('~', '')} if the power goes out now.` : est.note, cta: 'See Battery', to: `/devices/${battery.id}` },
    saved !== null && { label: 'Savings', icon: PiggyBankIcon, tint: '#d9a200', art: <img className="story-view__notes" src={moneyImg} alt="" />, value: `₹${Math.round(saved).toLocaleString('en-IN')}`, text: 'Saved by your solar today.', cta: 'See Savings', to: '/energy' },
    live && battery?.kind === 'battery' && !battery.failed && { label: 'Power Cuts', icon: HistoryIcon, tint: '#e5484d', art: <HistoryIcon />, value: battery.cuts.length ? hm(coverage(battery.cuts, now).covered) : 'None',
      text: battery.cuts.length ? `Of power cuts covered by your battery in the last ${RECENT_CUT_DAYS} days.` : `No power cuts in the last ${RECENT_CUT_DAYS} days.`, cta: 'See Power Cuts', to: '/devices/battery/power-cuts' },
  ]
  return stories.filter((x) => !!x)
}

/** The row of stories under the Home header. It fans out of the header's own ring and folds back into it. A tap elsewhere or Escape closes it; Home closes it on scroll. */
export function Stories({ open, onClose, photo, data, live }: { open: boolean; onClose: () => void; photo: string; data: ReturnType<typeof useDevices>; live: boolean }) {
  const nav = useNavigate(), move = useStoriesMotion(), row = useRef<HTMLElement>(null)
  const list = useStories(data, photo, live)
  const [shown, setShown] = useState<{ i: number; origin: string } | null>(null) // origin: the story's circle, which the full screen comes out of and goes back into
  const show = (i: number) => {
    const c = row.current!.children[i].querySelector('.story-ring')!.getBoundingClientRect(), f = document.getElementById('overlay-root')!.getBoundingClientRect()
    setShown({ i, origin: `${((c.left + c.width / 2 - f.left) / f.width) * 100}% ${((c.top + c.height / 2 - f.top) / f.height) * 100}%` }) // percentages: the phone frame may be scaled
  }
  useEffect(() => {
    if (!open) return
    row.current!.querySelector('button')?.focus({ preventScroll: true }) // the ring that had the focus has gone
    // The full screen looks after its own taps and Escape; the row stays open behind it.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.story-view') && onClose()
    const onTap = (e: MouseEvent) => !row.current?.contains(e.target as Node) && !(e.target as Element).closest('#overlay-root') && onClose()
    window.addEventListener('keydown', onKey)
    window.addEventListener('click', onTap, true) // on the way down, so the tap that opened the row doesn't close it
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('click', onTap, true) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>
    <nav ref={row} id="home-stories" className="stories" aria-label="Stories" inert={!open} style={{ height: STORIES_H, marginBottom: -STORIES_H }}>
      {list.map(({ label, src, icon }, i) => (
        <motion.button key={label} type="button" className="story t-12-medium" aria-label={label} aria-haspopup="dialog" initial={false} transition={move}
          animate={open ? { opacity: 1, x: 0, y: 0, scale: 1 } : { opacity: 0, x: -24 * i, y: -16, scale: 0.7 }}
          onClick={() => { haptic('tap'); show(i) }}>
          <StoryRing><Avatar name={label} src={src} icon={icon} size={48} /></StoryRing>
          {label}
        </motion.button>
      ))}
    </nav>
    {portal(<AnimatePresence>
      {shown && <StoryView key="story" list={list} at={shown.i} origin={shown.origin} onGo={show} onOpen={nav} onClose={() => setShown(null)} />}
    </AnimatePresence>)}
  </>
}
