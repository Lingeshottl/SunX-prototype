// The data logger's heartbeat: it sends one signal every 5 minutes, so everything here is counted in those steps.
import { hm } from './devices'

export const STEP = 5 * 60_000
const HOUR_SLOTS = 12
/** Signals missed in a row before it counts as offline (15 minutes); fewer may be a brief Wi-Fi drop. */
const OFFLINE_AFTER = 3

/** Reads the signals received (oldest first) at `now`; null when there has never been one. */
export function heartbeat(signals: Date[], now: Date) {
  const last = signals.at(-1)
  if (!last) return null
  const overdue = Math.max(0, Math.floor((now.getTime() - last.getTime()) / STEP)) // due since the last one, and not received
  const newest = last.getTime() + overdue * STEP
  const got = new Set(signals.map((t) => Math.round((newest - t.getTime()) / STEP))) // steps back from the newest due signal
  return {
    last, newest, offline: overdue >= OFFLINE_AFTER,
    beats: Array.from({ length: HOUR_SLOTS }, (_, i) => got.has(HOUR_SLOTS - 1 - i)), // the last hour, oldest first
  }
}

/** "just now", "2m ago", "1h 35m ago". Whole minutes passed, never rounded up. */
export const since = (ms: number) => { const m = Math.floor(ms / 60_000); return m < 1 ? 'just now' : `${hm(m)} ago` }
