# ARCHITECTURE

## 1. Decision: independent engine, not a TVTower port

**Decision: build an independent TypeScript simulation engine. No TVTower code, database content, or
assets are used.**

Reasons (evidence in `LICENSES.md`, `references/licensing/licence-observations.md`):

1. **Licence.** TVTower's source is under a custom restricted zLib/libpng-style licence whose
   commercial-use clause requires permission from the authors. This project ships GPL-3.0 code
   intended for public distribution, and may be distributed commercially. Those terms are
   incompatible; a port would also require marking alterations and redistributing a non-standard
   notice.
2. **Toolchain.** TVTower is BlitzMax + Lua + C. There is no path from that to an offline iOS PWA
   without a native build step, which contradicts the PWA target and the mobile/offline test plan.
3. **Content.** Its German content database is not licence-clean for us; our catalogue is generated
   procedurally with original names (≥1000 titles), which also gives us infinite, seedable content.
4. **Cost.** A rewrite is cheaper than a licence negotiation plus a foreign toolchain, and gives us
   the deterministic, UI-free engine and save format this spec requires.

What we *did* use: the MIT-licensed **Documentation** repository, read for data-modelling concepts
only, paraphrased in `references/tvtower/source-analysis/data-model-concepts.md`. The most valuable
import is architectural, not legal: **a lifecycle event bus with declarative effects** (§5).

## 2. Stack

TypeScript (strict), React 18, Vite, Vitest, Playwright, IndexedDB, service worker (precache +
runtime cache). No Phaser for M2: the slice's UI is lists, grids and sheets, which DOM/CSS handles
better on a phone and keeps the bundle small. Phaser remains an option for the M6 pixel-art building
view if the DOM renderer hits performance limits — the engine is renderer-agnostic by design, so that
choice can be deferred without rework.

## 3. Layering (hard boundary)

```
src/engine/**   pure simulation. No DOM, no React, no timers, no I/O, no Math.random.
src/persist/**  IndexedDB save/load + import/export. Knows the save format only.
src/ui/**       React. Renders engine state, dispatches Commands. No game rules.
src/app/**      wiring: game loop (requestAnimationFrame), speed control, visibility pause,
                undo of the last command, save scheduling, localization context.
```

Rules enforced by review and by a test that greps `src/engine` for forbidden imports
(`react`, `document`, `window`, `localStorage`, `Math.random`, `Date.now`, `setTimeout`).

## 4. Engine core

```
src/engine/
  rng.ts          seeded PRNG (xoshiro128** / mulberry32), stable string hashing, seed helpers
  types.ts        all domain types (Programme, Slot, Contract, Station, GameState, Command, Event)
  clock.ts        day/week/season math, tick accounting
  catalog.ts      deterministic procedural catalogue (>=1000 titles) + genre/segment affinity tables
  names.ts        original German/English word lists (name generation only)
  audience.ts     per-segment audience model + explainable forecast
  schedule.ts     30-minute slot grid, placement validation, required-hours tracking
  licensing.ts    market offers, price model, rival bidding
  ads.ts          contract generation, qualification checks, deadline judgement
  finance.ts      ledger, costs, loans, interest, valuation, bankruptcy
  rivals.ts       deterministic AI policies (aggressor / specialist / builder)
  events.ts       typed event bus + declarative effect handlers (news, fatigue, popularity drift)
  sim.ts          createGame / advance / applyCommand / resolveDay — the only public entry points
  serialize.ts    versioned save encode/decode + migration stubs
  config.ts       all tunable constants in one typed object (no magic numbers in logic)
```

**Public API (the only surface the UI may use):**

```ts
createGame(seed: string, options?: GameOptions): GameState
advance(state: GameState, ticks: number): EngineEvent[]      // mutates state in place
applyCommand(state: GameState, cmd: Command): Result<EngineEvent[]>
forecast(state: GameState, slotId: string): AudienceForecast // explainable breakdown
snapshot(state: GameState): SaveDocument                     // canonical, versioned
```

**Determinism contract.** All randomness flows through a PRNG whose *state is a number stored in
`GameState`* — never a closure. Therefore a save/load round trip continues the same random sequence,
and two runs from the same seed with the same command log are byte-identical in canonical JSON.
`Date.now()`, `Math.random()`, iteration over `Object` key order, `Set`/`Map` insertion order from
untrusted input, and floating-point-order-dependent reductions are all banned in `src/engine`.

**Mutability.** `advance`/`applyCommand` mutate the state they own (fast, allocation-light for
365-day balance runs). The UI treats `snapshot()` output as immutable. Commands are also appended to
`state.commandLog` (bounded) so any session can be replayed headlessly — this is how balance runs and
bug reports reproduce.

