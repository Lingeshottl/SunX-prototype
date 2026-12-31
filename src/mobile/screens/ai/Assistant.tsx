import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { AltArrowDownIcon, ArrowUpIcon, CheckCircleIcon, CheckIcon, DownloadMinimalisticIcon, CloseIcon, DangerCircleIcon, DangerTriangleIcon, MicrophoneIcon, PaperclipIcon, HistoryIcon, Home2Icon, SettingsIcon } from '@solar-icons/react/linear'
import { Badge, Header } from '../../components/Display'
import { Button, Spinner } from '../../../components/Button'
import { Chip, Toggle } from '../../components/Controls'
import { useToast } from '../../components/Overlay'
import { usePlants } from '../../components/PlantSheet'
import { LumiMascot } from '../../../components/LumiMascot'
import { LumiComet } from '../../../components/LumiComet'
import { LumiFlight, useFlight } from '../../../components/LumiFlight'
import { LumiNight } from '../../../components/LumiNight'
import { LumiActions, LumiText, LumiThinking } from '../../../components/LumiReply'
import { saveUser, useSession } from '../../../app/session'
import { useDevices } from '../devices/Devices'
import { haptic } from '../../../lib/haptics'
import { newRequest, type IssueCategory, type SupportType } from '../../../lib/service'
import { DEFAULT_MODEL, MODELS, SUGGESTIONS, answer, classify, diagnose, inferCategory, type Check, type Draft, type ModelId, type Msg } from '../../../lib/lumi'
import './assistant.css'

const EASE = [0.23, 1, 0.32, 1] as const // matches --ease-out
const enter = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.2, ease: EASE } }

/** Simulated model download: about 6 s from 0 to 100%, pausable. pct is null before it starts. */
export function useDownload(onDone: () => void) {
  const [pct, setPct] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    if (pct === null || paused) return
    if (pct >= 100) { done.current(); return }
    const t = setTimeout(() => setPct((p) => Math.min(100, (p ?? 0) + 100 / 60)), 100)
    return () => clearTimeout(t)
  }, [pct, paused])
  return { pct, paused, start: () => { setPaused(false); setPct(0) }, toggle: () => setPaused((p) => !p), reset: () => { setPct(null); setPaused(false) } }
}

