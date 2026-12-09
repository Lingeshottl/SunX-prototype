// navigator.vibrate works on Android Chrome; elsewhere it's a silent no-op.
let enabled = true
export const setHapticsEnabled = (on: boolean) => { enabled = on }
export function haptic(kind: 'tap' | 'success' | 'error' = 'tap') {
  if (!enabled || !('vibrate' in navigator)) return
  navigator.vibrate(kind === 'tap' ? 10 : kind === 'success' ? [10, 40, 10] : [30, 60, 30])
}
