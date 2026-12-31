import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { CheckIcon, CopyIcon, DislikeIcon, LikeIcon, ReplyIcon, RestartIcon } from '@solar-icons/react/linear'
import { LumiComet } from './LumiComet'
import { haptic } from '../lib/haptics'
import './lumi-reply.css'

const WORD_MS = 40

/** Shown while Lumi works out a reply: the star with its light trail and a shimmering "Thinking". */
export function LumiThinking() {
  return <div className="lumi-thinking" role="status"><LumiComet /><span className="lumi-thinking__text t-14-medium">Thinking</span></div>
}

/** Lumi's words, fading in as one continuous wave. The browser runs the whole wave from CSS delays, so nothing re-renders per word
 *  and the lines never move. `children` (cards, actions) follow once the text is complete.
 *  `live` is false for messages from a reopened chat, which show at once. */
export function LumiText({ text, live, onGrow, children }: { text: string; live: boolean; onGrow: () => void; children?: ReactNode }) {
  const words = text.split(' ')
  const reduce = useReducedMotion()
  const [stream] = useState(live && !reduce) // decided once, when the message arrives
  const [done, setDone] = useState(!stream)
  const grow = useRef(onGrow)
  grow.current = onGrow
  useEffect(() => {
    if (done) return
    const t = setTimeout(() => setDone(true), words.length * WORD_MS + 200)
    return () => clearTimeout(t)
  }, [done, words.length])
  useEffect(() => { if (live) grow.current() }, [live, done])
  return <>
    <p className="lumi-text">{stream ? words.map((w, i) => <span key={i} style={{ animationDelay: `${i * WORD_MS}ms` }}>{w} </span>) : text}</p>
    {done && (stream ? <div className="lumi-text__rest">{children}</div> : children)}
  </>
}

/** Under an answer: copy, try again (latest answer only) and a thumbs up or down, then follow-up questions. */
export function LumiActions({ text, followUps, onRetry, onAsk }: { text: string; followUps: readonly string[]; onRetry?: () => void; onAsk: (q: string) => void }) {
  const [copied, setCopied] = useState(false)
  const [vote, setVote] = useState<'up' | 'down' | null>(null) // shortcut: kept on screen only; send it somewhere when there is a backend
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])
  const tap = (f: () => void) => () => { haptic('tap'); f() }
  return (
    <div className="lumi-actions">
      <div className="lumi-actions__row">
        <button type="button" aria-label={copied ? 'Copied' : 'Copy'} onClick={tap(() => { navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {}) })}>{copied ? <CheckIcon /> : <CopyIcon />}</button>
        {onRetry && <button type="button" aria-label="Try again" onClick={tap(onRetry)}><RestartIcon /></button>}
        <button type="button" aria-label="Good answer" aria-pressed={vote === 'up'} onClick={tap(() => setVote(vote === 'up' ? null : 'up'))}><LikeIcon /></button>
        <button type="button" aria-label="Bad answer" aria-pressed={vote === 'down'} onClick={tap(() => setVote(vote === 'down' ? null : 'down'))}><DislikeIcon /></button>
      </div>
      <p className="t-12-medium text-secondary">Follow-ups</p>
      <ul className="lumi-actions__asks">
        {followUps.map((q) => <li key={q}><button type="button" className="t-14-regular" onClick={() => onAsk(q)}><ReplyIcon />{q}</button></li>)}
      </ul>
    </div>
  )
}
