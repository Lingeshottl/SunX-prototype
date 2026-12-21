// LumiAI assistant (prototype). The "local model" is simulated: replies are scripted from the plant's demo data.
import { backup, type Device, type DeviceKind } from './devices'
import type { IssueCategory, SupportType } from './service'

// Real open models that run on phones, at the size of their public 4-bit builds.
// shortcut: the download is simulated (nothing is fetched); wire to a model host and an on-device runtime to make it real.
export type ModelId = 'gemma3-1b' | 'llama3.2-3b' | 'phi3.5-mini'
export const DEFAULT_MODEL: ModelId = 'gemma3-1b'
export const MODELS: Record<ModelId, { name: string; maker: string; params: string; context: string; sizeGb: number; version: string; desc: string }> = {
  'gemma3-1b': { name: 'Gemma 3 1B', maker: 'Google', params: '1B', context: '32K', sizeGb: 0.53, version: '1.0.3',
    desc: 'Small and fast. Quick answers and health checks, and easy on battery and storage.' },
  'llama3.2-3b': { name: 'Llama 3.2 3B', maker: 'Meta', params: '3B', context: '128K', sizeGb: 2.02, version: '1.0.3',
    desc: 'Fuller, more natural replies and better at follow-up questions. Best on newer phones.' },
  'phi3.5-mini': { name: 'Phi-3.5 Mini', maker: 'Microsoft', params: '3.8B', context: '128K', sizeGb: 2.39, version: '1.0.3',
    desc: 'Strongest at reasoning, like working out savings or why output dropped. Largest download.' },
}
// shortcut: fixed demo storage figure; read the phone's free space once this is a native app.
export const FREE_GB = 18.4

export const SUGGESTIONS = ['Run a health check', 'Why is my generation low today?', 'Raise a service request', 'How much did I save this month?']
// More starters for the chat home's scrolling rows (each maps to an intent above).
export const MORE_SUGGESTIONS = ['How long will my battery backup last?', 'Book a panel cleaning', 'Check my inverter', 'How much solar did I produce today?', 'Is my bill going down?', 'Is my battery charging?']

export type Intent = 'diagnostics' | 'service' | 'generation' | 'savings' | 'battery' | 'fallback'
// First match wins: a complaint ("battery not charging, send someone") is a service request before it's a battery question.
const INTENTS: [Intent, RegExp][] = [
  ['service', /\b(service|technician|repair|visit|book|request|complain\w*|call ?back|broken|beep\w*|not working|issue|problem)\b/i],
  ['diagnostics', /\b(check|diagnos\w*|health|scan|test|fault|error)\b/i],
  ['generation', /\b(generat\w*|produc\w*|output|kwh|solar today)\b/i],
  ['savings', /\b(sav\w*|bill|money|rupees?|inr)\b|₹/i],
  ['battery', /\b(battery|backup|power cut|charg\w*)\b/i],
]
export const classify = (text: string): Intent => INTENTS.find(([, re]) => re.test(text))?.[0] ?? 'fallback'

const CATEGORIES: [IssueCategory, RegExp][] = [
  ['Inverter', /\b(inverter|beep\w*|display|screen)\b/i],
  ['Battery', /\b(battery|backup|drain\w*)\b/i],
  ['Solar Panels', /\b(panels?|solar|dust|crack\w*|shade)\b/i],
  ['Application', /\b(app|log ?in|login|otp|password)\b/i],
]
export const inferCategory = (text: string): IssueCategory => CATEGORIES.find(([, re]) => re.test(text))?.[0] ?? 'Others'

export type Check = { label: string; result: 'pass' | 'warn' | 'fail'; detail: string; category: IssueCategory }
const CATEGORY: Record<DeviceKind, IssueCategory> = { inverter: 'Inverter', panels: 'Solar Panels', battery: 'Battery', logger: 'Others' }
const PANEL_WARN_PCT = 15 // output this far below expected is worth a cleaning

