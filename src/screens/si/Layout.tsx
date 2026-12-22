import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AddIcon, MinusIcon } from '@solar-icons/react/linear'
import { Banner, Header } from '../../components/Display'
import { Button, IconButton } from '../../components/Button'
import { useToast } from '../../components/Overlay'
import { haptic } from '../../lib/haptics'
import './si.css'

const PANEL_W = 550 // demo panel rating; shortcut: read the plant's panel model once layouts are saved to a plant
const MAX = 8

/** SX-077: the partner draws which roof slots hold a panel. Saving needs the owner's operation permission for this plant (SX-064);
 *  without it the layout is read-only. ?rights=none shows that state. */
export function SiLayout() {
  const nav = useNavigate()
  const toast = useToast()
  const canEdit = useSearchParams()[0].get('rights') !== 'none'
  const [rows, setRows] = useState(2)
  const [cols, setCols] = useState(5)
  const [off, setOff] = useState<Set<string>>(() => new Set(['1-4'])) // `${row}-${col}` slots left empty
  const count = rows * cols - [...off].filter((k) => { const [r, c] = k.split('-').map(Number); return r! < rows && c! < cols }).length
  const flip = (k: string) => { haptic('tap'); const n = new Set(off); if (n.has(k)) n.delete(k); else n.add(k); setOff(n) }
  const stepper = (label: string, v: number, set: (n: number) => void) => (
    <div className="si-layout__step">
      <span className="t-14-medium">{label}</span>
      <IconButton size={32} icon={MinusIcon} label={`Fewer ${label}`} disabled={!canEdit || v <= 1} onClick={() => set(v - 1)} />
      <span className="t-17-semibold" aria-live="polite">{v}</span>
      <IconButton size={32} icon={AddIcon} label={`More ${label}`} disabled={!canEdit || v >= MAX} onClick={() => set(v + 1)} />
    </div>
  )

  return (
    <div className="screen">
      <Header center title="Panel Layout" onBack={() => nav(-1)} />
      <div className="screen__body si">
        {!canEdit && <Banner tone="warning" title="View Only" action={{ label: 'Request Permission', onClick: () => toast({ tone: 'success', message: 'Request sent to the owner' }) }}>
          The owner needs to approve your permission to change this plant.</Banner>}
        <p className="t-14-regular text-secondary">{count} panels · {((count * PANEL_W) / 1000).toFixed(2)} kWp. {canEdit && 'Tap a slot to add or remove a panel.'}</p>
        <div className="si-layout" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} role="group" aria-label="Roof layout">
          {Array.from({ length: rows * cols }, (_, i) => {
            const k = `${Math.floor(i / cols)}-${i % cols}`, on = !off.has(k)
            return <button key={k} type="button" className="si-layout__slot" aria-pressed={on} disabled={!canEdit}
              aria-label={`Row ${Math.floor(i / cols) + 1}, slot ${(i % cols) + 1}: ${on ? 'panel' : 'empty'}`} onClick={() => flip(k)} />
          })}
        </div>
        {stepper('Rows', rows, setRows)}
        {stepper('Columns', cols, setCols)}
      </div>
      {canEdit && <div className="screen__footer"><Button block size={40} onClick={() => { toast({ tone: 'success', message: 'Layout saved' }); nav(-1) }}>Save</Button></div>}
    </div>
  )
}
