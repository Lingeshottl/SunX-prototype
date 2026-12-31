import './money-saved.css'
import notes from '../assets/money-notes.svg' // five banknotes, already placed for this 380×224 scene, with 40 more above it

/** Notes and coins fall loosely towards the slot, larger at the top, where they spill over the card's edge, each with clear space around it; three coins lie on the ground. The left is clear for the amount.
 *  turn: 1 faces us, towards 0 is edge-on. */
const COINS = [
  { x: 284, y: -18, r: -14, s: 0.8, turn: 0.95 },
  { x: 212, y: 60, r: 18, s: 0.65, turn: 0.6 },
  { x: 364, y: 42, r: 12, s: 0.7, turn: 0.9 },
  { x: 304, y: 96, r: -20, s: 0.6, turn: 0.6 },
  // On the ground: on their sides, so edge-on lies flat
  { x: 214, y: 207, r: 80, s: 0.72, turn: 0.42 },
  { x: 229, y: 215, r: 97, s: 0.84, turn: 0.42 },
  { x: 359, y: 212, r: 86, s: 0.8, turn: 0.42 },
]

const Coin = ({ turn = 1 }: { turn?: number }) => <>
  <ellipse cx="3" cy="1.5" rx={14 * turn} ry="14" fill="#d67f12" />
  <g transform={`scale(${turn} 1)`}>
    <circle r="14" fill="#fbb02d" /><circle r="10.5" fill="#ffc94d" />
    <path d="M-11.5 -3A12 12 0 0 1 -3 -11.5" fill="none" stroke="#ffe9a8" strokeWidth="2" strokeLinecap="round" />
    <text y="5" textAnchor="middle" fontSize="14" fontWeight="700" fill="#d9820f">₹</text>
  </g>
</>

/** Money Saved: everything the solar saved in the period picked at the top (solar used at home plus export credits). */
export function MoneySaved({ amount }: { amount: number }) {
  return (
    <div className="money">
      <svg viewBox="0 0 380 224" aria-hidden>
        <defs>
          <radialGradient id="money-glow"><stop stopColor="var(--money-glow)" stopOpacity="0.6" /><stop offset="0.2" stopColor="var(--money-glow)" stopOpacity="0.52" /><stop offset="0.4" stopColor="var(--money-glow)" stopOpacity="0.34" /><stop offset="0.6" stopColor="var(--money-glow)" stopOpacity="0.16" /><stop offset="0.8" stopColor="var(--money-glow)" stopOpacity="0.04" /><stop offset="1" stopColor="var(--money-glow)" stopOpacity="0" /></radialGradient>
          <clipPath id="money-scene"><path d="M0 14Q0 0 14 0H366Q380 0 380 14V165Q190 281 0 165Z" /></clipPath>
          <clipPath id="money-slot"><path d="M150 0H450V318H332Q305 309 278 319H150Z" /></clipPath>
        </defs>
        <g clipPath="url(#money-scene)"> {/* soft glows on the right and along the bottom; plain behind the amount */}
          <path d="M0 0H380V224H0Z" fill="var(--money-base)" />
          <ellipse rx="240" ry="150" transform="translate(375 75) rotate(-50)" fill="url(#money-glow)" />
          <ellipse rx="230" ry="105" transform="translate(205 232) rotate(-12)" fill="url(#money-glow)" />
        </g>
        {COINS.map((c) => <g key={c.x + c.y} transform={`translate(${c.x} ${c.y}) rotate(${c.r}) scale(${c.s})`}><Coin turn={c.turn} /></g>)}
        <image href={notes} y="-40" width="380" height="264" />
        <g transform="translate(155 -15) scale(0.46)"> {/* in front of the curve, so it stands whole */}
          <ellipse cx="312" cy="504" rx="112" ry="7" fill="#0f1624" opacity="0.16" />
          <path d="M200 432L246 500Q248 503 252 503H279Q284 503 284 498V470ZM328 470L344 500Q346 503 350 503H376Q381 503 381 498L386 446Z" fill="#ee94a3" />
          <path d="M256 503V492Q256 480 268 480H284V498Q284 503 279 503ZM336 486Q340 474 352 474H383L381 498Q381 503 376 503H350Q346 503 344 500Z" fill="#fbb9c2" />
          <path d="M190 395C190 335 245 302 310 302C365 302 400 330 412 372Q418 394 434 399Q440 402 439 410L437 424Q435 434 424 434Q404 436 384 458C362 480 330 484 300 484C235 484 190 450 190 395Z" fill="#fbb9c2" />
          <path d="M190 398Q300 474 437 424Q435 434 424 434Q404 436 384 458C362 480 330 484 300 484C236 484 191 451 190 398Z" fill="#ee94a3" />
          <path d="M206 382Q212 341 260 323" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" opacity="0.85" />
          <path d="M354 319Q388 306 417 321Q414 348 390 361Q380 334 354 319Z" fill="#ee94a3" />
          <ellipse cx="398" cy="383" rx="6" ry="9" fill="#4a3040" />
          <path d="M279 318Q305 309 332 317" fill="none" stroke="#4a3040" strokeWidth="9" strokeLinecap="round" />
          <g clipPath="url(#money-slot)"><g transform="translate(304 302) rotate(-10) scale(1.7)"><Coin /></g></g>
        </g>
      </svg>
      <div className="money__text">
        <span className="t-14-medium text-secondary">Money Saved</span>
        <span className="t-32-semibold money__amount" data-long={amount >= 999999.5 || undefined}>₹{Math.round(amount).toLocaleString('en-IN')}</span>
      </div>
    </div>
  )
}
