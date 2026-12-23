# Add Plant Onboarding: Analysis and Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. **Do not start Phase 2 or later until the business questions marked as blocking that phase (§10) have answers.**

**Goal:** Replace the current inverter-only Add Plant flow with one that captures plant, inverter, data logger, battery and solar details, and lets people skip what they don't have and add it later.

**Architecture:** The current flow is kept as the base: the `setup` draft in session, the `/add/*` routes, `ScanArea`, the Wi-Fi screens and the `startIdx` history pop. Pure rules (inverter category, which sections apply, required fields, completeness) go in one tested module, `src/lib/onboarding.ts`. The screens only read those rules. The `Plant` type grows optional fields, so existing plants and screens keep working.

**Tech Stack:** React 19, react-router 8 (HashRouter), TypeScript, Vitest, motion, @solar-icons/react, house components (`Header`, `Input`, `Button`, `BottomSheet`, `Dialog`, `MenuList`, `MenuItem`, `Badge`, `Banner`, `WheelDatePicker`).

**Spec:** the task brief "Analyze and Plan the Add Plant Onboarding Flow – ConnectXR" (pasted in the session of 2026-12-18). There is no separate spec file yet. §1–§9 below are the analysis that stands in for one.

Legend used throughout: **[E]** existing in code · **[R]** confirmed business requirement (from the brief) · **[A]** assumption · **[Rec]** recommendation · **[Q-n]** open question (§10).

---

## 1. Current Add Plant implementation [E]

**Important context: SunX is a front-end prototype with no backend.** `src/app/session.tsx` says: "In-memory only: nothing is stored or sent; a reload starts fresh by design." There are no device-validation APIs, no product catalogue and no persistence. Every "backend" result is simulated in `src/lib/plant.ts` and `src/lib/devices.ts`.

### 1.1 Flow today

| Step | Where | What happens |
|---|---|---|
| Entry | `AddPlantSheet` in `src/components/PlantSheet.tsx`. Opened from Home (`Home.tsx:241`) and from the "Your Plants" sheet | A chooser with **Inverter** and **Helios Battery**. Battery only shows a toast, "Helios battery setup is coming soon". Inverter sets `setup = { startIdx }` and goes to `/add/inverter`. |
| 1. Scan inverter | `/add/:device` → `src/screens/addplant/Scan.tsx` | Real camera via `getUserMedia`, but decoding is **simulated**: Capture "reads" `DEMO_SERIAL.inverter`. Any gallery photo shows "No Valid QR Detected". Manual entry goes through `serialError()`: 14 characters, letters and digits only, not already on one of this user's plants. Confirm dialog "Is This Your Inverter?" shows `DEMO_MODEL` (every serial resolves to "Solarverter Pro Eco"). |
| 2. Scan data logger | same screen, `device = 'datalogger'` | Guard: needs `setup.inverter`. 20-character serial. Then always goes to Wi-Fi. |
| 3. Wi-Fi | `src/screens/addplant/Wifi.tsx`: `WifiList`, `WifiPassword`, `WifiOther`, `WifiScan` | Two sample networks; any password of 8 or more characters "connects" after 2 s. **On success the plant is created** as `{ model, inverter, datalogger, ssid }`, the toast "Your plant has been added" shows, and history pops back to `startIdx`. |

The Wi-Fi screens are also reused from **Plant Settings › Wi-Fi Configuration** (`PlantSettings.tsx:16`) through `setup.logger = <plant index>`.

### 1.2 Models [E]

- `Plant` (`src/lib/plant.ts`): `model, inverter, datalogger, ssid` are required strings. Optional: `networks, name, photo, family, battery?: boolean, tariff, deviceNames, batterySettings, info`.
  - **One inverter and one data logger per plant.** Their relationship is implicit: both sit on the same plant.
  - **Battery is only a boolean.** It switches the battery card on in Home (`Home.tsx:145`) and in `demoDevices`.
  - **There is no solar-panel data on a plant.** `demoDevices` always invents a "Mono PERC 540 Wp × 10" panel device.
  - **No plant type, address or geolocation.** `PlantInfo.tsx` shows a hard-coded `DEMO_PLACE`. The plant name falls back to `model`.
- `setup` (`session.tsx`): `Partial<Plant> & { startIdx; logger? }`. This is the only "draft". It lives in memory, is lost on reload, and nothing offers to resume it.
- Device view models (`src/lib/devices.ts`): `Inverter`, `Panels`, `Battery`, `Logger`, built by `demoDevices(plant, state, now)`. `Logger.type` is already `'Wi-Fi' | 'Mobile network'`, but it is hard-coded to Wi-Fi.
- `Device` in `plant.ts` (`'inverter' | 'datalogger'`) is a different type from `DeviceKind` in `devices.ts` (`'inverter' | 'panels' | 'battery' | 'logger'`).

### 1.3 Detail screens that read plant data [E]

`Devices.tsx` (`useDevices`), `DeviceDetail.tsx`, `DeviceInfo.tsx`, `BatteryBody.tsx`, `PlantInfo.tsx`, `PlantSettings.tsx`, `DeviceNames.tsx`, `TariffPage.tsx`, `Home.tsx`, `PageJump.tsx` (demo seeding of `setup` and plants) and `src/lib/siPlants.ts` (installer dashboard: `batteryKwh`, `capacityKwp`, `batteryModels`).

### 1.4 Reusable as is [E → reuse]

`ScanArea`, the camera, torch and manual-entry sheet pattern in `Scan.tsx`, `cleanSerial`, the `serialError` pattern, all Wi-Fi screens, the `startIdx` "pop the whole flow" helper, `EditPhoto` (for bill and images), `WheelDatePicker` (purchase date), `OptionSheet` (brand, type, plant type pickers), and `BottomSheet`/`Dialog`/`Banner`. **No stepper or progress component exists.**

---

## 2. Gaps against the requirements

