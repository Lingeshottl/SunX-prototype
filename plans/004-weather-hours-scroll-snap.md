# 004 — Snap the hourly strip to whole hours

- **Status**: DONE
- **Commit**: 197d121 (Weather files are uncommitted work on `dev` at the time of writing)
- **Severity**: LOW
- **Category**: Physicality (momentum scrolling)
- **Estimated scope**: 1 file, 2 lines

## Problem

When the user flicks the 24-hour strip in the Weather sheet, it stops wherever momentum runs out, often with
a column cut in half at the left fade. A strip of equal columns should settle on a column edge.

```css
/* src/screens/home/home.css:249-252 — current */
.weather__hours { display: flex; margin: 0 -20px !important; padding: 0 20px !important; overflow-x: auto; scrollbar-width: none;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 24px, #000 calc(100% - 24px), transparent); mask-image: linear-gradient(90deg, transparent, #000 24px, #000 calc(100% - 24px), transparent); }
.weather__hours::-webkit-scrollbar { display: none; }
.weather__hour { display: flex; flex-direction: column; align-items: center; gap: 8px; min-width: 64px; padding: 4px 0; color: var(--texts-primary); }
```

## Target

- `.weather__hours` gets `scroll-snap-type: x proximity` and `scroll-padding-inline: 20px`, so the snap edge
  lines up with the 20px content padding and not the faded edge.
- `.weather__hour` gets `scroll-snap-align: start`.
- Use `proximity`, not `mandatory`. A slow drag should still be free, and only a flick should settle onto a column.
- This is native browser scrolling, so there are no custom easing values.

## Repo conventions to follow

- Exemplar: `src/screens/energy/energy.css:28`, a horizontal strip snapped with CSS only
  (`overflow-x: auto; scroll-snap-type: x mandatory;`). Copy the CSS-only approach, but use `proximity` here as described in Target.

## Steps

1. In `src/screens/home/home.css`, add `scroll-snap-type: x proximity; scroll-padding-inline: 20px;` to the `.weather__hours` rule.
2. In the same file, add `scroll-snap-align: start;` to the `.weather__hour` rule.

## Boundaries

- Do NOT change the mask, margins, padding or column width.
- Do NOT add JS scroll handling.

## Verification

- **Mechanical**: `npm run build` succeeds.
- **Feel check**: open the Weather sheet on a touch device or in DevTools touch emulation:
  - A quick flick settles with an hour column's left edge 20px from the sheet edge, clear of the fade.
  - A slow drag-and-release that stops mid-column stays roughly where it was left (proximity), with no hard yank.
  - At either end of the strip, nothing snaps backwards.
- **Done when**: the two declarations are present and flicks land on column edges.
