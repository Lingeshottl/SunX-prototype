import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'
type Ctx = { pref: ThemePref; resolved: 'light' | 'dark'; setPref: (p: ThemePref) => void }

const ThemeCtx = createContext<Ctx | null>(null)
const media = window.matchMedia('(prefers-color-scheme: dark)')

// In-memory only (no storage): the choice resets on reload by design.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPref] = useState<ThemePref>('system')
  const [systemDark, setSystemDark] = useState(media.matches)
  useEffect(() => {
    const on = (e: MediaQueryListEvent) => setSystemDark(e.matches)
    media.addEventListener('change', on)
    return () => media.removeEventListener('change', on)
  }, [])
  const resolved = pref === 'system' ? (systemDark ? 'dark' : 'light') : pref
  // Layout effect: set before first paint so dark-mode users don't see a light flash.
  useLayoutEffect(() => { document.documentElement.dataset.theme = resolved }, [resolved])
  return <ThemeCtx.Provider value={{ pref, resolved, setPref }}>{children}</ThemeCtx.Provider>
}

export function useTheme() {
  const c = useContext(ThemeCtx)
  if (!c) throw new Error('useTheme outside ThemeProvider')
  return c
}
