# SI/CIP Dashboard: design

## Why
SI/CIP users (installers and channel partners) look after many customers' plants. The Dashboard lets them find one
plant fast and see which ones need attention. The layout follows the reference screen (search row, then plant cards).

## Goals
- A new prototype page, **Dashboard**, under a new **SI / CIP** group in the page list, at `/si/dashboard`.
- A search bar, a sort and a filter that work on a demo list of about 24 plants.
- Plant cards with stats, as in the reference.

## Non-goals
- Status tabs (All / New This Month / ...).
- A separate SI bottom nav. The page has no bottom nav.
- Plant detail pages. Tapping a card does nothing in this version.
- The message and add buttons beside the search in the reference.

## Approaches
- **A. Standalone screen with its own demo list (picked).** New screen and demo data; search, sort and filter are pure,
  tested functions. Reuses house components and touches nothing the homeowner screens or other sessions use.
- B. Grow the owner's plant model to hold many plants. Cards could open the device pages, but it changes session and
  plant code that Home and Devices depend on. Rejected as too risky for a prototype page.
- C. Static mockup. Fastest, but search, sort and filter wouldn't work. Rejected.

## The page
```
[ Search plants…            🔍 ]  [⇅]  [⚲•]
24 Plants
┌──────────────────────────────────────┐
│ [photo]  Sharma Residence     Shared │
│          Created 30 Nov 2025         │
│          ● Normal                    │
│ ──────────────────────────────────── │
│ 5.4 kWp · 5 kW inverter · 10 kWh bat │
│ 3.2 kW      14.2 kWh     2.6 h       │
│ Power Now   Today        Full-Power  │
│                          Hours       │
│ 📍 12 MG Road, Bengaluru 560001       │
└──────────────────────────────────────┘
```
- **Search row:** the house search `Input` (as on Support & FAQ, magnifier icon), then a sort and a filter icon
  button. The filter button shows a dot while any filter is on.
- **Count line:** "24 Plants", or "6 of 24 Plants" while searching or filtering.
- **Card:** the `rooftop-solar.png` photo; name; "Created <date>"; status badge (Normal = success, Fault = error,
  Offline = neutral) with the badge's icon; a "Shared" tag when the plant is shared with this user. The stats strip
  has capacity (kWp), inverter size (kW) and battery size (kWh, only when the plant has one). Below it come three
  figures: Power Now (kW), Today (kWh) and Full-Power Hours (h). The address has a pin icon.
- **Missing values** show "Not available". Every value has a unit. Labels use Title Case.
- **Search** matches name and address. It ignores case and extra spaces and updates as you type.
- **Sort** uses the house bottom-sheet picker. The options are Newest First (the default), Name A–Z, Capacity, Power
  Now and Today's Energy; the numeric sorts put the highest first. Missing values go last.
- **Filter** is a bottom sheet with chips for Status (Normal, Fault, Offline) and Access (Own, Shared), plus Reset and
  Apply buttons. Nothing selected in a group means that group isn't filtered.
- **Empty result:** "No plants match" with a Clear Search & Filters button.

## How it's built
- `src/lib/siPlants.ts`: the demo list (about 24 plants with mixed statuses, some shared, some without a battery, one
  with missing live data), plus pure `searchPlants`, `filterPlants` and `sortPlants`. Unit tests are in
  `siPlants.test.ts`.
- `src/screens/si/Dashboard.tsx` and `si.css`: the page, built from house components and tokens.
- `App.tsx` gets one route; `PageJump.tsx` gets one group. Both are one-line, surgical edits, since other sessions
  edit these files.

## My calls (correct any)
- "Full-Power Hours" in decimal hours (e.g. "2.6 h") replaces "Daily Equivalent Hours". It's a yield ratio
  (kWh ÷ kWp), not clock time, so the app's "2h 10m" format doesn't fit it.
- Search, sort and filter reset when you leave the page.
- The page is dark/light themed like the rest of the app, not dark only like the reference.
