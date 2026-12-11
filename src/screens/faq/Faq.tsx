import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { AltArrowRightIcon, LetterIcon, MagnifierIcon, PhoneCallingIcon } from '@solar-icons/react/linear'
import { DislikeIcon, LikeIcon, VerifiedCheckIcon } from '@solar-icons/react/bold'
import { Header, HeaderAction } from '../../components/Display'
import { Input } from '../../components/Field'
import { Chip } from '../../components/Controls'
import { useToast } from '../../components/Overlay'
import { haptic } from '../../lib/haptics'
import { CATEGORIES, FAQS, searchFaqs } from './articles'
import '../onboarding/onboarding.css'
import '../about/about.css'
import './faq.css'

// "Still need help?" bar shared by the list and the answer (Figma 1904:23891 / 23967).
function HelpBar() {
  const toast = useToast()
  // shortcut: support's phone number and address aren't in the design; wire tel:/mailto: links once they are.
  const soon = (what: string) => () => toast({ tone: 'info', message: `${what} support is coming soon` })
  return (
    <div className="faq__help">
      <p className="t-17-semibold">Still need help?</p>
      <HeaderAction icon={PhoneCallingIcon} label="Call support" onClick={soon('Phone')} />
      <HeaderAction icon={LetterIcon} label="Email support" onClick={soon('Email')} />
    </div>
  )
}

export function Faq() {
  const nav = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const results = searchFaqs(query, category)
  return (
    <div className="screen">
      <Header center title="Support & FAQ" onBack={() => nav(-1)} />
      <div className="screen__body faq">
        <div className="faq__filters">
          <Input aria-label="Search" type="search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} trailing={<MagnifierIcon />} />
          <div className="faq__chips">
            {CATEGORIES.map((c) => <Chip key={c} selected={category === c} onClick={() => setCategory(category === c ? null : c)}>{c}</Chip>)}
          </div>
        </div>
        {results.length === 0 && <p className="faq__empty t-14-regular text-secondary">No Articles Match "{query.trim()}"</p>}
        {CATEGORIES.map((c) => {
          const items = results.filter((f) => f.category === c)
          return items.length > 0 && (
            <section key={c}>
              <h2 className="faq__group t-17-semibold">{c}</h2>
              <ul className="faq__list">
                {items.map((f) => (
                  <li key={f.id}><button type="button" className="faq__q t-14-regular" onClick={() => { haptic('tap'); nav(`/faq/${f.id}`) }}>
                    {f.q}<AltArrowRightIcon className="menu-item__chevron" />
                  </button></li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      <HelpBar />
    </div>
  )
}

export function FaqAnswer() {
  const nav = useNavigate()
  const f = FAQS.find((x) => x.id === useParams().id)
  // Per visit only: with no backend the vote isn't kept anywhere.
  const [voted, setVoted] = useState(false)
  if (!f) return <Navigate to="/faq" replace />
  const vote = () => { haptic('success'); setVoted(true) }
  return (
    <div className="screen">
      <Header center title="Support & FAQ" onBack={() => nav(-1)} />
      <div className="screen__body faq">
        <article className="faq__answer">
          <h1 className="t-17-semibold">{f.q}</h1>
          <div className="placeholder-img" role="img" aria-label="Article illustration" />
          <p className="t-14-regular text-secondary">{f.a}</p>
        </article>
        <div className="faq__vote" aria-live="polite">
          {voted ? <>
            <VerifiedCheckIcon className="faq__thanks" />
            <h2 className="t-17-semibold">Thanks for letting us know</h2>
            <p className="t-14-regular text-secondary">Your response will help us to improve our articles.</p>
          </> : <>
            <h2 className="t-17-semibold">Was this helpful?</h2>
            <p className="t-14-regular text-secondary">Your response will help us to improve our articles.</p>
            <div className="faq__votes">
              <button type="button" className="faq__btn" onClick={vote}><span data-tone="yes"><LikeIcon /></span><span className="t-14-medium">Yes</span></button>
              <button type="button" className="faq__btn" onClick={vote}><span data-tone="no"><DislikeIcon /></span><span className="t-14-medium">No</span></button>
            </div>
          </>}
        </div>
      </div>
      <HelpBar />
    </div>
  )
}
