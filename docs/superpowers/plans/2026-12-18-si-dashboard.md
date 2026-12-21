# SI/CIP Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A prototype Dashboard page for SI/CIP users, with search, sort, filter and plant cards over about 24 demo plants.

**Architecture:** A standalone screen (`src/screens/si/`). Demo data and pure search, filter and sort functions live in `src/lib/siPlants.ts`. The screen reuses house components (`Input`, `IconButton`, `OptionSheet`, `BottomSheet`, `Chip`, `Badge`, `Button`, `Header`). The only shared-file edits are one route in `App.tsx` and one group in `PageJump.tsx`.

**Tech Stack:** React 19, react-router (HashRouter), TypeScript, Vitest, @solar-icons/react, CSS tokens in `src/styles/tokens.css`.

**Spec:** `docs/superpowers/specs/2026-12-18-si-dashboard-design.md`

## Global Constraints
- Missing values show "Not available"; every value has a unit; labels use Title Case; no all caps.
- Light and dark themes via the tokens (`--texts-primary`, `--texts-secondary`, `--bg-surface`, `--border-default`, `--gap-*`).
- No bottom nav, no status tabs, no message or add buttons; tapping a card does nothing.
- Other sessions edit `App.tsx` and `PageJump.tsx`: make one-line, surgical edits only, and re-read each file right before editing it.
- Don't commit unless the user asks (a standing user rule; it overrides the skill's commit steps).

## Review Focus
1. Search with only spaces, or mixed case ("  SHARMA ") should match as if it were trimmed and lower-cased (test in Task 1).
2. A plant with null live data should sort after every plant that has a value, in every numeric sort (test in Task 1).
3. Filter with nothing chosen in a group should leave that group unfiltered, not empty the list (test in Task 1).
4. Long names and addresses should truncate or wrap without pushing the status badge or Shared tag off the card (checked in the preview in Task 3).
5. Combined search plus filter giving no results should show the empty state, and Clear should reset both (checked in the preview in Task 3).

---

### Task 1: Demo plants and search, filter, sort

**Files:**
- Create: `src/lib/siPlants.ts`
- Test: `src/lib/siPlants.test.ts`

**Interfaces:**
- Produces:
  - `type SiStatus = 'Normal' | 'Fault' | 'Offline'`
  - `type SiPlant = { id: string; name: string; address: string; created: Date; status: SiStatus; shared: boolean; capacityKwp: number; inverterKw: number; batteryKwh: number | null; powerKw: number | null; todayKwh: number | null }`
  - `type SortKey = 'newest' | 'name' | 'capacity' | 'power' | 'today'`
  - `type SiFilter = { status: SiStatus[]; access: ('own' | 'shared')[] }`, with `EMPTY_FILTER: SiFilter = { status: [], access: [] }`
  - `SI_PLANTS: SiPlant[]` (24 Indian residential and commercial plants; mostly Normal, 4 Fault, 3 Offline; about 6 shared; about 8 with no battery; 1 Normal plant with `powerKw` and `todayKwh` null; Offline plants have null live data)
  - `searchPlants(list: SiPlant[], query: string): SiPlant[]`: matches name or address, trimmed, case-insensitive; an empty query returns the whole list
  - `filterPlants(list: SiPlant[], f: SiFilter): SiPlant[]`: an empty group means no filter on that group
  - `sortPlants(list: SiPlant[], key: SortKey): SiPlant[]`: returns a new array; `newest` sorts by created date, newest first; `name` sorts A–Z with `localeCompare`; the numeric keys sort highest first, with null last
  - `fullPowerHours(p: SiPlant): number | null`: `todayKwh / capacityKwp`, rounded to 1 decimal; null when `todayKwh` is null

- [ ] **Step 1: Write the failing tests** in `siPlants.test.ts`, each on a small inline fixture list:
  - `searchPlants(list, '  SHARMA ')` returns only the plant named "Sharma Residence"; an address match ("Indiranagar") works; `searchPlants(list, '   ')` returns the list unchanged.
  - `filterPlants(list, EMPTY_FILTER)` has the same length as `list`; `{ status: ['Fault'], access: [] }` gives only Fault plants; `{ status: [], access: ['shared'] }` gives only shared plants.
  - `sortPlants(list, 'power')` puts the plant with `powerKw: null` last and the highest power first; `sortPlants(list, 'name')` is A–Z; `sortPlants(list, 'newest')` starts with the latest `created`; the input array isn't mutated.
  - `fullPowerHours({ ...p, todayKwh: 14, capacityKwp: 5.4 })` is `2.6`; with `todayKwh: null` it's `null`.
  - `SI_PLANTS.length` is `24`, and every id is unique.
