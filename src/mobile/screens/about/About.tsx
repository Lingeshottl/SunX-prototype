import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { ArrowRightUpIcon, StarIcon } from '@solar-icons/react/linear'
import { StarIcon as StarFilledIcon } from '@solar-icons/react/bold'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Textarea } from '../../components/Field'
import { Button } from '../../../components/Button'
import { useToast } from '../../components/Overlay'
import { haptic } from '../../../lib/haptics'
import '../onboarding/onboarding.css'
import '../profile/profile.css'
import './about.css'

const VERSION = '2.6.3'
const UPDATED = '01-12-2026'
export const POLICIES = {
  terms: { title: 'Terms & Conditions', body: 'These terms and conditions govern your use of the SunX app by Luminous. By creating an account, you agree to use the app only to monitor and manage solar plants that you own or are authorised to access. Generation, consumption and savings figures in the app are estimates based on data from your inverter and datalogger, and may differ from your electricity bill.' },
  privacy: { title: 'Privacy Policy', body: "SunX collects your name, mobile number, email address and plant data, such as generation, consumption and device status, to show your plant's performance and send you alerts. We do not sell your personal data. Plant data is shared with Luminous service partners only when you raise a service request." },
  cookies: { title: 'Cookie Policy', body: 'The SunX app and web portal use essential cookies to keep you signed in and to remember your language and appearance settings. Analytics cookies help us understand which features are used so we can improve the app. You can turn off analytics cookies at any time.' },
}

// About (Figma About section): blogs, feedback, rating, policies, version.
export function About() {
  const nav = useNavigate()
  const toast = useToast()
  return (
    <div className="screen">
      <Header center title="About" onBack={() => nav(-1)} />
      <div className="screen__body profile__menu">
        <MenuList><MenuItem label="Blogs" onClick={() => nav('/about/blogs')} /></MenuList>
        <MenuList>
          <MenuItem label="Feedback" onClick={() => nav('/about/feedback')} />
          {/* shortcut: no store listing in a web build; opens the Play Store page once the app ships natively. */}
          <MenuItem label="Rate SunX" trailing={<ArrowRightUpIcon className="menu-item__chevron" />}
            onClick={() => toast({ tone: 'info', message: 'Rating opens in the Play Store on your phone' })} />
        </MenuList>
        <MenuList>
          {(Object.keys(POLICIES) as (keyof typeof POLICIES)[]).map((k) => <MenuItem key={k} label={POLICIES[k].title} onClick={() => nav(`/about/${k}`)} />)}
          <MenuItem label="Version" value={VERSION} />
        </MenuList>
      </div>
    </div>
  )
}

export function Policy() {
  const nav = useNavigate()
  const p = POLICIES[useParams().policy as keyof typeof POLICIES]
  if (!p) return <Navigate to="/about" replace />
  return (
    <div className="screen">
      <Header center title={p.title} onBack={() => nav(-1)} />
      <div className="screen__body onb__intro">
        <p className="t-12-regular text-secondary">Last Updated: {UPDATED}</p>
        <p className="t-14-regular">{p.body}</p>
      </div>
    </div>
  )
}

export function Blogs() {
  const nav = useNavigate()
  return (
    <div className="screen">
      <Header center title="Blogs" onBack={() => nav(-1)} />
      <div className="screen__body">
        <article className="blog">
          <div className="placeholder-img" role="img" aria-label="Rooftop Solar Panels in Winter" />
          <div className="onb__intro">
            <p className="t-12-regular text-secondary">28-11-2026</p>
            <h2 className="t-14-semibold">5 ways to keep your rooftop panels at peak output this winter</h2>
            <p className="t-14-regular text-secondary">Shorter days and winter haze can cut generation by up to 20%. A monthly clean and a quick check of panel tilt help your plant recover lost units.</p>
          </div>
        </article>
      </div>
    </div>
  )
}

export function Feedback() {
  const nav = useNavigate()
  const toast = useToast()
  const [rating, setRating] = useState(0) // 0 = not rated yet
  const [text, setText] = useState('')
  // No backend: the feedback is acknowledged and dropped.
  const send = () => { toast({ tone: 'success', message: 'Thanks for your feedback' }); nav(-1) }
  return (
    <div className="screen feedback">
      <Header center title="Feedback" onBack={() => nav(-1)} />
      <div className="screen__body feedback__body">
        <fieldset className="stars">
          <legend className="field__label t-14-semibold">How Would You Rate SunX?</legend>
          {[1, 2, 3, 4, 5].map((n) => {
            const Star = n <= rating ? StarFilledIcon : StarIcon
            return (
              <label key={n} className="stars__item" data-on={n <= rating || undefined}>
                <input type="radio" name="rating" aria-label={n === 1 ? '1 Star' : `${n} Stars`} checked={n === rating} onChange={() => { haptic('tap'); setRating(n) }} />
                <Star size={36} aria-hidden />
              </label>
            )
          })}
        </fieldset>
        <Textarea label="How Could We Improve Your Experience?" placeholder="Share Your Feedback" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="screen__footer">
        <Button block disabled={!rating && !text.trim()} onClick={send}>Send Feedback</Button>
      </div>
    </div>
  )
}
