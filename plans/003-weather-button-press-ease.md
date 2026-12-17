# 003 — Ease the weather button's press

- **Status**: DONE
- **Commit**: 197d121 (Weather files are uncommitted work on `dev` at the time of writing)
- **Severity**: MEDIUM
- **Category**: Easing & duration (press feedback)
- **Estimated scope**: 1 file, 1 line

## Problem

The frosted weather button on the Home sky shrinks on press, but it has no transition. It snaps to 97% and
snaps back, so the press feels mechanical rather than physical.

```css
/* src/screens/home/home.css:231-237 — current */
.home-weather {
  position: absolute; z-index: 1; top: calc(var(--safe-top) + 68px); left: 20px;
  display: inline-flex; align-items: center; gap: 6px; height: 40px; padding: 0 12px 0 10px; border: 0; border-radius: var(--radius-12);
  background: color-mix(in srgb, var(--bg-surface) 72%, transparent); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  color: var(--texts-primary);
}
.home-weather:active { transform: scale(0.97); }
```

## Target

Press feedback is `scale(0.97)` with `transition: transform 160ms var(--ease-out)`, where
`--ease-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. The transition sits on the base rule, so it applies both on
press and on release.

```css
/* target */
.home-weather {
  …existing declarations unchanged…
  transition: transform 160ms var(--ease-out);
}
.home-weather:active { transform: scale(0.97); }
```

## Repo conventions to follow

- `--ease-out` is in `src/styles/tokens.css:1146`.
- Exemplar: `src/components/components.css:214`, the house button press, `transition: transform var(--motion-fast) var(--ease-out);`.
  Using `var(--motion-fast)` (150ms) instead of `160ms` is also fine and matches that exemplar.

## Steps

1. In `src/screens/home/home.css`, add `transition: transform 160ms var(--ease-out);` as the last declaration in the `.home-weather { … }` rule.

## Boundaries

- Do NOT change the scale value, size, colours or position.
- Do NOT touch any other rule.

## Verification

- **Mechanical**: `npm run build` succeeds.
- **Feel check**: on Home, press and hold the temperature button, then release:
  - It eases down to 97% and back instead of snapping. At 10% playback in DevTools Animations, both directions show a short curve.
  - Rapid taps never stutter; the scale follows the finger.
  - With `prefers-reduced-motion: reduce` on, the press still works. App-wide, `MotionConfig` only affects motion/react, and a 3% scale is acceptable press feedback.
- **Done when**: `getComputedStyle(document.querySelector('.home-weather')).transitionDuration` is `0.16s` (or `0.15s`).
