/** Deleted accounts stay restorable for 15 days (PRIV-04); after that they're gone. */
export const GRACE_DAYS = 15
const DAY = 86_400_000

export const deletionDate = (deletedAt: number) => new Date(deletedAt + GRACE_DAYS * DAY)
/** Whole days left to restore, rounded up; 0 once the grace period is over. */
export const graceDaysLeft = (deletedAt: number, now = Date.now()) => Math.max(0, Math.ceil((deletedAt + GRACE_DAYS * DAY - now) / DAY))
