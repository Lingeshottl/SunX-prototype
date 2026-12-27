import { useState } from 'react'
import { saveUser, useSession } from '../../app/session'
import { otherSerials, serialListError, wrongKindError } from '../../lib/onboarding'
import type { Panels } from '../../lib/devices'
import type { Plant } from '../../lib/plant'
import { panelsIn, setPanelSerial } from '../../lib/panels'

/** Adding a panel's serial number on the Solar Panels page, for the owner only. `ask` goes to the version's own PanelSerial. Used by both versions. */
export function usePanelSerial(d: Panels, { plant, own }: { plant?: Plant; own: number }) {
  const s = useSession()
  const [n, setN] = useState<number | null>(null) // the panel's place in the set
  const all = panelsIn(d.panels.grid, {}), entry = d.entry ?? 0
  return {
    onAdd: plant ? (name: string) => setN(all.findIndex((p) => p.name === name)) : undefined,
    ask: plant && n !== null ? {
      name: String(n + 1), serial: all[n]?.serial, onClose: () => setN(null),
      check: (x: string) => wrongKindError(x, 'panel') ?? serialListError(x, all.flatMap((p, i) => (i !== n && p.serial) || []), otherSerials(plant, 'solar', entry)),
      onSave: (serial: string | undefined) => { const u = s.user!; s.update(saveUser(s, { ...u, plants: u.plants!.map((p, i) => (i === own ? setPanelSerial(p, entry, n, serial) : p)) })) },
    } : null,
  }
}
