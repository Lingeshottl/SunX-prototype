import { useEffect, type ReactNode } from 'react'
import { ArrowLeftIcon } from '@solar-icons/react/linear'
import { Button } from '../../components/Button'
import { WeatherScene } from './WeatherScene'
import './onboarding.css'

/** Pages outside the app: the rooftop scene beside one short form. On a phone only the first page (`hero`) shows the scene, above the form. */
export function AuthLayout({ title, children, hero, onBack }: { title: string /* the browser tab's */; children: ReactNode; hero?: boolean; onBack?: () => void }) {
  useEffect(() => { document.title = `${title} · SunX` }, [title])
  return (
    <div className="auth" data-hero={hero || undefined}>
      <div className="auth__scene"><WeatherScene /></div>
      <div className="auth__panel">
        <div className="auth__form">
          {onBack && <Button className="auth__back" size={40} variant="ghost" leadingIcon={ArrowLeftIcon} onClick={onBack}>Back</Button>}
          {children}
        </div>
      </div>
    </div>
  )
}