- [ ] **Step 2: Run** `npx vitest run src/lib/siPlants.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** the exports above in `src/lib/siPlants.ts`.
- [ ] **Step 4: Run** `npx vitest run src/lib/siPlants.test.ts`. Expected: all pass.

### Task 2: The Dashboard screen

**Files:**
- Create: `src/screens/si/Dashboard.tsx`, `src/screens/si/si.css`

**Interfaces:**
- Consumes: everything from Task 1.
- Produces: `export function Dashboard()`.

- [ ] **Step 1: Build the page** as `<div className="screen">`, with `<Header center title="Dashboard" />` (no back button) and `<div className="screen__body si">`. It holds:
  - **Search row:** `Input` (`type="search"`, placeholder "Search Plants", `aria-label="Search Plants"`, trailing `MagnifierIcon`, as on the FAQ page), then `IconButton` "Sort" (`SortVerticalIcon`) and `IconButton` "Filter" (`FilterIcon`). The filter button shows a dot (`.si-dot`) while `filter` isn't empty.
  - **Count line:** `t-14-regular text-secondary`, reading `${shown} Plants` when nothing narrows the list, or `${shown} of 24 Plants` otherwise.
  - **Cards:** each card is a `<article className="si-card">` (not a button). Top row: the `rooftop-solar.png` photo (72×56, rounded); name (`t-17-semibold`, one line, ellipsis); "Created 30 Nov 2025" (`t-12-regular`, secondary, `en-GB` day-month-year); and a `Badge` with tone Normal → success, Fault → error, Offline → neutral. A "Shared" tag sits top right when `shared` is true. Divider. A stats strip (`t-12-regular`, secondary): "5.4 kWp · 5 kW Inverter", plus " · 10 kWh Battery" only when `batteryKwh` isn't null. A 3-column row, each column a big value (`t-17-semibold`) over a label (`t-12-regular`, secondary): Power Now `na(powerKw,'kW')`, Today `na(todayKwh,'kWh')`, Full-Power Hours `na(fullPowerHours(p),'h')`. Then the address with `MapPointIcon`.
  - **Empty state:** "No Plants Match", with `Button variant="secondary"` "Clear Search & Filters" that resets the query and filter.
  - **Sort:** an `OptionSheet` titled "Sort By", with options Newest First / Name A–Z / Capacity / Power Now / Today's Energy; picking one closes the sheet.
  - **Filter:** a `BottomSheet` titled "Filter". It has two groups, "Status" (Normal, Fault, Offline) and "Access" (Own, Shared), as `Chip`s on a draft copy of the filter. The footer has `Button variant="secondary"` "Reset", which clears the draft, and `Button` "Apply", which commits it and closes the sheet.
  - **Pipeline:** `sortPlants(filterPlants(searchPlants(SI_PLANTS, query), filter), sort)`. All state lives in `useState` and resets on leaving the page.
  - Use `na` from `src/lib/devices.ts`.
- [ ] **Step 2: Style it in `si.css`.** Cards use `background: var(--bg-surface)`, a 16px radius and 16px padding, 8px apart (`--gap-8`). The search row is a flex row with an 8px gap. Use tokens only, no hard-coded theme colours.
- [ ] **Step 3: Run** `npx tsc -b`. Expected: no errors.

### Task 3: Route, page list, and preview check

**Files:**
- Modify: `src/App.tsx` (one import, one `<Route path="/si/dashboard" element={<Dashboard />} />`)
- Modify: `src/app/PageJump.tsx` (one group `['SI / CIP', [['/si/dashboard', 'Dashboard']]]`, after 'Help')

- [ ] **Step 1: Re-read both files** and make the two edits.
- [ ] **Step 2: Run** `npx tsc -b && npx vitest run`. Expected: no type errors, and all tests pass.
- [ ] **Step 3: Check it in the preview.** Open the page from the page list in light and dark. Confirm:
  - search narrows the list and the count updates;
  - each sort reorders the cards, with null last;
  - the filter dot shows and Reset/Apply work;
  - search plus filter giving no results shows the empty state, and Clear restores all 24;
  - a long name truncates without pushing the badge off the card.
  Take a screenshot as proof.