export function Progress({ pct, sizeGb, label }: { pct: number; sizeGb: number; label: string }) {
  return (
    <div className="ai-progress">
      <div className="ai-progress__head t-14-medium"><span>{label}</span><span className="text-secondary">{Math.floor(pct)}%</span></div>
      <div className="ai-progress__track" role="progressbar" aria-label={label} aria-valuenow={Math.floor(pct)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
      <p className="t-12-regular text-secondary">{(sizeGb * pct / 100).toFixed(1)} of {sizeGb} GB</p>
    </div>
  )
}

/** LumiAI (the navbar's LumiAI tab): onboarding and model download on first open, then the chat. */
export function Assistant() {
  const { search } = useLocation()
  return <AssistantView key={search} /> // the page list jumps between /ai?flow=… entries; each starts fresh
}

function AssistantView() {
  const nav = useNavigate()
  const s = useSession()
  const { state } = useLocation() // { partner: true } when a partner opened LumiAI from their dashboard; passed on, so Home leads back there
  const [params] = useSearchParams()
  const [phase, setPhase] = useState(s.lumi.model ? 'chat' : params.get('step') === 'install' ? 'install' : 'onboarding')
  const flight = useFlight()
  const [open, setOpen] = useState(!flight) // the screen waits for the star to cross it
  return (
    <div className="ai">
      <LumiNight />
      {flight && <LumiFlight onReveal={() => setOpen(true)} />}
      {open && <>
        <Header center title={<span className="ai__title"><LumiMascot />LumiAI</span>} start={{ icon: Home2Icon, label: state?.partner ? 'Dashboard' : 'Home', onClick: () => nav(state?.partner ? '/si/dashboard' : '/home'), filled: true }}
          actions={phase === 'chat' ? [{ icon: HistoryIcon, label: 'Chat History', onClick: () => nav('/ai/history', { state }) }, { icon: SettingsIcon, label: 'LumiAI Settings', onClick: () => nav('/ai/models', { state }) }] : []} />
        {phase === 'onboarding' && <Onboarding onDone={() => setPhase('install')} />}
        {phase === 'install' && <Install onDone={() => setPhase('chat')} />}
        {phase === 'chat' && <Chat first={params.get('ask') ?? FLOWS[params.get('flow') ?? '']} chatId={Number(params.get('chat')) || null} />}
      </>}
    </div>
  )
}

const INTRO = [
  ['Meet Lumi', 'Your solar assistant. Ask about your plant in plain words and get clear answers.'],
  ['Private by Design', 'Lumi runs on your phone, so your questions and plant data stay with you.'],
  ['Here to Help', 'Check your system, understand your savings and book a service visit, all in one chat.'],
] as const

const POWER = [0.4, 0.8, 1.8] // the star's trail starts low, then grows and speeds up with each step

function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const last = i === INTRO.length - 1
  return (
    <div className="ai__intro">
      <div className="ai__hero"><LumiComet power={POWER[i]} /></div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={i} className="ai__intro-text" {...enter} exit={{ opacity: 0, y: -8, transition: { duration: 0.15, ease: EASE } }}>
          <h1 className="t-23-semibold">{INTRO[i][0]}</h1>
          <p className="t-14-regular text-secondary">{INTRO[i][1]}</p>
        </motion.div>
      </AnimatePresence>
      <div className="ai__dots" role="img" aria-label={`Step ${i + 1} of ${INTRO.length}`}>{INTRO.map((_, k) => <span key={k} data-on={k === i || undefined} />)}</div>
      <div className="ai__actions">
        <Button block onClick={() => (last ? onDone() : setI(i + 1))}>{last ? 'Get Started' : 'Next'}</Button>
        <Button block variant="ghost" onClick={onDone} style={last ? { visibility: 'hidden' } : undefined}>Skip</Button>{/* keeps its space on the last step, so the star doesn't move */}
      </div>
    </div>
  )
}

function Install({ onDone }: { onDone: () => void }) {
  const s = useSession()
  const toast = useToast()
  const [pick, setPick] = useState<ModelId>(DEFAULT_MODEL)
  const m = MODELS[pick]
  const dl = useDownload(() => {
    s.update({ lumi: { ...s.lumi, model: pick, installed: [...s.lumi.installed.filter((id) => id !== pick), pick] } })
    haptic('success')
    toast({ tone: 'success', message: 'Lumi Is Ready' })
    onDone()
  })
  return (
    <div className="ai__intro">
      <div className="ai__hero ai__hero--sm"><LumiComet /></div>
      <div className="ai__intro-text">
        <h1 className="t-23-semibold">Download Lumi</h1>
        <p className="t-14-regular text-secondary">Lumi works on your phone, even offline. Choose a model to download.</p>
      </div>
      {dl.pct === null ? <>
        <div className="ai__models" role="radiogroup" aria-label="Model">
          {(Object.keys(MODELS) as ModelId[]).map((id) => (
            <button key={id} type="button" role="radio" aria-checked={pick === id} className="ai__model" onClick={() => { haptic('tap'); setPick(id) }}>
              <span className="ai__model-head">
                <span className="t-17-semibold">{MODELS[id].name}</span>
                {id === DEFAULT_MODEL && <Badge tone="warning" showIcon={false}>Recommended</Badge>}
                <span className="ai__model-size t-14-medium text-secondary">{MODELS[id].sizeGb} GB</span>
              </span>
              <span className="t-12-medium text-secondary">{MODELS[id].maker} · {MODELS[id].params} parameters · {MODELS[id].context} context · 4-bit</span>
              <span className="t-14-regular text-secondary">{MODELS[id].desc}</span>
            </button>
          ))}
        </div>
        <div className="ai__install-opts">
          <Toggle label="Download on Wi-Fi Only" checked={s.lumi.wifiOnly} onChange={(v) => s.update({ lumi: { ...s.lumi, wifiOnly: v } })} />
        </div>
      </> : <Progress pct={dl.pct} sizeGb={m.sizeGb} label={dl.paused ? `Paused · ${m.name}` : `Downloading ${m.name}`} />}
      <div className="ai__actions">
        {dl.pct === null
          ? <Button block onClick={dl.start}>Download · {m.sizeGb} GB</Button>
          : <><Button block variant="secondary" onClick={dl.toggle}>{dl.paused ? 'Resume' : 'Pause'}</Button><Button block variant="ghost" onClick={dl.reset}>Cancel</Button></>}
      </div>
    </div>
  )
}


