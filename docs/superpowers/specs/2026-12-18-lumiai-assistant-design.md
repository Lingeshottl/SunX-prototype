# LumiAI assistant (prototype): design

## Context
The navbar's LumiAI tab only shows a "coming soon" toast. The user wants it to open an AI assistant screen built around the new mascot orb (`src/components/LumiMascot.tsx`): an aura gradient rising from the bottom of the screen, a gradient at the top, and the orb in the centre. The screen needs a short onboarding, installing and managing a local model, prompt suggestions, raising a service request from a chat message, and an AI preliminary check (diagnostics). Each chat branch also needs its own entry in the dev page list, so every state can be demoed directly.

The app has no backend (everything runs on demo data). The user picked a **simulated** local model: the install and management screens look real, but the chat replies are scripted from demo data.

## Approaches (decided)
- **Simulated model + scripted chat (chosen):** reliable for demos, no download, and reuses demo data the app already has.
- Real in-browser model (WebGPU, 1–2 GB download): rejected because it loads slowly, breaks on some browsers and can answer off-script.
- Written plan only: rejected because the user wants it in the prototype.

## Design (my calls, open to correction)
**Routes**
- `/ai`: the assistant.
- `/ai/models`: model management.
- `/lumi` stays the orb design page.
- `/ai?flow=diagnostics|service|query` replays a branch's scripted conversation. The page list uses these.

**Entry**
- The BottomNav LumiAI tab navigates to `/ai` instead of showing the toast.
- The assistant opens full screen, without the bottom nav because it needs its own input bar.
- A close (X) button returns to the previous page.
- The tap still plays the mascot's poke.

**Backdrop:** used by every assistant state.
- A yellow/orange radial aura rises from the bottom, using `--energy-solar` and `--energy-home`, and breathes slowly.
- A soft yellow gradient fades down from the top.
- Both follow the light and dark themes, and both are pure CSS.

**1. Onboarding** (first open, when no model is installed yet)
- Three steps around the centred orb:
  - Meet Lumi: your solar assistant.
  - Private by design: runs on your phone, so your data stays with you.
  - What I can do: check your system, answer questions, book service.
- The last step leads straight into the model install.
- Copy is short and written with the ux-copy skill.

**2. Model install**
- Two demo models:
  - Lumi Lite 1.2 GB, recommended
  - Lumi Plus 3.1 GB
- Each shows its size and the phone's free storage.
- Download is simulated: a progress bar over about 6 s that can be paused and cancelled, with a "Download on Wi-Fi only" toggle.
- When it finishes, the assistant opens on the chat home.

**3. Chat home** (no messages yet)
- The orb is large and centred, with the greeting "Hi {firstName}, how can I help?".
- Four suggestion chips sit above the input:
  - Run a health check
  - Why is my generation low today?
  - Raise a service request
  - How much did I save this month?
- The input bar is a text field plus a send button.
- The header holds close (X) and a "Models" action that opens `/ai/models`.

**4. Chat thread**
- On the first message the orb shrinks into the top of the thread; motion uses `layout`/`layoutId`.
- User bubbles sit on the right.
- Lumi replies on the left with a small orb avatar.
- While Lumi "thinks" (about 0.8 s), the orb's eyes glance around and three dots pulse.
- Replies come from `classify(text)`, which matches keywords to one of: `diagnostics`, `service`, `query:generation`, `query:savings`, `query:battery`, or `fallback`.
- The fallback answers politely and offers the suggestion chips again.

**5. Diagnostics** (preliminary check)
- Lumi posts a check card that ticks off each step in turn, about 400 ms apart:
  - Inverter
  - Solar panels
  - Battery (if the plant has one)
  - Data logger link
  - Grid
- Results are read from `demoDevices(plant, state, now)` (`src/lib/devices.ts`) for the current plant (`usePlants`, `src/components/PlantSheet.tsx`). Each step shows pass, warning or fail with one line of detail.
- An issue ends with Lumi's plain-language summary and a "Raise a service request" button that starts flow 6 with the details filled in.
- With no issues, the check ends with "All good".
- The demo state follows the existing `?state=` param (`fault` / `offline` / `section-failed`), so the page list can show a failing check.

**6. Service request from a chat message**
- From free text (for example "my inverter keeps beeping"), Lumi drafts a request card:
  - category inferred as an `IssueCategory`
  - Service Visit or Callback chips
  - plant
  - description pre-filled from the message, editable
- Confirm calls the existing `newRequest(...)` from `src/lib/service.ts` and saves it to `user.requests` through `saveUser`, the same way `src/screens/service/ReportIssue.tsx:53-55` does, including the `SR-xxxxx` reference.
- Lumi then posts a confirmation with the reference and a "View in Service History" link to `/service-history`.

**7. Query**
- Short scripted answers built from demo data:
  - today's generation
  - this month's savings
  - battery backup time, using `backup()` from `src/lib/devices.ts`
- Each answer has a follow-up chip.

**Models page** (`/ai/models`)
- Shows the installed model with its size, version and storage used.
- Actions: switch to the other model (download simulated again), check for updates (a fake "Update available, 120 MB"), delete (confirmed in a `Dialog`), and the Wi-Fi-only toggle.
- Deleting the model sends the next `/ai` visit back to the install step.

**State**
- Add `lumi: { model: 'lite' | 'plus' | null; wifiOnly: boolean }` to the Session in `src/app/session.tsx`. Like the rest of the session it lives in memory only.
- `model === null` means onboarding still has to run.
- The chat thread lives in component state and resets when you leave the screen. Acceptable for a prototype.

**Dev page list** (`src/app/PageJump.tsx`): a new "LumiAI" group.
- Onboarding: `/ai`, with the model cleared
- Install Model
- Chat Home
- Diagnostics: `/ai?flow=diagnostics`
- Diagnostics (Fault): `/ai?flow=diagnostics&state=fault`
- Service Request: `/ai?flow=service`
- Query: `/ai?flow=query`
- Manage Models: `/ai/models`

`jump()` seeds the demo user with plants for paths starting `/ai`, and sets or clears `lumi.model` as each entry needs. LumiAI Orb (`/lumi`) stays in Dev.

**Motion** (emil:animate / emil:choreograph rules)
- Messages enter with `opacity` + `translateY(8px)`, 200 ms, `--ease-out`.
- Diagnostics steps are staggered.
- The aura uses a CSS keyframe breathe.
- Thinking is shown by the eyes only.
- Everything uses transform and opacity only.
- Reduced motion drops movement but keeps the fades (`MotionConfig reducedMotion="user"` already wraps the app).

## Built differently from the plan
- Lumi's replies have no per-message orb avatar. One small orb stays pinned at the top of the thread and glances around while Lumi is thinking. This keeps one animated mascot on screen instead of one per message.
- The page list adds an "Onboarding" entry (`/ai?step=onboarding`) and an "Install Model" entry (`/ai?step=install`). Both start with no model installed.
