import { useEffect, useState } from 'react'

// Whole seconds left until `until` (epoch ms); 0 when past or null. Re-renders once a second while running.
export function useCountdown(until: number | null) {
  const left = () => (until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0)
  const [sec, setSec] = useState(left)
  useEffect(() => {
    setSec(left())
    if (!until) return
    const id = setInterval(() => { const s = left(); setSec(s); if (!s) clearInterval(id) }, 250)
    return () => clearInterval(id)
  }, [until]) // eslint-disable-line react-hooks/exhaustive-deps
  return sec
}