// Page-list entries (/ai?flow=…) replay each branch from its opening message.
const FLOWS: Record<string, string> = { diagnostics: 'Run a health check', service: 'My inverter keeps beeping since this morning', query: 'Why is my generation low today?' }
const FOLLOW_UPS = { generation: ['Run a health check', 'Book a panel cleaning'], savings: ['Why is my generation low today?'], battery: ['Run a health check'], fallback: SUGGESTIONS }

/** `first`: a question sent as the chat opens (a page-list flow, or one tapped on Help & Support). */
function Chat({ first, chatId }: { first?: string; chatId: number | null }) {
  const s = useSession()
  const nav = useNavigate()
  const { state } = useLocation()
  const d = useDevices()
  const { current } = usePlants()
  const saved = s.lumi.chats.find((c) => c.id === chatId) // reopened from History
  const id = useRef(saved?.id ?? Date.now())
  const [msgs, setMsgs] = useState<Msg[]>(saved?.msgs ?? [])
  useEffect(() => { // keep this chat in History, newest first
    if (!msgs.length || msgs === saved?.msgs) return // just reopened: leave its place and time alone
    s.update({ lumi: { ...s.lumi, chats: [{ id: id.current, at: Date.now(), msgs }, ...s.lumi.chats.filter((c) => c.id !== id.current)] } })
  }, [msgs]) // eslint-disable-line react-hooks/exhaustive-deps
  const [thinking, setThinking] = useState(false)
  const [awaitIssue, setAwaitIssue] = useState(false) // Lumi asked "what's going wrong?"; the next message becomes the request
  const [input, setInput] = useState('')
  const [listening, setListening] = useState(false)
  // shortcut: dictation is simulated (a sample sentence fills in word by word, no microphone); swap in on-device speech-to-text when there is one.
  useEffect(() => {
    if (!listening) return
    const before = input.trim() ? `${input.trim()} ` : ''
    const words = FLOWS.service.split(' ')
    let n = -3 // a beat of listening before the first word
    const t = setInterval(() => {
      if (++n > 0) setInput(before + words.slice(0, n).join(' '))
      if (n >= words.length) setListening(false)
    }, 260)
    return () => clearInterval(t)
  }, [listening]) // eslint-disable-line react-hooks/exhaustive-deps -- `input` is only the text already there when it starts
  const [picking, setPicking] = useState(false) // model menu open
  const pickBox = useRef<HTMLSpanElement>(null)
  useEffect(() => { // close the model menu on Escape or a press outside it (same as Notifications' ⋮ menu)
    if (!picking) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPicking(false)
    const onDown = (e: PointerEvent) => !pickBox.current?.contains(e.target as Node) && setPicking(false)
    window.addEventListener('keydown', onKey); window.addEventListener('pointerdown', onDown)
    pickBox.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus()
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown) }
  }, [picking])
  const [photo, setPhoto] = useState<string | null>(null) // object URL of the photo waiting to be sent
  const picker = useRef<HTMLInputElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const nextId = useRef(msgs.length ? Math.max(...msgs.map((m) => m.id)) + 1 : 0)
  const firstNew = useRef(nextId.current) // messages before this came from History: no word-by-word reveal
  const push = (m: Omit<Msg, 'id'>) => setMsgs((l) => [...l, { ...m, id: nextId.current++ }])
  const patch = (id: number, p: Partial<Msg>) => setMsgs((l) => l.map((m) => (m.id === id ? { ...m, ...p } : m)))
  const scrollDown = () => requestAnimationFrame(() => thread.current?.scrollTo({ top: thread.current.scrollHeight, behavior: 'smooth' }))
  useEffect(() => { if (msgs.length) scrollDown() }, [msgs.length, thinking]) // eslint-disable-line react-hooks/exhaustive-deps

  const draft = (text: string, category = inferCategory(text)) =>
    push({ from: 'lumi', text: "Here's a request based on what you told me. Check the details and send it when you're ready.", draft: { category, support: 'Service Visit', text } })

  const reply = (text: string) => {
    if (awaitIssue) { setAwaitIssue(false); return draft(text) }
    const intent = classify(text)
    if (intent === 'diagnostics') return push({ from: 'lumi', text: `Checking ${current?.name ?? 'your plant'}. This takes a few seconds.`, checks: diagnose(d.list) })
    if (intent === 'service') {
      // Too vague to file ("Raise a service request"): ask first.
      if (inferCategory(text) === 'Others' && text.length < 30) {
        setAwaitIssue(true)
        return push({ from: 'lumi', text: 'Sure. What’s going wrong? Tell me in a few words, like “my inverter keeps beeping”.' })
      }
      return draft(text)
    }
    push({ from: 'lumi', text: answer(intent, d.list), chips: FOLLOW_UPS[intent] })
  }

  // A photo on its own: Lumi asks what's wrong, and the answer becomes a service request.
  const askAboutPhoto = () => {
    setAwaitIssue(true)
    push({ from: 'lumi', text: 'Thanks for the photo. What’s going wrong? Tell me in a few words and I’ll draft a service request.' })
  }

  const think = (then: () => void) => {
    setThinking(true)
    setTimeout(() => { setThinking(false); then() }, 1800)
  }

  const send = (text: string, handle: (t: string) => void = reply, image?: string) => {
    const t = text.trim()
    if ((!t && !image) || thinking) return
    haptic('tap')
    push({ from: 'user', text: t || undefined, image })
    setInput('')
    setListening(false)
    setPhoto(null)
    think(() => (t ? handle(t) : askAboutPhoto()))
  }

  // Try again: drop the latest answer and reply to the same question once more.
  const retry = () => {
    const q = [...msgs].reverse().find((m) => m.from === 'user')?.text
    if (!q || thinking) return
    setMsgs((l) => l.slice(0, -1))
    think(() => reply(q))
  }

  const started = useRef(false) // StrictMode runs effects twice in dev
  useEffect(() => {
    if (started.current || !first) return
    started.current = true
    setTimeout(() => send(first), 300)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once, on open

  const sendRequest = (id: number, dr: Draft) => {
    const u = s.user
    if (!u) return
    const ref = `SR-${10000 + Math.floor(Math.random() * 90000)}`
    s.update(saveUser(s, { ...u, requests: [...(u.requests ?? []), newRequest(d.own, dr.category, dr.support, dr.text.trim(), new Date(), ref)] }))
    haptic('success')
    patch(id, { draft: { ...dr, sent: ref } })
    push({ from: 'lumi', link: { label: 'Track Service Request', to: '/service-history' },
      text: dr.support === 'Callback' ? `Done. Request ${ref} is in, and our team will call you within 24 hours.` : `Done. Request ${ref} is booked. The technician will call you before the visit.` })
  }

  const empty = msgs.length === 0
  return <>
    <div ref={thread} className="ai__thread" data-empty={empty || undefined}>
      {empty ? (
        <div className="ai__welcome">
          <h1 className="t-32-semibold">Hello <span className="ai__name">{s.user?.firstName ?? 'there'}</span><br />How can I help?</h1>
          <div className="ai__starters">
            {SUGGESTIONS.slice(0, 3).map((t) => <button key={t} type="button" className="ai__suggestion t-14-medium" onClick={() => send(t)}>{t}</button>)}
          </div>
        </div>
      ) : <>
        {msgs.map((m) => m.from === 'user'
          ? <motion.div key={m.id} className="ai__msg ai__msg--user t-14-regular" data-photo={m.image ? true : undefined} {...enter}>
              {m.image ? <><img className="ai__photo" src={m.image} alt="Your photo" />{m.text && <span>{m.text}</span>}</> : m.text}
            </motion.div>
          : (
            <motion.div key={m.id} className="ai__msg ai__msg--lumi t-14-regular" data-card={m.checks || m.draft ? true : undefined} {...enter}>
              <LumiText text={m.text ?? ''} live={m.id >= firstNew.current} onGrow={scrollDown}>
                {m.checks && <CheckCard checks={m.checks} onGrow={scrollDown}
                  onIssue={(c) => send(`Raise a service request for the ${c.label.toLowerCase()}`, () => draft(c.detail, c.category))} />}
                {m.draft && <DraftCard draft={m.draft} plant={current?.name} onChange={(p) => patch(m.id, { draft: { ...m.draft!, ...p } })} onSend={() => sendRequest(m.id, m.draft!)} />}
                {m.chips && <LumiActions text={m.text ?? ''} followUps={m.chips} onAsk={send} onRetry={m === msgs.at(-1) ? retry : undefined} />}
                {m.link && <Button size={32} variant="secondary" onClick={() => nav(m.link!.to)}>{m.link.label}</Button>}
              </LumiText>
            </motion.div>
          ))}
        {thinking && <LumiThinking />}
      </>}
    </div>
    <div className="ai__composer">
      <form className="ai__input" onSubmit={(e) => { e.preventDefault(); send(input, undefined, photo ?? undefined) }}>
        {photo && (
          <div className="ai__attached">
            <img src={photo} alt="Photo to send" />
            <button type="button" aria-label="Remove photo" onClick={() => setPhoto(null)}><CloseIcon /></button>
          </div>
        )}
        <textarea className="t-14-regular" rows={1} value={input} onChange={(e) => { setListening(false); setInput(e.target.value) }} placeholder={listening ? 'Listening…' : 'Ask Lumi anything'} aria-label="Message Lumi" enterKeyHint="send"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }} />
        <div className="ai__input-bar">
          {/* shortcut: object URLs are never revoked; fine for a demo session, revoke on unmount if photos get large or many. */}
          <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto(URL.createObjectURL(f)); e.target.value = '' }} />
          <button type="button" className="ai__tool" aria-label="Attach a photo" onClick={() => { haptic('tap'); picker.current?.click() }}><PaperclipIcon /></button>
          {s.lumi.model && (
            <span ref={pickBox} className="ai__model-box">
              <button type="button" className="ai__model-pick t-12-medium" aria-label={`Model: ${MODELS[s.lumi.model].name}. Change model`}
                aria-haspopup="menu" aria-expanded={picking} onClick={() => { haptic('tap'); setPicking(!picking) }}>
                {MODELS[s.lumi.model].name}<AltArrowDownIcon className="select__chevron" data-open={picking || undefined} />
              </button>
              <AnimatePresence>
                {picking && <motion.ul role="menu" className="select__menu ai__model-menu"
                  initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}>
                  {s.lumi.installed.map((id) => (
                    <li key={id} role="none">
                      <button type="button" role="menuitemradio" aria-checked={id === s.lumi.model} className="select__option"
                        onClick={() => { haptic('tap'); s.update({ lumi: { ...s.lumi, model: id } }); setPicking(false) }}>
                        <span className="ai__model-text"><span className="t-14-medium">{MODELS[id].name}</span><span className="t-12-regular text-secondary">{MODELS[id].maker} · {MODELS[id].params}</span></span>
                        {id === s.lumi.model && <CheckIcon />}
                      </button>
                    </li>
                  ))}
                  <li role="none"><button type="button" role="menuitem" className="select__option ai__model-more t-14-medium" onClick={() => nav('/ai/models', { state })}><DownloadMinimalisticIcon />Download More Models</button></li>
                </motion.ul>}
              </AnimatePresence>
            </span>
          )}
          <button type="button" className="ai__tool ai__voice" aria-label="Voice input" aria-pressed={listening} onClick={() => { haptic('tap'); setListening(!listening) }}><MicrophoneIcon /></button>
          <button type="submit" className="ai__send" aria-label="Send" disabled={(!input.trim() && !photo) || thinking}><ArrowUpIcon /></button>
        </div>
      </form>
      <p className="ai__note t-10-regular text-secondary">Lumi runs on your phone and can make mistakes.</p>
    </div>
  </>
}