| Requirement [R] | Today [E] | Gap |
|---|---|---|
| Plant name, type, geo, house no., PIN, city, state, address (mandatory) | Not captured at all | New step, new `Plant` fields, and validation (PIN is 6 digits) |
| Inverter category from serial access code | None | New rule. **The code-to-category mapping is unknown [Q-1]** |
| Model and specs through backend validation | `DEMO_MODEL` for every serial | No API. Stays simulated [Q-15] |
| Data logger type Wi-Fi / LD, Wi-Fi only for Wi-Fi type | Always Wi-Fi | How the type is detected is unknown [Q-4]. The Wi-Fi step needs a condition |
| Battery: serials (0..n), brand, type, count*, capacity*, backup, date, bill, images | `battery: boolean`, chooser only shows a toast | Whole section and model |
| Luminous battery and panel recognition by scan | None | Serial format rules unknown [Q-2] |
| Solar: serials (0..n), capacity*, count*, specs, orientation, earthing, arresters, installation, tracking (+ axis), bill, images | None; demo panels always shown | Whole section and model. `demoDevices` must stop inventing panels |
| Category decides battery and solar applicability | None | Rule plus conditional steps |
| Skip now, add later; edit after creation | Only Wi-Fi is editable later | "Add details" entry points on device screens |
| Exit and resume | `setup` is dropped on reload; no resume | Draft persistence [Q-10] |
| Multiple inverters per plant | One inverter per plant | Model change, with a large impact [Q-8] |
| Which equipment a scan is | The route decides; nothing checks the serial | Serial classifier |
| Duplicate serials | Checked against **this user's** plants only | Checking across accounts needs a backend |

---

## 3. Customer scenarios

Each scenario lists how the recommended flow (§4, option B) handles it, and what still needs a decision.

| # | Scenario | Handling [Rec] | Open |
|---|---|---|---|
| 1 | Has everything | Plant → Inverter → Logger (→ Wi-Fi) → Battery → Solar → Review → Create | — |
| 2 | Inverter, no logger serial | **Blocked by [R]**: "every inverter requires a data logger". Options: (a) "Add later", so the plant is created as *monitoring pending*; (b) block. Recommend (a), with a Home banner. | Q-3 |
| 3 | Inverter, no battery | Battery step offers "I don't have a battery" (marks it *not installed*) or "Add later" (*pending*). The two are different states. | Q-6 |
| 4 | Battery, no inverter info | Inverter step offers "Add later". The category is then unknown, so battery and solar are both offered as optional. | Q-5 |
| 5 | Wants battery before inverter | Recommend against reordering. Show a "Skip for now" on the inverter step that jumps to battery, and ask for the inverter again at Review. This avoids the device chooser the brief rejects. | Q-5 |
| 6 | Only solar info | Same as 4, through the skip path. | Q-5 |
| 7 | No equipment info at all | Plant details only, then create the plant with all equipment pending. **Does a plant with no inverter make sense in the product?** (No data source means an empty Home.) | Q-5 |
| 8 | Several inverters | Not supported by the model. Recommend phase 8 (after v1): "Add another inverter" at Review. | Q-8 |
| 9 | Several batteries on one inverter | Count field plus a 0..n serial list. Validate serials ≤ count. | Q-7 |
| 10 | More than 20 panels | Serial entry is optional. Use a **continuous scan** mode (scan, add, keep scanning) plus a counter, and paste or bulk entry. Never more than count. | Q-9 |
| 11 | Skips and adds later | Device screens show a "Complete Details" row or card for pending sections, which reopens that section's step alone. | — |
| 12 | Exits midway | Before plant details are valid: confirm "Discard setup?". After: keep a draft and offer "Continue Setting Up <name>" on Home. | Q-10 |

### 3.1 Additional edge cases found in the code or implied by the brief

1. The camera is denied or missing (`camera === 'off'` already handled) → manual entry must cover every scan step, including battery and panels.
2. A **data logger serial is scanned on the inverter step** (or a battery on the panel step) → the classifier says which device it is: "This looks like a data logger. Scan the inverter label first." Show it in place of the bare length error.
3. A Luminous-looking serial that isn't in the catalogue → "We couldn't recognise this serial. Check it, or enter the details yourself" (manual brand and spec).
4. **The category changes after battery or solar were filled in** (the user re-scans and gets an on-grid inverter) → the now-not-applicable data must be dropped with a confirm, not kept hidden.
5. On-grid inverter, but the user says they have a battery → the rule says not applicable. Hide the section, or warn? [Q-6]
6. Hybrid or off-grid with no battery yet → allowed, as *pending*.
7. The same serial appears twice in one battery or panel list, or matches the inverter or logger serial → reject.
8. Serial count > total count → block. Total > serial count is fine (serials are optional).
9. Capacity units: battery in **Ah or kWh**? Panels in **kWp**, per-panel **Wp**? Do panel count × Wp and total capacity have to agree? [Q-11]
10. Purchase date in the future, or before the inverter install date → reject or warn.
11. Bill and image file types and size limits (PDF bills?), and how many images [Q-12]. `EditPhoto` only handles images.
12. Geolocation permission denied or inaccurate → manual address must work on its own. A PIN that doesn't match the city or state → warn only [Q-13].
13. The plant name duplicates one the user already has → allow, warn, or block? [Q-14]
14. A guest (family) user → keep hiding Add Plant for shared plants (already true in the settings screens).
15. The phone goes offline during the final create → keep the draft and retry, never lose input.
16. The inverter or logger is already registered on **another** account → needs a backend check; ownership transfer is a business process [Q-16].
17. Wi-Fi setup fails, or the logger never comes online → today success is simulated. Does the plant still get created? [Q-3]
18. A user who was in the middle of the old flow when the new one ships (in-memory only, so nothing to migrate in the prototype; real apps need a migration) [A].
19. Back navigation from Review to an earlier step must keep later answers unless the category changes (case 4).
20. Accessibility: the step position is announced ("Step 3 of 6"), and skip buttons are real buttons with clear labels.

---

## 4. Possible flow structures

