import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Dialog, useToast } from '../../components/Overlay'
import { Button } from '../../components/Button'
import { saveUser, useSession } from '../../app/session'
import { haptic } from '../../lib/haptics'
import { canCreate, plantFrom, type PlantSetup } from '../../lib/onboarding'
import { clearDraft, draftOwner, saveDraft } from '../../lib/draft'

const historyIdx = () => (window.history.state?.idx as number | undefined) ?? 0

/** Store a step's answers: in the session, and as the device draft (plan Phase 6) once Plant Details are filled. */
export function useKeep() {
  const s = useSession()
  return (next: PlantSetup) => {
    s.update({ setup: next })
    if (s.user && next.name && next.logger === undefined && next.edit === undefined) saveDraft(draftOwner(s.user), next) // logger: Data Logger Settings reusing the Wi-Fi screens, not Add Plant
  }
}

/** A device screen is done: store the draft and return to the device list. While adding to an existing plant (`edit`),
 *  the plant is saved at once instead. */
export function useDeviceDone() {
  const s = useSession()
  const nav = useNavigate()
  const toast = useToast()
  const keep = useKeep()
  return (next: PlantSetup, message?: string) => {
    if (next.edit !== undefined) {
      const u = s.user!, i = next.edit, old = u.plants![i]!
      s.update({ setup: next, ...saveUser(s, { ...u, plants: u.plants!.map((p, j) => (j === i ? { ...old, ...plantFrom(next) } : p)) }) })
      if (message) toast({ tone: 'success', message })
    } else keep(next)
    nav((next.listIdx ?? historyIdx() - 1) - historyIdx())
  }
}

/** Continue on the device list: create the plant and pop every setup screen off the history. */
export function useCreatePlant() {
  const s = useSession()
  const nav = useNavigate()
  const toast = useToast()
  return (next: PlantSetup) => {
    const u = s.user!, plants = u.plants ?? []
    // Guards a draft that skipped Plant Details (e.g. the dev page list): never save a half plant.
    if (!canCreate(next, plants.map((p) => p.name ?? p.model))) {
      haptic('error'); toast({ tone: 'error', message: 'Some plant details are missing. Go back to Plant Details to add them.' }); return
    }
    s.update({ setup: next, ...saveUser(s, { ...u, plants: [...plants, plantFrom(next)] }) }) // keep `setup`: see the navigation note in Verify.tsx
    clearDraft()
    toast({ tone: 'success', message: 'Your plant has been added' })
    nav(next.startIdx - historyIdx())
  }
}

/** Header Back for Add Plant screens. On the flow's first screen it leaves Add Plant, so it asks to discard first (Phase 6).
 *  `dirty` false skips the question when nothing has been entered. shortcut: the phone's own back gesture isn't intercepted
 *  (HashRouter has no blocker); the draft then stays and Home offers to continue it. */
export function useLeave(dirty = true) {
  const s = useSession()
  const nav = useNavigate()
  const [ask, setAsk] = useState(false)
  // Not while adding a device to an existing plant: nothing there is a draft to discard.
  const first = !!s.setup && s.setup.logger === undefined && s.setup.edit === undefined && historyIdx() === s.setup.startIdx + 1
  const back = () => (first && dirty ? setAsk(true) : nav(-1))
  // `setup` stays in memory (see the navigation note in Verify.tsx); the next Add Plant or resume replaces it.
  const discard = () => { clearDraft(); setAsk(false); haptic('tap'); nav(-1) }
  const dialog = (
    <Dialog open={ask} onClose={() => setAsk(false)} title="Discard Setup?"
      actions={<><Button block size={40} variant="destructive-primary" onClick={discard}>Discard</Button>
        <Button block size={40} variant="tertiary" onClick={() => setAsk(false)}>Keep Editing</Button></>}>
      <p>The details you've entered for this plant will be lost.</p>
    </Dialog>
  )
  return { back, dialog }
}
