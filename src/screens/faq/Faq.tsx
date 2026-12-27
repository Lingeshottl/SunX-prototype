import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { LetterIcon, MagnifierIcon, PhoneCallingIcon } from '@solar-icons/react/linear'
import { DislikeIcon, LikeIcon, VerifiedCheckIcon } from '@solar-icons/react/bold'
import { Header, MenuItem, MenuList } from '../../components/Display'
import { Button } from '../../components/Button'
import { Input } from '../../components/Field'
import { Chip } from '../../components/Controls'
import { useToast } from '../../components/Overlay'
import { haptic } from '../../lib/haptics'
import { CATEGORIES, FAQS, searchFaqs } from './articles'
import '../onboarding/onboarding.css'
import '../about/about.css'
import './faq.css'

// "Still need help?" card shared by the list and the answer (Figma 1904:23891 / 23967).
function HelpBar() {
  const toast = useToast()
  // shortcut: support's phone number and address aren't in the design; wire tel:/mailto: links once they are.
  const soon = (what: string) => () => toast({ tone: 'info', message: `${what} support is coming soon` })
  return (
    <div className="faq__help panel">
      <h2 className="t-17-semibold">Still need help?</h2>
      <Button size={40} variant="secondary" leadingIcon={PhoneCallingIcon} onClick={soon('Phone')}>Call Support</Button>
      <Button size={40} variant="tertiary" leadingIcon={LetterIcon} onClick={soon('Email')}>Email Support</Button>
    </div>
  )
}

export function Faq() {
  const nav = useNavigate()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const results = searchFaqs(query, category)
  return (
    <div className="screen screen--wide">
      <Header title="Support & FAQ" />
      <div className="screen__body faq">
        <div className="toolbar">
          <Input aria-label="Search" type="search" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} leadingIcon={MagnifierIcon} />
          <div className="faq__chips" role="group" aria-label="Topics">
            {CATEGORIES.map((c) => <Chip key={c} selected={category === c} onClick={() => setCategory(category === c ? null : c)}>{c}</Chip>)}
          </div>
        </div>
        <div className="faq__cols">
          <div className="faq__main">
            {results.length === 0 && <p className="empty t-14-regular text-secondary">No Articles Match "{query.trim()}"</p>}
            {CATEGORIES.map((c) => {
              const items = results.filter((f) => f.category === c)
              return items.length > 0 && <MenuList key={c} title={c}>{items.map((f) => <MenuItem key={f.id} label={f.q} onClick={() => nav(`/faq/${f.id}`)} />)}</MenuList>
            })}
          </div>
          <HelpBar />
        </div>
      </div>
    </div>
  )
}

export function FaqAnswer() {
  const f = FAQS.find((x) => x.id === useParams().id)
  // Per visit only: with no backend the vote isn't kept anywhere.
  const [voted, setVoted] = useState(false)
  if (!f) return <Navigate to="/faq" replace />
  const vote = () => { haptic('success'); setVoted(true) }
  return (
    <div className="screen screen--wide">
      <Header title={f.q} />
      <div className="screen__body faq">
        <div className="faq__cols">
        <div className="faq__main">
        <article className="faq__answer panel">
          <div className="placeholder-img" role="img" aria-label="Article Illustration" />
          <p className="t-17-regular">{f.a}</p>
        </article>
        <div className="faq__vote" aria-live="polite">
          {voted ? <>
            <VerifiedCheckIcon className="faq__thanks" />
            <h2 className="t-17-semibold">Thanks for letting us know</h2>
            <p className="t-14-regular text-secondary">Your response will help us to improve our articles.</p>
          </> : <>
            <h2 className="t-17-semibold">Was This Helpful?</h2>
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
      </div>
    </div>
  )
}
