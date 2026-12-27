import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { AltArrowRightIcon, ChatRoundDotsIcon, HistoryIcon, LetterIcon, MagnifierIcon, PhoneCallingIcon, QuestionCircleIcon } from '@solar-icons/react/linear'
import { DislikeIcon, LikeIcon, VerifiedCheckIcon } from '@solar-icons/react/bold'
import { Header, HeaderAction } from '../../components/Display'
import { Button } from '../../../components/Button'
import { LumiMascot } from '../../../components/LumiMascot'
import { Input } from '../../components/Field'
import { Chip } from '../../components/Controls'
import { useToast } from '../../components/Overlay'
import { haptic } from '../../../lib/haptics'
import { MORE_SUGGESTIONS, SUGGESTIONS } from '../../../lib/lumi'
import { CATEGORIES, FAQS, searchFaqs } from '../../../screens/faq/articles'
import '../onboarding/onboarding.css'
import '../about/about.css'
import './faq.css'

// "Still need help?" bar shared by Help & Support, the list and the answer (Figma 1904:23891 / 23967).
function HelpBar() {
  const toast = useToast()
  // shortcut: support's phone number and address aren't in the design; wire tel:/mailto: links once they are.
  const soon = (what: string) => () => toast({ tone: 'info', message: `${what} support is coming soon` })
  return (
    <div className="faq__help">
      <p className="t-17-semibold">Still need help?</p>
      <HeaderAction icon={PhoneCallingIcon} label="Call Support" onClick={soon('Phone')} />
      <HeaderAction icon={LetterIcon} label="Email Support" onClick={soon('Email')} />
    </div>
  )
}

function Question({ f }: { f: (typeof FAQS)[number] }) {
  const nav = useNavigate()
  return (
    <li><button type="button" className="faq__q t-14-regular" onClick={() => { haptic('tap'); nav(`/faq/${f.id}`) }}>
      {f.q}<AltArrowRightIcon className="menu-item__chevron" />
    </button></li>
  )
}

const QUICK = [
  { icon: QuestionCircleIcon, label: 'Frequently Asked Questions', to: '/faq' },
  { icon: ChatRoundDotsIcon, label: 'Raise Service Ticket', to: '/report-issue' },
  { icon: HistoryIcon, label: 'Track Service Request', to: '/service-history' },
]
const ASK = [...SUGGESTIONS, ...MORE_SUGGESTIONS].filter((q) => q.endsWith('?')).slice(0, 4)

/** Help & Support (Profile › Help Centre): service requests and FAQs one tap away, a few common questions, and Lumi for the rest. */
export function Support() {
  const nav = useNavigate()
  const go = (to: string) => { haptic('tap'); nav(to) }
  return (
    <div className="screen">
      <Header center title="Help & Support" onBack={() => nav(-1)} />
      <div className="screen__body support">
        <div className="support__quick">
          {QUICK.map(({ icon: I, label, to }) => <button key={to} type="button" className="support__tile t-12-semibold" onClick={() => go(to)}><I />{label}</button>)}
        </div>
        <section>
          <div className="support__head">
            <h2 className="t-17-semibold">FAQ</h2>
            <Button size={32} variant="tertiary" onClick={() => nav('/faq')}>View All</Button>
          </div>
          <ul className="faq__list">{FAQS.slice(0, 6).map((f) => <Question key={f.id} f={f} />)}</ul>
        </section>
        <section className="support__lumi">
          <div className="support__lumi-head">
            <LumiMascot />
            <div>
              <h2 className="t-17-semibold">Ask About Your Plant</h2>
              <p className="t-14-regular text-secondary">Lumi answers from your plant's own readings.</p>
            </div>
          </div>
          <div className="support__asks">
            {ASK.map((q) => <Button key={q} size={32} variant="secondary" onClick={() => nav(`/ai?ask=${encodeURIComponent(q)}`)}>{q}</Button>)}
          </div>
        </section>
      </div>
      <HelpBar />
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
      <Header center title="FAQ" onBack={() => nav(-1)} />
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
                {items.map((f) => <Question key={f.id} f={f} />)}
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
      <Header center title="FAQ" onBack={() => nav(-1)} />
      <div className="screen__body faq">
        <article className="faq__answer">
          <h1 className="t-17-semibold">{f.q}</h1>
          <div className="placeholder-img" role="img" aria-label="Article Illustration" />
          <p className="t-14-regular text-secondary">{f.a}</p>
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
  )
}
