import { useCallback, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { MaximizeIcon } from '@solar-icons/react/linear'
import { NoPlant } from '../../components/NoPlant'
import { NoLiveData, PlantHeader, usePlants } from '../../components/PlantSheet'
import { hasHeliosReadings, hasLiveData } from '../../../lib/onboarding'
import { BatteryReadings } from '../home/Home'
import { Button } from '../../../components/Button'
import { SegmentedControl, SplitButton } from '../../components/Controls'
import { BottomNav } from '../../components/BottomNav'
import { BottomSheet } from '../../components/Overlay'
import { WheelDatePicker } from '../../components/WheelDatePicker'
import { partnerView, useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { rangeErrors } from '../../../lib/date'
import { breakdown, energyFor, periodRange, savings, startOfDay, step, type Period, type Series } from '../../../lib/energy'
import { rateOf } from '../../../lib/tariff'
import { EnergyBars, ORDER, PowerLines, SERIES, SeriesCards, StackedShare, bucketReadout, clock, readingFlows, totalsReadout, type Readout } from './charts'
import { ChartFullscreen } from './ChartFullscreen'
import { DeviceSplit } from './DeviceSplit'
import { PowerCuts } from '../../../components/PowerCuts'
import '../onboarding/onboarding.css'
import '../home/home.css' // .home-card
import './energy.css'

const PERIODS: { value: Period; label: string }[] = [
  { value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }, { value: 'lifetime', label: 'Lifetime' },
]

/** Energy (Figma 1931:29455 + spec §3–§6): period totals, the power/energy chart, where the energy went, savings. */
export function Energy() {
  const nav = useNavigate()
  const s = useSession()
  const { list } = usePlants()
  const [period, setPeriod] = useState<Period>('day')
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()))
  const [picking, setPicking] = useState(false)
  const [wheel, setWheel] = useState(() => new Date())
  const [on, setOn] = useState<Set<Series>>(() => new Set<Series>(ORDER))
  const [sel, setSel] = useState<{ range: string; i: number } | null>(null) // tapped/scrubbed 5-min point (Day) or bar slot, tied to its range
  const [fs, setFs] = useState<{ x: number; y: number } | null>(null)
  const expandBtn = useRef<HTMLButtonElement>(null)

  const user = s.user
  const own = user?.current?.startsWith('own:') ? Number(user.current.slice(4)) : 0
  const plant = user?.current?.startsWith('guest:') ? undefined : user?.plants?.[own]
  const battery = !!plant?.battery
  const range = periodRange(period, anchor)
  const data = useMemo(() => energyFor(range, battery), [range.label, battery]) // eslint-disable-line react-hooks/exhaustive-deps
  const active = sel?.range === range.label ? sel.i : null // a new period/date drops the selection in the same render
  const setActive = useCallback((i: number | null) => setSel(i === null ? null : { range: range.label, i }), [range.label])
  if (!user) return <Navigate to="/sign-in" replace />
  if (!list.length) return <NoPlant>Add your solar plant to see its energy, savings and power cuts over time.</NoPlant>

  if (!hasLiveData(plant)) return (
    <div className="screen energy">
      <PlantHeader />
      <div className="screen__body energy__body">{hasHeliosReadings(plant!) ? <BatteryReadings /> : <NoLiveData own={own} />}</div>
      <BottomNav />
    </div>
  )

  const t = data.totals
  const b = breakdown(t)
  const rate = rateOf(plant?.tariff)
  const saved = savings(t, rate)
  const keys = ORDER.filter((k) => battery || k !== 'battery')
  const shown = new Set([...on].filter((k) => keys.includes(k)))
  const toggle = (k: Series) => setOn((cur) => { const n = new Set([...cur].filter((x) => keys.includes(x))); if (n.has(k)) { if (n.size === 1) return cur; n.delete(k) } else n.add(k); return n }) // last one stays on, even on rapid taps
  const readout: Readout = active === null ? totalsReadout(t, range.label)
    : data.points ? { kind: 'moment', at: clock(active), partial: false, values: readingFlows(data.points[active]) }
    : bucketReadout(data.buckets[active])
  const chartFor = (height?: number, wide?: boolean) => data.points
    ? <PowerLines points={data.points} forecast={data.forecast} keys={keys} on={shown} active={active} onActive={setActive} height={height} wide={wide} />
    : <EnergyBars buckets={data.buckets} keys={keys} on={shown} active={active} onActive={setActive} height={height} wide={wide} />

  const stepTo = (dir: -1 | 1) => { const n = period === 'lifetime' ? null : step(period, anchor, dir); return n && (() => setAnchor(n)) }
  const pickErr = rangeErrors(wheel, null).start
  const openPicker = () => { setWheel(anchor); setPicking(true) }
  const done = () => { if (pickErr) return; setAnchor(startOfDay(wheel)); setPicking(false) }

  const controls = <>
    <SegmentedControl label="Period" options={PERIODS} value={period} onChange={setPeriod} />
    <SplitButton label={range.label} onPrev={stepTo(-1)} onNext={stepTo(1)} prevLabel="Previous period" nextLabel="Next period"
      onLabel={period === 'day' ? openPicker : undefined} />
  </>
  function openFs() {
    haptic('tap')
    const scr = expandBtn.current!.closest<HTMLElement>('.screen')!, b = expandBtn.current!.getBoundingClientRect(), sc = scr.getBoundingClientRect()
    const k = sc.width / scr.offsetWidth || 1 // undo the phone frame's fit-to-window scale
    setFs({ x: (b.left + b.width / 2 - sc.left) / k, y: (b.top + b.height / 2 - sc.top) / k }) // grow out of the expand button
  }

  return (
    <div className="screen energy">
      <PlantHeader />
      <div className="screen__body energy__body">
        <div className="energy__filters">{controls}</div>

        {/* §3 totals + §4 chart: the series cards are the totals, the legend and the filter (Figma 1943:29954) */}
        <section className="energy__section" aria-labelledby="energy-chart">
          <div className="energy__head">
            <h2 id="energy-chart" className="t-19-semibold">Energy Analysis</h2>
            <button ref={expandBtn} type="button" className="energy__expand" aria-label="Open Chart Full Screen" onClick={openFs}><MaximizeIcon /></button>
          </div>
          <div className="home-card energy__chart-card">
            <SeriesCards keys={keys} on={shown} onToggle={toggle} readout={readout} />
            <div key={range.label} className="energy__plot">{chartFor()}</div>
          </div>
        </section>

        {/* §5 Breakdown */}
        <section className="energy__section" aria-labelledby="energy-split">
          <h2 id="energy-split" className="t-19-semibold">Energy Summary</h2>
          <div className="home-card energy__shares">
            <StackedShare title="Generation" parts={[
              { label: 'To Home', color: SERIES.home.color, value: b.solarUsed.self },
              ...(battery ? [{ label: 'To Battery', color: SERIES.battery.color, value: b.solarUsed.battery }] : []),
              { label: 'To Grid', color: SERIES.grid.color, value: b.solarUsed.exported },
            ]} />
            <StackedShare title="Used" parts={[
              { label: 'From Solar', color: SERIES.solar.color, value: b.homeSupply.solar },
              ...(battery ? [{ label: 'From Battery', color: SERIES.battery.color, value: b.homeSupply.battery }] : []),
              { label: 'From Grid', color: SERIES.grid.color, value: b.homeSupply.grid },
            ]} />
          </div>
        </section>

        {/* Savings, total then by appliance: needs a tariff for ₹ (the savings card below asks for one) */}
        {saved !== null && (
          <section className="energy__section" aria-labelledby="energy-devices">
            <h2 id="energy-devices" className="t-19-semibold">Savings</h2>
            <DeviceSplit total={saved} saved={saved - t.exported * rate!.sell} /> {/* export credits belong to no appliance */}
          </section>
        )}

        {/* §6 Savings: the ₹ saved now shows above; only the no-tariff prompt remains here */}
        {saved === null && !partnerView(user) && (
          <section className="home-card energy__savings" aria-labelledby="energy-savings">
            <h2 id="energy-savings" className="t-17-semibold">Add Your Tariff to See Savings</h2>
            <p className="t-14-regular text-secondary">We use your electricity tariff to estimate what your solar saves you.</p>
            <Button variant="tertiary" size={40} onClick={() => nav('/devices/tariff')}>Add Tariff</Button>
          </section>
        )}

        <PowerCuts key={range.label} period={period} range={range} /> {/* re-keyed: a new period or date clears the picked bar */}
      </div>
      <BottomNav />

      <BottomSheet open={picking} onClose={() => setPicking(false)} className="sheet--picker" title="Choose a Day"
        footer={<Button block disabled={!!pickErr} onClick={done}>Done</Button>}>
        <WheelDatePicker value={wheel} onChange={setWheel} />
        {pickErr && <p className="t-12-regular energy__pick-error" role="alert">{pickErr}</p>}
      </BottomSheet>

      {fs && <ChartFullscreen origin={fs} onClosed={() => { setFs(null); expandBtn.current?.focus() }}
        controls={<div className="chart-fs__controls">{controls}</div>}
        toggles={<SeriesCards compact keys={keys} on={shown} onToggle={toggle} readout={readout} />}
        chart={(h) => <div key={range.label} className="energy__plot">{chartFor(h, true)}</div>} />}
    </div>
  )
}