const RESULT_ICON = { pass: CheckCircleIcon, warn: DangerTriangleIcon, fail: DangerCircleIcon }

/** Health check: steps tick off one by one, then a summary; a failed step offers a service request. */
function CheckCard({ checks, onIssue, onGrow }: { checks: Check[]; onIssue: (c: Check) => void; onGrow: () => void }) {
  const [shown, setShown] = useState(0)
  const grow = useRef(onGrow)
  grow.current = onGrow
  useEffect(() => {
    if (shown >= checks.length) return
    const t = setTimeout(() => { setShown((n) => n + 1); grow.current() }, 450)
    return () => clearTimeout(t)
  }, [shown, checks.length])
  const fail = checks.find((c) => c.result === 'fail')
  const warns = checks.filter((c) => c.result === 'warn').length
  return (
    <div className="ai__card">
      <p className="t-14-semibold">Health Check</p>
      <ul className="ai__checks">
        {checks.map((c, i) => {
          const I = RESULT_ICON[c.result]
          return (
            <li key={c.label} className="ai__check" data-result={i < shown ? c.result : 'pending'}>
              {i < shown ? <I /> : i === shown ? <Spinner size="sm" /> : <span className="ai__check-dot" />}
              <span className="t-14-medium">{c.label}</span>
              {i < shown && <span className="ai__check-detail t-12-regular text-secondary">{c.detail}</span>}
            </li>
          )
        })}
      </ul>
      {shown >= checks.length && (
        <motion.div className="ai__card-foot" {...enter}>
          <p>{fail ? `I found a problem with your ${fail.label.toLowerCase()}.` : warns ? `Nothing urgent. ${warns === 1 ? 'One thing' : `${warns} things`} to keep an eye on.` : 'All good. Everything is working as it should.'}</p>
          {fail && <Button size={40} block onClick={() => onIssue(fail)}>Raise a Service Request</Button>}
        </motion.div>
      )}
    </div>
  )
}