## 5. Event bus and effects (imported concept)

Simulation milestones emit typed events (`broadcastStarted`, `broadcastCompleted`,
`firstBroadcast`, `contractFulfilled`, `contractFailed`, `dayResolved`, `licenceExpired`,
`reputationChanged`, `cashChanged`). Later systems subscribe with declarative handlers
(`modifyGenrePopularity`, `modifyAvailability`, `emitNews`, `applyFatigue`) instead of editing the
core tick. M2 ships the bus, the broadcast/contract events and the fatigue + genre-popularity
handlers; news and lobby systems attach later without touching `sim.ts`.

## 6. Persistence

- **Primary:** IndexedDB (`senderhaus` DB, `saves` object store), autosaved on every resolved day
  plus manual saves via the save menu. `src/persist/storage.ts` abstracts a key/value store
  (IndexedDB in the browser, in-memory in tests); `src/persist/saveSlots.ts` maps keys to
  `SaveRecord` slots with the reserved key `auto` for the autosave. One connection stays open for
  the page lifetime — closing it per transaction invalidates cached handles.
- **Portable:** the same `SaveDocument` is exportable/importable as JSON (download/file picker) —
  this is also the format used by test fixtures.
- **Versioning:** `SaveDocument { version, createdAt, seed, state }`. Every schema change bumps
  `version` and adds a migration function; loading an unknown future version fails loudly instead of
  silently corrupting.
- Saves store catalogue *references* (title ids) and counters, not generated titles, so saves stay
  small (target < 200 KB) and the catalogue can be regenerated deterministically.

## 7. Offline PWA

- Vite build → `dist/`; `public/manifest.webmanifest` (name, theme colour, standalone display,
  icons) and a hand-rolled service worker `public/sw.js`, registered from `src/main.tsx` after
  mount.
- Strategy: precache the shell (`index.html`, manifest, icon) plus hashed `./assets/*` discovered
  from the built HTML at install time; navigations are network-first with the cached shell as
  fallback, other same-origin GETs are cache-first with runtime fill. Cache lookups match by both
  the request and the plain URL — `crossorigin` scripts/stylesheets are fetched in cors mode while
  `cache.add` stores no-cors entries, and `Cache.match` compares the request mode.
- iOS specifics: `apple-mobile-web-app-capable`, safe-area insets, no hover-dependent UI, no
  `touchstart`-only handlers (use Pointer Events), audio unlocked by a user gesture if added later.

## 8. UI structure (M2)

React screens, all portrait-first, bottom sheet for detail, bottom bar for primary actions:

| Screen | Content |
| --- | --- |
| `ScheduleScreen` | Day grid (channels × 30-min cells), tap-to-select/place, required-hours meter. |
| `MarketScreen` | Licence offers with price, rights remaining, predicted audience; buy/bid. |
| `AdsScreen` | Available contracts and active ones with fulfilment progress and deadlines. |
| `FinanceScreen` | Cash, costs, loans, valuation. |
| `BuildingScreen` | Compact side view of the station: channels, transmitters, upgrades. |
| `RivalsScreen` | Rival stations, market share, their recent moves. |

State flows one way: UI dispatches `Command`; `app` applies it via `applyCommand` and re-renders from
engine state. No game state lives in React. Localization goes through a `t()` context with
German as the source language and English strings in `src/ui/i18n/en.ts` (M2: German UI + English
numbers/labels scaffolding).

## 9. Testing strategy

| Layer | Tool | What is proved |
| --- | --- | --- |
| Unit | Vitest | RNG determinism, audience forecast math, schedule validation, contract qualification, finance ledger, save round trip. |
| Property/determinism | Vitest | Same seed + same command log ⇒ identical canonical snapshots (multiple seeds). |
| Balance | Vitest (headless policy) | ≥365 in-game days × several seeds; reports to `artifacts/balance/`; thresholds from `GAMEPLAY_MECHANICS.md` §10. |
| Architecture | Vitest | `src/engine` import hygiene (no DOM/React/random). |
| E2E | Playwright + system Chromium, mobile viewport (390×844, touch) | Boot offline, schedule a show, fulfil a contract, reload from IndexedDB, no console errors; screenshots to `artifacts/screenshots/`. |

Test commands: `npm run test`, `npm run test:balance`, `npm run build`, `npm run test:e2e`,
`npm run audit:licenses`, `npm run typecheck`, `npm run lint`.

## 10. Performance budgets

- Initial JS ≤ 200 KB gzipped for the M2 slice.
- 365-day headless simulation of one station + 3 rivals ≤ 5 s per seed on a laptop.
- 60 fps for UI scrolling with the grid rendered; simulation ticks are decoupled from render frames
  (accumulator pattern), so a slow frame cannot desync the simulation.