import { useEffect, useState } from 'react'

/** The time, refreshed twice a minute, for screens that show how long is left. */
export function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(id) }, [])
  return now
}
