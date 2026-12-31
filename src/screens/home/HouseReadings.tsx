import { Stat } from './Home'

/** Power right now, in kW. */
export type Power = { produced: number; consuming: number; grid: number; battery: number; charging: boolean }

// Where each reading sits, in the house drawing's own units: centred over or under (x, y), or ending there beside its line, and the dashed line from there to the middle of its part of the house
type Spot = { x: number; y: number; side: 'center' | 'left'; line: string }
export type View = { box: readonly [left: number, top: number, width: number, height: number]; spots: Record<'produced' | 'grid' | 'consuming' | 'battery', Spot> }
const FRONT_VIEW: View = { box: [105, 330, 993, 636], spots: { // box: the drawing's viewBox
  produced: { x: 450, y: 237, side: 'center', line: 'M450 247 V400' },
  grid: { x: 880, y: 247, side: 'left', line: 'M895 247 H976' },
  consuming: { x: 420, y: 1012, side: 'center', line: 'M420 1002 V808' },
  battery: { x: 925, y: 1012, side: 'center', line: 'M925 1002 V900' },
} }

/** The live power readings around the house (or another `view` of it): solar and grid in the sky above, home and battery on the ground below, each tied to its part by a dashed line. */
export function HouseReadings({ power, view = FRONT_VIEW }: { power: Power; view?: View }) {
  const { box: [LEFT, TOP, WIDTH, HEIGHT], spots } = view
  const labels = { produced: 'Producing', grid: 'Grid', consuming: 'Consuming', battery: power.charging ? 'Charging' : 'Discharging' }
  return <>
    <svg className="house__leads" viewBox={`${LEFT} ${TOP} ${WIDTH} ${HEIGHT}`} aria-hidden>
      {Object.values(spots).map(({ line }) => <path key={line} d={line} />)}
    </svg>
    {(['produced', 'grid', 'consuming', 'battery'] as const).map((k) => {
      const { x, y, side } = spots[k]
      return (
        <div key={k} className="house__reading" data-sky={y < TOP || undefined} data-side={side}
          style={{ top: `${((y - TOP) / HEIGHT) * 100}%`, left: `${((x - LEFT) / WIDTH) * 100}%` }}>
          <Stat value={power[k].toFixed(2)} unit="kW" size="t-19-semibold" unitSize="t-12-regular" />
          <span className="t-14-regular text-secondary">{labels[k]}</span>
        </div>
      )
    })}
  </>
}
