# Animation plans

| # | Plan | Severity | Status |
| --- | --- | --- | --- |
| 001 | [Put the Home month dial on a true circular arc](001-month-dial-true-arc.md) | MEDIUM | DONE |
| 002 | [Keep the Weather sheet steady and crossfade its tabs](002-weather-tabs-steady-crossfade.md) | MEDIUM | DONE |
| 003 | [Ease the weather button's press](003-weather-button-press-ease.md) | MEDIUM | DONE |
| 004 | [Snap the hourly strip to whole hours](004-weather-hours-scroll-snap.md) | LOW | DONE |

Execution order: 003 (one line), then 002, then 004.
Dependencies: none between plans. 002 and 004 both edit `src/screens/home/home.css`, so run them one after the other, not in parallel.
