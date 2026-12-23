import { Stat } from './Home'

/** Power right now, in kW. */
export type Power = { produced: number; consuming: number; grid: number; battery: number; charging: boolean }

// Where each reading sits, in the house drawing's own units: its text's outer edge (x) and near edge (y), and the dashed line from there to its part of the house
const SPOTS = {
  produced: { x: 300, y: 237, side: 'left', line: 'M332 247 H300 V400' },
  grid: { x: 770, y: 237, side: 'left', line: 'M770 247 H976' },
  consuming: { x: 420, y: 1012, side: 'left', line: 'M452 1002 H420 V808' },
  battery: { x: 925, y: 1012, side: 'right', line: 'M893 1002 H925 V900' },
} as const
const LEFT = 105, TOP = 330, WIDTH = 993, HEIGHT = 636 // the drawing's viewBox

/** The live power readings around the house: solar and grid in the sky above, home and battery on the ground below, each tied to its part by a dashed line. */
export function HouseReadings({ power }: { power: Power }) {
  const labels = { produced: 'Produced', grid: 'Grid', consuming: 'Consuming', battery: power.charging ? 'Charging' : 'Discharging' }
  return <>
    <svg className="house__leads" viewBox={`${LEFT} ${TOP} ${WIDTH} ${HEIGHT}`} aria-hidden>
      {Object.values(SPOTS).map(({ line }) => <path key={line} d={line} />)}
    </svg>
    {(['produced', 'grid', 'consuming', 'battery'] as const).map((k) => {
      const { x, y, side } = SPOTS[k], across = ((x - LEFT) / WIDTH) * 100
      return (
        <div key={k} className="house__reading" data-sky={y < TOP || undefined} data-side={side}
          style={{ top: `${((y - TOP) / HEIGHT) * 100}%`, [side]: `${side === 'left' ? across : 100 - across}%` }}>
          <Stat value={power[k].toFixed(2)} unit="kW" size="t-19-semibold" unitSize="t-12-regular" />
          <span className="t-14-regular text-secondary">{labels[k]}</span>
        </div>
      )
    })}
  </>
}
