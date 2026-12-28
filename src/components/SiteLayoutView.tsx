import { panelWorks } from '../lib/onboarding'
import { countPanels, cropToPanels, H, panelBox, stringFill, W, type Grid } from '../lib/siteLayout'
import '../styles/site-layout.css'

/** A saved panel layout as a picture, view only. Used by both versions. */
export function SiteLayoutView({ grid }: { grid: Grid }) {
  const g = cropToPanels(grid), n = countPanels(g), w = (g[0]?.length ?? 0) * W, h = g.length * H
  const panels = g.flatMap((row, r) => row.flatMap((p, c) => (p ? { ...panelBox(p), r, c, string: p.string } : [])))
  const marks = g.flatMap((row, r) => row.flatMap((p, c) => (p?.serial ? { x: (c + 0.5) * W, y: (r + 0.5) * H, works: panelWorks(p.serial) } : [])))
  const broken = marks.filter((m) => m.works === false).length
  return (
    <svg className="site-layout-view" viewBox={`0 0 ${w} ${h}`} style={{ maxWidth: w }} role="img" aria-label={`${n} ${n === 1 ? 'panel' : 'panels'} across ${g.length} rows and ${g[0]?.length ?? 0} columns${broken ? `, ${broken} not working` : ''}`}>
      {panels.map((b) => <rect key={`${b.r} ${b.c}`} x={b.c * W + b.x} y={b.r * H + b.y} width={b.w} height={b.h} fill={stringFill(b.string)} />)}
      {/* The same marks as in the editor: green tick, red cross, or a plain tick for a panel we can't check. */}
      {marks.map(({ x, y, works }) => (
        <g key={`${x} ${y}`} transform={`translate(${x} ${y})`} strokeLinecap="round">
          <circle r={8.4} fill={works === undefined ? '#fff' : works ? '#15803d' : '#d42a2a'} stroke="#fff" strokeWidth={1.25} />
          <path d={works === false ? 'M-2.75-2.75 2.75 2.75M2.75-2.75-2.75 2.75' : 'M-3.5 0-1 2.75 3.75-2.75'} fill="none" stroke={works === undefined ? '#1f4a8a' : '#fff'} strokeWidth={1.75} />
        </g>
      ))}
    </svg>
  )
}
