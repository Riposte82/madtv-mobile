# Development progress

## Milestone 1: Research and documentation foundation (committed, 949c6f4)
- Research notes collected in `references/` (Mad TV 1991 on MobyGames, TVTower repository), with license analysis in `LICENSES.md`.
- Design documents: `GAME_DESIGN.md`, `GAMEPLAY_MECHANICS.md`, `MASTER_SPEC.md`, `ARCHITECTURE.md`, `SOURCE_REGISTER.md`, `ORIGINAL_GAME_ANALYSIS.md`, `VISUAL_REFERENCE.md`.
- Decision: original game only, no TVTower code port (licence incompatible with the project's original-asset rule). German-first, English-localizable, offline PWA.

## Milestone 2: Toolchain and deterministic simulation engine (committed)
- TypeScript strict (noUncheckedIndexedAccess), React 18, Vite 5, Vitest 2.1.4, Playwright configured. `npm run typecheck` passes.
- Engine modules under `src/engine/` (pure, deterministic, UI-free):
  - `config.ts` — balance constants, 8 audience segments, channel/contract/loan limits.
  - `rng.ts` — seeded u32 RNG (mulberry-style), FNV-1a string hashing.
  - `clock.ts` — 48 ticks/day schedule time.
  - `catalogue.ts` — original programme catalogue with genre, cost, licence scopes.
  - `schedule.ts` — 3×48 schedule grid, DEAD_AIR = -1 sentinel, block placement/clearing/analysis.
  - `audience.ts` — freshness, repetition decay, genre competition, primetime curve, coverage, deterministic segment audience.
  - `licensing.ts` — flat/open licence scopes, per-broadcast fees, market offers, expiry.
  - `ads.ts` — offer generation, signing windows, fulfilment deadlines, qualification checks.
  - `finance.ts` — daily costs, loans (fee, interest, weekly amortisation), valuation, bankruptcy grace.
  - `events.ts` — fatigue, genre drift, news/ledger event pipeline.
  - `rivals.ts` — competitor AI turns (signing, scheduling, licences).
  - `sim.ts` — `createGame`, `advance`, `resolveDay` (fixed order: broadcasts → costs/loans/deadlines → expiry → fatigue → genre drift → offers → rivals → day report → bankruptcy), `applyCommand` with typed error reasons.
  - `serialize.ts` — versioned save documents, stable JSON encoding, Map-aware round-trip.
- 12 test files / 67 unit tests, all passing (see TEST_RESULTS.md). Engine hygiene test enforces the no-`Math.random`/no-DOM/no-time rule in `src/engine/`.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 12 files, 67 tests passed, exit 0

## Milestone 3: Balance harness + normalised market share (implemented, verified)
- `tests/balance/policy.ts` — scripted "competent player" policy (fatigue-aware,
  genre-capped schedule rebuild every 7 days, forecast-driven contract signing
  with 1.35 margin, emergency loans) plus an idle policy; lossless per-day event
  capture via stable `dayResolved` BusEvent references.
- `tests/balance/balance.test.ts` — 5 tests validating GAMEPLAY_MECHANICS.md §10
  (competent survives year 1 on 5 seeds, market actually used, no genre > 40%
  equilibrium share, idle bankrupts well before year end) and writes
  `artifacts/balance/balance-report.json` (gitignored).
- Engine fix found via the harness: `DayReport.marketShare` previously divided
  the day's summed (overlapping) broadcast viewers by `TOTAL_POPULATION` and
  could exceed 1 (observed 5.6). `resolveDay` now accumulates per-station,
  per-daypart viewers and reports the player's average per-daypart share of
  summed station viewership, bounded in [0, 1] per GAMEPLAY_MECHANICS.md.
  Two new unit tests in `tests/sim.test.ts` cover the new semantics.
- §10 evidence: competent survives all 5 seeds (282 fulfilled / 0 failed on
  alpha); idle bankrupts day 175 on both seeds; worst genre share 12.1%.
- Observations recorded in TEST_RESULTS.md for later tuning: all rivals go
  bankrupt ≈ day 175 on every seed (dead-air burn without contract income), so
  equilibrium market share is 1.0 because no rival survives; competent-policy
  cash grows to ≈ 2.5M by day 400 (offer supply is the bottleneck).

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 13 files, 74 tests passed, exit 0
- `npm run test:balance` → 5/5 passed, exit 0

## Milestone 4: Dependency licence audit (implemented, verified)
- `scripts/audit-licenses.mjs` — audits the tracked `package-lock.json`
  (lockfileVersion 3) against GPL-3.0-or-later without needing an installed
  tree: permissive + GPL-3 family pass, dual licences pass only if every
  alternative is allowed, unknown/missing/incompatible fail; root licence is
  verified too.
- First run correctly flagged `caniuse-lite` (CC-BY-4.0, transitive via
  browserslist → vite/babel). Documented dev-only exception in the script
  (applies only while `dev` in the lockfile) and in LICENSES.md.
- Verified: `npm run audit:licenses` → 150 packages, exit 0.

## Milestone 5: React UI vertical slice (implemented, verified)
- `src/app/gameStore.ts` — store around the pure engine: accumulator tick
  loop (1 s/cell at 1×, clamp 250 ms), speeds 0/1/2/4, `dispatch()` wrapping
  `applyCommand` with error toasts, `useSyncExternalStore` integration.
- `src/app/GameProvider.tsx` — React context, rAF loop with visibility pause,
  language state, `useGame()` hook. `src/main.tsx` mounts the app.
- `src/ui/` — six screens (schedule grid editor with airtime meter and
  forecast sheet, licence market with filters, ad contracts, finance with
  loans/ledger/day reports, building with daily-cost breakdown, rivals with
  market share and news feed), dark touch-friendly theme, bottom nav, i18n
  (`de` source + full `en` mirror, runtime switch), `Intl` money/number
  formatting, genre palette. UI renders engine state and dispatches commands
  only; no engine logic in UI code.
- Verified: typecheck exit 0 (one missing import fixed in source), 13 files /
  74 tests exit 0, `npm run build` exit 0 (63 kB gzip JS). Evidence in
  TEST_RESULTS.md 2026-12-09 increment.

## Milestone 6: Engine defect fixes + regression tests (committed, d3c3b89)
- Tests-first workflow: `tests/engine-fixes.test.ts` (6 tests) written and
  confirmed failing (6/6 red) before any fix, then green after the fixes.
- Fixed defects:
  - `finance.ts` — `processLoanPayments` now only debits the owning station;
    loan ids come from a persistent monotonic `GameState.nextLoanId` counter
    (repaid loans leave the list, so list-derived ids could be reused);
    `decodeSave` backfills the counter for older saves.
  - `rivals.ts` — builder rival upgrades call `resizeSchedule` after adding a
    channel, restoring the schedule/channel invariant.
  - `schedule.ts` — `findBlockStart` walks backward comparing the left
    neighbour (`row[i - 1]`), fixing block resolution for blocks starting at
    cell 0 and multi-cell block edges; new `clearProgramme` helper.
  - `sim.ts` — expired flat licences now clear the programme from the holder's
    schedule via `clearProgramme` before emitting `licenceExpired`.
- Verified: typecheck exit 0, `npm run test` 14 files / 80 tests exit 0,
  `npm run test:balance` 5/5 exit 0 (rival day-175 gap unchanged),
  `npm run build` exit 0. Evidence in TEST_RESULTS.md 2026-12-09 increment.

## Milestone 7: Persistence, PWA shell, save menu, e2e tests (implemented, verified)
- `src/persist/` — `storage.ts` key/value abstraction (`createMemoryStore` for
  tests, `createIdbStore` for the browser, one connection open for the page
  lifetime); `saveSlots.ts` maps keys to `SaveRecord` slots in the `saves`
  object store of the `senderhaus` DB, reserved key `auto` for the autosave.
  7 regression tests (`tests/persist.test.ts`) cover round-trip, slot listing,
  overwrite, delete and autosave-key semantics.
- `src/app/gameStore.ts` + `GameProvider.tsx` — autosave after every resolved
  day; load-on-startup from the autosave slot when present.
- `src/ui/SaveMenu.tsx` — save/load/delete menu (manual slots + autosave),
  wired into the app header; export/import of the save document as JSON.
- PWA: `public/manifest.webmanifest` (Senderhaus name/theme/icons) and
  hand-rolled `public/sw.js` (precache shell + hashed assets discovered from
  the built HTML; navigations network-first with cached-shell fallback; other
  GETs cache-first with runtime fill; dual request/URL cache match for the
  cors/no-cors mode mismatch), registered from `src/main.tsx`.
- i18n fixes: weekday list is Monday-first matching the engine weekday index;
  `formatDate`/`formatDateShort` off-by-one month bugs fixed; English date
  template "Weekday, Month Day, Year" vs German "Wochentag, Tag. Monat Jahr".
  6 regression tests (`tests/i18n.test.ts`).
- Playwright e2e (`e2e/app.spec.ts`, `playwright.config.ts`): 4 tests — boot
  offline-capable app shell, schedule interaction, save/load round trip via
  IndexedDB, offline reload from the service worker cache. Config overrides
  the iPhone descriptor's default WebKit with `defaultBrowserType: 'chromium'`.

## Rival economy tuning: rival viability target (implemented, verified)
- `src/engine/rivals.ts` — rival AI rework: forecast-based contract signing
  (`SIGN_MARGIN` 1.05 over the offer's minimum segment viewers, niche fallback
  +0.10, pool buffer so the player always keeps a signable offer, max 3 active
  contracts); builders now sign too; licence buys capped (1/turn, 6 owned,
  per-style cash floors); fatigue-weighted fills plus full schedule rotation
  every 12 days; working-capital loans (trigger 40k, target 120k).
- `src/engine/ads.ts` — contract penalty is now half the contract's total value
  (lumpSum no longer double-scaled by requiredBroadcasts); offer difficulty
  band lowered to `ref × (0.22 + 0.22·rand)` so minimal-fill rival schedules
  can clear the signing margin.
- `src/engine/config.ts` — `CONTRACT_VISIBLE_SLOTS` 3 → 4 (pool-thin days
  blocked rival signing on ~35% of days at 3 slots).
- Balance harness: per-rival tracker in `tests/balance/policy.ts`, new target
  test "rivals stay viable through year 1 on every competent seed", per-rival
  fields in `artifacts/balance/balance-report.json`.
- Result: all 15 rivals survive day 400 on all 5 seeds with positive cash and
  real contract income (aggressors fulfil 7–26 contracts; none ever dips below
  the ~40k loan floor). Remaining gap: rivals are still loan-dependent —
  fixed costs (~117–125k/400 days) exceed contract income (0–85k); tracked as
  a follow-up in TODO.md. Evidence in TEST_RESULTS.md 2026-12-09 rival-economy
  increment.

## Rival economy deepening: fixed-cost rebalance + loan independence (implemented, verified)
- Diagnosis: the "~117–125k fixed costs" figure from the previous increment was a
  ledger-truncation artifact. True per-rival fixed costs were ~429–431k/400 days,
  84% of it transmitter cost (900/day/station ≈ 360k/run). Every rival cycled at
  the 40k loan trigger because contract income (0–85k) could never cover that.
- `src/engine/config.ts` — `TRANSMITTER_COST_PER_DAY` 900 → 300. Rival idle burn
  ~1460/day → ~860/day; fixed costs per rival ~429k → ~190k over the 400-day run.
- `src/engine/rivals.ts` — removed the inverted `SIGN_FALLBACK_MARGIN_BONUS` (the
  fallback margin was 0.10 *higher* than the primary margin, dead code for
  niche-only schedules); schedule rotation no longer wipes contract-needed blocks:
  new `contractProtectedIds()` forecasts each block against active contracts and
  rotation clears only unprotected cells via `clearRange`.
- `tests/balance/policy.ts` — per-rival `loanDays` tracking (days with an
  outstanding loan balance), recorded in the balance report artifact.
- `tests/balance/balance.test.ts` — new encoded target "rivals stay alive without
  leaning on debt": ≥60% of rivals debt-free for the whole run and no rival above
  50% of run days in debt; stale idle-burn comment corrected (~1460 → ~860/day).
- Measured result (competent policy, 5 seeds × 3 rivals): fixed costs ~190k;
  12/15 rivals never carry a loan (worst borrower 87/400 days, one 117.6k draw);
  all 15 rivals finish with positive cash. Remaining gap: specialists/builders
  stay operationally cash-negative (opNet −115k to −208k) and survive on
  starting-cash drawdown — optional follow-up in TODO.md.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 16 files, 95 tests passed (balance suite now 7), ≈ 20.6 s, exit 0
- `npm run build` → exit 0
- `npm run test:e2e -- --workers=1` → 4/4 passed, exit 0

## Broadcasting expansion: transmitter reach upgrades (implemented, verified)
- First expansion lever from MASTER_SPEC §14 / GAME_DESIGN "now vs. later": stations can
  upgrade their transmitter mast instead of (only) buying channels.
- `src/engine/types.ts` — `Station.towerLevel` (start 1), `Command` variant
  `upgradeTransmission`, `CommandError` reason `towerLimitReached`.
- `src/engine/config.ts` — `TRANSMITTER_UPGRADE_BASE_COST` 120 000,
  `TRANSMITTER_UPGRADE_COST_FACTOR` 1.8, `COVERAGE_PER_TOWER_LEVEL` 0.22,
  `TRANSMITTER_COST_PER_LEVEL` 120/day, `MAX_TOWER_LEVEL` 4. Upgrade cost
  `120 000 × 1.8^(level−1)` rounded (120 000 / 216 000 / 388 800).
- `src/engine/finance.ts` — `transmissionUpgradeCostFor()`; `dailyCostsFor`
  transmitter now carries the per-level operating premium. Coverage flows into
  reach, rival competition and valuation (coverage × 250k), so upgrades also
  raise loan capacity.
- `src/engine/sim.ts` — `applyCommand` handles `upgradeTransmission`
  (`towerLimitReached` / `insufficientFunds`), deducts cash, logs a
  `Sendemast-Ausbau` ledger entry.
- `src/engine/serialize.ts` — SAVE_VERSION stays 1; `decodeSave` backfills
  `towerLevel ?? 1` per station (same precedent as the `nextLoanId` backfill).
- `src/engine/rivals.ts` — builder AI restructured: buys channels until
  `MAX_CHANNELS`, then keeps expanding via tower upgrades when cash ≥
  towerCost × BUILDER_RESERVE (2.0); deterministic, no RNG.
- `src/ui/screens/BuildingScreen.tsx` — new "Sendemast" card (level, coverage,
  upgrade button with price and effect hint, max-level message); i18n keys
  added to `de.ts` and `en.ts` incl. `error.towerLimitReached`.
- New `tests/transmission.test.ts` — 10 tests: cost formula, command effects +
  ledger, limit/funds errors, per-level operating cost, save round-trip +
  backfill, builder channel-first priority, tower purchase at max channels,
  tower cap for rivals.
- Balance impact verified: builder rivals spend more on expansion but all 7 §10
  targets still pass on every seed (incl. "rivals stay alive without leaning
  on debt").

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 17 files, 105 tests passed, ≈ 19.9 s, exit 0
- `npm run test:balance` → 7/7 passed, exit 0
- `npm run build` → exit 0 (209 kB JS, 66.4 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, exit 0

## Rival-economy follow-up: airtime lever measured and rejected (reverted to baseline, verified)
- Follows the TODO item on operationally cash-negative specialists/builders (opNet −115k to
  −208k): measure before tuning. The "more rival airtime" candidate was tested in three
  configurations with a throwaway ledger diagnostic plus balance runs (5 seeds × 400 days)
  and rejected in all of them; no source change remains.
- Baseline diagnostics: aggressor opNet +67k…+462k; specialists avg +13.4k; builders avg
  +1.9k; fixed costs ≈190k/400d per rival (staff ≈69k, transmitter ≈120k, dead air ≈0.6k);
  contract penalties 45k–120k are the main bleed; 12/15 rivals debt-free.
- fill-20 (new `RIVAL_FILL_TARGET_CELLS`, fill gated by target instead of required cells):
  balance failed twice (with `MAX_ACTIVE_CONTRACTS` 5 and 3) — "only 5/15 rivals stayed
  debt-free: expected 0.3333333333333333 to be greater than or equal to 0.6"; player
  fulfilment collapsed to 36–45, loans on 10/15 rivals, aggressor failures rose to 17–25.
- fill-16 + cap-3: balance passed 7/7 (exit 0) but debt-free sat exactly at the threshold
  (9/15) and specialist/builder opNet did not improve (avgs −1.4k / −1.3k vs baseline
  +13.4k / +1.9k) while player fulfilment fell to 67–81. Rejected.
- Rejected mechanisms: (1) fatigue — denser schedules rebroadcast each title faster
  (`FATIGUE_PER_BROADCAST` 8 vs `FATIGUE_DECAY_PER_DAY` 3), collapsing contract forecasts;
  (2) staff cost — `STAFF_COST_PER_CELL` 12 adds +72/day per rival at 20 cells (+28.8k/400d),
  pushing cash under the 40k loan trigger; (3) `competitionFor` audience dilution and
  offer-pool drain, which cut player contract fulfilment.
- Reverted `src/engine/config.ts` and `src/engine/rivals.ts` to the verified baseline
  (4069d02; working tree byte-identical) and re-verified `npm run test:balance` → 7/7
  passed, exit 0: 12/15 rivals debt-free, player final cash 1.11M–1.27M, fulfilment rate
  1.00. `AD_BASE_CPM` / staff cost remain global levers for a future package.

## Dynamic world events (MASTER_SPEC §16, implemented, verified)
- New `src/engine/worldEvents.ts` — 8 weighted starter event defs (genreBoom/genreBust genre
  popularity ±12/−10; adBoom/adSlump/recession as 10/10/20-day `adFactor` modifiers 1.3/0.8/0.75,
  recession gated to day 60+; techGlitch +25 fatigue on 3 aired titles; starScandal −15 programme
  popularity; awardNight +2 station reputation). Pacing: first roll day 5, gap 8–16 days, max 2
  active; weighted picks and minDay/condition gates use the seeded RNG only.
- `src/engine/sim.ts` — `rollWorldEvents` in `resolveDay` (between genre drift and offer refresh);
  `createGame` starts with `activeEvents: []`, `nextWorldEventDay: 5`.
- `src/engine/ads.ts` — `generateOffer` scales amount (and the derived penalty) by `adFactorFor(state)`,
  the product of active ad factors; rng draw order unchanged, so same-seed offers differ only by the
  market factor.
- `src/engine/events.ts` — new effects: `applyFatigue` optional delta override,
  `adjustProgrammePopularity` and `adjustReputation` (clamped 0–100); `worldEvent` bus event and
  news items keyed by def id.
- `src/engine/serialize.ts` — `activeEvents`/`nextWorldEventDay` persisted; `decodeSave` backfills
  for pre-event saves (SAVE_VERSION stays 1).
- UI: ads screen "Aktuelle Marktlage" card lists active market conditions with days left;
  rivals/news feed translates genre params via `genreLabel`; de/en i18n keys for all 8 events.
- New `tests/world-events.test.ts` — 13 tests (pacing, cap, expiry, determinism incl. 120-day
  snapshot equality, offer-scaling math, clamps, fatigue override, integration, save backfill).
- Balance verified without tuning: all 7 §10 targets pass on all 5 seeds with events active.
  System documented in GAMEPLAY_MECHANICS.md §11.

## Original programme production (MASTER_SPEC §11, vertical slice — implemented, verified)
- New `src/engine/production.ts` — `startProduction` (up-front payment, "Eigenproduktion" ledger
  entry, one concurrent job per station, `productionInProgress` / `insufficientFunds` guards) and
  `completeProductions` (inclusive `endsDay` completion).
- `src/engine/config.ts` — `PRODUCTION_TIERS`: low 60k/6d, mid 150k/12d, high 320k/20d with
  quality/popularity means and sigmas.
- `src/engine/catalog.ts` — exported `produceProgramme`: German title, country DE, gaussian
  quality (clamped 5–98) and popularity (clamped 0–100) from the seeded RNG, permanent in-house
  flat/open licence with `heldBy` and null expiry; rng is drawn only at completion, so seeds
  without production keep identical streams.
- `src/engine/sim.ts` — `completeProductions` in `resolveDay` (between genre drift and world
  events); `startProduction` command.
- `src/engine/events.ts` — `productionCompleted` effects: `productionResult` news (title,
  quality) and +3 reputation at quality ≥ 80 (`PRODUCTION_HIT_QUALITY`).
- `src/engine/serialize.ts` — `productions`/`nextProductionId` persisted; `decodeSave` backfills
  for pre-production saves (SAVE_VERSION stays 1).
- UI: building-screen production card (genre picker + three tier buttons with cost and duration;
  active job shows remaining days); 9 new de/en i18n keys including the
  `error.productionInProgress` toast.
- New `tests/production.test.ts` — 8 tests (cash/ledger/job registration, validation, inclusive
  end-day timing, permanent in-house licence incl. rival exclusion and 1-year survival, save
  round trip + legacy backfill, hit news/reputation, determinism, no-op completion). The first
  run caught two test-file bugs (raw-document legacy mutation; high-tier cost vs 250k start
  cash) fixed in the test file only — no engine changes.
- The balance policy never issues `startProduction`, so all 7 §10 balance targets pass
  unchanged. System documented in GAMEPLAY_MECHANICS.md §12.

## Rival original production (MASTER_SPEC §11/§12 — implemented, verified)
- `src/engine/rivals.ts` — new `rivalProduces` policy step in `runRivalTurn`, placed after
  `rivalSignsContracts`/`rivalBuilds` (keeps builder expansion priority) and before
  `rivalTakesLoan`. Deterministic, no RNG spent at start: completion draws via the shared
  `completeProductions` as before.
- Policy: starts only on the 21-day cycle (`PRODUCTION_CYCLE_DAYS`, `state.day % 21 === 0`);
  one job per station; never while owning `MAX_LICENSES_OWNED` (6) flat titles (produced flat
  titles count toward the cap, bounding permanent asset growth).
- Tier choice: highest tier passing both style gates — cash ≥ cost × reserve factor and
  cash − cost ≥ working floor (aggressor 1.2×/70k, specialist 1.5×/60k, builder 2.0×/50k) — so
  production never pushes a rival into loan territory. Genre: specialist niche for specialists,
  otherwise the highest-popularity genre (deterministic first-wins; `serie` on a fresh game).
- Produced titles are the same permanent in-house flat/open assets as the player's (MASTER_SPEC
  §12: rivals play by the same rules); they become automatic broadcast candidates for their
  station and carry an "Eigenproduktion" ledger entry.
- New `tests/rival-production.test.ts` — 8 tests (cycle-day production with tier/cash/ledger
  checks, specialist niche genre, trend genre, off-cycle skip, working-floor skip without loan,
  single-job invariant, ownership cap, completion into permanent in-house title with player
  exclusion). Existing rival tests unaffected (day-1 turns never hit the cycle gate).
- Balance verified without tuning: all 7 §10 targets pass unmodified (rivals solvent, debt-free
  and positive final cash) — the reserve/floor gates keep production out of loan territory.
  Documented in GAMEPLAY_MECHANICS.md §8/§12.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 20 files, 134 tests passed, ≈ 20.0 s, exit 0
- `npm run test:balance` → 7/7 passed, ≈ 20.0 s, exit 0
- `npm run build` → exit 0 (64 modules, 218.09 kB JS, 69.11 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 23.4 s, exit 0

## News system depth (implemented, verified)
- Typed news topics: `NewsItem.topic` (`contracts`/`market`/`rivals`/`finance`/`production`/`world`),
  with `topicForKey()` in `src/engine/news.ts` as the single mapping source (unknown keys → `world`).
  All engine news emission paths stamp the topic via `applyEffect` emitNews / `announce()`.
- Enriched news params instead of raw IDs: `licenceExpired` gains the programme title,
  `stationBankrupt` the station name, `contractFulfilled/Failed` the advertiser,
  `productionCompleted` the title and quality; `starScandal` carries its title param.
- Contract deadline warnings: `warnContractDeadlines` in `src/engine/sim.ts` (after the deadline
  judgement in `resolveDay`) announces `contractDeadline` exactly once per unfinished player
  contract at `deadlineDay − day === CONTRACT_DEADLINE_WARN_DAYS` (3), with advertiser, remaining
  broadcasts and deadline day; rival and fulfilled contracts stay silent.
- Rival headlines gate: rival turns announce only newsworthy actions — channel buys, loans,
  licence buys ≥ 80k (by title) and contract signings ≥ 100k (with advertiser and value).
- Persistence: `topic` persists; `decodeSave` backfills missing topics via `topicForKey()` and
  defaults a missing news feed to `[]` (SAVE_VERSION stays 1).
- UI: rivals-screen news feed shows coloured topic badges (NEWS_FEED_SIZE 24) plus de/en topic
  labels and news strings; `.news-topic` pill styles in `styles.css`.
- New `tests/news-depth.test.ts` — 14 tests: full key→topic mapping incl. unknown-key fallback,
  emit enrichment (licence expiry, bankruptcy), `announce()` semantics (dated news, no bus event),
  deadline warning exactly-once + player-only scoping, rival headline gates (loan/channel/licence/
  contract, incl. quiet sub-threshold cases), and save backfill / missing-feed default.

## Verified commands (this increment)
- `npm run typecheck` → exit 0 (first run failed once: `Partial<Contract>` spread widening in the
  new test helpers under noUncheckedIndexedAccess; fixed with Object.assign, test file only)
- `npm run build` → exit 0 (65 modules, 220.92 kB JS, 69.88 kB gzip)
- `npm run test` → 21 files, 148 tests passed, ≈ 19.8 s, exit 0 (incl. 7/7 balance in-suite)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.1 s, exit 0

## Dynamic world-event expansion (implemented, verified)
- Eight new world-event defs in `src/engine/worldEvents.ts` (16 total), each moving real
  simulation variables — no notification-only events (MASTER_SPEC §16):
  - `regulationFine` (from day 20): every alive station pays 1 500 €; `taxRebate` (from day 30):
    every alive station receives 1 000 €.
  - `techBreakthrough`: +0.25 coverage on every alive station; `stormDamage`: −0.2 coverage on
    one randomly picked alive station.
  - `unexpectedHit` (needs an aired programme): +20 popularity and +6 genre popularity;
    `starDeparture` (needs an aired programme): −18 popularity and −2 reputation for the
    station holding its flat licence (`heldBy`).
  - `productionBlunder` (only while a production runs): producing station pays 1 200 €.
  - `sportsCraze`: +10 popularity for the sports genre.
- `src/engine/types.ts` — two new `Effect` kinds: `adjustCash` and `adjustCoverage`.
  `src/engine/events.ts` — `applyEffect` handles both: cash is deliberately unclamped (a fine can
  push a station into the red; the day's bankruptcy check decides), coverage is clamped to a
  0.25–10 band (`COVERAGE_MIN`/`COVERAGE_MAX`, a survival floor below `stormDamage`).
- Coverage deltas are scaled to the small-multiplier reality (start 1, ~2 when fully expanded),
  so ±0.2/0.25 is a 17–25% reach swing in `audience.ts`.
- `src/engine/news.ts` — topic mapping for all eight new keys (`finance`/`production`/`world`).
- UI: eight new `news.*` strings in `src/ui/i18n/de.ts` and `en.ts` with {amount}/{station}/
  {title}/{genre} placeholders. The instant defs carry no market modifier, so they do not
  appear on the ads screen "Marktlage" card by design.
- New `tests/world-events-expansion.test.ts` — 13 tests: cash effects incl. minDay gating and
  red-cash push, coverage effects incl. single-station pick and the 0.25 floor, popularity
  effects incl. condition gating and `heldBy` reputation, production-blunder gating, same-seed
  determinism of the storm pick, and `topicForKey` coverage for all new keys.
- Existing `tests/world-events.test.ts` needed no changes (news keys derived from
  `WORLD_EVENT_DEFS`); all 13 still pass. Balance harness passed all 7 §10 targets unmodified
  (no expectation weakening). System documented in GAMEPLAY_MECHANICS.md §11.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run build` → exit 0 (65 modules, 224.37 kB JS, 70.76 kB gzip)
- `npm run test` → 22 files, 161 tests passed, ≈ 18.0 s, exit 0 (incl. 7/7 balance in-suite,
  balance run 17158 ms)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.2 s, exit 0

## Production depth (implemented, verified)
- MASTER_SPEC §11 depth for in-house productions (`src/engine/production.ts`), player-side only:
  - **Marketing pushes:** 25 000 € (`MARKETING_PUSH_COST`) boosts one own in-house title by
    +8 popularity (`MARKETING_PUSH_POPULARITY_DELTA`); `marketingPush` bus event → `production`-topic
    news; `notInHouse` and `insufficientFunds` guards.
  - **Sequels:** `startSequel` for 100 000 € (`SEQUEL_COST`), requires an own in-house hit
    (quality ≥ 80, `notHit` guard), runs as the mid tier, inherits genre, records `parentId`.
    Completion quality mean = parent quality + 6 (`SEQUEL_QUALITY_BONUS`), popularity floor =
    parent popularity; numbered chain titles continue instead of stacking (`Kette 2` → `Kette 3`;
    fixed a sequelTitle bug that produced `Kette 2 2`).
  - **Flop consequences:** quality ≤ 25 (`PRODUCTION_FLOP_QUALITY`) costs the station 2 reputation
    and emits a `productionFlop` news item; hit threshold stays at 80 with +3 reputation.
- Types/config: `Programme.inHouse?`, `ActiveProduction.parentId?`, `marketingPush` event,
  `startSequel`/`marketingPush` commands, `notInHouse`/`notHit` errors. In-house detection is
  `heldBy === station.id && inHouse === true` (set only by `produceProgramme`).
- Save: `decodeSave` backfills `parentId: null` for pre-sequel productions (SAVE_VERSION stays 1).
- UI: building screen "Eigene Eigenproduktionen" card — per-title genre/quality/popularity plus
  Marketing and Sequel buttons with disabled-state hints; new de/en strings incl. static
  `error.notInHouse`/`error.notHit` (command toasts render without params).
- New `tests/production-depth.test.ts` — 11 tests: marketing push (incl. command-level guards),
  sequel guard matrix + completion + chain continuation, flop 25/26 boundary, parentId round-trip
  with legacy backfill, same-seed determinism. Balance harness passed all 7 §10 targets unmodified.
- Documented in GAMEPLAY_MECHANICS.md §12.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 23 files, 172 tests passed, ≈ 20.0 s, exit 0 (incl. 7/7 balance in-suite,
  balance run 18867 ms; production-depth 11/11)
- `npm run build` → exit 0 (65 modules, 229.07 kB JS, 71.83 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.1 s, exit 0

## Historical progression (MASTER_SPEC §15 — implemented, verified)
- New `src/engine/history.ts` — era timeline from 1991 with five eras
  (analog1990 → digital2000 → streaming2010 → fragmented2020 → speculative2030),
  each with genre deltas, a coverage bump and an ad-market factor (1.0/1.05/0.95/
  0.9/0.95). `eraForYear()`, `eraAdFactorFor()`, deterministic `genreJitter()`
  (hash of seed+year+genre index via Math.imul, NOT the state RNG stream) and
  `advanceHistory()`.
- `src/engine/sim.ts` — `advanceHistory(state)` in `resolveDay` between genre
  drift and production completion; `createGame` initialises `lastHistoryYear`
  and `currentEraId`.
- Yearly shift: every new year applies a ±3 (`YEARLY_JITTER`) genre-popularity
  jitter and emits a `yearTrends` news item (top/bottom genre + delta). Exactly
  once per year via `lastHistoryYear`; a save that jumped years applies only the
  latest year plus the current era milestone (catch-up guard, no replay).
- Era milestones: era genre deltas + coverage bump for every alive station and a
  de/en era news item; `generateOffer` in `src/engine/ads.ts` multiplies the
  market factor by `eraAdFactorFor(state)` (derived, not persisted — no save
  migration for the factor).
- Types/save: `GameState.lastHistoryYear` + `currentEraId` (required fields,
  only `createGame` builds full GameState literals); `decodeSave` backfills both
  (SAVE_VERSION stays 1, same precedent as `nextLoanId`/`towerLevel`).
- News/i18n: `yearTrends` → `market` topic, four era keys → `world` in
  `topicForKey`; five new `news.*` strings in de.ts/en.ts.
- New `tests/history.test.ts` — 12 tests: era boundaries, ad factor per era,
  new-game init, jitter band + determinism (25 seeds × 1992–2035 × all genres),
  annual shift once (RNG state untouched), same-seed determinism, catch-up
  guard, 2000-era milestone (coverage +0.1, scifi delta = era +6 + exact
  expected jitter), no era news in the analog era, 1991→1992 advance
  integration, save backfill, new-key topic mapping. First run had 3 test-side
  day-arithmetic bugs fixed in the test file only — no engine changes.
- Balance verified without tuning: all 7 §10 targets pass unmodified (only the
  ±3 yearly jitter at day 366 falls inside the 400-day window; era milestones
  start day 3286). Documented in GAMEPLAY_MECHANICS.md §14.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 24 files, 184 tests passed, ≈ 20.5 s, exit 0 (incl. 7/7 balance
  in-suite, balance run 18841 ms; history 12/12)
- `npm run test:balance` → 7/7 passed, ≈ 18.8 s, exit 0
- `npm run build` → exit 0 (66 modules, 232.16 kB JS, 72.93 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.2 s, exit 0

## Rival-side production depth (MASTER_SPEC §11 — implemented, verified)
- `src/engine/rivals.ts` — two new policy steps in `runRivalTurn` after `rivalProduces` and
  before `rivalTakesLoan`, reusing the player-facing depth APIs (`startSequel`,
  `marketingPush`) so ledger entries, news and effects are identical to the player's:
  - **Sequels:** 30-day cycle (`SEQUEL_CYCLE_DAYS`); skipped while the rival has any running
    job or already owns `MAX_LICENSES_OWNED` (6) flat titles (sequel results are permanent
    in-house flats, so the ownership cap bounds title growth); requires cash ≥ 100k × the
    style reserve factor and cash − 100k ≥ the working floor; targets the highest-quality
    in-house hit (quality ≥ 80) that no in-flight production already references
    (`parentId` double-booking check).
  - **Marketing pushes:** 14-day cycle (`MARKETING_CYCLE_DAYS`); same reserve/floor gates
    against 25k €; targets the highest-prestige in-house title.
- Both steps are deterministic (no RNG) and gated so depth spending never feeds the loan
  spiral — the reserve/floor pattern from `rivalProduces` reused unchanged.
- New `tests/rival-production-depth.test.ts` — 11 tests: sequel cycle/best-hit selection/
  off-cycle/no-hit/busy-guard/reserve-floor/ownership-cap; marketing push cost/popularity/
  ledger/news, best-prestige targeting, off-cycle + quiet behavior, floor skip without loan.
  Test helpers keep the assertions isolated (market offers cleared, contract market disabled).
- Balance verified without tuning: all 7 §10 targets pass unmodified, including "rivals stay
  viable through year 1" and "rivals stay alive without leaning on debt". Documented in
  GAMEPLAY_MECHANICS.md §12.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 25 files, 195 tests passed, ≈ 20.7 s, exit 0 (incl. 7/7 balance in-suite;
  rival-production-depth 11/11)
- `npm run test:balance` → 7/7 passed, ≈ 17.5 s, exit 0
- `npm run build` → exit 0
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.2 s, exit 0

## Building-screen visual overhaul — pixel-art tower view (implemented, verified)
- New `src/ui/tower/` UI module (first DOM-based pixel-art package; no Phaser):
  - **`towerModel.ts`** — pure, unit-tested model: `buildTowerModel(station)` derives
    lobby (level 0) + three channel floors (levels 1–3, owned or locked) + studio
    (level 4) + non-walkable mast; positions stay stable regardless of purchased
    channels. `planJourney(fromLevel, toLevel, reducedMotion)` returns walkIn → ride →
    walkOut `JourneyStep[]` (450 ms walks, 220 ms/floor rides, 260 ms minimum);
    reduced motion → empty plan for an instant jump. `onAirProgramme` resolves the
    current block via `blockAt`.
  - **`TowerView.tsx`** — inline SVG cross-section with `shape-rendering: crispEdges`:
    building shell, central lift shaft, room doors, blinking beacon, per-floor channel
    screens coloured by programme, walking character animated through the journey with
    `window.setTimeout` chains in a ref (cleared on unmount/re-selection). UI-side
    timers only; engine hygiene test green.
  - **`TowerHUD.tsx`** — retro CRT HUD: scanline TV preview of the current on-air
    programme (off-air fallback), cash, viewers (latest day report, no-data fallback),
    clock from `cellLabel` + `formatDateShort`.
- `BuildingScreen.tsx` rewritten around the tower view; all existing actions preserved
  (buy channel, transmission upgrade, production, marketing, sequel, daily costs).
  Engine, simulation and save format untouched.
- 14 new `tower.*` i18n keys (de source + en mirror); tower CSS section in styles.css
  (SVG max-width 340 px, ≥ 44 px touch targets, `prefers-reduced-motion` disables
  beacon/transition animation).
- Tests: `tests/tower-model.test.ts` (11 unit tests) and `e2e/building.spec.ts`
  (4 tests: render/selection/character levels, keyboard access, 44 px targets, 320 px
  overflow). Private comparison screenshots go to gitignored `artifacts/visual/`.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 26 files, 206 tests passed, exit 0 (incl. 11/11 tower-model;
  7/7 balance in-suite)
- `npm run build` → exit 0 (69 modules, 242.90 kB JS, 76.20 kB gzip)
- `npm run test:e2e -- --workers=1` → 8/8 passed (4 existing + 4 building specs),
  ≈ 29.5 s, exit 0

## Visual overhaul v2 — illustrated tower scene + retro HUD (implemented, verified, NOT visually accepted)
Simon rejected the v1 tower (commit 826e061) as a flat dark placeholder. This
package replaces the look with a colourful illustrated pixel-art cutaway:
- **`TowerView.tsx`** rewritten as an illustrated scene: daylight sky (sun,
  clouds), city skyline silhouettes, brick facade with pillars, sidewalk/road
  ground, per-floor coloured interiors (cream lobby with reception desk/monitor/
  plant/carpet; blue channel floors with three CRT monitors + on-air lamp; tan
  locked floors with crates + "to let" sign; purple studio with cyclorama, light
  beam, camera, ON AIR sign), brass lift doors, wooden room doors, red/white
  striped mast with blinking beacon, gold lift car, detailed 18 px employee
  sprite with idle bob animation (CSS, disabled under reduced motion).
  Dead-code double `setChar` in the reduced-motion path removed. Model,
  journey timings, data attributes and e2e hooks unchanged.
- **`TowerHUD.tsx`** markup unchanged (all `data-testid` hooks intact); restyled
  via CSS to a compact retro dashboard: dark warm bevelled panels, smaller CRT
  bezel, amber LCD stat rows, uppercase muted labels; SVG max-width 420 px.
- `e2e/building.spec.ts` gained a fifth test capturing a 1280×800 desktop
  full-page screenshot; mobile captures unchanged. All comparison shots in
  gitignored `artifacts/visual/` (never committed).
- **Visual acceptance not granted:** vision is unavailable in this environment
  (the model cannot process image input), so the scene could not be compared
  against the private 1991 DOS reference screenshots or the fresh captures.
  Simon must review `artifacts/visual/building-{initial,studio-selected,desktop,320px}.png`.

## Verified commands (v2 increment)
- `npm run typecheck` → exit 0
- `npm run test` → 26 files, 206 tests passed, exit 0 (engine hygiene green —
  all animation stays UI-side)
- `npm run build` → exit 0 (69 modules, 246.12 kB JS, 77.09 kB gzip)
- `npm run test:e2e -- --workers=1` → 9/9 passed (4 app + 5 building specs),
  ≈ 28.2 s, exit 0

## Schedule screen visual overhaul (2026-12-11, implemented, verified, NOT visually accepted)
Retro TV-guide board restyle of the schedule screen — CSS/UI only; simulation,
engine commands and the save format untouched.
- `ScheduleScreen.tsx`: daypart band row built from `DAYPARTS` (leading gap for
  the unmapped early cells), gold own-production marker via `data-owned`
  (`programme.heldBy === player.id`), `placing` class on the grid track while a
  placement is armed, `sched-block` test ids; one typecheck fix
  (`DAYPARTS[0]!` under `noUncheckedIndexedAccess`).
- `styles.css`: schedule board/meter/sheet restyled to the tower-v2 warm retro
  palette — bevelled panels, hatched dead-air cells, bevelled genre blocks with
  inset highlight/shadow, gold ring on own blocks, amber now-line, highlighted
  tap targets in placing mode, daypart chips.
- `e2e/schedule.spec.ts` (new, 4 tests): board/daypart/meter rendering with
  German labels, deterministic free-licence placement flow incl. sheet
  open/close, 1280×800 desktop capture, 320×700 no-page-overflow check.
  Captures in gitignored `artifacts/visual/` (schedule-{mobile,sheet,desktop,320px}.png).
- Verified: typecheck 0, 26 files / 206 unit tests exit 0, build 0
  (69 modules, 246.61 kB JS, 77.22 kB gzip), e2e 13/13 (4 app + 5 building +
  4 schedule specs), ≈ 31.9 s, exit 0.
- **NOT visually accepted** — vision is unavailable here; comparison against
  the private DOS reference screenshots and the fresh captures is pending
  Simon's manual review.

## Retro restyle of the remaining screens and app shell (2026-12-12, implemented, verified, NOT visually accepted)
CSS-only conversion of the last cool-palette UI to the warm retro palette of
the tower v2 panel and schedule board — market, ads, finance, rivals and the
global chrome. No markup, engine or save-format changes.
- `styles.css`: `:root` palette swap (`--bg #14100c`, `--panel #241d15`,
  `--panel-2 #2c241a`, `--text #e9e1d1`, `--muted #a08c62`, `--accent #ffd35e`,
  `--line #3a2f22`); 2px brass `#4a4034` trim on header/nav; LCD-style clock
  and cash readouts (`#14100c` ground, `#3a2f22` border, gold text); bevelled
  cards, item rows and overlay cards (tower-v2 bevel, 6px radius); brass button
  borders and gold-bevelled primary buttons; warm toast/overlay touches. Speed,
  language, filter-chip, badge, save-menu and news components inherit the new
  palette via the variables; semantic accents (topic colours, CRT glass) kept.
- `e2e/retro-screens.spec.ts` (new, 6 tests): computed-style palette checks on
  the shell (nav/clock/cash backgrounds, brass border, gold active nav), market
  row treatment, ads + finance screens, rivals station cards/badges, 320×700
  no-page-overflow across all restyled screens, 1280×800 desktop capture.
  Captures in gitignored `artifacts/visual/retro-*.png`.
- Verified: typecheck 0, 26 files / 206 unit tests exit 0 (18.42 s), build 0
  (69 modules, 246.61 kB JS, 77.22 kB gzip, 11.55 kB CSS), e2e run 1 18/19
  (strict-mode locator bug in the new spec, fixed to `getByRole('heading', …)`),
  e2e run 2 19/19 passed (4 app + 5 building + 6 retro + 4 schedule specs),
  38.0 s, exit 0.
- **NOT visually accepted** — vision is unavailable here; the captures must be
  reviewed by Simon together with the tower v2 and schedule captures.

## 2026-12-12 increment: tower employee animation enrichment
- `src/ui/tower/TowerView.tsx`: shared palette-parameterised `EmployeeSprite`
  (crisp rects: hair/face/blinking eye/shirt/arm/two leg groups); the walking
  employee uses it and gains a `tower-char-walking` class during the
  `walkIn`/`walkOut` phases; new receptionist NPC colleague in the lobby
  (`data-testid="tower-npc"`, behind the reception desk, 370 ms idle offset so
  her bob/blink desynchronise from the player employee).
- `src/ui/styles.css`: hard-stop CSS walk cycle (`emp-step-l`/`emp-step-r`/
  `emp-arm-swing`, 0.44 s ≈ one stride per 450 ms walk segment) scoped to
  `.tower-char-walking`; idle eye blink (`emp-blink`, 3.4 s) on
  `.tower-emp-eye`; `prefers-reduced-motion` disables all of the new
  animations. No new timers — the existing phase state machine drives the
  class; `towerModel.ts`, engine, simulation and save format untouched, all
  e2e hooks preserved.
- `e2e/tower-animation.spec.ts` (new, 2 tests): lobby NPC + idle-blink style
  + capture; walk-cycle activation/animation-name/return-to-idle + capture
  (`artifacts/visual/tower-npc-lobby.png`, `tower-walk-cycle.png`).
- Verified: typecheck 0, 26 files / 206 unit tests exit 0 (19.15 s), build 0
  (69 modules, 247.43 kB JS, 77.57 kB gzip, 12.28 kB CSS), e2e 21/21 passed
  (4 app + 5 building + 6 retro + 4 schedule + 2 tower-animation), 41.6 s,
  exit 0.
- **NOT visually accepted** — vision is unavailable here; the captures must be
  reviewed by Simon together with the tower v2, schedule and retro captures.

## 2026-12-12 increment: pixel-font pass (display/HUD text)
- `src/ui/fonts/PressStart2P-Regular.ttf` (new) + `@font-face` and
  `--font-pixel` in `styles.css`: Press Start 2P (SIL OFL 1.1, from the
  google/fonts repo) bundled by Vite as a hashed asset; the service worker's
  cache-first runtime fill caches it after the first online load (the offline
  e2e stays green). Full licence text in
  `public/assets/fonts/OFL-PressStart2P.txt` per the LICENSES.md policy.
- Applied to display/HUD text only — `.app-name` (11 px, ellipsis-guarded),
  `.header-clock` (12 px), `.header-cash` (9 px), `.section-title` (10 px),
  `.hud-crt-label` (7 px), `.hud-stat` (9 px; the value span now wraps instead
  of `nowrap` so long strings like "noch keine Daten" fit the narrow HUD
  column at 320 px). Body copy, buttons, lists and grids stay on the system
  stack for legibility. Engine, simulation, save format and UI logic
  untouched.
- `e2e/pixel-font.spec.ts` (new, 2 tests): `document.fonts.check` proves the
  font loads; computed-style assertions (pixel font on display text, system
  stack on `body`); building-HUD pixel font + 320 px no-overflow check;
  captures `artifacts/visual/pixel-font-mobile.png` and
  `pixel-font-hud-320.png`.
- `LICENSES.md`: font entry now documents the actual bundle (name, copyright,
  OFL-1.1, provenance URL, bundling/caching).
- Verified: typecheck 0, 26 files / 206 unit tests exit 0 (19.32 s), build 0
  (69 modules, 247.43 kB JS, 77.57 kB gzip, 12.68 kB CSS + 118.20 kB font
  asset), e2e 23/23 passed (4 app + 5 building + 6 retro + 4 schedule +
  2 tower-animation + 2 pixel-font), 43.6 s, exit 0.
- **NOT visually accepted** — vision is unavailable here; the captures must be
  reviewed by Simon together with the tower v2, schedule, retro and animation
  captures.

## 2026-12-13 increment: era display + classic mode (MASTER_SPEC §15 follow-up)
- **Engine** (`src/engine/`):
  - `types.ts` — `GameState.classic: boolean` (required field): classic games
    permanently stay in the 1990s analog era.
  - `history.ts` — new `eraForState(state)` helper (classic → `eraForYear(START_YEAR)`,
    otherwise the calendar era); `eraAdFactorFor` now routes through it, so classic
    games keep the analog 1.0 ad factor even past 2000; `advanceHistory` early-returns
    in classic mode after updating `lastHistoryYear` (monotonic marker, no genre
    jitter, no era milestones, no news, RNG stream untouched). The calendar keeps
    advancing — only market history freezes.
  - `sim.ts` — `createGame(seedText, classic = false)`.
  - `serialize.ts` — `decodeSave` backfills `classic ?? false` for legacy saves
    (SAVE_VERSION stays 1). Default-path determinism unchanged: balance suite
    passes 7/7 unmodified.
- **UI**:
  - `gameStore.ts` — `newGame(seedText, classic = false)` pass-through.
  - `App.tsx` — era badge in the header title column (`data-testid="era-badge"`,
    below the date; classic games show "Klassik · 90er"); game-over restart
    preserves `state.classic` so classic games stay classic.
  - `SaveMenu.tsx` — classic-mode checkbox (`data-testid="classic-toggle"`) above
    the menu hint; new games honour it.
  - `i18n/de.ts` + `en.ts` — `menu.classic` plus six `era.*` labels (five eras +
    classic). `styles.css` — `.header-era` pill and `.classic-toggle` row.
- **Tests**: `tests/era-classic.test.ts` (7 unit tests: default/opt-in init,
  era pinning at any year, analog ad factor past 2000, `advanceHistory` no-op incl.
  untouched RNG + idempotence, catch-up jump safety, regular-game contrast, save
  round-trip + legacy backfill) and `e2e/era-classic.spec.ts` (3 tests: era badge
  with the German label, classic mode via menu toggle → "Klassik · 90er" badge +
  Jan 1 1991 reset, 320 px no-overflow). Captures in gitignored
  `artifacts/visual/era-*.png`.
- One tooling incident: an earlier edit corrupted `src/ui/i18n/de.ts` (a literal
  `<arg_value>` artifact replaced three era keys); caught by the first typecheck
  run, repaired in source, and the full suite re-run clean. No other file carried
  the artifact (repo-wide grep).

## Verified commands (this increment)
- `npm run typecheck` → exit 0 (first run failed on the de.ts corruption above)
- `npm run test` → 27 files, 213 tests passed (incl. 7/7 balance in-suite,
  7/7 new era-classic tests), 19.35 s, exit 0
- `npm run build` → exit 0 (69 modules, 248.48 kB JS, 77.93 kB gzip, 13.04 kB CSS
  + 118.20 kB font asset)
- `npm run test:e2e -- --workers=1` → 26/26 passed (23 existing + 3 era-classic),
  45.7 s, exit 0

## 2026-12-12 increment: supplied artwork integration + door-crossing room entry
Mandatory visual package per QWEN.md: the five user-supplied generated webp
scenes are implemented **directly** (not redrawn), and room entry follows
Simon's corrected behaviour — selecting a floor sends the character via
walk → lift → walk-to-door → door crossing, and the illustrated room opens
**only after** the crossing completes.

- `src/ui/tower/roomArt.ts` (new): tower artwork layout (facade/lift/door
  percentage bands over `TOWER_ART` 1448×922), `roomArtForFloor` mapping
  (lobby/studio → player-office, channel-0 → schedule, channel-1 → archive,
  owned channel-2+ → boss-office, locked/mast → null) and `ROOM_GIMMICKS`
  (each room ≥ 2 interactive gimmicks: mug + plant, calendar + clock,
  drawer + stamp, safe + trophy). All overlay coordinates are **provisional**
  (vision unavailable).
- `src/ui/tower/RoomView.tsx` (new): illustrated room interior with the
  supplied webp background (`ROOM_ART` 1448×907), `data-room` attribute,
  gimmick toggle buttons (`aria-pressed`, `is-on` fx class) and a `room-exit`
  button.
- `src/ui/tower/towerModel.ts`: `planRoomEntry` planning walkIn → ride →
  walkToDoor → crossDoor (null for non-walkable floors, instant jump under
  `prefers-reduced-motion`); journey durations per floor count.
- `src/ui/tower/TowerView.tsx`: `.tower-art` container with `img.tower-art-bg`
  (tower.webp) plus absolutely positioned HTML hitboxes instead of the inline
  SVG cross-section; character sprite carries `data-phase`/`data-level`/
  `data-atdoor`; `.tower-char-crossing` during the door crossing.
- `src/ui/screens/BuildingScreen.tsx`: travel state machine — the room opens
  in `handleArrive` only after `crossDoor` and only when the floor has an
  interior; the tower section is `hidden` while inside a room; exiting puts
  the character back at the doorway (idle, atdoor); re-tapping the floor at
  the door only crosses again; locked floors deliver to the lift with no room.
- i18n `de.ts`/`en.ts` room strings; `tests/tower-model.test.ts`,
  `tests/i18n.test.ts` updated; `tests/room-art.test.ts` (new, 14 tests).
- e2e: `e2e/room-entry.spec.ts` (new, 7 tests — exact phase ordering via a
  MutationObserver on `data-phase`, exit-at-door, door re-tap, locked-floor
  delivery, reduced motion, studio office + mast stays outside, gimmick
  toggle); `e2e/building.spec.ts` and `e2e/tower-animation.spec.ts` updated
  for the artwork backdrop and post-journey room opening.
- `src/ui/styles.css`: `min-height: 44px` on `.tower-hitbox` — the artwork
  floor bands are only ~36 px tall on a phone (the 44 px touch minimum e2e
  test caught 35.8 px); plus room/gimmick styles.
- Two mid-run e2e failures fixed in source/test (not by loosening checks):
  the tap-target size above, and a Playwright stability hang on the second
  gimmick pointer click (running shake animation) → the test activates via
  keyboard Enter, which matches a real second tap.
- Verified: typecheck 0; 28 files / 232 unit tests; build 0; e2e 33/33
  (see TEST_RESULTS.md).
- **NOT visually accepted** — vision is unavailable here; the overlay
  hitbox/door coordinates remain provisional and the captures in gitignored
  `artifacts/visual/` (room-schedule-entered.png, tower-artwork.png, …)
  await Simon's manual review. Generated art is for local development only;
  no public asset publication before rights/name review.

## 2026-12-12 increment: schedule advertising visualization
QWEN.md visual-list item "chronological coloured programme/advertising
schedule": the schedule screen now shows which ad contracts each scheduled
block fulfils, so contract obligations are visible while planning.

- `src/engine/scheduleAds.ts` (new): pure UI-preview helper —
  `scheduleAdBlockKey(channel, startCell)` and `scheduleAdPlan(state,
  stationId)` mapping every scheduled block to the ad contracts currently
  qualifying for it (open contracts only: broadcasts remaining and deadline
  not passed) and each contract back to its covered blocks. Built only from
  existing engine APIs (`activeContractsFor`, `contractQualifies`,
  `forecast`, `blocksInSchedule`); deterministic, no state mutation, passes
  the engine-hygiene scan.
- `src/ui/screens/ScheduleScreen.tsx`: ad-plan card above the board
  (`sched-ad-plan` testid) — one row per signed contract (`sched-ad-row`)
  with advertiser, covered/required counts, deadline day and a progress
  bar; a gold `.ad-dot` badge with the qualifying-contract count and a
  `data-ads` attribute on each schedule cell; the block sheet lists the
  matching advertisers under "Erfüllt Werbevertrag".
- i18n `de.ts`/`en.ts`: `schedule.ads.title`, `schedule.ads.covered`,
  `schedule.ads.qualifies` (de/en parity tests green); `src/ui/styles.css`:
  `.ad-dot` badge style.
- `tests/schedule-ads.test.ts` (new, 6 tests): empty plan without contracts,
  zero-threshold contract covering all placed blocks, huge threshold →
  empty, completed/expired/foreign contracts excluded, multiple contracts
  counted per block, determinism with a state JSON snapshot.
- `e2e/schedule.spec.ts`: 2 new tests — the `data-ads` badge attribute on
  placed blocks (structural, threshold-independent) and the day-4 flow:
  wait for the first contract offers at 4× speed, sign one, and verify the
  advertiser, deadline and 0-progress on the schedule ad-plan card; capture
  `artifacts/visual/schedule-ads.png`.
- No GameState/save changes (SAVE_VERSION stays 1); simulation untouched.
- Verified: typecheck 0; 29 files / 238 unit tests; build 0; e2e 35/35
  (see TEST_RESULTS.md).
- **NOT visually accepted** — vision is unavailable here; the capture in
  gitignored `artifacts/visual/` (schedule-ads.png) awaits Simon's manual
  review.

## 2026-12-12 increment: mobile usability pass (MASTER_SPEC §19, browser-verifiable subset)
- Touch-target audit e2e (`e2e/mobile-usability.spec.ts`, 3 new tests):
  a reusable `auditTouchTargets` helper checks every rendered button/select
  on all six screens plus the save-menu overlay for the 44×44 px minimum and
  for horizontal clipping. Documented allowlist: `.cell`/`.block` (dense
  48-slot schedule board of 26×32 px cells inside a horizontally scrolling
  container — enlarging them would destroy the time-axis layout) and
  `.room-hotspot` (decorative gag props, never required for progression).
  The clipping check exempts controls inside horizontally scrollable
  ancestors (filter-chip rows), since those are reachable by scrolling.
- CSS fixes in `src/ui/styles.css` raising sub-44px controls to the 44 px
  minimum: speed and lang header buttons, `.btn`/`.btn.small`, placing-banner
  buttons, filter chips, slot-action buttons, save-menu actions; header rows
  gained `flex-wrap` so the taller controls wrap instead of clipping on narrow
  screens; `touch-action: manipulation` on all buttons; `overscroll-behavior`
  containment on `.app-main` and the schedule `.grid-wrap`; classic-mode
  checkbox enlarged to 24 px.
- Landscape support: new `@media (orientation: landscape) and (max-height:
  500px)` compact header/banner/sheet offsets in `src/ui/styles.css` and
  `public/manifest.webmanifest` `orientation: "portrait"` → `"any"`; covered
  by a new e2e test at 844×390 (header + nav visible, no overflow, no clipped
  controls on any screen).
- Multi-viewport coverage: 320×568 test verifies every screen is free of page
  overflow and clipped/undersized controls (the app shell's
  `overflow: hidden` hides clipping from scrollWidth checks, so the audit's
  per-control clipping check is the real guard).
- Haptics skipped: not verifiable in Chromium e2e — documented limitation.
- Verified: typecheck 0; build 0; 29 files / 238 unit tests; e2e 38/38 (see
  TEST_RESULTS.md). No GameState/save changes (SAVE_VERSION stays 1);
  simulation untouched.
- Captures in gitignored `artifacts/visual/` (mobile-touch-audit-390.png,
  mobile-usability-320.png, mobile-landscape-844x390.png) are **unreviewed**;
  real iPhone device testing remains pending hardware evidence.

## 2026-12-13 increment: statistics screen (MASTER_SPEC §21)
- New `src/engine/stats.ts` (pure, no mutation/RNG/timers): `reportSeries` maps
  `state.reports` into per-metric arrays (viewers, market share, ad revenue,
  costs, profit, cash); `stationSnapshots` copies current per-station values
  with the player flag; `productionRecord` counts the player's in-house titles
  as hits/flops using the exported `PRODUCTION_HIT_QUALITY`/`PRODUCTION_FLOP_QUALITY`
  thresholds and finds the best title (engine-hygiene scan clean).
- New `src/ui/screens/StatsScreen.tsx`: dependency-free inline-SVG line charts
  (viewers, market share, revenue/costs/result with a dashed zero line, cash)
  with 30/90/all-day range chips (`aria-pressed`), day labels and legends;
  dot markers up to 45 points, line from two points on; empty states before
  the first resolved day and before any production; summary card (valuation,
  coverage, reported days); production record card; current station-comparison
  list reusing the rivals card styling (stations have no per-day viewership
  history, so the comparison is honestly labelled "aktuell").
- `src/ui/App.tsx`: seventh nav entry `stats`; `src/ui/i18n/de.ts`/`en.ts`:
  `nav.stats` + 21 `stats.*` keys each (parity test green).
- `src/ui/styles.css`: `.chart-card`/`.chart-svg`/`.chart-days`/`.chart-legend`/
  `.legend-dot` in the retro palette; nav fix for the seventh button — at
  320 px the 7-button row clipped the last button (`min-width: auto` blocked
  flex shrinking under `.app { overflow: hidden }`), caught by the existing
  320 px audit e2e; `.app-nav` now scrolls horizontally and `.nav-btn` carries
  `min-width: 44px` (the audit's scrollable-ancestor exemption applies).
- `tests/stats.test.ts` (new, 7 tests): series mapping, snapshot coverage and
  value copy, hit/flop/best counting, exclusion of market/rival/unheld titles,
  purity + determinism via state JSON snapshots.
- `e2e/stats.spec.ts` (new, 3 tests): day-1 empty state, charts + range-chip
  toggle after the first resolved day at 4× speed, 320 px fit with a capture;
  `e2e/mobile-usability.spec.ts` NAV_BUTTONS extended to seven screens.
- No GameState/save changes (SAVE_VERSION stays 1); simulation untouched.
- Verified: typecheck 0; build 0; 30 files / 245 unit tests; e2e 41/41 (see
  TEST_RESULTS.md).
- **NOT visually accepted** — vision is unavailable here; the capture in
  gitignored `artifacts/visual/` (stats-320.png) awaits Simon's manual review.

## 2026-12-13 increment: world-event expansion batch 2 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 1 (16 → 24
  of §16's 100+), reusing only the existing seven effect kinds and the seeded
  RNG helpers (engine-hygiene scan clean):
  - `writersStrike` (day 25+, needs running productions): each distinct
    producing station pays −1800 € once.
  - `piracyWave` (needs aired titles): −10 popularity on the highest-popularity
    show.
  - `electionUncertainty` (day 40+): 6-day `adFactor` × 0.9 modifier.
  - `rerunMarathon` (needs aired titles): −12 fatigue (relief) on up to 3
    random aired titles — safe because every fatigue consumer clamps at 0.
  - `tasteShift`: +6/−6 popularity on two shuffled genres.
  - `publicBacklash`: −2 reputation on the highest-reputation alive station.
  - `satelliteDishCraze`: +0.06 coverage for every alive station (0.25–10
    clamp).
  - `summerSlump` (needs aired titles): −4 popularity on every aired show.
- `src/engine/news.ts` — topic mapping for the 8 new keys (writersStrike →
  finance, electionUncertainty/tasteShift → market, the rest → world).
- `src/ui/i18n/de.ts`/`en.ts` — 8 humorous-1990s `news.*` strings each
  (parity test green).
- `src/ui/screens/RivalsScreen.tsx` — news genre-param translation generalized
  from the single `genre` key to `genre`/`genreUp`/`genreDown` so tasteShift
  renders translated genre labels.
- New `tests/world-events-expansion-2.test.ts` — 12 tests: exact delta
  assertions, condition gating before/after setup, minDay checks, params shape,
  same-seed determinism for tasteShift/rerunMarathon and topic mappings.
- No engine API or save changes (active events persist defId/params/modifier
  inline; SAVE_VERSION stays 1).

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 31 files, 257 tests passed, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 259.77 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## 2026-12-13 increment: satellite coverage expansion (MASTER_SPEC §14)
- Third expansion lever next to channels and the transmitter mast: a one-time
  satellite uplink for a big national reach jump plus a permanent operating cost.
- `src/engine/types.ts` — `Station.satellite` (start false), `Command` variant
  `buySatellite`, `CommandError` reason `alreadyHasSatellite`.
- `src/engine/config.ts` — `SATELLITE_COST` 500 000, `SATELLITE_COVERAGE` 0.75,
  `SATELLITE_DAILY_COST` 350. No era gating (available in classic mode too).
  Per-coverage economics: satellite ≈ 667k/0.1 vs channels 1M/0.18 vs mast
  ≈ 1.1M cumulative — priciest one-shot outlay, best reach-per-cash.
- `src/engine/sim.ts` — `applyCommand` handles `buySatellite`
  (`alreadyHasSatellite` / `insufficientFunds`), deducts cash, adds coverage
  without clamp (flows into reach, rival competition and valuation → loan
  capacity), logs a `Satelliten-Ausrüstung` ledger entry.
- `src/engine/finance.ts` — `dailyCostsFor` folds the uplink premium into the
  transmitter line (bills under the existing `Senderbetrieb` label; no
  DailyCosts shape change).
- `src/engine/serialize.ts` — SAVE_VERSION stays 1; `decodeSave` backfills
  `satellite ?? false` next to the `towerLevel` backfill.
- `src/engine/news.ts` — `rivalSatellite` key mapped to the `rivals` topic.
- `src/engine/rivals.ts` — builder AI: after channels and mast are maxed, buys
  the uplink once cash ≥ SATELLITE_COST × BUILDER_RESERVE (2.0 → 1M), announced
  as `rivalSatellite`; strict gate keeps rivals out of loan territory.
- `src/ui/screens/BuildingScreen.tsx` — satellite row in the mast card
  (status, buy button with price and reach/cost effect hint, running hint).
  i18n `de.ts`/`en.ts`: 6 `building.satellite*` keys, `news.rivalSatellite`,
  `error.alreadyHasSatellite` (parity test green).
- New `tests/satellite.test.ts` — 9 tests: purchase effects (coverage, cash,
  ledger, command log), duplicate/funds guards, daily-cost premium, save
  round-trip + backfill, builder purchase at maxed channels/mast, reserve-gate
  hold and never-twice. First run caught one test-fixture bug (start cash
  250k can't afford 500k — the test now funds the player explicitly); no
  engine changes. `tests/room-art.test.ts` / `tests/tower-model.test.ts`
  Station fixtures gained `satellite: false`.
- Balance verified without tuning: all 7 §10 targets pass unmodified — rival
  satellite purchases don't break rival viability, debt-free ≥ 60% or the
  positive-final-cash target.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 32 files, 266 tests passed (balance suite 7/7), ≈ 21.7 s, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 261.87 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## 2026-12-13 increment: world-event expansion batch 3 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 2 (24 → 32
  of §16's 100+), reusing only the existing effect kinds and seeded RNG helpers
  (no engine API or save changes; SAVE_VERSION stays 1):
  - `syndicationDeal` (needs a held licence in the catalogue): the holder of
    the most popular licensed show sells it abroad for `SYNDICATION_FEE`
    3 000 € (`adjustCash` on the holding station).
  - `broadcastJinx` (needs aired titles): the show with the highest
    `broadcastCount` gains +15 fatigue (`BROADCAST_JINX_FATIGUE`) —
    over-airing catches up with the audience.
  - `viewerPollWin` (needs aired titles): a random aired show gains
    +12 popularity (`VIEWER_POLL_POPULARITY`); when the show has a holder that
    station also gains +1 reputation (`VIEWER_POLL_REPUTATION`).
  - `familyHour`: +6 popularity (`FAMILY_HOUR_DELTA`) on both kids and cartoon
    genres — family programming takes its prime slot.
  - `regionalHero`: the lowest-reputation alive station gains
    +3 reputation (`REGIONAL_HERO_REPUTATION`) — overnight underdog favourite.
  - `uplinkLicenseFee` (day 40+, needs a satellite owner): every alive
    satellite-owning station pays `UPLINK_FEE` 1 200 € (`adjustCash`) — the
    uplink's running cost bites, cable-only and insolvent stations are exempt.
  - `sweepsSpecial` (needs aired titles): a random aired show gains
    +15 popularity (`SWEEPS_POPULARITY`) and +18 fatigue (`SWEEPS_FATIGUE`) —
    ratings gold at the price of burnout.
  - `adWarmUp` (day 30+): 6-day modifier `adFactor` × 1.15
    (`AD_WARMUP_FACTOR` / `AD_WARMUP_DAYS`) — a seasonal advertising warm-up.
- `src/engine/news.ts` — topic mapping for the 8 new keys (syndicationDeal /
  uplinkLicenseFee → finance, familyHour / adWarmUp → market, the rest → world).
- `src/ui/i18n/de.ts`/`en.ts` — 8 `news.*` strings each with the 1990s tone and
  correct German/English quote styles (parity test green).
- New `tests/world-events-expansion-3.test.ts` — 12 tests: syndication
  condition + highest-popularity holder payout, uplink fee minDay/condition/
  alive-satellite-owners-only (dead stations excluded), jinx targeting the
  max-broadcastCount show, poll-win delta + reputation branch (holder vs
  unheld) + same-seed determinism, familyHour both genres, adWarmUp
  modifier/duration/minDay, regionalHero lowest-rep alive station, sweepsSpecial
  both effects on the same show + determinism, topic mapping for all 8 new keys.
- Balance verified without tuning: all 7 §10 targets pass unmodified — the new
  event weights are conservative enough not to disturb the economy.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 33 files, 278 tests passed (balance suite 7/7), ≈ 21.9 s, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 265.69 kB, gzip 82.42 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## Station takeover (MASTER_SPEC §14, implemented, verified)
- The last open §14 expansion lever: the player can buy out a rival station.
- `src/engine/config.ts` — `TAKEOVER_PREMIUM_FACTOR` 1.25, `MAX_PLAYER_STATIONS` 2
  (main station + one acquired station).
- `src/engine/finance.ts` — `takeoverPriceFor()` = round(valuation × premium), on
  top of the existing valuation formula (cash + reputation·2500 + channels·60k +
  coverage·250k).
- `src/engine/types.ts` — `Command` variant `acquireStation`; `placeProgramme` /
  `clearSlot` gain an optional `stationId`; `CommandError` reasons
  `stationNotForSale` and `stationNotOwned`.
- `src/engine/sim.ts` — `acquireStation` validates target alive/owned-cap/funds,
  deducts the price from the main wallet, flips the target to `isPlayer` with
  `style = null` (so `runRivalTurn` skips it automatically), logs a
  `Senderübernahme {name}` ledger entry and announces `stationTakeover` news.
  `resolveDay` sums daypart viewers across ALL owned stations for market share;
  `warnContractDeadlines` covers every owned station; place/clear commands
  resolve an optional `stationId` target with `stationNotOwned` guards.
  Acquired stations keep their own cash, schedule, contracts and licences; their
  daily costs run from their own wallet via the existing per-station pipeline.
- `src/engine/news.ts` — `stationTakeover` → rivals topic.
- UI: rivals screen shows a takeover row per alive rival (price, acquire button
  disabled at the cap or on insufficient funds); schedule screen gains a station
  tab bar (filter-chip pattern) when more than one station is owned, with all
  grid/forecast/ad-plan/heldBy logic and place/clear dispatches targeting the
  selected station. de/en i18n keys added for both (parity test green).
- Accepted scope limit: ad offers stay bound to the main station
  (`ads.ts` finds the first `isPlayer` station).
- New `tests/station-takeover.test.ts` — 16 tests: price formula and cap
  constant, purchase flow (cash, ownership, style, ledger, news, command log),
  acquired-asset preservation, dead/own/unknown/cap/insufficient-funds errors,
  place+clear via `stationId` incl. bankrupt-acquired rejection and
  `stationNotOwned` on rival stations, rival-AI exclusion, viewer aggregation
  across owned stations (same-seed single vs doubled comparison), per-station
  cost drawdown, save round-trip. SAVE_VERSION stays 1; no serialize changes.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 34 files, 294 tests passed (balance suite 7/7), ≈ 23 s, exit 0
  (two earlier red runs were test-file bugs — a market-share assertion that
  saturated at 1.0 and a missing `stationId` in a fill helper — fixed in the
  test file only)
- `npm run test:balance` → 7/7 passed, ≈ 19.8 s, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 268.00 kB, gzip 83.10 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## 2026-12-14 increment: world-event expansion batch 4 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 3 (32 → 40
  of §16's 100+), reusing only the existing effect kinds and seeded RNG helpers
  (no engine API or save changes; SAVE_VERSION stays 1):
  - `sponsorBoycott` (day 35+): 8-day modifier `adFactor` × 0.85
    (`SPONSOR_BOYCOTT_FACTOR` / `SPONSOR_BOYCOTT_DAYS`) — advertisers hold back.
  - `culturalGrant` (day 45+): every alive station with reputation ≥ 55 receives
    `CULTURAL_GRANT_AMOUNT` 2 500 € (`adjustCash`) — prestige pays off.
  - `uplinkGlitch` (day 40+, needs a satellite owner): one random alive
    satellite station loses `UPLINK_GLITCH_COVERAGE` 0.1 coverage
    (`adjustCoverage`).
  - `retroRevival`: the currently least popular genre gains
    `RETRO_REVIVAL_DELTA` +6 popularity (`modifyGenrePopularity`) — counter-cyclical
    trend swing.
  - `mastMaintenanceFee` (day 55+): every alive station with towerLevel ≥ 2 pays
    `MAST_MAINTENANCE_FEE` 1 200 € (`adjustCash`) — the mast needs special care.
  - `talentAuction` (day 50+, needs a rich station): the wealthiest alive station
    pays `TALENT_AUCTION_COST` 1 800 € (`adjustCash`) for top talent.
  - `criticDiscovery` (needs aired titles): the least popular aired show gains
    `CRITIC_DISCOVERY_POPULARITY` +8 popularity (`adjustProgrammePopularity`).
  - `feudOfWeek` (needs ≥ 2 alive stations): the reputation leader loses 1 point
    (`FEUD_LEADER_DELTA`) while the challenger gains 1 (`FEUD_UNDERDOG_DELTA`)
    (`adjustReputation` on both).
- `src/engine/news.ts` — topic mapping for the 8 new keys (sponsorBoycott /
  retroRevival → market, culturalGrant / mastMaintenanceFee / talentAuction →
  finance, uplinkGlitch / criticDiscovery → world, feudOfWeek → rivals).
- `src/ui/i18n/de.ts`/`en.ts` — 8 `news.*` strings each with the 1990s tone and
  correct German/English quote styles (parity test green).
- New `tests/world-events-expansion-4.test.ts` — 10 tests: sponsorBoycott
  modifier/duration/minDay, retroRevival lowest-genre targeting, culturalGrant
  reputation gate + alive-only payout, mastMaintenanceFee minDay/level gate +
  dead-station exemption, talentAuction cash floor (both branches — start cash
  250 k is above the 100 k floor, so the false branch is set up explicitly) +
  wealthiest-alive-only, uplinkGlitch satellite-only selection + same-seed
  determinism, criticDiscovery least-popular targeting, feudOfWeek leader/
  underdog deltas + ≥ 2-alive condition, topic mapping for all 8 new keys.
  One first-run failure was a test-fixture bug (only two of three rival stations
  killed left the ≥ 2 condition true); fixed in the test file only.
- Balance verified without tuning: all 7 §10 targets pass unmodified — the new
  event weights (5–6) and conservative fees stay far below the daily cost base.

## Verified commands (this increment)
- `npm run typecheck` → exit 0 (after adding the required `durationDays: 0` to
  the seven instant defs — first run flagged it, engine types unchanged)
- `npm run test` → 35 files, 304 tests passed (balance suite 7/7), ≈ 23 s, exit 0
- `npm run test:balance` → 7/7 passed, ≈ 21 s, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 271.89 kB, gzip 84.09 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## 2026-12-14 increment: world-event expansion batch 5 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 4 (40 → 48
  of §16's 100+), reusing only existing effect kinds and seeded RNG helpers
  (no engine API or save changes; SAVE_VERSION stays 1):
  - `mastSabotage` (day 45+, needs a station with towerLevel ≥ 2): one random
    masted alive station loses `MAST_SABOTAGE_COVERAGE` 0.15 coverage
    (`adjustCoverage`) — sabotage rewards keeping masts maintained elsewhere.
  - `cableExpansion` (day 50+, needs a non-satellite station): every alive
    non-satellite station gains `CABLE_EXPANSION_COVERAGE` +0.05 coverage —
    the analog catch-up lever for stations that never went satellite.
  - `formatRefresh`: the most exhausted aired title (`fatigue` max) gets
    `applyFatigue` `−FORMAT_REFRESH_RELIEF` 15 — re-cutting relieves fatigue
    (same negative-delta pattern as rerunMarathon).
  - `hitMerchandise` (day 50+, needs an aired title with `heldBy` set): the
    holder of the most popular licensed aired title receives
    `HIT_MERCH_ROYALTY` 1 500 € (`adjustCash`).
  - `emergencyRepairs` (day 60+, needs an alive station below 0.75 coverage —
    never true at start since START_COVERAGE is 1.0): every damaged alive
    station pays `EMERGENCY_REPAIRS_COST` 1 400 €.
  - `marketConfusion` (day 45+): 5-day modifier `adFactor` × 0.9
    (`MARKET_CONFUSION_FACTOR` / `MARKET_CONFUSION_DAYS`).
  - `sympathyVotes` (day 55+): every alive single-mast station gains
    `SYMPATHY_REPUTATION` +1 reputation — viewers rally behind small stations.
  - `comedyWave`: genre `comedy` gains `COMEDY_WAVE_DELTA` +7 popularity
    (fixed-genre craze, distinct from the random `genreBoom` and weakest-genre
    `retroRevival`).
- `src/engine/news.ts` — 8 new topic mappings (mastSabotage/cableExpansion →
  world, formatRefresh → production, hitMerchandise/emergencyRepairs →
  finance, marketConfusion/comedyWave → market, sympathyVotes → rivals).
- `src/ui/i18n/de.ts` / `en.ts` — 8 new `news.*` strings each, parameter
  format matching the emitted params (`{station}`, `{count}`, `{amount}`,
  `{title}`, `{genre}`, `{delta}`); de/en parity holds.
- New `tests/world-events-expansion-5.test.ts` — 11 tests: mastSabotage
  level gate + alive-only selection + same-seed determinism, cableExpansion
  non-satellite-only payout + all-satellite false branch, emergencyRepairs
  coverage gate (both branches, dead-station exemption, coverage-1.0 start),
  formatRefresh most-exhausted targeting, hitMerchandise heldBy-required +
  most-popular-held targeting, marketConfusion modifier/duration/minDay,
  sympathyVotes single-mast + alive gating, comedyWave comedy-only lift,
  topic mapping for all 8 new keys.
- Balance verified without tuning: all 7 §10 targets pass unmodified — the new
  event weights (5–6) and conservative fees stay far below the daily cost base.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 36 files, 315 tests passed (balance suite 7/7), ≈ 23 s, exit 0
- `npm run test:balance` → 7/7 passed, ≈ 20 s, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 275.65 kB, gzip 84.98 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## 2026-12-14 increment: world-event expansion batch 6 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 5 (48 → 56
  of §16's 100+), reusing only existing effect kinds (no engine API or save
  changes; SAVE_VERSION stays 1):
  - `royalWedding`: genre `news` gains `ROYAL_WEDDING_DELTA` +8 popularity —
    a fixed-genre craze alongside genreBoom/comedyWave.
  - `musicVideoBoom`: genre `music` gains `MUSIC_VIDEO_DELTA` +8 popularity.
  - `videoRentalFees` (day 45+, needs an aired title with `heldBy` set): every
    aired licensed hit earns its holder `VIDEO_RENTAL_FEE` 600 €
    (`adjustCash`), aggregated per station so multi-hit holders receive the
    total in one effect.
  - `charityTelethon` (day 50+, needs an alive station with ≥ 50 000 €): each
    such donor pays `CHARITY_COST` 800 € and gains `CHARITY_REPUTATION` +1 —
    cash-for-prestige, the positive twin of the fee events.
  - `taxAudit` (day 60+, needs an alive station below 25 000 €): each strained
    station pays `TAX_AUDIT_COST` 600 € — pressure on cash-poor stations,
    opposite gate to charityTelethon.
  - `sleeperHit`: the least popular aired title gains
    `SLEEPER_HIT_POPULARITY` +14 popularity — a catch-up mechanic distinct
    from the random `unexpectedHit`.
  - `rainFade` (day 50+, needs an alive satellite station): every alive
    satellite station loses `RAIN_FADE_COVERAGE` 0.08 coverage — deterministic
    counterpart to the random `uplinkGlitch`.
  - `holidayAdRush` (day 35+): 4-day modifier `adFactor` × 1.08
    (`HOLIDAY_RUSH_FACTOR` / `HOLIDAY_RUSH_DAYS`) — a positive ad-market
    modifier besides the `adWarmUp` precedent.
- `src/engine/news.ts` — 8 new topic mappings (royalWedding/charityTelethon/
  rainFade → world, musicVideoBoom/holidayAdRush → market, videoRentalFees/
  taxAudit → finance, sleeperHit → production).
- `src/ui/i18n/de.ts` / `en.ts` — 8 new `news.*` strings each, parameter
  format matching the emitted params (`{amount}`, `{count}`, `{title}`);
  de/en parity holds.
- New `tests/world-events-expansion-6.test.ts` — 10 tests: royalWedding
  news-only lift, musicVideoBoom music-only lift, videoRentalFees heldBy gate
  + per-holder aggregation (multi-hit holder gets 2 × fee) + unheld exclusion,
  charityTelethon cash-floor gate (both branches, dead-station exemption,
  cash + reputation deltas), taxAudit cash-ceiling gate (both branches,
  alive-only), sleeperHit least-popular targeting, rainFade satellite-only +
  alive gating (both branches), holidayAdRush modifier/duration/minDay,
  topic mapping for all 8 new keys.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 37 files, 325 tests passed (balance suite 7/7), ≈ 22 s, exit 0
- `npm run test:balance` → 7/7 passed, ≈ 21 s, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 279.34 kB, gzip 85.90 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## 2026-12-14 increment: world-event expansion batch 7 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 6 (56 → 64
  of §16's 100+), reusing only existing effect kinds (no engine API or save
  changes; SAVE_VERSION stays 1):
  - `seriesCraze`: genre `serie` gains `SERIES_CRAZE_DELTA` +6 popularity —
    a fixed-genre craze alongside royalWedding/musicVideoBoom.
  - `horrorWave`: genre `horror` gains `HORROR_WAVE_DELTA` +6 popularity.
  - `sleeperGenreRise`: the least popular genre gains `SLEEPER_GENRE_DELTA`
    +5 popularity — a genre-level catch-up mechanic distinct from
    sleeperHit's title-level targeting.
  - `overplayBacklash` (needs an aired title): the most fatigued aired title
    loses `OVERPLAY_BACKLASH_POPULARITY` −8 popularity — a fatigue-to-
    popularity consequence, the downside of endless rotation.
  - `cableTheft` (needs an alive station): a random alive station pays
    `CABLE_THEFT_LOSS` 450 € (`adjustCash`) — a random-station cash hit.
  - `industrySolidarityFund` (day 55+, needs an alive station below
    20 000 €): each such strained station receives `SOLIDARITY_GRANT`
    1 000 € (`adjustCash`) — a bailout counterpart to taxAudit.
  - `towerHeightPermit` (needs an alive station): a random alive station gains
    `TOWER_PERMIT_COVERAGE` +0.06 coverage (`adjustCoverage`) — a positive
    single-station coverage event beside the negative stormDamage.
  - `springAdSurge` (day 40+): 3-day modifier `adFactor` × 1.06
    (`SPRING_AD_SURGE_FACTOR` / `SPRING_AD_SURGE_DAYS`) — a positive ad-market
    modifier beside adWarmUp/holidayAdRush.
- `src/engine/news.ts` — 8 new topic mappings (seriesCraze/horrorWave/
  sleeperGenreRise/springAdSurge → market, overplayBacklash/towerHeightPermit
  → world, cableTheft/industrySolidarityFund → finance).
- `src/ui/i18n/de.ts` / `en.ts` — 8 new `news.*` strings each, parameter
  format matching the emitted params (`{genre}`, `{title}`, `{station}`,
  `{amount}`, `{count}`); de/en parity holds.
- New `tests/world-events-expansion-7.test.ts` — 9 tests: seriesCraze serie-
  only lift, horrorWave horror-only lift, sleeperGenreRise least-popular
  genre targeting, overplayBacklash aired gate + max-fatigue targeting,
  cableTheft alive gating + random-station cash delta + params,
  industrySolidarityFund minDay/cash-ceiling gates (dead-station exemption,
  per-strained-station grant), towerHeightPermit alive gating + coverage
  delta + params, springAdSurge minDay/duration/modifier, topic mapping for
  all 8 new keys.

## Verified commands (this increment)
- `npm run typecheck` → exit 0
- `npm run test` → 38 files, 334 tests passed (balance suite 7/7), ≈ 24 s, exit 0
- `npm run test:balance` → 7/7 passed, ≈ 21 s, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 282.76 kB, gzip 86.75 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0

## 2026-12-14 increment: world-event expansion batch 8 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 7 (64 → 72
  of §16's 100+), reusing only existing effect kinds (no engine API or save
  changes; SAVE_VERSION stays 1):
  - `scifiCraze`: genre `scifi` gains `SCIFI_CRAZE_DELTA` +6 popularity —
    a fixed-genre craze beside seriesCraze/horrorWave/comedyWave.
  - `documentaryWave`: genre `documentary` gains `DOCUMENTARY_WAVE_DELTA`
    +5 popularity.
  - `fadFade`: the most popular genre loses `FAD_FADE_DELTA` −5 popularity —
    genre-level cooling, the downside of a craze and distinct from
    sleeperGenreRise's least-popular catch-up.
  - `exportDeal` (day 30+): a random alive station gains
    `EXPORT_DEAL_AMOUNT` 1 200 € (`adjustCash`) — a positive random-station
    windfall beside cableTheft's loss and solidarity's bailout.
  - `goodwillVisit` (needs an alive station): a random alive station gains
    `GOODWILL_REPUTATION` +3 reputation (`adjustReputation`) — a
    single-station goodwill event.
  - `doubleBillNight` (needs an aired title): every aired title gains
    `DOUBLE_BILL_FATIGUE` +4 fatigue (`applyFatigue`) — an all-aired fatigue
    night, the mass counterpart of overplayBacklash's single-title backlash.
  - `signalUpgrade` (needs an alive station): the lowest-coverage alive
    station gains `SIGNAL_UPGRADE_COVERAGE` +0.05 coverage
    (`adjustCoverage`) — a targeted help for the weakest transmitter,
    distinct from towerHeightPermit's random positive coverage.
  - `showdownNight` (needs 2+ aired titles): two distinct random aired titles
    settle a duel — the winner gains `SHOWDOWN_WINNER_POPULARITY` +4, the
    loser drops `SHOWDOWN_LOSER_POPULARITY` −3 popularity
    (`adjustProgrammePopularity`) — a two-programme popularity swing.
- `src/engine/news.ts` — 8 new topic mappings (scifiCraze/documentaryWave/
  fadFade → market, exportDeal → finance, goodwillVisit/doubleBillNight/
  signalUpgrade/showdownNight → world).
- `src/ui/i18n/de.ts` / `en.ts` — 8 new `news.*` strings each, parameter
  format matching the emitted params (`{genre}`, `{station}`, `{amount}`,
  `{count}`, `{winnerTitle}`, `{loserTitle}`); de/en parity holds.
- New `tests/world-events-expansion-8.test.ts` — 9 tests: scifiCraze scifi-
  only lift, documentaryWave documentary-only lift, fadFade most-popular-
  genre targeting (non-target genres untouched), exportDeal minDay/alive
  gates + single-recipient positive cash + params, goodwillVisit alive gates
  + single-recipient reputation, signalUpgrade lowest-coverage targeting +
  coverage delta, doubleBillNight aired gate + all-aired fatigue,
  showdownNight aired gate + distinct winner/loser popularity swing +
  untouched bystanders, topic mapping for all 8 new keys.

## Verified commands (batch 8)
- `npm run typecheck` → exit 0
- `npm run test` → 38 files, 343 tests passed (balance suite included), exit 0
- `npm run test:balance` → 7/7 passed, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 286.30 kB, gzip 87.55 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.4 m, exit 0

## 2026-12-15 increment: world-event expansion batch 9 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted defs on top of batch 8 (72 → 80
  of §16's 100+), reusing only existing effect kinds (no engine API or save
  changes; SAVE_VERSION stays 1):
  - `lateNightSleeper`: the least-aired aired title gains
    `LATE_NIGHT_SLEEPER_POPULARITY` +10 popularity
    (`adjustProgrammePopularity`) — a catch-up lift keyed on minimum
    `broadcastCount`, a new selection axis beside the popularity-keyed
    sleeper events.
  - `trendJackers`: every aired title of the currently hottest genre gains
    `TREND_JACKER_POPULARITY` +5 popularity — the first def that targets a
    programme set derived from `genrePopularity` state.
  - `rivalSubsidy` (needs 2+ alive stations): the richest alive station pays
    the poorest alive station `RIVAL_SUBSIDY_AMOUNT` 900 €
    (two `adjustCash` effects) — the first inter-station cash transfer.
  - `signalRace` (needs 2+ alive stations): the richest alive station gains
    `SIGNAL_RACE_GAIN` +0.08 coverage while the poorest loses
    `SIGNAL_RACE_LOSS` −0.06 (`adjustCoverage`) — a two-station duel on the
    coverage axis.
  - `underdogFund`: the lowest-reputation alive station gains
    `UNDERDOG_FUND_GRANT` 1 000 € (`adjustCash`) — first lowest-reputation →
    cash grant combo.
  - `investorGrant` (day 45+, needs a station with ≥
    `INVESTOR_GRANT_CASH_FLOOR` 40 000 €): every cash-rich alive station
    gains `INVESTOR_GRANT_COVERAGE` +0.05 coverage — first cash-floor
    condition → coverage effect.
  - `fatigueLevy` (day 50+, needs an aired held title with fatigue ≥
    `FATIGUE_LEVY_THRESHOLD` 60): each distinct holder of worn-out licensed
    hits pays `FATIGUE_LEVY_COST` 700 € once (`adjustCash`) — first
    fatigue-threshold condition → deduplicated station levy.
  - `adWar` (day 40+): modifier `{kind: 'adFactor', factor: AD_WAR_FACTOR
    0.93}` for `AD_WAR_DAYS` 5 days plus a `AD_WAR_LEGAL_COST` 600 € legal
    bill on one random alive station — the first def combining a market
    modifier and non-empty effects in one build.
- `src/engine/news.ts` — 8 new topic mappings (lateNightSleeper → world,
  trendJackers/adWar → market, rivalSubsidy/signalRace → rivals,
  underdogFund/investorGrant/fatigueLevy → finance).
- `src/ui/i18n/de.ts` / `en.ts` — 8 new `news.*` strings each, parameter
  format matching the emitted params (`{programme}`, `{genre}`, `{count}`,
  `{station}`, `{amount}`); de/en parity holds.
- New `tests/world-events-expansion-9.test.ts` — 10 tests: lateNightSleeper
  aired gate + least-aired targeting, trendJackers aired gate + hottest-genre
  set targeting, rivalSubsidy alive gates + zero-sum transfer + bystanders
  untouched, signalRace alive gates + coverage duel + bystander, underdogFund
  lowest-reputation grant, investorGrant cash-floor gate + per-station
  coverage, fatigueLevy threshold gate + deduplicated levy, adWar
  modifier+effects combo, topic mapping for all 8 new keys, registry
  uniqueness at 80 defs.

## Verified commands (batch 9)
- `npm run typecheck` → exit 0
- `npm run test` → 40 files, 353 tests passed (balance suite included), exit 0
- `npm run test:balance` → 7/7 passed, exit 0
- `npm run build` → exit 0 (74 modules, CSS 16.66 kB, JS 290.92 kB, gzip 88.64 kB)
- `npm run test:e2e -- --workers=1` → 41/41 passed, 2.3 m, exit 0 (first
  attempt aborted by a network/tooling failure before any test ran; the
  retry passed cleanly)

## Known gaps
- Production depth is now player- and rival-side; MASTER_SPEC §11's spin-off variety and
  other sequel styles (spin-offs, remakes) remain open.
- Specialists/builders still run operationally cash-negative and survive on
  starting-cash drawdown; `AD_BASE_CPM` / staff cost remain global economy levers for a future
  package (the airtime lever was measured and rejected 2026-12-09).
- Historical progression is complete per MASTER_SPEC §15 (era timeline 2026-12-09,
  era display + classic mode 2026-12-13); world events cover 80 of §16's 100+ event
  defs (batch 9 landed 2026-12-15). Expansion covers channels, transmitter mast
  and satellite uplink (2026-12-13); multi-station buys (station takeover) landed
  2026-12-14, closing §14's expansion levers. Ad offers remain bound to the main
  station only.
- e2e runs on desktop Chromium with a mobile viewport; real iOS Safari/WebKit device testing
  still outstanding.
- The building screen now uses the five supplied generated webp scenes directly
  (tower backdrop + four illustrated room interiors, 2026-12-12) with
  door-crossing room entry; earlier it used an inline-SVG tower scene (v2
  2026-12-09), the schedule screen has a retro board restyle (2026-12-11) and
  the remaining screens plus the app shell were retro-restyled CSS-only
  (2026-12-12). None of these has passed visual acceptance: vision is
  unavailable here, so the tower overlay/door coordinates remain provisional
  and the comparison against the private DOS reference screenshots and the
  fresh captures in `artifacts/visual/` is pending Simon's human review. The
  tower employee animation was enriched on 2026-12-12 (walk cycle, idle blink,
  lobby receptionist NPC) and a pixel-font pass landed the same day (Press
  Start 2P on display/HUD text, OFL-1.1); no further visual package is queued
  until Simon's review.

## Next
1. Further world-event defs toward MASTER_SPEC §16's 100+ (80 landed: batch 1
   2026-12-09, batches 2–3 2026-12-13, batches 4–8 2026-12-14, batch 9
   2026-12-15; historical progression
   2026-12-09; era display + classic mode 2026-12-13; news feed depth 2026-12-09).
2. Visual polish pass after Simon's review of the pending captures (tower v2
   2026-12-09, schedule restyle 2026-12-11, remaining screens + app shell
   2026-12-12, tower animation + pixel font 2026-12-12, era badge + classic
   menu, supplied-artwork tower + room interiors 2026-12-12, advertising
   schedule treatment 2026-12-12): finalise the provisional overlay
   coordinates, remaining illustrated rooms and any fixes his review
   requests.
3. Real-device iPhone PWA testing (offline add-to-home-screen flow).

## 2026-12-21 · Senderhaus browser release candidate

The release work on `astra/mobile-release-20261221` supersedes the earlier generated-scene integration. The production build uses original inline harbour artwork and includes only approved public files. The working event batch brings the registry to 88. See [the release review](ASTRA_RELEASE_REVIEW.md) for gameplay changes, evidence and open checks and [deployment](DEPLOYMENT.md) for the web installation procedure.
