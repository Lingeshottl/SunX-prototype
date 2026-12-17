# 002 — Keep the Weather sheet steady and crossfade its tabs

- **Status**: DONE
- **Commit**: 197d121 (Weather sheet files are uncommitted work on `dev` at the time of writing)
- **Severity**: MEDIUM
- **Category**: Interruptibility / Cohesion (jarring state change)
- **Estimated scope**: 2 files, ~15 lines

## Problem

In the Home Weather bottom sheet, switching between the **Today** and **This Week** tabs swaps the content
instantly. Today is much taller (hourly strip, six tiles and a sunrise card) than This Week (seven rows). The
sheet is anchored to the bottom of the screen, so its top edge, including the title and the tabs the user just
tapped, jumps down by about 150px. The tab under the user's finger moves away. That's the jarring part.

```tsx
// src/screens/home/Weather.tsx:85-124 — current (abridged)
<LineTabs label="Forecast" value={tab} onChange={setTab} options={[{ value: 'today', label: 'Today' }, { value: 'week', label: 'This Week' }]} />
{tab === 'today' ? <>
  <ul className="weather__hours" aria-label="Hourly Forecast">…</ul>
  <div className="weather__cards">…</div>
</> : (
  <ul className="weather__week" aria-label="This Week">…</ul>
)}
```

## Target

- Both tab panels are always rendered and **stacked in the same grid cell**. The container's height is always
  the taller panel's height, so the sheet never changes size and the tabs never move.
- The hidden panel has `opacity: 0`, `visibility: hidden` and is `inert` (no focus, no screen reader).
- The panel change is an **opacity crossfade, 150ms, `var(--ease-out)`** (`cubic-bezier(0.23, 1, 0.32, 1)`).
  There's no movement, scale or height animation.
- Visibility is delayed on the way out so the fade is visible: `transition: opacity 150ms var(--ease-out), visibility 0s linear 150ms`
  on the hidden state, and `visibility 0s` (no delay) on the shown state.
- Under `prefers-reduced-motion: reduce`, keep the crossfade. Opacity isn't movement, and the repo keeps opacity
  under reduced motion (`src/App.tsx:42` comment).

```css
/* target, appended to src/screens/home/home.css next to the other .weather__ rules */
.weather__panels { display: grid; }
.weather__panel { grid-area: 1 / 1; display: flex; flex-direction: column; gap: 16px; min-width: 0;
  transition: opacity 150ms var(--ease-out), visibility 0s; }
.weather__panel[inert] { opacity: 0; visibility: hidden; transition: opacity 150ms var(--ease-out), visibility 0s linear 150ms; }
```

## Repo conventions to follow

- Easing and duration tokens are in `src/styles/tokens.css:1144-1147`: `--motion-fast: 150ms`, `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
  Use `var(--ease-out)`. Write `150ms` literally or as `var(--motion-fast)`; both are used in the repo.
- Exemplar of a short CSS state transition: `src/components/components.css:435`
  `.line-tabs__item { … transition: color var(--motion-fast) ease; }`.
- The `.weather` container is already `display: flex; flex-direction: column; gap: 16px` (`home.css`, `.weather {`).

## Steps

1. In `src/screens/home/Weather.tsx`, replace the `{tab === 'today' ? <> … </> : ( … )}` block (lines ~86–124) with:
   ```tsx
   <div className="weather__panels">
     <div className="weather__panel" inert={tab !== 'today'}>
       {/* the existing <ul className="weather__hours"> … </ul> and <div className="weather__cards"> … </div>, unchanged */}
     </div>
     <div className="weather__panel" inert={tab !== 'week'}>
       {/* the existing <ul className="weather__week"> … </ul>, unchanged */}
     </div>
   </div>
   ```
   Move the inner markup without changing it. React 19 accepts `inert` as a boolean prop.
2. Append the three CSS rules from **Target** to `src/screens/home/home.css`, after the `.weather__day` rules.
3. Leave the `onClose={() => { onClose(); setTab('today') }}` reset as it is.

## Boundaries

- Do NOT touch `src/components/Controls.tsx` (LineTabs) or `src/components/Overlay.tsx` (BottomSheet).
- Do NOT animate height, transform or scale. Opacity only.
- Do NOT add dependencies or switch to motion/react for this.
- If the block in step 1 doesn't match what you find, STOP and report instead of improvising.

## Verification

- **Mechanical**: `npx tsc -b` (no output), `npx vitest run` (all pass), `npm run build` (succeeds).
- **Feel check**: run the app, open Home, tap the temperature button, then switch tabs several times quickly:
  - The sheet's top edge, title and tabs don't move at all.
  - The content fades between tabs. In DevTools Animations at 10%, you see one panel fade out while the other fades in, with no blank frame and no layout jump.
  - Spamming the tabs never leaves both panels visible, and never leaves the content blank.
  - Tab through with the keyboard: focus never lands inside the hidden panel.
  - Scroll the hourly strip on Today, switch to This Week and back: the scroll position is kept, because the panel stays mounted.
- **Done when**: the sheet height is the same on both tabs (check `getBoundingClientRect().height` of `.sheet`), and the swap is a 150ms opacity fade.
