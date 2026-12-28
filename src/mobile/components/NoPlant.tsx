import type { CSSProperties } from 'react'
import { useNavigate } from 'react-router'
import { AddCircleIcon, HamburgerMenuIcon } from '@solar-icons/react/linear'
import { HeaderAction } from './Display'
import { BottomNav } from './BottomNav'
import { useAddPlant } from './PlantSheet'
import { Button } from '../../components/Button'
import './no-plant.css'

// Wind: each line is drawn by a gust running along it, and may carry a leaf. Path, seconds, delay (negative, so the air is already moving), leaf size.
const WIND = [
  ['M6 78C44 48 88 46 122 56C164 68 204 66 220 44C232 26 214 10 199 21C185 33 200 54 226 52C262 49 290 38 314 50', 7, -2.4, 1],
  ['M6 192C40 174 70 180 96 194C126 210 134 238 114 240C96 241 96 216 122 208C162 195 206 222 246 206C274 195 296 196 314 204', 8.5, -6, 0.8],
  ['M10 126C34 116 58 122 76 114C92 106 84 88 72 93C62 98 68 112 82 108', 6, -4.6, 0],
] as const

/** A tall leafy stem, `n` pairs of leaves getting smaller toward the tip. */
const Stem = ({ x, n, delay }: { x: number; n: number; delay: number }) => (
  <g transform={`translate(${x} 252)`}>
    <g className="empty-art__stem" style={{ animationDelay: `${delay}s` }}>
      <path className="empty-art__twig" d={`M0 0V${-n * 14 - 12}`} />
      {Array.from({ length: n }, (_, i) => [1, -1].map((side) => (
        <path key={`${i}${side}`} className="empty-art__leaf" d="M0 0C1 -9 8 -15 16 -17C17 -8 10 0 0 0Z" transform={`translate(0 ${-10 - i * 14}) scale(${side * (1 - i * 0.08)} ${1 - i * 0.05})`} />
      )))}
      <path className="empty-art__leaf" d="M0 0C-5 -6 -4 -13 0 -18C4 -13 5 -6 0 0Z" transform={`translate(0 ${-n * 14 - 6})`} />
    </g>
  </g>
)

/** A solar panel on a post in the wind. */
function EmptyArt() {
  return (
    <svg className="empty-art" viewBox="0 0 320 270" aria-hidden>
      <path className="empty-art__blob" d="M52 96C76 50 128 62 166 44C210 24 268 40 286 92C302 140 284 176 244 188C200 202 172 232 118 222C62 212 26 148 52 96Z" />
      <path className="empty-art__cloud" d="M238 82a10 10 0 0 1 2-20a16 16 0 0 1 30-5a13 13 0 0 1 18 12a7 7 0 0 1-1 13Z" />
      <path className="empty-art__cloud" data-slow d="M34 168a8 8 0 0 1 2-16a13 13 0 0 1 24-3a10 10 0 0 1 14 9a5.5 5.5 0 0 1-1 10Z" />
      <path className="empty-art__ground" d="M44 252H288" />
      <Stem x={244} n={7} delay={-1} /><Stem x={272} n={5} delay={-3} />
      <path className="empty-art__post" d="M155 146H165V252H155Z" /><path className="empty-art__post-shade" d="M160 146H165V252H160Z" />
      <path className="empty-art__post" d="M144 247H176V252H144Z" />
      <path className="empty-art__edge" d="M86 156L214 156L242 84L245 86L217 162H86Z" />
      <path className="empty-art__panel" d="M86 156L114 84H242L214 156Z" />
      <path className="empty-art__sheen" d="M150 156L178 84H204L176 156Z" />
      <path className="empty-art__cells" d="M118 156L146 84M150 156L178 84M182 156L210 84M95.3 132H223.3M104.7 108H232.7" />
      <path className="empty-art__frame" d="M86 156L114 84H242L214 156Z" />
      {WIND.map(([d, t, delay, leaf]) => (
        <g key={d} style={{ '--t': `${t}s`, '--d': `${delay}s` } as CSSProperties}>
          <path className="empty-art__wind" d={d} pathLength={100} />
          {leaf > 0 && <g className="empty-art__blown" style={{ offsetPath: `path("${d}")` }}><path className="empty-art__leaf" d="M-9 0C-5 -7 5 -7 10 0C5 5 -5 5 -9 0Z" transform={`scale(${leaf})`} /></g>}
        </g>
      ))}
    </svg>
  )
}

/** Home, Analytics and Devices before the first plant is added: no plant name; Home keeps its menu, the way to the account and sign out. The art is greyscale. */
export function NoPlant({ menu, children }: { menu?: boolean; children: string }) {
  const nav = useNavigate()
  const addPlant = useAddPlant()
  return (
    <div className="screen no-plant">
      <header className="header header--home">
        {menu && <div className="header__actions"><HeaderAction filled icon={HamburgerMenuIcon} label="Menu" onClick={() => nav('/profile')} /></div>}
      </header>
      <div className="no-plant__body">
        <EmptyArt />
        <h1 className="t-23-semibold">No Plant Yet</h1>
        <p className="t-14-regular text-secondary">{children}</p>
        <Button leadingIcon={AddCircleIcon} onClick={addPlant}>Add Plant</Button>
      </div>
      <BottomNav />
    </div>
  )
}
