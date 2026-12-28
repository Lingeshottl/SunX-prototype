// The per-panel version of the Solar Panels page (/devices/panels?by=panel), kept beside the string one: right for homes with a microinverter or optimiser on every panel.
import type { CSSProperties } from 'react'
import { AddIcon, MinusIcon } from '@solar-icons/react/linear'
import { Button, IconButton } from './Button'
import { isActive, panelsIn, pickedTitle, togglePicked, type PanelSet, type PanelStatus, type Spot } from '../lib/panels'
import { colName } from '../lib/siteLayout'
import { MAX_ZOOM, kwh, useZoom } from './PanelsView'

const ORDER: PanelStatus[] = ['Normal Output', 'Low Output', 'Not Working', 'Not Producing']

/** The roof as it's laid out, each panel with its watts and whether it's active. Tapping panels, row numbers or column letters picks them, by panel name; tapping them again, or an empty spot, lets go. Nothing here edits the layout. */
// shortcut: every panel is a real button, fine for homes; draw it on a canvas like SiteLayoutEditor if sites with 500+ panels need it.
export function PanelRoof({ set, picked, onPick }: { set: PanelSet; picked: string[]; onPick: (picked: string[]) => void }) {
  const all = panelsIn(set.grid, {}), { z, zoom, box, grid, pan } = useZoom()
  if (!all.length) return <p className="roof t-14-regular text-secondary">Panel details are not available.</p>
  const pick = (names: string[]) => ({ 'aria-pressed': names.every((x) => picked.includes(x)), onClick: () => onPick(togglePicked(picked, names)) })
  const line = (p: Spot, name: string, kind: string) => {
    const names = panelsIn(set.grid, p).map((x) => x.name)
    return names.length > 0 && (
      <button key={kind + name} type="button" className="roof__line" aria-label={`${kind} ${name}`} style={{ gridRow: (p.r ?? -1) + 2, gridColumn: (p.c ?? -1) + 2 }} {...pick(names)}>{name}</button>
    )
  }
  return (
    <section className="roof" aria-label="Your Panels" onClick={(e) => { if (!(e.target as Element).closest('button')) onPick([]) }}>
      <div ref={box} className="roof__scroll" {...pan}>
        <div ref={grid} className="roof__grid" style={{ '--z': z, '--cols': set.grid[0]!.length } as CSSProperties}>
          {set.grid[0]!.map((_, c) => line({ c }, colName(c), 'Column'))}
          {set.grid.map((_, r) => line({ r }, String(r + 1), 'Row'))}
          {set.grid.flatMap((row, r) => row.map((x, c) => x && (
            <button key={x.name} type="button" className="roof__panel" style={{ gridRow: r + 2, gridColumn: c + 2 }} data-status={x.status} data-flat={x.flat || undefined}
              aria-label={`${x.name}, ${isActive(x) ? 'Active' : 'Inactive'}, ${x.status}, ${x.watts} W`} {...pick([x.name])}>
              <span>{x.watts}<small> W</small></span><i data-active={isActive(x)} />
            </button>
          )))}
        </div>
      </div>
      <ul className="roof__legend t-12-regular text-secondary">
        {ORDER.map((s) => ({ s, n: all.filter((x) => x.status === s).length })).filter(({ n }) => n).map(({ s, n }) => <li key={s} data-status={s}>{n} {s}</li>)}
      </ul>
      <div className="roof__zoom">
        <IconButton size={32} icon={MinusIcon} label="Zoom Out" disabled={z <= 1} onClick={() => zoom(z / 1.4)} />
        <IconButton size={32} icon={AddIcon} label="Zoom In" disabled={z >= MAX_ZOOM} onClick={() => zoom(z * 1.4)} />
      </div>
      {!set.arranged && <p className="t-12-regular text-secondary">Your panel layout isn't saved, so the panels are shown in order.</p>}
    </section>
  )
}

/** The picked panel, or the picked panels added up. `onAdd` asks for a panel's missing serial number. */
export function PickedFacts({ set, picked, onAdd }: { set: PanelSet; picked: string[]; onAdd?: (panel: string) => void }) {
  const panels = panelsIn(set.grid, {}).filter((x) => picked.includes(x.name)), p = panels.length === 1 ? panels[0] : undefined
  const sum = (f: (x: (typeof panels)[number]) => number) => panels.reduce((t, x) => t + f(x), 0)
  return (
    <section className="home-card roof__detail">
      <div className="pv-row">
        <span className="t-17-semibold">{pickedTitle(set.grid, picked)}</span>
        {p ? <span className="roof__status t-14-medium" data-status={p.status}>{p.status}</span> : <span className="t-14-regular text-secondary">{panels.filter(isActive).length} of {panels.length} Active</span>}
      </div>
      {p?.status === 'Not Working' && <span className="t-14-regular text-secondary">This panel isn't sending any power. Ask your installer to check it.</span>}
      <dl className="roof__facts t-14-regular">
        <div className="pv-row"><dt className="text-secondary">Producing Now</dt><dd>{sum((x) => x.watts)} W</dd></div>
        <div className="pv-row"><dt className="text-secondary">Produced Today</dt><dd>{kwh(sum((x) => x.todayKwh))}</dd></div>
        {p && <div className="pv-row"><dt className="text-secondary">Serial Number</dt><dd>{p.serial ?? (onAdd ? <Button size={28} variant="tertiary" leadingIcon={AddIcon} aria-label="Add Serial Number" onClick={() => onAdd(p.name)}>Add</Button> : 'Not available')}</dd></div>}
      </dl>
    </section>
  )
}
