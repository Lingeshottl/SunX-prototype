import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Dialog, useToast } from '../../components/Overlay'
import { Button } from '../../../components/Button'
import { saveUser, useSession } from '../../../app/session'
import { haptic } from '../../../lib/haptics'
import { batteriesOf, canCreate, hasLuminous, loggerReady, nextStep, plantFrom, saveEntry, supportsBattery, type PlantSetup } from '../../../lib/onboarding'
import { canAddPlant, plantAdded } from '../../../lib/customers'
import { SI_ID } from '../../../lib/siPlants'

const historyIdx = () => (window.history.state?.idx as number | undefined) ?? 0

/** Who the plant is for: the customer of a partner's request (undefined when their account isn't in this session), else the signed-in user
 *  (the demo's customer and partner can be the same account). */
const ownerOf = (s: ReturnType<typeof useSession>) => {
  const r = s.siRequests.find((x) => x.id === s.setup?.request)
  return r && r.phone !== s.user?.phone ? s.users.find((u) => u.phone === r.phone) : s.user!
}
/** Their plants, for the duplicate name and serial checks. */
export const ownerPlants = (s: ReturnType<typeof useSession>) => ownerOf(s)?.plants ?? []

/** Store a step's answers in the session. */
export function useKeep() {
  const s = useSession()
  return (next: PlantSetup) => {
    s.update({ setup: next })
  }
}

/** A device screen is done: store the draft and go to the next step. While adding to an existing plant (`edit`),
 *  the plant is saved at once and the page it was added from comes back. */
export function useDeviceDone() {
  const s = useSession()
  const nav = useNavigate()
  const toast = useToast()
  const keep = useKeep()
  return (next: PlantSetup, message?: string) => {
    if (next.managed !== undefined) {
      const u = s.user!, kept = u.managed![next.managed]!
      s.update({ setup: next, ...saveUser(s, { ...u, managed: { ...u.managed, [next.managed]: { ...kept, plant: saveEntry(kept.plant, next) } } }) })
      toast({ tone: 'success', message: 'Details saved' })
      nav((next.listIdx ?? historyIdx() - 1) - historyIdx())
    } else if (next.edit !== undefined) {
      const u = s.user!, i = next.edit, old = u.plants![i]!
      s.update({ setup: next, ...saveUser(s, { ...u, plants: u.plants!.map((p, j) => (j !== i ? p : next.entry === undefined ? { ...old, ...plantFrom(next) } : saveEntry(old, next))) }) })
      if (message) toast({ tone: 'success', message: next.entry === undefined ? message : 'Details saved' })
      nav((next.listIdx ?? historyIdx() - 1) - historyIdx())
    } else { keep(next); nav(nextStep(next)) }
  }
}

/** An inverter was confirmed or typed in. One that takes no battery is checked with the customer first if a battery is already added
 *  (it may be on a separate backup system). A Luminous inverter's data logger is scanned next, unless a Helios battery already brought one. */
export function useInverterDone() {
  const keep = useKeep()
  const nav = useNavigate()
  const done = useDeviceDone()
  const [clash, setClash] = useState<PlantSetup | null>(null)
  const go = (next: PlantSetup) => { if (!next.inverterBrand && !loggerReady(next)) { keep(next); nav('/add/datalogger') } else done(next, 'Inverter added') }
  const add = (next: PlantSetup) => (!supportsBattery(next.category) && batteriesOf(next).length ? setClash(next) : go(next))
  const dialog = (
    <Dialog open={!!clash} onClose={() => setClash(null)} center title="This Inverter Doesn’t Support a Battery"
      actions={<><Button block size={40} onClick={() => { const next = clash!; haptic('tap'); setClash(null); go(next) }}>Keep Both</Button>
        <Button block size={40} variant="tertiary" onClick={() => setClash(null)}>Go Back</Button></>}>
      <p>You’ve already added a battery. Keep both if the battery is on a separate backup system.</p>
    </Dialog>
  )
  return { add, dialog }
}

/** Continue on Solar, or Skip on the panel scanner: create the plant and pop every setup screen off the history. */
export function useCreatePlant() {
  const s = useSession()
  const nav = useNavigate()
  const toast = useToast()
  return (next: PlantSetup) => {
    const u = ownerOf(s), plants = ownerPlants(s), request = s.siRequests.find((r) => r.id === next.request)
    if (request && !canAddPlant(request)) { haptic('error'); toast({ tone: 'error', message: 'This invitation is no longer open' }); return } // e.g. the customer cancelled it meanwhile
    // Guards a draft that skipped Plant Details (e.g. the dev page list): never save a half plant.
    if (!canCreate(next, plants.map((p) => p.name ?? p.model))) {
      haptic('error'); toast({ tone: 'error', message: 'Some plant details are missing. Go back to Plant Details to add them.' }); return
    }
    if (!hasLuminous(next)) { // the scanners and forms already ask for it; this catches an old draft
      haptic('error'); toast({ tone: 'error', message: 'Add a Luminous inverter or battery to create this plant' }); nav(nextStep(next)); return
    }
    const saved = u && { ...u, plants: [...plants, request ? { ...plantFrom(next), info: { ...next.info, integratorId: SI_ID } } : plantFrom(next)] }
    s.update({ setup: next, users: s.users.map((x) => (x === u ? saved! : x)), user: u === s.user ? saved! : s.user,
      ...(next.request !== undefined && { siRequests: plantAdded(s.siRequests, next.request, next.address, Date.now()) }) }) // keep `setup`: see the navigation note in Verify.tsx
    toast({ tone: 'success', message: next.request === undefined ? 'Your plant has been added' : 'Plant added to the customer’s account' })
    nav(next.startIdx - historyIdx())
  }
}

/** Header Back for Add Plant screens. On the flow's first screen it leaves Add Plant, so it asks to discard first (Phase 6).
 *  `dirty` false skips the question when nothing has been entered. shortcut: the phone's own back gesture isn't intercepted
 *  (HashRouter has no blocker); that leaves without asking. */
export function useLeave(dirty = true) {
  const s = useSession()
  const nav = useNavigate()
  const [ask, setAsk] = useState(false)
  // Not while adding a device to an existing plant: nothing there is a draft to discard.
  const first = !!s.setup && s.setup.logger === undefined && s.setup.edit === undefined && historyIdx() === s.setup.startIdx + 1
  const back = () => (first && dirty ? setAsk(true) : nav(-1))
  // `setup` stays in memory (see the navigation note in Verify.tsx); the next Add Plant replaces it.
  const discard = () => { setAsk(false); haptic('tap'); nav(-1) }
  const dialog = (
    <Dialog open={ask} onClose={() => setAsk(false)} title="Discard Setup?"
      actions={<><Button block size={40} variant="destructive-primary" onClick={discard}>Discard</Button>
        <Button block size={40} variant="tertiary" onClick={() => setAsk(false)}>Keep Editing</Button></>}>
      <p>The details you've entered for this plant will be lost.</p>
    </Dialog>
  )
  return { back, dialog }
}
