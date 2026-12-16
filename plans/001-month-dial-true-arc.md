# 001 — Put the Home month dial on a true circular arc

- **Status**: DONE
- **Commit**: 93a2dff
- **Severity**: MEDIUM
- **Category**: Physicality & origin
- **Estimated scope**: 2 files, ~6 lines

## Problem

The month dial on Home (`src/screens/home/MonthDial.tsx`) is meant to read as months printed around a big wheel. It doesn't, for four reasons:

1. **The drop is a parabola, the tilt is a circle.** Each month moves down by `dx² / 2R` (a parabola), but is rotated by `asin(dx / R)` (a circle's angle). Away from the centre the two disagree, so months look slightly off the curve and their tilt doesn't match where they sit.
2. **Spacing is measured along a flat line.** `dx` is the horizontal distance in the scrolling row. On a wheel, months should keep their spacing *along the curve* (arc length), so the outer ones tuck in horizontally as they turn away. Today they stay at their flat-row positions, which stretches the arc's ends.
3. **The centre month is scaled up** (`scale(1 + lift * 0.22)`). It reads as a larger font size and pushes neighbours visually. The product owner asked for no font-size or scale changes: the selected month is marked by colour only (already in CSS).
4. **Wrong pivot.** `.month-dial__month` rotates around `transform-origin: 50% 100%` (bottom centre), while the drop is computed for the month's centre. Each tilted label therefore swings off its point on the curve.

Current code:

```ts
// src/screens/home/MonthDial.tsx:5-6 — current
// The dial's curve: a month dx px from centre drops dx²/2R and tilts with the slope, like beads on a big wheel.
const ARCH_R = 560
```

```ts
// src/screens/home/MonthDial.tsx:28-31 — current (inside layout())
const a = Math.asin(Math.max(-1, Math.min(1, dx / ARCH_R)))
const lift = Math.max(0, 1 - Math.abs(dx) / 90) // grows near the top, so the selected month reads first
m.style.transform = `translateY(${(dx * dx) / (2 * ARCH_R)}px) rotate(${a}rad) scale(${1 + lift * 0.22})`
```

```css
/* src/screens/home/home.css:206-209 — current */
.month-dial__month {
  flex: none; padding: 12px 10px; border: 0; background: none; white-space: nowrap; cursor: pointer;
  color: var(--texts-secondary); transform-origin: 50% 100%; transition: color 150ms ease;
}
```

## Target

Every month sits on one circle of radius `R = ARCH_R` whose top is the dial's centre. A month whose flat-row centre is `dx` px from the middle is placed at arc length `dx` along that circle:

- angle `θ = dx / R` (radians), clamped to ±π/2
- horizontal shift `R·sin θ − dx` (pulls outer months in)
- drop `R·(1 − cos θ)`
- rotation `θ`, pivoting on the month's own centre
- **no scale**

```ts
// target (inside layout())
const t = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, dx / ARCH_R)) // arc length → angle on one circle
m.style.transform = `translate(${ARCH_R * Math.sin(t) - dx}px, ${ARCH_R * (1 - Math.cos(t))}px) rotate(${t}rad)`
```

```css
/* target */
.month-dial__month { … transform-origin: 50% 50%; … }
```

Opacity, haptics, settle-to-nearest and scroll behaviour stay exactly as they are. Positions keep following the scroll directly (no transition on `transform`): it's direct manipulation.

## Repo conventions to follow

- Layout is written imperatively in `layout()` on `requestAnimationFrame` from the scroll handler; keep that pattern.
- Comments explain only the why, one line.
- Reduced motion is already handled by `still()` (jump instead of glide); nothing to add.

## Steps

1. `src/screens/home/MonthDial.tsx:5` — replace the comment with: `// The dial's wheel: months sit on one circle of this radius, spaced by arc length, each turned to the curve.`
2. `src/screens/home/MonthDial.tsx:28-30` — replace the three lines (`const a…`, `const lift…`, `m.style.transform…`) with the two target lines above.
3. `src/screens/home/home.css:208` — change `transform-origin: 50% 100%` to `transform-origin: 50% 50%`.

## Boundaries

- Do NOT change font size, weight, padding, gap or `ARCH_R`.
- Do NOT add a transition to `transform`.
- Do NOT touch the settle, haptic, click or initial-centre logic.
- If the code at the cited lines differs from the excerpts, STOP and report.

## Verification

- **Mechanical**: `npx tsc -b` exits clean; `npx vitest run` passes.
- **Geometry check** (DevTools console on Home): for each `.month-dial__month`, read its centre with `getBoundingClientRect()`. Its distance from the circle centre `(dialMidX, rowTop + R)` should equal `R` within 1px for every visible month.
- **Feel check**:
  - Scroll the dial slowly: months glide along one smooth curve; none hops up or down relative to its neighbours.
  - The centre month is the same size as the others; only its colour differs.
  - Gaps between neighbouring months look even across the whole arc.
  - Each label's tilt matches the curve where it sits (its baseline is tangent to the arc).
- **Done when**: the geometry check passes and no month changes size as it crosses the centre.