const CATEGORIES: IssueCategory[] = ['Inverter', 'Battery', 'Solar Panels', 'Application', 'Others']
const SUPPORT: SupportType[] = ['Service Visit', 'Callback']

function DraftCard({ draft, plant, onChange, onSend }: { draft: Draft; plant?: string; onChange: (p: Partial<Draft>) => void; onSend: () => void }) {
  return (
    <div className="ai__card">
      <div className="ai__card-head">
        <p className="t-14-semibold">Service Request</p>
        {draft.sent ? <Badge tone="success" icon={CheckCircleIcon}>Sent · {draft.sent}</Badge> : plant && <span className="t-12-regular text-secondary">{plant}</span>}
      </div>
      <fieldset className="ai__draft" disabled={!!draft.sent}>
        <legend className="t-12-medium text-secondary">Issue</legend>
        <div className="ai__chips">{CATEGORIES.map((c) => <Chip key={c} selected={draft.category === c} onClick={() => onChange({ category: c })}>{c}</Chip>)}</div>
        <p className="t-12-medium text-secondary">Support</p>
        <div className="ai__chips">{SUPPORT.map((t) => <Chip key={t} selected={draft.support === t} onClick={() => onChange({ support: t })}>{t}</Chip>)}</div>
        <label className="ai__draft-field">
          <span className="t-12-medium text-secondary">Description</span>
          <textarea className="ai__textarea t-14-regular" rows={3} value={draft.text} onChange={(e) => onChange({ text: e.target.value })} />
        </label>
      </fieldset>
      {!draft.sent && <Button size={40} block disabled={!draft.text.trim()} onClick={onSend}>Send Request</Button>}
    </div>
  )
}
