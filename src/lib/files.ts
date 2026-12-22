/** Private plant files (MEDIA-01..03): what the upload accepts, and how a file is listed. */
export type ScanStatus = 'scanning' | 'clean' | 'rejected'
export type PlantFile = { id: number; name: string; size: number; at: number; status: ScanStatus; url?: string }

export const MAX_FILE_MB = 10
export const FILE_TYPES = ['pdf', 'jpg', 'jpeg', 'png'] as const
export const FILE_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'

export const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '')

/** Why a picked file can't be uploaded, or null when it can. */
export function fileError(name: string, size: number) {
  if (!(FILE_TYPES as readonly string[]).includes(extOf(name))) return 'Only PDF, JPG and PNG files can be uploaded'
  if (size > MAX_FILE_MB * 1024 * 1024) return `Files must be ${MAX_FILE_MB} MB or smaller`
  if (size === 0) return 'This file is empty'
  return null
}

export const fileSize = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
