import { nextStep, type PlantSetup } from './onboarding'

// The unfinished Add Plant setup, kept on the device until it is finished or discarded (plan Phase 6, Q-10). One at a time.
// Keyed to the user's phone or email: the rest of the prototype session is memory-only, so the account itself doesn't survive a reload.
const KEY = 'sunx.addPlantDraft'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type Draft = Omit<PlantSetup, 'startIdx' | 'logger' | 'edit' | 'listIdx'>

const local = <T extends { images: string[] }>(x: T) => ({ ...x, images: x.images.filter((u) => !u.startsWith('blob:')) }) // previews die with the page

export function saveDraft(owner: string, s: PlantSetup, store: Store = localStorage) {
  const { startIdx: _i, logger: _l, edit: _e, listIdx: _x, ...draft } = s
  store.setItem(KEY, JSON.stringify({ owner, draft: { ...draft, batteries: draft.batteries?.map(local), solars: draft.solars?.map(local) } }))
}

export function loadDraft(owner: string, store: Store = localStorage): Draft | null {
  try {
    const v = JSON.parse(store.getItem(KEY) ?? 'null')
    return v?.owner === owner ? v.draft : null
  } catch { return null }
}

/** Whose draft it is: the account's phone, or its email when there is no phone. */
export const draftOwner = (u: { phone: string; email: string }) => u.phone || u.email

export const clearDraft = (store: Store = localStorage) => store.removeItem(KEY)

/** Where a resumed setup continues: Plant Details until they're filled, then the next unfinished step. */
export const resumeRoute = (d: Draft) => (d.name ? nextStep(d) : '/add/plant')