/** Preliminary health check: one line per device, then the grid. */
export function diagnose(devices: Device[]): Check[] {
  const checks = devices.map((d): Check => {
    const c = { label: d.name, category: CATEGORY[d.kind] }
    if (d.status === 'Offline' || d.status === 'Not Connected') return { ...c, result: 'fail', detail: d.reason ?? 'Not sending data.' }
    switch (d.kind) {
      case 'inverter':
        return d.status === 'Fault' ? { ...c, result: 'fail', detail: d.reason ?? 'The inverter reported a fault.' }
          : { ...c, result: 'pass', detail: d.status === 'Standby' ? 'On standby for the night.' : `Working normally, ${d.powerKw} kW now.` }
      case 'panels':
        if (d.failed) return { ...c, result: 'warn', detail: "Couldn't read panel health. Try again in a few minutes." }
        return (d.health?.belowPct ?? 0) >= PANEL_WARN_PCT
          ? { ...c, result: 'warn', detail: `Output is ${d.health!.belowPct}% below expected. Dust is the usual cause.` }
          : { ...c, result: 'pass', detail: `Health score ${d.health?.score ?? '–'} out of 100.` }
      case 'battery':
        return d.failed ? { ...c, result: 'warn', detail: "Couldn't read power cut history." }
          : { ...c, result: 'pass', detail: `${d.pct}% charged, health ${d.healthPct}%.` }
      case 'logger':
        return d.failed ? { ...c, result: 'warn', detail: "Couldn't check the connection." }
          : d.signal === 'Weak' ? { ...c, result: 'warn', detail: 'Wi-Fi signal is weak. Data may arrive late.' }
          : { ...c, result: 'pass', detail: `${d.signal} Wi-Fi signal.` }
    }
  })
  const inv = devices.find((d) => d.kind === 'inverter')
  const grid: Check = inv?.kind === 'inverter' && inv.grid === 'Power cut'
    ? { label: 'Grid', result: 'warn', detail: 'Power cut right now. Your battery is running the home.', category: 'Others' }
    : { label: 'Grid', result: 'pass', detail: 'Grid supply is normal.', category: 'Others' }
  return [...checks, grid]
}

// shortcut: demo month-to-date savings; compute from the tariff and energy totals once Lumi reads real data.
const MONTH_SAVED = 1840

/** Lumi's scripted reply for a question branch. */
export function answer(intent: Intent, devices: Device[]): string {
  const panels = devices.find((d) => d.kind === 'panels')
  const battery = devices.find((d) => d.kind === 'battery')
  switch (intent) {
    case 'generation': {
      if (panels?.kind !== 'panels') return "I can't see your panels right now."
      const below = panels.health?.belowPct
      return `Your panels have made ${panels.todayKwh} kWh so far today.` +
        (below ? ` That's about ${below}% below what they usually make in this weather. Dust is the most likely cause, and a cleaning usually brings it back.` : ' That’s right where it should be.')
    }
    case 'savings':
      return `You've saved ₹${MONTH_SAVED.toLocaleString('en-IN')} on your electricity bill this month. Most of it came from running your home on solar during the day.`
    case 'battery': {
      if (battery?.kind !== 'battery') return "Your plant doesn't have a battery, so there's no backup during power cuts."
      const b = backup(battery.capacityKwh, battery.pct, battery.loadKw)
      return 'time' in b ? `Your battery is ${battery.pct}% charged. If the power goes out now, it can run your home for ${b.time}.` : `Your battery is ${battery.pct}% charged. ${b.note}`
    }
    default:
      return "I'm still learning that one. I can check your system, explain your generation and savings, or book a service visit."
  }
}

// ---- Chats ----
export type Draft = { category: IssueCategory; support: SupportType; text: string; sent?: string /* request ref once sent */ }
export type Msg = { id: number; from: 'user' | 'lumi'; text?: string; image?: string; chips?: readonly string[]; link?: { label: string; to: string }; checks?: Check[]; draft?: Draft }
export type Chat = { id: number; at: number; msgs: Msg[] }

/** A chat's name in History: its first message, or "Photo" when that was only a picture. */
export const chatTitle = (c: Chat) => { const m = c.msgs.find((x) => x.from === 'user'); return m?.text ?? (m?.image ? 'Photo' : 'New Chat') }

// shortcut: demo history so the list isn't empty; chats live in the in-memory session, so they reset on reload. Persist on the phone when there is real storage.
const H = 3_600_000
const t = (id: number, from: Msg['from'], text: string): Msg => ({ id, from, text })
export const demoChats = (now: number): Chat[] => [
  { id: 1, at: now - 5 * H, msgs: [t(0, 'user', 'How much did I save this month?'), t(1, 'lumi', 'You saved about ₹2,140 this month, around 18% more than last month.')] },
  { id: 2, at: now - 30 * H, msgs: [t(0, 'user', 'Why is my generation low today?'), t(1, 'lumi', 'It was cloudy through the afternoon, so your panels made less than usual. Nothing looks wrong with the system.')] },
  { id: 3, at: now - 4 * 24 * H, msgs: [t(0, 'user', 'Book a panel cleaning'), t(1, 'lumi', 'Request SR-48213 is booked. The technician will call you before the visit.')] },
]
