import { useEffect, useLayoutEffect, useState } from 'react'
import './view.css'

export type View = 'web' | 'mobile'
const PHONE = matchMedia('(max-width: 600px)') // the width where PhoneFrame drops its frame

/** Which version shows. A phone-sized window always gets the mobile one; wider, it's the person's choice. In memory only, like the theme. */
export function useView() {
  const [choice, setView] = useState<View>('mobile')
  const [phone, setPhone] = useState(PHONE.matches)
  useEffect(() => {
    const on = () => setPhone(PHONE.matches)
    PHONE.addEventListener('change', on)
    return () => PHONE.removeEventListener('change', on)
  }, [])
  const view = phone ? 'mobile' : choice
  // Styles are kept apart by this attribute (see vite.config.ts). Layout effect: set before the first paint.
  useLayoutEffect(() => {
    document.documentElement.dataset.view = view
    if (view === 'mobile') document.title = 'SunX' // mobile screens don't set a page title
  }, [view])
  return { view, phone, setView }
}