| Option | Shape | For | Against |
|---|---|---|---|
| A. Device chooser first (today's sheet) | "Inverter or Battery?" then a per-device flow | Already built | **The brief rejects it**: people don't know what to pick first |
| **B. Plant-first linear stepper with skippable equipment steps [Rec]** | Plant → Inverter → Logger(+Wi-Fi) → Battery\* → Solar\* → Review. \*shown or hidden by category | No upfront decision; the category drives later steps; matches the order of the real hardware dependency | Long when everything applies; needs good skip and resume |
| C. Plant first, then an equipment hub (checklist) | Plant → hub with cards: Inverter & Logger, Battery, Solar, each "Add" / "Skip" | Any order (scenarios 4–6); short path for "no info" | Brings back a choice, a soft version of A; the category can't hide cards before the inverter is known |
| D. Inverter first (today's order) then the rest | Inverter → Logger → Wi-Fi → Plant → … | Smallest change to the current code | Plant details come after hardware; a plant can't exist without an inverter |

**Recommendation: B, with C's Review screen.** Review lists each section as Done / Skipped / Not applicable, and each row opens that step. This is the same screen used after creation to "complete later" (scenario 11). The order decision is [Q-5].

Why plant first: plant details are the only always-mandatory section [R], and a draft needs a name to be resumable ("Continue Setting Up Arjun Home").

---

## 5. Screens and navigation [Rec]

All routes under `/add/` (the existing prefix; `PageJump` already seeds `setup` for it).

| Route | Screen | Notes |
|---|---|---|
| (sheet) | `AddPlantSheet` | **Remove the chooser.** "Add Plant" goes straight to `/add/plant`. |
| `/add/plant` | Plant Details | Name, type (Residential/Commercial/Industrial via `OptionSheet`), "Use My Location" (geo), house no., PIN, city, state, address. |
| `/add/inverter` | Scan Inverter (existing) | Adds: category from serial; confirm dialog shows model + category; "Add Inverter Later" link. |
| `/add/datalogger` | Scan Data Logger (existing) | Adds: type detection; Wi-Fi type → `/add/wifi`; LD → skip Wi-Fi. "Add Later" only if Q-3 allows. |
| `/add/wifi…` | Existing Wi-Fi screens | **Change:** success no longer creates the plant; it returns to the stepper (next step). |
| `/add/battery` | Battery | Scan or "Enter Details"; brand/type; count*, capacity*; backup capacity; purchase date; bill; images; serial list. Buttons: "I Don't Have a Battery" / "Add Later". |
| `/add/battery/serials` | Battery Serials | Continuous scan plus a list with remove. Shared component with panels. |
| `/add/solar` | Solar Panels | count*, total kWp*; specs (auto for Luminous); orientation; earthing; arresters; installation; tracking toggle → axis; bill; images. |
| `/add/solar/serials` | Panel Serials | Same component as battery serials. |
| `/add/review` | Review | Section rows with status; "Add Plant" creates the plant; edits jump back with `?return=review`. |

Progress: a simple "Step n of m" header line, where m counts only the applicable steps. No new stepper component unless design asks for one [Q-17].

After creation, the same section screens are reached from device detail ("Complete Details") with `setup.edit = <plant index>`, the same pattern the Wi-Fi screens use with `setup.logger`.

---

## 6. Conditional visibility (rules for `src/lib/onboarding.ts`)

| Category [R] | Battery step | Solar step |
|---|---|---|
| on-grid | hidden | hidden ("not required as an additional section" [R]) |
| off-grid | shown | shown |
| hybrid | shown | shown |
| non-solar | shown | hidden |
| unknown (inverter skipped or unrecognised) | shown, optional | shown, optional [Rec, Q-5] |

Inside steps:
- Wi-Fi config: only when the logger type is Wi-Fi.
- Tracking type (single/dual axis): only when solar tracking = yes.
- Battery brand and type pickers: prefilled and read-only when a Luminous serial is recognised, otherwise manual.
- Panel specs: prefilled for recognised Luminous panels, otherwise manual.

---

## 7. Mandatory vs optional

| Section | Required to **complete** the section | Optional |
|---|---|---|
| Plant [R] | name, type, PIN, city, state, address [R]; geo [Q-13: required, or optional when denied?]; house no. [Q-13] | — |
| Inverter | serial (valid, category resolved) | — |
| Logger | serial; Wi-Fi network if Wi-Fi type [A] | — |
| Battery [R] | count ≥ 1, capacity | serials, brand/type [Q-6: required for non-Luminous?], backup capacity, date, bill, images |
| Solar [R] | count ≥ 1, total capacity | serials, specs, orientation, earthing, arresters, installation, tracking, bill, images |

**What is required to create the plant** [Rec, Q-5]: plant details only. Every equipment section can be *pending*. If the business insists that an inverter and logger are needed to create a plant (today's behaviour), scenarios 4, 5, 6, 7 and 11 collapse to "not supported".

Section states: `pending` (skipped, can be added later) · `none` (user says not installed) · `na` (the category rules it out) · `done`. Any started section must be valid before Continue. **Partial sections are not saved [Rec]**: either complete or skip.

---

## 8. Skipped and incomplete information

- **Draft [Rec]:** keep `setup` in session as today. Add `sessionStorage` (or `localStorage`) persistence **only if** Q-10 says resume across app restarts. The prototype's "memory only" rule is deliberate (see `session.tsx`), so changing it is a product decision, not a default.
- **Home:** a draft that has plant details shows a "Continue Setting Up <name>" banner; created plants with pending sections show a dismissible "Complete Your Plant Details" banner.
- **Devices list:** a pending battery or solar section shows a placeholder card, "Add Battery Details", in place of demo readings. `na` and `none` show nothing.
- **Exit confirm:** leaving `/add/*` with unsaved input → `Dialog` "Leave Setup? Your progress is saved." (or "…will be lost" without persistence).

---

## 9. Data model and API changes

### 9.1 Types (prototype, `src/lib/plant.ts`) [Rec]

All new fields are **optional**, so existing plants, `PageJump` seeds and screens keep compiling. Names are fixed here so later tasks agree.

```ts
export type InverterCategory = 'on-grid' | 'off-grid' | 'hybrid' | 'non-solar'
export type PlantType = 'residential' | 'commercial' | 'industrial'
export type SectionState = 'pending' | 'none' | 'na' | 'done'
export type LoggerType = 'wifi' | 'ld'
export type Address = { house?: string; pin: string; city: string; state: string; line: string; lat?: number; lng?: number }
export type BatteryInfo = { brand: string; type: string; count: number; capacity: number; backupCapacity?: number
  serials: string[]; purchased?: string /* ISO date */; bill?: string; images: string[] }
export type SolarInfo = { count: number; capacityKwp: number; serials: string[]; specs?: Partial<Record<'brand' | 'model' | 'wp' | 'tech', string>>
  orientation?: string; earthing?: boolean; arresters?: boolean; installation?: string; tracking?: 'none' | 'single' | 'dual'; bill?: string; images: string[] }
// added to Plant:
//   type?: PlantType; address?: Address; category?: InverterCategory; loggerType?: LoggerType
//   batteryInfo?: BatteryInfo; solar?: SolarInfo; sections?: Partial<Record<'inverter' | 'logger' | 'battery' | 'solar', SectionState>>
```

- `inverter`, `datalogger` and `ssid` stay required strings in v1, with `''` meaning pending. **[Q-8]** Multiple inverters would turn these into `inverters: { serial; model; category; datalogger; loggerType; ssid }[]`. That touches every screen in §1.3, so it is phased separately.
- **The existing `battery?: boolean` stays** (Home and `demoDevices` read it). It is derived as `sections.battery === 'done'` when the plant is created. Renaming it is out of scope.

### 9.2 Real backend (not in this repo) [A]

Endpoints the production app will need, listed for the API team. The prototype simulates each one in `onboarding.ts`:

- `GET /devices/lookup?serial=` → `{ kind: 'inverter'|'logger'|'battery'|'panel'|null, brand, model, category?, loggerType?, specs?, registered: boolean }`
- `POST /plants` (draft or final), `PATCH /plants/:id/sections/:section`
- File upload for bills and images (size and type limits [Q-12])
- Duplicate or ownership check across accounts [Q-16]

---

## 10. Unresolved business questions

Each question says which phase it blocks.

| # | Question | Blocks |
|---|---|---|
| Q-1 | Which character position(s) of the inverter serial hold the access code, and which code maps to which category? | Phase 2 (Task 1 needs the table) |
| Q-2 | Serial formats for Luminous batteries and panels (length, prefix) and for loggers (Wi-Fi vs LD)? Can a scan tell the device kind from the serial alone? | Phase 1 classifier, phase 3–5 |
| Q-3 | Can a plant be created without a data logger, or with Wi-Fi not yet connected? | Phase 3 |
| Q-4 | How is the logger type known: serial prefix, backend lookup, or does the user choose? | Phase 3 |
| Q-5 | **Minimum to create a plant:** plant details only, or plant + inverter (+ logger)? And the step order (§4 option B vs C vs D)? | Phase 2 onward (the main decision) |
| Q-6 | On-grid with a battery the user insists on: hide or warn? Are brand and type required for non-Luminous batteries? Do "no battery" and "add later" need to be different states? | Phase 4 |
| Q-7 | Is battery count per inverter or per plant? Mixed brands in one bank? | Phase 4 |
| Q-8 | Are multiple inverters per plant in scope for v1? Is each inverter's battery and solar separate? | Phase 8 / model |
| Q-9 | Is there a maximum panel count? Is bulk entry (paste or CSV) wanted, or only continuous scan? | Phase 5 |
| Q-10 | Should a draft survive an app restart or reload, and for how long? Should it sync across devices? | Phase 6 |
| Q-11 | Units: battery capacity in Ah or kWh? Backup capacity meaning (hours? kWh?)? Must panel count × Wp equal total kWp? | Phases 4, 5 |
| Q-12 | Bill and image formats (PDF?), size limit, max images per section? | Phases 4, 5 |
| Q-13 | Is geolocation mandatory? Is house no. mandatory? Should PIN auto-fill city and state? | Phase 2 |
| Q-14 | Can two plants of one user share a name? | Phase 2 |
| Q-15 | Is the prototype expected to keep simulating validation, or connect to a real API? | All |
| Q-16 | A serial already registered to another user: block, request transfer, or allow? | Phases 2–5 |
| Q-17 | Is there a Figma design for the new steps or stepper? (Current screens cite Figma node ids.) | Phases 2–6 UI |
| Q-18 | Do the orientation, earthing, installation and arrester fields have fixed option lists? Which? | Phase 5 |

---

## 11. Impact on existing screens

| File | Change |
|---|---|
| `src/components/PlantSheet.tsx` | `AddPlantSheet` stops being a chooser; Add Plant goes to `/add/plant`. The "Helios battery coming soon" toast goes. |
| `src/screens/addplant/Scan.tsx` | Category and type from serial; wrong-kind message; "Add Later"; next route from rules, not hard-coded. |
| `src/screens/addplant/Wifi.tsx` | The create-plant branch (lines ~128–133) moves to Review; Wi-Fi success goes to the next step. The `logger` (settings) branch is unchanged. |
| `src/lib/plant.ts` | New optional types (§9.1); `serialError` gains battery and panel kinds, or a sibling function. |
| `src/lib/devices.ts` `demoDevices` | Panels only when `solar` is done (or for legacy plants with no `sections`, to keep the demo); real count and capacity from `SolarInfo`; battery capacity and model from `BatteryInfo`. |
| `src/screens/devices/Devices.tsx`, `DeviceDetail.tsx`, `DeviceInfo.tsx` | "Complete Details" for pending sections; show the entered specs, serials, bill and images. |
| `src/screens/devices/PlantInfo.tsx` | Show the real address in place of `DEMO_PLACE` when present; plant type row. |
| `src/screens/home/Home.tsx` | Draft and pending banners. |
| `src/app/session.tsx` | `setup` gains `edit?: number` (re-open a section of an existing plant); optional persistence (Q-10). |
| `src/App.tsx`, `src/app/PageJump.tsx` | New routes and dev jump entries. |
| `src/lib/siPlants.ts` | No change (demo data only). Note for the real API: `batteryKwh` and `capacityKwp` come from these sections. |

---

## Global Constraints

- Labels and titles in Title Case; missing values show "Not available"; every value has a unit (house rules from `devices.ts` and the SI plan).
- Light and dark themes via the existing tokens; no hard-coded colours.
- Simulated backends stay labelled with a `shortcut:` comment that says what replaces them.
- `Plant` changes are additive and optional; no existing field is renamed or removed in v1.
- Memory-only session unless Q-10 changes it.
- Don't commit unless the user asks.
- Other sessions edit `App.tsx` and `PageJump.tsx`: make one-line edits and re-read before editing.

## Review Focus

1. A serial of the right length but for the wrong device (a logger serial on the inverter step) should name the device it looks like, not show a length error (test in Task 2).
2. Changing the inverter after battery or solar were entered, to a category that rules them out, should drop that data and mark it `na` (test in Task 1).
3. More serials than the stated count, or a duplicate serial across the inverter, logger, battery and panel lists, should be rejected (test in Task 3).
4. A plant created with every equipment section pending should still open Home and Devices without demo devices pretending to exist (checked in the preview in Phase 7).
5. Leaving and re-entering `/add/*` midway should keep the answers given, and never create a half plant (checked in the preview in Phase 6).

---

## 12. Implementation phases

| Phase | Content | Depends on |
|---|---|---|
| 0 | Answer §10 (at least Q-1, Q-2, Q-5, Q-15) and get designs (Q-17) | — |
| 1 | Pure rules module + tests (Tasks 1–3 below) | Q-1/Q-2 for real tables; can start with placeholder tables flagged `shortcut:` |
| 2 | Plant Details step, `AddPlantSheet` change, new `Plant` fields | 1, Q-5, Q-13, Q-14 |
| 3 | Inverter category + logger type + conditional Wi-Fi; plant creation moves to Review | 1, 2, Q-3, Q-4 |
| 4 | Battery step + serial list | 1, 3, Q-6, Q-7, Q-11, Q-12 |
| 5 | Solar step (shares the serial list from 4) | 4, Q-9, Q-11, Q-12, Q-18 |
| 6 | Review screen, skip/pending states, exit confirm, draft (persistence if Q-10) | 2–5 |
| 7 | Device/Home/PlantInfo impact: "Complete Details", real specs, no fake panels | 6 |
| 8 | Multiple inverters (only if Q-8 says v1 or later) | 7 |

Phases 2–8 get their own task-level plan once their blocking questions are answered. Writing exact steps now would mean guessing the answers. Phase 1 is detailed below because it is mostly decision-free, and its tables are isolated constants.

### Task 1: Section rules

**Files:**
- Create: `src/lib/onboarding.ts`
- Test: `src/lib/onboarding.test.ts`

**Interfaces:**
- Consumes: types from §9.1 (add them to `src/lib/plant.ts` in this task)
- Produces:
  - `sectionsFor(category: InverterCategory | null): { battery: 'show' | 'optional' | 'hide'; solar: 'show' | 'optional' | 'hide' }`
  - `applyCategory(s: PlantSetup, category: InverterCategory | null): PlantSetup`: drops `batteryInfo`/`solar` and sets `sections` to `'na'` where the category hides them
  - `type PlantSetup = Partial<Plant> & { startIdx: number; logger?: number; edit?: number }` (move the inline type from `session.tsx` here; `session.tsx` imports it)

- [ ] **Step 1: Write the failing tests**

```ts
test('sectionsFor follows the category table', () => {
  expect(sectionsFor('on-grid')).toEqual({ battery: 'hide', solar: 'hide' })
  expect(sectionsFor('off-grid')).toEqual({ battery: 'show', solar: 'show' })
  expect(sectionsFor('hybrid')).toEqual({ battery: 'show', solar: 'show' })
  expect(sectionsFor('non-solar')).toEqual({ battery: 'show', solar: 'hide' })
  expect(sectionsFor(null)).toEqual({ battery: 'optional', solar: 'optional' })
})
test('applyCategory drops data the new category rules out', () => {
  const s = applyCategory({ startIdx: 0, batteryInfo: BAT, solar: SOL }, 'non-solar')
  expect(s.solar).toBeUndefined(); expect(s.sections?.solar).toBe('na'); expect(s.batteryInfo).toBe(BAT)
})
```

- [ ] **Step 2:** Run `npx vitest run src/lib/onboarding.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement both functions; `sectionsFor` is a lookup over a `Record<InverterCategory, …>`.
- [ ] **Step 4:** Run the same command, plus `npx tsc -b`. Expected: PASS, no type errors.

### Task 2: Serial classifier

**Files:** Modify `src/lib/onboarding.ts`, `src/lib/onboarding.test.ts`

**Interfaces:**
- Produces:
  - `type SerialKind = 'inverter' | 'datalogger' | 'battery' | 'panel'`
  - `classifySerial(raw: string): { kind: SerialKind | null; category?: InverterCategory; loggerType?: LoggerType; luminous: boolean }`
  - `wrongKindError(raw: string, expected: SerialKind): string | undefined` → "This looks like a data logger serial. Scan the inverter label." or undefined
- The access-code table `CATEGORY_CODE: Record<string, InverterCategory>` and the length/prefix rules are **placeholders** marked `// shortcut: placeholder codes until Q-1/Q-2 are answered; replace with the real table.` Use the existing lengths (inverter 14, logger 20) and the existing demo serials as fixtures.

- [ ] **Step 1: Tests:** `classifySerial(DEMO_SERIAL.inverter).kind === 'inverter'`; `classifySerial(DEMO_SERIAL.datalogger).kind === 'datalogger'`; an unknown 9-character serial → `kind: null`; `wrongKindError(DEMO_SERIAL.datalogger, 'inverter')` matches `/data logger/`; `wrongKindError(DEMO_SERIAL.inverter, 'inverter')` is undefined; one fixture per placeholder category code maps to its category.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement, reusing `cleanSerial` from `plant.ts`.
- [ ] **Step 4:** Run tests + `npx tsc -b`. Expected: PASS.

### Task 3: Section completeness and serial lists

**Files:** Modify `src/lib/onboarding.ts`, `src/lib/onboarding.test.ts`

**Interfaces:**
- Produces:
  - `batteryError(b: Partial<BatteryInfo>): string | undefined`: count is a whole number ≥ 1, capacity > 0, `serials.length ≤ count`, purchase date not in the future
  - `solarError(s: Partial<SolarInfo>): string | undefined`: count ≥ 1, capacity > 0, `serials.length ≤ count`, `tracking` set → fine; no other required fields
  - `serialListError(serial: string, list: string[], others: string[]): string | undefined`: duplicate in the list or in `others` (inverter, logger, the other list)
  - `canCreate(s: PlantSetup): boolean`: plant details valid **only** (per the §7 recommendation; flip here if Q-5 decides otherwise)

- [ ] **Step 1: Tests:** `batteryError({ count: 2, capacity: 150, serials: ['A','B','C'] })` matches `/more serial numbers than batteries/i`; `batteryError({ count: 0, capacity: 150, serials: [] })` matches `/number of batteries/i`; `batteryError({ count: 1, capacity: 150, serials: [] })` is undefined (serials optional); `solarError({ count: 24, capacityKwp: 13, serials: [] })` is undefined (over 20 panels is fine); `serialListError('X1', ['X1'], [])` matches `/already added/`; `serialListError('INV', [], ['INV'])` matches `/already added/`; `batteryError` with a purchase date tomorrow matches `/future/`; `canCreate` is true for a setup with valid plant details and no equipment, and false when the PIN is 5 digits.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Messages are Title-Case-free sentences like the existing `serialError`.
- [ ] **Step 4:** Run `npm test` + `npx tsc -b`. Expected: all PASS.

---

## Phase 2: Plant Details step (decisions of 2026-12-18)

**Answers from the user:**
- **Q-5:** a data logger is required to create a plant. If the customer has an inverter, it is required too. Plant details: only the necessary fields.
- **Q-13:** every location field is required: GPS, house no., PIN, city, state and address. With name and type, these make up the "necessary" plant details.
- **Q-14:** block duplicate plant names (trimmed, any case).
- **Q-17:** reuse existing components. The stepper progress indicator waits for the user's reference and is not built in Phase 2.

**Order stays as it is:** Plant Details → Scan Inverter → Scan Data Logger → Wi-Fi → plant created. The "no inverter" path (`sections.inverter = 'none'`) arrives in Phase 3.

### Task 4: Plant details rules
**Files:** `src/lib/onboarding.ts`, `src/lib/onboarding.test.ts`
- `type PlantField = 'name' | 'type' | 'location' | 'house' | 'pin' | 'city' | 'state' | 'line'`
- `plantDetailsErrors(d: { name?: string; type?: PlantType; address?: Partial<Address> }, takenNames: string[]): Partial<Record<PlantField, string>>`
- `canCreate(s: PlantSetup, takenNames?: string[]): boolean`: no plant detail errors **and** a data logger serial **and** (an inverter serial, or `sections.inverter === 'none'`). This replaces the Phase 1 rule, so its test changes.
- Tests: each field missing gives its error; a PIN with an inner space is accepted; "arjun home " is blocked when "Arjun Home" is taken; canCreate is false without a logger, and true with a logger and `sections.inverter: 'none'`.

### Task 5: Plant Details screen (`/add/plant`)
**Files:** create `src/screens/addplant/PlantDetails.tsx`; modify `src/App.tsx` (route) and `src/app/PageJump.tsx` (dev entry, plus seed values for `/add/*`).
- Fields: Plant Name, Plant Type (`OptionSheet`), Location (a "Use My Location" button using `navigator.geolocation`; denied or failed shows an error), House No., PIN Code, City, State, Address (`Textarea`).
- Continue validates with `plantDetailsErrors`, saves `name`, `type` and `address` to `setup`, then goes to `/add/inverter`. Coming back pre-fills the form from `setup`.

### Task 6: Entry point and plant creation
**Files:** `src/components/PlantSheet.tsx`, `src/screens/home/Home.tsx`, `src/screens/addplant/Wifi.tsx`
- `AddPlantSheet` (the Inverter / Helios Battery chooser) is replaced by `useAddPlant(): () => void`, which starts `setup` and goes to `/add/plant`.
- Wi-Fi success creates the plant with `name`, `type` and `address`, and only when `canCreate(setup, names)` passes. Otherwise it shows an error toast.
- Verify in the browser: Home → Add Plant → Plant Details → Inverter → Data Logger → Wi-Fi → the plant shows its name in the picker.

---

## Phase 3: Inverter category, data logger type, no-inverter path (decisions of 2026-12-18)

**Answers from the user:**
- **Unrecognised category code:** accept the inverter with its category unknown (battery and solar become optional later).
- **Data logger types are Wi-Fi and LTE, not "LD":** this replaces `LoggerType` `'ld'` with `'lte'`. A serial whose type can't be told is treated as Wi-Fi. LTE uses the mobile network, so it skips Wi-Fi setup.

**Rulings:**
- Until the Review step exists (Phase 6), the plant is still created at the end of the device steps: after Wi-Fi for Wi-Fi loggers, and right after the data logger scan for LTE.
- The classifier stays strict (it doesn't guess a device from length alone). The inverter step accepts any valid 14-character serial and reads its category with `inverterCategoryOf` (null when unknown).

### Task 7: Rules
**Files:** `src/lib/plant.ts`, `src/lib/onboarding.ts`, `src/lib/onboarding.test.ts`
- `LoggerType = 'wifi' | 'lte'`; placeholder prefixes `SXDL` = Wi-Fi, `SXLT` = LTE.
- `inverterCategoryOf(serial): InverterCategory | null` and `loggerTypeOf(serial): LoggerType` (default `'wifi'`).
- `plantFrom(s: PlantSetup): Plant`: the saved plant, with `category`, `loggerType`, and `sections.inverter` (`'done'` or `'none'`) and `sections.logger` (`'done'`).

### Task 8: Screens
- **Scan Inverter:** a wrong-device message before the length check; the confirm dialog shows Category ("Not Identified" when unknown); saving goes through `applyCategory`; "I Don't Have an Inverter" sets `sections.inverter = 'none'` and goes to the data logger.
- **Scan Data Logger:** allowed when there is an inverter or `none`; Wi-Fi goes to Wi-Fi setup; LTE creates the plant.
- **Wi-Fi:** the guard accepts `none`; creation uses `plantFrom`.
- **Plant Settings:** hides Wi-Fi Configuration for LTE plants. **Devices (`demoDevices`):** the logger shows "Mobile network" for LTE.

---

## Phase 4: Battery step (decisions of 2026-12-18)

**Answers from the user:**
- **Q-11 units:** capacity and backup capacity are both in kWh, for the whole battery bank.
- **Q-6 brand:** a picker of common brands with "Other" to type a name. Brand and type are both required (the brief: other brands need manual brand and type). Type picker: Lithium-ion, Tubular, Flat Plate, SMF, Other.
- **Q-6 skip:** two choices. "I Don't Have a Battery" sets `sections.battery = 'none'`; "Add Later" sets `'pending'`.
- **Q-12 files:** the bill is one image or PDF; up to 5 battery photos (images only); 10 MB per file. Nothing is uploaded in the prototype: the bill keeps its file name, and photos keep a local preview URL.

**Rulings:**
- The battery step comes after the data logger (and Wi-Fi), when the category allows a battery. `nextStep(setup)` decides; when it returns null, the plant is created. One shared `useFinish()` replaces the two copies of the creation code (Wi-Fi and LTE).
- Serial numbers are typed into a sheet for now. Camera scanning of battery and panel serials comes with Phase 5's shared serial list. Adding a Luminous serial (placeholder `LMB…`) fills in brand Luminous and type Lithium-ion (placeholder until the catalogue exists).
- `batteryError` (one message) becomes `batteryErrors` (by field) because the screen shows errors under each field. `serialListError` now also rejects anything other than letters and digits (a deferred minor from Phase 1, now on screen).
- The saved plant sets the existing `battery` flag to true when the battery section is done, so Home and Devices keep working until Phase 7.

### Task 9: Rules (`src/lib/onboarding.ts`, tested)
- `batteryErrors(b, now?)`: by field (brand, type, count, capacity, backup, purchased, serials).
- `fileError(f: { type: string; size: number }, kind: 'bill' | 'image')`.
- `luminousBattery(serial)`: `{ brand, type }` or null.
- `nextStep(s)`: `'/add/battery'` or null.
- `plantFrom`: sets `battery` from the section.

### Task 10: Screens
- `src/screens/addplant/Battery.tsx` (`/add/battery`), `src/screens/addplant/finish.ts` (`useFinish`), Scan and Wi-Fi switched to `useFinish`, and a dev page list entry.

---

## Phase 5: Solar panel step (decisions of 2026-12-18)

**Answers from the user:**
- **Q-18:** Orientation: South, South-East, South-West, East, West, East-West, Other. Installation: Rooftop (RCC), Rooftop (Metal Sheet), Ground Mounted, Carport, Other. Earthing system and lightning arrester: Yes/No each.
- **Q-9 / Q-11:** no maximum panel count. When the per-panel wattage is given and count × Wp is more than 10% off the total kWp, show a warning but allow it.
- **Serial entry:** one by one, or paste a list (one per line or comma-separated).

**Rulings:**
- "Solar tracking system" plus "tracking type" become one optional picker: None, Single-Axis, Dual-Axis (`SolarInfo.tracking`). This avoids a "yes but no type" state.
- Panel specs (brand, model, Wp, technology) are optional free entry. A Luminous panel serial (placeholder `LMP…`) fills them in.
- The skip choices match the battery step: "Add Later" (`pending`) and "I Don't Have Solar Panels" (`none`).
- The serial list and the bill/photos block move into a shared `parts.tsx`, used by both the battery and solar steps. Pasting works on both.
- Order: data logger → battery → solar → plant created.

### Task 11: Rules (`onboarding.ts`, tested)
- `solarErrors(s)` by field: count, capacity, wp, serials.
- `capacityWarning(count, wp, kwp)`, `luminousPanel(serial)`, `addSerials(text, list, check)`.
- `nextStep` adds `'/add/solar'` after the battery step.

### Task 12: Screens
`parts.tsx` (`SerialList`, `Attachments`), Battery switched to them, `Solar.tsx` (`/add/solar`), route and dev page list entry.

---

## Phase 6: Drafts and leaving the flow (decisions of 2026-12-18)

**Answers from the user:**
- **Q-10:** an unfinished setup is kept on the device until it is finished or discarded. One draft at a time, no expiry.
- **No Review screen.** The last step creates the plant, as today.
- **Exit:** leaving midway always asks "Discard Setup?". Confirming drops everything.

**Rulings:**
- "Kept" and "Discard on exit" don't conflict. **Leaving on purpose** (Back from the first screen of the flow) asks to discard. **Being interrupted** (reload, app closed, the phone's own back gesture, which a HashRouter can't intercept) keeps the draft, and Home shows "Continue Setting Up <name>" with Continue and Discard.
- **Storage:** `localStorage`. The draft is keyed to the user's phone or email, because the rest of the prototype session is memory-only and the account itself doesn't survive a reload. It is saved once Plant Details are filled. Before that there is nothing worth resuming, and no name to show.
- **Not kept across a reload:** photo previews (`blob:` URLs) and the Wi-Fi password, which was never stored. Bill file names are kept.
- **`sections.logger = 'done'`** is set when the data logger step, including Wi-Fi, is complete. That is how a resume knows whether to reopen the logger step.
- **Back on a resumed flow:** whichever screen the resume opens is the first screen, so its Back asks to discard. Further screens go back normally.
- **Starting Add Plant while a draft exists** replaces the draft once the new Plant Details are filled. The Home banner makes the existing draft visible first.

### Task 13: Rules (`src/lib/draft.ts`, tested)
- `saveDraft(owner, setup, store)`, `loadDraft(owner, store)`, `clearDraft(store)`.
- `resumeRoute(setup)`: plant details → inverter → data logger (or Wi-Fi) → `nextStep`.

### Task 14: Screens
- Keep the draft in step with the session.
- `useLeave()` gives Back plus the "Discard Setup?" dialog on the first screen of the flow.
- Home banner.

---

## Phase 7: Devices, Home and General Information (decisions of 2026-12-19)

**Answers from the user:**
- A section left for later shows a Devices card, "Add Battery Details" or "Add Solar Panel Details", that opens just that step and saves onto the plant.
- Home shows a dismissible "Complete Your Plant Details" banner while battery or solar is left for later.
- A plant with no inverter hides the inverter tile. Home keeps its demo figures (the data logger is the source).

**Rulings:**
- `demoDevices` lists only what was entered for plants made by Add Plant (they have `sections`). Older demo plants without `sections` keep the full demo set.
- Entered values replace demo ones: panel model (model, else brand + Wp), count, kWp; battery model (brand + type) and kWh. Live readings stay demo. Panel groups are hidden for entered panels (they are invented wiring).
- Completing a section uses `setup.edit` (plant index). It saves only that section, never moves on to the next step, never touches the draft, and Back doesn't ask "Discard Setup?". "Add Later" there returns without a change or a toast.
- The Home banner's close is stored on the plant (`hideComplete`), so it stays closed for the session.
- General Information shows the entered address and plant type; the demo place stays for older plants.
- Not shown yet: bill and photos (photo previews don't outlive the session).

### Task 15: Rules (tested)
- `toComplete(plant)` in `onboarding.ts`; `demoDevices` uses `sections`, `batteryInfo`, `solar`.

### Task 16: Screens
- Devices cards, Home banner (`Banner` gains `onClose`), `useCompleteSection` in `PlantSheet.tsx`, edit mode in `finish.tsx`, entered details in `DeviceInfo.tsx`, address and type in `PlantInfo.tsx`.

---

## Phase 8: Multiple inverters — not in v1 (decision of 2026-12-19)

**Answer from the user (Q-8):** one inverter per plant. Nothing to build: the model (`Plant.inverter: string`) and the flow already allow exactly one.

**Recorded for later, if this is reopened:** the user's first answers were that each inverter would have its own data logger, battery and solar sections, and that a second inverter could be added both at the end of Add Plant and from Devices.

---

## Plant Details location rework (decisions of 2026-12-20)

**From the user:** no subtitle and no address fields on Plant Details. Location is two blue menu items, **Use Current Location** and **Enter Location Manually**. Both open a map with a bottom panel (search the area, then drag the map under the pin). Confirm opens **Full Address** (door number, street and area, city, state, PIN). Save returns to Plant Details, which shows the address with an Edit button.

**Rulings:**
- Simulated map (user's choice): a drawn, draggable map and a fixed list of Indian areas in `src/lib/places.ts` (`searchAreas`, `nearestArea`, tested). City, state and PIN are filled from the nearest area. Marked `shortcut:` until a maps SDK and place search exist.
- GPS asks the browser's permission, then opens the map centred on the position (user's choice) so the pin can be adjusted.
- Name and type typed on Plant Details are kept while the location screens are open. The address is saved to the setup only on Save Address, and the draft only on Continue (so a resumed draft never skips a half-filled address).
- Plant Details shows one location error, "Add your plant's location", for any missing address part. `plantDetailsErrors` is unchanged.
- Screens: `src/screens/addplant/Location.tsx` (`/add/plant/map`, `/add/plant/address`).

### Skip on Battery and Solar (decision of 2026-12-20)

One **Skip** button in the header replaces "Add Later" and "I Don't Have…". Skip saves the section as `pending`, so the Home banner and the Devices "Add … Details" cards keep reminding. There is no "none" choice in the flow any more.

## Flow v2: two steps, device list (decisions of 2026-12-21)

Replaces the inverter → logger → Wi-Fi → battery → solar sequence.

1. **Plant Details** — unchanged.
2. **Devices** (`/add/devices`) — the last step; the progress bar has 2 steps.
   - Empty state with a large + as the main action. With devices added, the + floats at the bottom centre and Continue shows.
   - The + spreads into a 2×2 glass grid (reference: feralui.dev Tab Bar — glass, pinch, spread, spring): Inverter, Data Logger, Battery, Solar Panels. The + turns into ×, the page dims. Reduced motion: fade only.
   - Inverter and Data Logger: one each, any order, straight to the scanner. A Wi-Fi logger runs Wi-Fi setup, then returns to the list. "I Don't Have an Inverter" is gone. Kinds at their limit show "Added".
   - Battery and Solar Panels: any number of entries; each opens its form. A scan on the form adds a serial (a Luminous one also fills brand/specs). Panel count and kWp stay on the Solar form (Q5 = c).
   - Cards: icon, name, key detail; tap to edit, trash with confirm.
   - Continue needs a data logger and at least one Solar Panels entry. The inverter category no longer hides battery or solar.
3. After setup: plant capacity and panel count are the totals of all solar entries. The Devices page gets the same + menu (replacing the "Add … Details" cards); each entry is its own device ("Battery 1", "Battery 2"), renamable. The Home "Complete Your Plant Details" banner and the `pending` state are removed. The draft keeps every added device; Back still asks to discard.

Implementation: `Plant.batteries` / `Plant.solars` lists; older plants' single `batteryInfo` / `solar` are read as one-entry lists.

### Flow v2: as built (2026-12-21)

- `/add/devices` (DevicesStep) is step 2 of 2. Device screens return to it by `setup.listIdx` (`useDeviceDone`); Continue runs `useCreatePlant`.
- A Wi-Fi data logger counts only once Wi-Fi connects (`sections.logger: 'done'`). Until then its card reads "Wi-Fi Not Set Up. Tap to Finish." and opens `/add/wifi`.
- Battery and Solar forms edit entry `?i=n` or add a new one. "Scan Serial Number" opens a full-screen scanner; capture reads a made-up Luminous serial (no QR decoding yet).
- Devices page: the + menu adds to the selected plant (`useAddDevice`, edit mode). Device routes and custom names use the device id (`battery`, `battery-2`).
- Removed: `sectionsFor`, `applyCategory`, `nextStep`, `toComplete`, `useCompleteSection`, `hideComplete`, the Home "Complete Your Plant Details" banner, Skip, and "I Don't Have an Inverter".
- Every device is optional (decisions of 2026-12-21): Continue needs only valid Plant Details. The list has no title and no hint.
- Side effect: adding a device to an older demo plant (no `sections`) gives it `sections`. Its Devices page then lists only the real entries, and the demo panels drop off.

## Flow v3: as built (2026-12-22)

Replaces the device list of flow v2. Three steps: Plant Details, Scan Inverter (with its logger and battery), Solar (scan a panel, then its details).

| First device | Then |
|---|---|
| Luminous inverter that takes a battery | Data logger → Wi-Fi (not for LTE) → battery → Scan Solar Panel → Solar |
| Luminous on-grid inverter | Data logger → Wi-Fi (not for LTE) → Scan Solar Panel → Solar |
| Another brand's inverter | Inverter Details → Luminous battery (no Skip) → Scan Solar Panel → Solar |
| Helios battery only (the link) | Battery Details → data logger (Skip) → Wi-Fi (not for LTE) → Scan Solar Panel → Solar |

- `/add/devices` scans the inverter and refuses a battery. Its "Having a Helios battery? Scan Here" link opens `/add/battery-scan`, titled Scan Helios Battery while there is no inverter. `/add/inverter` is the inverter scan for an old draft or an existing plant. `nextStep(draft)` decides what comes next, also when a draft is resumed.
- After a Luminous inverter, its data logger is scanned (`/add/datalogger`), then Wi-Fi setup (not for LTE). Skipping it saves `sections.logger: 'none'`; Home, Energy and Devices then offer Scan Data Logger.
- An inverter that takes a battery (all but on-grid) leads to the battery scanner, which has Skip. A Helios battery scanned first is its own journey: its data logger next (it can be skipped), then the panels; an inverter can be added later from Devices.
- Battery first, then an on-grid inverter: a warning offers Keep Both or Go Back. Never ask customers to change a device: it's hardware they have paid for.
- The first scanner has no Skip: a plant needs an inverter or a Helios battery. Another brand's QR code shows a popup, and the serial number sheet has "Add It Manually"; both open `/add/inverter-details` (another brand's battery can be added on the battery scan after a Luminous inverter). Another brand's inverter has `inverterBrand` and `inverterKva`, no data logger and no Wi-Fi step.
- A plant needs at least one Luminous inverter or battery (`hasLuminous`; Luminous panels don't count). A battery counts by its serial, not by the brand picked. If the first device is another brand's, the second scan has no Skip and no manual entry, even after an on-grid inverter; the forms and plant creation check the rule again. The rule isn't announced up front: only the popup and form errors mention Luminous.
- Only a Luminous inverter with a Luminous data logger is accepted: another brand's logger serial is refused, and another brand's inverter has no data logger step.
- Copy: the scan after any inverter takes an "inverter battery" or a "Helios battery".
- A Helios battery is a Luminous Lithium-ion one (`isHelios`). A phone near it reads it over Bluetooth by itself: no connect step or screen. Without a data logger, Home and Energy show only that battery (`BatteryReadings`); away from it, the last reading and its time. The battery page lists its cell voltages. The readings are made up until the Bluetooth name, query and response are supplied.
- Prefilled details can't be edited: brand and type from a Luminous battery serial, specifications from a Luminous panel serial (removing the serial unlocks them), and a scanned serial carried into Inverter Details. The address suggested from the map stays editable: the pin is only approximate.
- Panels start on `/add/solar-scan`, like batteries: a Luminous serial fills in the specifications, another brand's is added manually. Skip is there, not on Solar Panel Details; Continue on the details or Skip on the scan creates the plant. From the + on Devices, batteries and panels still open their form.
- A Helios battery's data logger sends only that battery's readings (confirmed 2026-12-23), so Home and Energy stay battery-only (`hasLiveData` needs a Luminous inverter too) but no longer depend on the phone being near. If it was skipped, Devices offers Scan Data Logger. An inverter added later keeps that data logger (`withoutLogger`).
- A plant with no data logger (`hasLiveData`) shows a message instead of readings on Home, Energy and Devices.
- The device cards and their details page (`DevicesStep`) are gone. More batteries and panels are added from the + on Devices.
- Placeholder: battery support is read from the made-up access codes in `classifySerial` until Luminous supplies the real format.
