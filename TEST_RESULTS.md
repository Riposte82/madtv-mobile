# Test results

Recorded evidence for each verified increment. Raw command output is kept in the
session transcript; this file summarises exit statuses and notable findings.

## 2025 increment: simulation engine + unit tests

### `npm run typecheck` (tsc -b --pretty false)
- Initial run: exit 1 with three issue classes, all fixed in source/tests:
  - `src/engine/audience.ts` — `countSameDayBroadcasts` signature used
    `readonly (readonly number[])[]` which is not assignable to
    `blocksInSchedule`'s `readonly number[][]`; fixed the parameter type.
  - `src/engine/sim.ts` — ~20 × TS18048 under `noUncheckedIndexedAccess`
    (`state.stations[0]` possibly undefined); fixed with non-null assertions
    on the player lookups in `applyCommand` and `resolveDay`.
  - `tests/rng.test.ts` — used non-existent `Number.isUnsignedInteger`;
    replaced with `Number.isInteger` plus `0 .. 0xffffffff` bounds checks.
- Final run: **exit 0**, no errors.

### `npm run test` (vitest run)
- Initial run: 3 failures out of 67, all wrong test expectations (engine behaviour confirmed correct by design):
  1. Offer-market timing: `refreshOffers` runs during day-3 resolution, so offers first appear on **day 4**; tests advanced 3 × 48 ticks and asserted day 4.
  2. `clearSlot` resets cells to the `DEAD_AIR = -1` sentinel, not `null`; assertion updated (with import).
  3. `signContract`: rivals also sign contracts in `runRivalTurn`, so `state.contracts` is shared; assertions scoped to `stationId === 0`.
- Final run: **12 test files passed, 67 tests passed, exit 0**, duration ≈ 1.6 s.

### Test coverage by file
| File | Tests | Focus |
| --- | --- | --- |
| rng.test.ts | — | seed determinism, hashSeed bounds |
| audience.test.ts | 7 | freshness/repetition curves, competition, primetime, coverage, segment sum |
| licensing.test.ts | 5 | market offers, scopes, fees, expiry timing |
| ads.test.ts | 5 | offer generation, refresh cadence, signing, qualification |
| finance.test.ts | 7 | daily costs, loan terms/fees/amortisation, valuation, bankruptcy grace |
| sim.test.ts | 9 | createGame, day rollover, commands and error precedence |
| serialize.test.ts | 5 | save round-trip, Map restore, RNG continuation, invalid docs |
| determinism.test.ts | 3 | identical seeds lockstep, divergent seeds |
| engine-hygiene.test.ts | 1 | no Math.random/Date/DOM/require in src/engine |

### Not yet run
- `npm run build` / `npm run test:e2e` — no UI yet.
(Both now verified in the 2026-12-09 React UI increment below.)

## 2026-12-08 increment: balance harness + normalised market share fix

### `npm run test:balance` (vitest, vitest.balance.config.ts)
- **5/5 passed, exit 0**, ≈ 1.7 s. Targets per GAMEPLAY_MECHANICS.md §10:
  - Competent policy survives year 1 on all 5 seeds (alpha…echo): survived,
    0 failed contracts, fulfilment rate 1.0, 282 contracts fulfilled on alpha.
  - Idle policy goes bankrupt on day 175 on both seeds (matches the
    250k cash / ≈1.4k daily burn / 3-day grace prediction), well before year end.
  - No genre exceeds the 40% equilibrium audience-share cap: worst observed
    12.1% (comedy, seed alpha); genre mix well spread over 15 genres.
  - Artifact written to `artifacts/balance/balance-report.json` (gitignored);
    event capture is lossless (`eventTruncationDays = 0` on all runs).

### Engine bug found via harness: `DayReport.marketShare` could exceed 1
- The harness artifact showed `marketShareEquilibriumAvg` up to **5.6** (560%).
- Root cause: `resolveDay` computed `report.viewers / TOTAL_POPULATION`, but
  `report.viewers` sums `totalViewers` over all broadcasts of the day;
  programme audiences overlap, so the sum is not a population share.
- Fix (matches the documented intent, GAMEPLAY_MECHANICS.md "market shares …
  normalised per daypart"): `resolveDay` now accumulates per-station,
  per-daypart viewers via `resolveBroadcasts` and computes the player's share
  as the average of per-daypart `player / sum(stations)` shares, skipping
  dayparts with zero total viewership. The share is now bounded in [0, 1] and
  station shares sum to 1 per daypart.
- New unit tests in `tests/sim.test.ts`: zero share when nobody aired; share
  within (0, 1] for a busy schedule. No existing test asserted the old
  semantics.

### Verification after the fix
- `npm run typecheck` — **exit 0**.
- `npm run test` — **13 files / 74 tests passed, exit 0** (includes the two
  new market-share tests; suite now also picks up `tests/balance/balance.test.ts`).
- `npm run test:balance` — **5/5 passed, exit 0**; regenerated artifact shows
  `marketShareEquilibriumAvg = 1` on all competent seeds.

### Balance observations (not §10 violations, recorded for tuning)
- **All three rivals go bankrupt on day ≈175 on every seed**, identical to the
  idle-player trajectory: rivals fill only to the 14 required live cells, so
  they still pay dead-air penalties for the remaining ≈40 cells, and their
  contract revenue does not cover the burn. Consequence: the equilibrium
  market-share average is 1.0 simply because no rival is alive after day 311
  (the normalisation itself is correct — verified with a diagnostic run).
  Rival economy sustainability needs tuning in a later milestone.
- A competent policy grows cash to ≈2.5M by day 400 (offer supply of ≈3 per
  4 days is the throughput bottleneck). Left as-is; difficulty tuning is a
  documented follow-up.

## 2026-12-08 increment: dependency licence audit

`npm run audit:licenses` (`scripts/audit-licenses.mjs`, new) reads the
tracked `package-lock.json` (lockfileVersion 3) and checks every package's
licence expression against GPL-3.0-or-later: permissive + GPL-3 family pass,
dual licences pass only if every alternative is allowed, anything unknown,
missing or copyleft-incompatible fails. It verifies the root licence stays
GPL-3.0-or-later and needs no installed tree.

- **Result: 150 packages audited, exit 0.** 136 MIT, 6 Apache-2.0, 6 ISC,
  1 BSD-3-Clause, 1 CC-BY-4.0.
- The audit's first run correctly failed on `caniuse-lite` (CC-BY-4.0,
  transitive via browserslist → vite/babel). Resolved with a documented
  dev-only exception in the script that only applies while the package stays
  `dev` in the lockfile; a runtime occurrence fails the audit. Rationale
  recorded in LICENSES.md.

## 2026-12-09 increment: React UI vertical slice

New UI layer per ARCHITECTURE.md: `src/ui/` (React screens, i18n, formatting)
plus `src/app/` (GameStore, GameProvider, main.tsx). The store wraps the pure
engine with an accumulator game loop (1 s per schedule cell at 1×, speeds
0/1/2/4, 250 ms frame clamp, pauses when the tab is hidden) and dispatches
Commands through `applyCommand`; UI never mutates engine state directly.

- Screens: schedule grid (48 cells/day, genre-coloured blocks, airtime meter,
  forecast bottom sheet), licence market (offers / my licences / library with
  filters), ad contracts (offers + progress), finance (loans, day reports,
  ledger), building (channels, coverage, reputation, daily costs), rivals
  (market share, station cards, news feed). German default with full English
  mirror dictionary and runtime language switch.

### `npm run typecheck`
- First run: **exit 1**, one genuine error — `ScheduleScreen.tsx` used
  `genreColor` without importing it; added `import { genreColor } from
  '../genreColors'`. Fixed in source.
- Final run: **exit 0**, no errors.

### `npm run test`
- **13 files / 74 tests passed, exit 0**, ≈ 1.7 s. Engine untouched; suite
  unchanged from the balance increment.

### `npm run build` (tsc -b && vite build)
- **Exit 0.** 58 modules transformed; `dist/` output: index.html 0.94 kB,
  CSS 7.02 kB (gzip 1.96 kB), JS 199.03 kB (gzip 63.44 kB), ≈ 1.4 s.

### Not yet run
- `npm run test:e2e` — Playwright e2e against the built app is the next
  milestone; manual iPhone/device testing still outstanding.

## 2026-12-09 increment: engine defect fixes + regression tests

Five engine defects found by review, each covered by a regression test written
first and confirmed failing before the fix (`tests/engine-fixes.test.ts`,
6 tests):

1. **Loan ownership** — `processLoanPayments` debited every loan from every
   station's cash. Now skips loans whose `stationId` is not the station being
   processed.
2. **Loan id uniqueness** — repaid loans are filtered out of `state.loans`, so
   ids derived from the list could be reused. Added a persistent monotonic
   counter `GameState.nextLoanId`; `createLoan` consumes it, `decodeSave`
   backfills it for older saves.
3. **Rival upgrades** — the builder rival added a channel without resizing its
   schedule, breaking the schedule/channel invariant. `runRivalTurn` now calls
   `resizeSchedule` after `channels += 1` (new rows are dead air).
4. **Schedule block boundaries** — `findBlockStart` compared the *right*
   neighbour while walking backward, so blocks starting at cell 0 (and any
   multi-cell block edge) resolved to the wrong start. Now checks
   `row[i - 1] !== value`; added `clearProgramme(schedule, programmeId)`
   helper.
5. **Expired licences** — `checkExpiries` cleared `heldBy` but left the
   programme in the holder's schedule, producing dead-air references to
   unowned licences. `resolveDay` now clears those cells via
   `clearProgramme` and still emits `licenceExpired` (rivals may legitimately
   re-acquire the flat licence during the same day resolution — rival turns run
   after expiry clearing by design).

### Red phase (tests first)
- Initial `npm run test` with only the new test file added: **6/6 new tests
  failed** as expected (ownership debit, id reuse `1 === 1`, schedule length
  2 vs 3, `startCell` 1 vs 0, `clearSlot` rejected, expiry holder kept).

### Final verification (all exit 0)
- `npm run typecheck` — exit 0.
- `npm run test` — **14 files / 80 tests passed**, ≈ 1.8 s.
- `npm run test:balance` — 5/5 passed; competitor-survival unchanged (rival
  bankruptcy ≈ day 175 remains a known tuning gap).
- `npm run build` — exit 0; 58 modules, JS 199.26 kB (gzip 63.50 kB), ≈ 1.5 s.

## 2026-12-09 increment: persistence, PWA shell, save menu, e2e

Persistence (`src/persist/`), offline PWA (`public/sw.js`,
`public/manifest.webmanifest`), save/load menu (`src/ui/SaveMenu.tsx`) and the
first Playwright e2e suite (`e2e/app.spec.ts`). Three real defects were found
while getting the e2e suite green; all fixed in source.

### New unit tests
- `tests/persist.test.ts` — **7/7 passed**: save round trip through the
  key/value store, slot listing, manual-slot overwrite, delete, reserved
  `auto` autosave key, memory-store isolation.
- `tests/i18n.test.ts` — **6/6 passed**: `formatDate` for de/en (epoch day,
  consecutive days, February rollover, year advance), `formatDateShort`
  (epoch, month rollover). These tests went red first and exposed the
  weekday/month bugs below.

### Defects found via e2e (each reproduced, then fixed)
1. **i18n date off-by-one** — `WEEKDAYS` was not Monday-first (engine weekday
   index is 0 = Montag) and `formatDate` indexed `MONTHS[lang][date.month]`
   although `CalendarDate.month` is 1-based (also `formatDateShort` used
   `date.month + 1`, overflowing in December). Fixed both indexings and added
   a lang-aware English template ("Weekday, Month Day, Year"); German keeps
   "Wochentag, Tag. Monat Jahr".
2. **IndexedDB connection closed per transaction** — `createIdbStore` closed
   the DB in `tx.oncomplete` but cached the promise to that closed DB, so
   every operation after the first failed with `InvalidStateError` (the e2e
   save/load test hung on the second store operation). Fixed by keeping the
   connection open for the page lifetime.
3. **Service Worker offline blank page** — `cache.add()` stores entries in
   no-cors mode while `crossorigin` script/style tags fetch in cors mode, and
   `Cache.match(request)` compares the request mode, so cached assets missed
   and the offline reload rendered a blank page. Fixed by also matching the
   plain URL string (`cache.match(request.url)`); offline reload now serves
   all assets from cache and the app mounts.
4. **Playwright config** — the iPhone 12 device descriptor defaults to
   WebKit; overrode `defaultBrowserType: 'chromium'` so the suite runs
   headless Chromium with the mobile viewport/device metrics.

### Final verification (all exit 0)
- `npm run typecheck` — exit 0.
- `npm run test` — **16 files / 93 tests passed**, exit 0.
- `npm run build` — exit 0.
- `npm run test:e2e -- --workers=1` — **4/4 passed**, ≈ 22 s: app boots and
  renders, schedule interaction works, save/load round trip via IndexedDB
  survives reload, offline reload (service worker + network off) boots the
  app from cache.

## 2026-12-09 increment: rival economy tuning (rival viability target)

The balance-harness target "rivals stay viable through year 1 on every
competent seed" (`tests/balance/balance.test.ts`, new in this package) now
passes on all five seeds; previously every rival went bankrupt ≈ day 175.
Diagnostics showed the pre-fix rivals were kept alive only by a loan treadmill
with zero contract income — the viability target now reflects rivals that sign
and fulfil real contracts.

### Engine changes
- `src/engine/rivals.ts` — rival AI rework: forecast-based contract signing
  using the engine's own `forecast` (`SIGN_MARGIN` 1.05 over the offer's
  minimum segment viewers; niche fallback at +0.10; 20k cash gate; max 3 active
  contracts; pool buffer of 2 so the player always keeps a signable offer);
  builders now sign contracts too (previously excluded entirely); licence buys
  capped at one per turn with an ownership cap (6) and per-style cash floors
  (50–70k); fatigue-weighted schedule fills plus a full schedule rotation every
  12 days so fatigue does not collapse contract forecasts; working-capital
  loans (trigger: cash < 40k, target 120k).
- `src/engine/ads.ts` — penalty formula fix: `amount × requiredBroadcasts ×
  0.5` double-scaled lumpSum contracts (penalty up to 12× the amount); now
  `(lumpSum ? amount : amount × requiredBroadcasts) × 0.5`. Offer difficulty
  band lowered from `ref × (0.30 + 0.30·rand)` to `ref × (0.22 + 0.22·rand)`:
  measured rival best-block ratios capped at ~1.1–1.4 under the old band, so
  offers were unsignable at any sane margin.
- `src/engine/config.ts` — `CONTRACT_VISIBLE_SLOTS` 3 → 4 (diagnostics: with 3
  slots, pool-thin days blocked rival signing on ~35% of days).
- `tests/balance/policy.ts` + `tests/balance/balance.test.ts` — per-rival
  tracker (bankruptcy day, min/final cash, fulfilled/failed contracts, weekly
  cash curve) feeding the new viability test and the balance artifact.

### Iteration history (throwaway ledger diagnostics, never committed)
1. Pre-fix baseline: rivals bankrupt ≈ day 175 on every seed, zero contract
   income (the 1.35 signing margin was unreachable for minimal-fill schedules
   and the penalty formula made failures catastrophic).
2. After margin/penalty fixes: rivals survived, but ledger breakdowns showed
   income still came only from loans — few or no contracts signed.
3. After band/slots tuning: aggressors signed 18–37 contracts (werbung income
   12–85k over 400 days), specialists/builders 5–12 signed (0–26k). Ledger
   breakdowns showed all rivals still operationally cash-negative (net −42k to
   −130k over 400 days), kept solvent by the loan cycle. Recorded as a
   follow-up TODO item. (Correction 2026-12-09: the "fixed costs ~117–125k"
   figure quoted here was a ledger-truncation artifact — true fixed costs were
   ~429–431k/400 days, 84% transmitter. See the deepening increment below.)

### Final verification (all exit 0)
- `npm run typecheck` — exit 0.
- `npm run test` — **16 files / 94 tests passed** (balance suite now 6 tests),
  ≈ 17.7 s, exit 0.
- `npm run build` — exit 0; 62 modules, JS 206.41 kB (gzip 65.86 kB).
- `npm run test:e2e -- --workers=1` — **4/4 passed**, ≈ 23 s, exit 0 (no UI
  changes; confirms the app still boots, plays, saves and works offline after
  the engine tuning).
- Per-seed rival results (`artifacts/balance/balance-report.json`, 400 days):
  all 15 rivals survive; final cash 47k–155k; min cash stays at the ~40k loan
  trigger floor and no rival ever recorded a negative-cash day. Aggressors
  fulfil 7–26 contracts (12–19 failed); specialists/builders fulfil 1–12.
  Player: final cash 867k–1.13M, fulfilment rate ≈ 1.0 on every seed; idle
  bankruptcy rate 1.0; worst genre share 0.10 (target ≤ 0.40).

## 2026-12-09 (later): rival economy deepening — fixed-cost rebalance

Changes: `TRANSMITTER_COST_PER_DAY` 900 → 300 (`src/engine/config.ts`); removed
the inverted `SIGN_FALLBACK_MARGIN_BONUS` and made schedule rotation
contract-aware via `contractProtectedIds()` + `clearRange` (`src/engine/rivals.ts`);
per-rival `loanDays` tracking in the balance harness
(`tests/balance/policy.ts`, `tests/balance/balance.test.ts`) with new encoded
target "rivals stay alive without leaning on debt" (≥60% of rivals debt-free,
none in debt more than half the run). Throwaway ledger diagnostic
(`tests/tmp-diag.test.ts`, deleted, never committed) measured per-rival
fixed costs, contract income and loan cycles over 5 seeds × 400 days.

### Measurement (throwaway diagnostic, competent policy)
- Pre-tuning: fixed costs ~429–431k/rival (84% transmitter at 900/day); all 15
  rivals cycled at the 40k loan trigger (78–258 loanDays, 235–823k borrowed);
  the previously reported "~117–125k fixed costs" was a ledger-truncation
  artifact.
- Post-tuning: fixed costs ~189–190k/rival; 12/15 rivals never carried a loan;
  the three borrowers (one specialist, two builders) each took a single 117.6k
  draw, worst 87/400 loanDays; all 15 rivals finish with positive cash
  (41.9k–246.1k). Aggressor opNet improved from −255k…−399k to −168k…+0.6k;
  specialists/builders remain operationally negative (−115k…−208k) and survive
  on starting-cash drawdown — recorded as an optional follow-up in TODO.md.

### Final verification (all exit 0)
- `npm run typecheck` — exit 0.
- `npm run test` — **16 files / 95 tests passed** (balance suite now 7 tests
  including the debt-independence target), ≈ 20.6 s, exit 0.
- `npm run build` — exit 0; 62 modules, JS 206.82 kB (gzip 65.95 kB).
- `npm run test:e2e -- --workers=1` — **4/4 passed**, ≈ 21.9 s, exit 0.

## 2026-12-09 (later): broadcasting expansion — transmitter reach upgrades

Changes: new `upgradeTransmission` command and `Station.towerLevel`
(`src/engine/types.ts`), constants `TRANSMITTER_UPGRADE_BASE_COST` 120 000 /
`TRANSMITTER_UPGRADE_COST_FACTOR` 1.8 / `COVERAGE_PER_TOWER_LEVEL` 0.22 /
`TRANSMITTER_COST_PER_LEVEL` 120 / `MAX_TOWER_LEVEL` 4
(`src/engine/config.ts`), `transmissionUpgradeCostFor()` + per-level
transmitter operating premium (`src/engine/finance.ts`), command handling with
`Sendemast-Ausbau` ledger entry (`src/engine/sim.ts`), `towerLevel ?? 1`
backfill in `decodeSave` (`src/engine/serialize.ts`, SAVE_VERSION stays 1),
builder-rival tower purchases after channels are maxed (`src/engine/rivals.ts`),
building-screen "Sendemast" card + de/en strings
(`src/ui/screens/BuildingScreen.tsx`, `src/ui/i18n/de.ts`, `en.ts`).
New `tests/transmission.test.ts`: 10 tests covering the escalating cost formula
(120 000 / 216 000 / 388 800), upgrade effects + ledger, `towerLimitReached` /
`insufficientFunds`, per-level daily cost, save round-trip and backfill, and
builder channel-first → tower-second priority with the tower cap.

### Final verification (all exit 0)
- `npm run typecheck` — exit 0.
- `npm run test` — **17 files / 105 tests passed** (incl. 10 new transmission
  tests), ≈ 19.9 s, exit 0.
- `npm run test:balance` — **7/7 passed**, ≈ 20.5 s, exit 0; builder rivals now
  also spend on tower upgrades, all §10 targets still hold on every seed
  (incl. "rivals stay alive without leaning on debt").
- `npm run build` — exit 0; 62 modules, JS 209.02 kB (gzip 66.41 kB).
- `npm run test:e2e -- --workers=1` — **4/4 passed**, ≈ 22.0 s, exit 0.

## 2026-12-09 (later): rival-economy follow-up — airtime lever measured and rejected

TODO follow-up item: specialists/builders still run operationally cash-negative (opNet
−115k to −208k) and survive on starting-cash drawdown; candidates were more rival airtime,
higher `AD_BASE_CPM` or lower staff cost — measure before tuning. This package performed the
measurement; the airtime candidate was rejected and **no source change remains** —
`src/engine/config.ts` and `src/engine/rivals.ts` are byte-identical to the verified baseline
commit 4069d02. No test expectations were changed.

### Baseline diagnostic (throwaway ledger test, deleted, never committed)
- 5 seeds × 400 days, per-rival ledger tally: aggressor opNet +67k…+462k; specialists
  −21k/−19k/+7k/+69k/+31k (avg +13.4k); builders −58k/−62k/+0.5k/+157k/−28k (avg +1.9k).
- Fixed costs ≈190k/400d per rival (staff ≈69k at 12/day/cell × ~14 cells, transmitter ≈120k
  at 300/day, dead air ≈0.6k); contract penalties 45k–120k are the main bleed. 12/15 rivals
  debt-free.

### Tuning attempt 1 — fill-20 + `MAX_ACTIVE_CONTRACTS` 5 (prior session)
- `npm run test:balance` → **failed, exit 1**: only 5/15 rivals stayed debt-free (target
  ≥0.6); player fulfilment collapsed to 35–43.

### Tuning attempt 2 — fill-20 + `MAX_ACTIVE_CONTRACTS` 3
- `npm run test:balance` → **failed, exit 1**, same assertion in "rivals stay alive without
  leaning on debt" (`tests/balance/balance.test.ts`): "only 5/15 rivals stayed debt-free:
  expected 0.3333333333333333 to be greater than or equal to 0.6". This proved fill-20 (not
  the contract cap) was the cause.
- Player final cash 350k–470k, fulfilment 36–45; loans on 10/15 rivals (alpha-spec 44d,
  alpha-bld 130d, bravo-spec 12d, bravo-bld 77d, charlie-spec 34d, charlie-bld 69d, delta-bld
  68d, echo-aggr 151d, echo-spec 89d, echo-bld 20d); aggressor contract failures rose to 17–25.

### Tuning attempt 3 — fill-16 + `MAX_ACTIVE_CONTRACTS` 3
- `npm run test:balance` → **7/7 passed, exit 0**, but debt-free sat exactly at the threshold
  (9/15) with zero margin, and the diagnostic showed no specialist/builder opNet improvement:
  specialists +8.4k/−83.9k/−45.8k/+77.9k/+36.2k (avg −1.4k), builders −43.1k/−80.4k/−44.5k/
  +101.1k/+60.2k (avg −1.3k), versus baseline avgs +13.4k/+1.9k. Player fulfilment fell from
  113–129 to 67–81 (final cash 721.7k–801.3k, fulfilment rate 0.99–1.00; loans on 6/15).
  Rejected.

### Rejection mechanisms
1. **Fatigue** — denser schedules rebroadcast each title more often; `FATIGUE_PER_BROADCAST` 8
   vs `FATIGUE_DECAY_PER_DAY` 3 collapses contract forecasts → failures and penalties.
2. **Staff cost** — `STAFF_COST_PER_CELL` 12 adds +72/day per rival at 20 cells (+28.8k/400d),
   pushing cash under the 40k `LOAN_CASH_TRIGGER`.
3. **`competitionFor` dilution** — genre-overlap × coverage per rival block in the same daypart
   plus offer-pool drain cuts player contract fulfilment.

### Revert and baseline re-verification
- `git checkout -- src/engine/config.ts src/engine/rivals.ts`; throwaway diagnostic deleted;
  working tree byte-identical to 4069d02, whose full suite (typecheck/105 tests/build/4 e2e)
  was verified green in the broadcasting-increment above.
- `npm run test:balance` → **7/7 passed, exit 0**, ≈ 19.1 s. Baseline report: 12/15 rivals
  debt-free (loans only alpha-spec 38d, bravo-bld 87d, echo-bld 87d); rival final cash
  41.9k–246.1k at 14–15 live cells; player final cash 1,111,973 / 1,232,317 / 1,213,647 /
  1,270,001 / 1,156,567 (min 246k–248k), fulfilled 113/123/126/129/114, failed 0–1, rate 1.00.

### Conclusion
- The airtime lever is counterproductive for rival viability. `AD_BASE_CPM` and staff cost
  remain global economy levers that also affect the player — deferred as a separate future
  tuning package (TODO.md). Docs-only commit; no engine diff.

## 2026-12-09 (later): dynamic world events (MASTER_SPEC §16)
- New `src/engine/worldEvents.ts`: 8 weighted event defs (genreBoom/genreBust,
  adBoom/adSlump/recession via `adFactor` modifiers, techGlitch/starScandal/awardNight instant
  effects), pacing first-day-5 / gap 8–16 / max 2 active, minDay and condition gates, seeded-RNG
  only. Wired into `resolveDay` between genre drift and offer refresh; `adFactorFor` scales offer
  amounts (and penalties) in `generateOffer` without consuming rng. New engine effects:
  `applyFatigue` delta override, `adjustProgrammePopularity`, `adjustReputation` (both clamped
  0–100). New `worldEvent` bus event + news items keyed by def id; ads screen shows active market
  conditions, rivals/news screen translates genre params. Save: `activeEvents`/
  `nextWorldEventDay` persisted, `decodeSave` backfills, SAVE_VERSION stays 1.
- New `tests/world-events.test.ts` — 13 tests: silent-before-day-5 then fires, pacing window,
  2-event cap, expiry filtering, same-seed determinism of manual rolls, 120-day snapshot
  equality, adFactor product lifecycle, offer scaling (amountB > amountA, |amountB − 1.3·amountA|
  < 1.2 for double-rounding, all rng-derived fields identical, exact penalty recompute),
  popularity/reputation clamps, fatigue delta override, 120-day integration (day 121, ≥5 world
  news items, ≤2 active), save round-trip + legacy backfill.
- No balance tuning was required: all 7 §10 targets (incl. "rivals stay alive without leaning on
  debt") pass on all 5 seeds with events active.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 18 files, 118 tests passed, ≈ 18.3 s, exit 0
- `npm run test:balance` → 7/7 passed, exit 0, ≈ 19.2 s
- `npm run build` → exit 0 (63 modules, 213.55 kB JS, 67.81 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 21.9 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): original production (MASTER_SPEC §11 vertical slice)
- New `src/engine/production.ts`: `startProduction` (up-front payment + "Eigenproduktion" ledger
  entry, one concurrent job per station) and `completeProductions` (inclusive `endsDay`, runs in
  `resolveDay` between genre drift and world events). `PRODUCTION_TIERS` low/mid/high =
  60k/150k/320k over 6/12/20 days. Exported `produceProgramme` creates German in-house titles
  (country DE, gaussian quality 5–98 / popularity 0–100 from the seeded RNG, drawn only at
  completion) with a permanent flat/open licence (`heldBy`, null expiry, never a market offer).
  `productionCompleted` event → `productionResult` news and +3 reputation at quality ≥ 80.
  Building-screen production card with genre picker and tier buttons; 9 de/en i18n keys.
  Save backfill for `productions` / `nextProductionId`, SAVE_VERSION stays 1.
- New `tests/production.test.ts` — 8 tests. The first run exposed two bugs in the new test file
  (fixed in the test file only, no engine changes): the legacy-save case mutated a decoded state
  instead of the raw document (the `catalogueByTitleId` Map envelope is only rebuilt from raw
  saves), and the no-op case used the 320k high tier against 250k starting cash, so
  `startProduction` correctly rejected it. After the fixes all 8 pass.
- Balance unaffected: the policy never issues `startProduction`; all 7 §10 targets pass on all 5
  seeds.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → first run 2 failed / 124 passed (both were bugs in the new test file, above);
  after fixes: 19 files, 126 tests passed, ≈ 20.7 s, exit 0
- `npm run test:balance` → 7/7 passed, ≈ 18.6 s, exit 0
- `npm run build` → exit 0 (64 modules, 217.61 kB JS, 68.95 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 21.9 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): rival original production (MASTER_SPEC §11/§12)
- `src/engine/rivals.ts`: new `rivalProduces` policy step in `runRivalTurn`, inserted between
  `rivalBuilds` and `rivalTakesLoan` (builder channel/tower expansion keeps priority). Rivals
  start in-house productions on a 21-day cycle (`PRODUCTION_CYCLE_DAYS`, `state.day % 21 === 0`),
  one job per station, and never while owning `MAX_LICENSES_OWNED` (6) flat titles — produced
  flat titles count toward the cap, bounding permanent asset growth. Tier = highest passing both
  style gates: cash ≥ cost × reserve factor AND cash − cost ≥ working floor (aggressor 1.2×/70k,
  specialist 1.5×/60k, builder 2.0×/50k), so production can never push a rival into loan
  territory. Genre = specialist niche for specialists, else highest-popularity genre
  (deterministic first-wins). Starting spends no RNG; completion draws via the shared
  `completeProductions`, so produced titles are the same permanent in-house flat/open assets as
  the player's (§12 same-rules). Day-1 rival turns in existing tests never hit the cycle gate.
- New `tests/rival-production.test.ts` — 8 tests: cycle-day production (tier mid at 250k cash,
  endsDay, cash deduction, "Eigenproduktion" ledger entry), specialist niche genre, trend genre
  (`serie` on fresh game), off-cycle skip, working-floor skip without loan at 100k cash,
  single-job invariant on repeated turns, ownership cap, and completion into a permanent
  in-house title (flat/open, null expiry, not a market offer, broadcastable by the rival but
  not the player). All passed on the first run; no engine or constant tuning needed.
- Balance verified unmodified: all 7 §10 targets pass on all 5 seeds — rivals stay solvent,
  ≥60% debt-free, positive final cash, loan-days under half the run.
- Documented in GAMEPLAY_MECHANICS.md §8/§12; PROGRESS.md and TODO.md updated.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 20 files, 134 tests passed, ≈ 20.0 s, exit 0
- `npm run test:balance` → 7/7 passed, ≈ 20.0 s, exit 0
- `npm run build` → exit 0 (64 modules, 218.09 kB JS, 69.11 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 23.4 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): news system depth (typed topics, deadline warnings, rival headlines)
- Engine: `NewsItem.topic` with `topicForKey()` in `src/engine/news.ts` as the single key→topic
  mapping (19 known keys across contracts/market/rivals/finance/production/world; unknown →
  `world`). All emission paths stamp the topic (`applyEffect` emitNews and `announce()`).
- Enrichment: `licenceExpired` news carries the programme title; `stationBankrupt` the station
  name; `contractFulfilled/Failed` the advertiser; `productionCompleted` the title and quality;
  `starScandal` its title param — the feed never shows raw IDs.
- `warnContractDeadlines` in `src/engine/sim.ts` runs after the deadline judgement in `resolveDay`:
  an unfinished player contract announces `contractDeadline` exactly once at
  `deadlineDay − day === CONTRACT_DEADLINE_WARN_DAYS` (3), with advertiser, remaining broadcasts
  and deadline day. Rival-station and fulfilled contracts stay silent.
- Persistence: `topic` persists with the news list; `decodeSave` backfills missing topics via
  `topicForKey()` and defaults a missing feed to `[]`; SAVE_VERSION stays 1.
- UI: rivals-screen news feed with coloured topic badges (NEWS_FEED_SIZE 24), de/en topic labels
  and news strings, `.news-topic` pill styles.
- New `tests/news-depth.test.ts` — 14 tests: full key→topic mapping + unknown fallback; emit
  enrichment (licence expiry with explicit event day, bankruptcy station name); `announce()`
  appends dated topic news without touching the bus; deadline warning fires exactly once, skips
  fulfilled and farther-out contracts, never warns for rivals; rival headline gates verified
  against the real engine (builder loan at 30k cash, builder channel buy at 500k with quiet
  sub-threshold licences, aggressor 500k signing announced vs quiet 50k signing that still
  happens, 100k licence buy announced by title vs quiet 50k buy); save round-trip with topics
  deleted from the wire copy (backfill) and a missing-feed default.
- One typecheck failure on the first run, in the new test file only: spreading
  `Partial<Contract>` into a `: Contract` literal widens fields to `T | undefined` under
  noUncheckedIndexedAccess. Fixed both helpers (`makeOffer`, `playerContract`) with
  Object.assign; no engine or existing-test changes.

### Commands and results
- `npm run typecheck` → first run exit 1 (test-file TS2322/TS2741 above); after fixes exit 0
- `npm run build` → exit 0 (65 modules, 220.92 kB JS, 69.88 kB gzip)
- `npm run test` → 21 files, 148 tests passed, ≈ 19.8 s, exit 0 (balance suite included, 7/7)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.1 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): dynamic world-event expansion (8 new defs, cash + coverage effects)
- Engine: eight new world-event defs in `src/engine/worldEvents.ts` (16 total), each moving real
  simulation variables — no notification-only events (MASTER_SPEC §16):
  - `regulationFine` (weight 6, minDay 20): every alive station pays 1 500 €.
  - `taxRebate` (weight 5, minDay 30): every alive station receives 1 000 €.
  - `techBreakthrough` (weight 7): +0.25 coverage on every alive station.
  - `stormDamage` (weight 6): −0.2 coverage on one randomly picked alive station.
  - `unexpectedHit` (weight 9, needs an aired programme): +20 programme popularity, +6 genre
    popularity.
  - `starDeparture` (weight 9, needs an aired programme): −18 programme popularity, −2 station
    reputation for the flat-licence holder (`heldBy`, if any).
  - `productionBlunder` (weight 7, only while a production runs): producing station pays 1 200 €.
  - `sportsCraze` (weight 5): +10 popularity for the sports genre.
- New `Effect` kinds: `adjustCash` (deliberately unclamped — a fine can push a station into the
  red and the resolveDay bankruptcy check decides) and `adjustCoverage` (clamped to 0.25–10; the
  0.25 floor survives `stormDamage` hits on low-coverage stations). Coverage deltas are scaled to
  the small-multiplier reality (start 1), so ±0.2/0.25 ≈ 17–25% reach swing.
- News: `topicForKey` mapping for all eight keys (`finance`/`production`/`world`); eight new
  `news.*` strings in de.ts (source) and en.ts (mirror) with {amount}/{station}/{title}/{genre}
  placeholders. Instant defs carry no market modifier and stay off the ads "Marktlage" card by
  design.
- New `tests/world-events-expansion.test.ts` — 13 tests, all passed on the first run: cash
  effects incl. minDay gating and red-cash push; coverage effects incl. exactly-one-station pick
  with name param and the 0.25 floor; popularity effects incl. condition gating, `heldBy`
  reputation presence/absence, sports genre; production-blunder condition false→true with cash
  and params; same-seed determinism of the storm pick; `topicForKey` coverage for all new keys.
- Existing `tests/world-events.test.ts` needed no changes (its news keys are derived from
  `WORLD_EVENT_DEFS`); all 13 still pass. No existing test expectation was altered.
- Balance harness passed all 7 §10 targets unmodified with the new defs in the weighted pool
  (in-suite balance run 17158 ms). Documented in GAMEPLAY_MECHANICS.md §11; PROGRESS.md and
  TODO.md updated.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run build` → exit 0 (65 modules, 224.37 kB JS, 70.76 kB gzip)
- `npm run test` → 22 files, 161 tests passed, ≈ 18.0 s, exit 0 (incl. 7/7 balance in-suite)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.2 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): §11 production depth (marketing pushes, sequels, flop consequences)
- Engine (`src/engine/production.ts`, `sim.ts`, `events.ts`, `catalog.ts`), player-side only:
  - **Marketing pushes:** `marketingPush` command — 25 000 € (`MARKETING_PUSH_COST`), +8
    popularity (`MARKETING_PUSH_POPULARITY_DELTA`, clamped 0–100) on one own in-house title
    (`heldBy === station.id && inHouse === true`); `notInHouse`/`insufficientFunds` guards;
    `marketingPush` bus event → `production`-topic news; ledger entry.
  - **Sequels:** `startSequel` — 100 000 € (`SEQUEL_COST`), requires own in-house hit
    (quality ≥ 80; `notHit`), mid tier, genre inherited from parent, `parentId` lineage; at
    completion quality mean = parent quality + 6 (`SEQUEL_QUALITY_BONUS`) and popularity floor =
    parent popularity; the new title is `inHouse` and continues the parent's numbered chain.
  - **Flop consequences:** completed production with quality ≤ 25 (`PRODUCTION_FLOP_QUALITY`)
    costs the station 2 reputation and emits a `productionFlop` news item; hit path unchanged
    (≥ 80 → +3 reputation).
- Engine bug fix: `sequelTitle` in `src/engine/catalog.ts` used to stack suffixes on numbered
  parents (`Kette 2` → `Kette 2 2`); it now parses the trailing number and continues the chain
  (`Kette 2` → `Kette 3`). Found by the new chain-continuation test, fixed in the engine rather
  than weakening the expectation.
- Save: `decodeSave` backfills `parentId: null` for pre-sequel productions (SAVE_VERSION stays 1).
- Types/config: `Programme.inHouse?`, `ActiveProduction.parentId?`, `marketingPush` event,
  `startSequel`/`marketingPush` commands, `notInHouse`/`notHit` errors, four new config
  constants; `news.ts` topic mapping for `marketingPush`/`productionFlop`.
- UI: building screen "Eigene Eigenproduktionen" card — per-title genre/quality/popularity plus
  Marketing and Sequel buttons with disabled-state hints; new de/en strings incl. static
  `error.notInHouse`/`error.notHit` (App.tsx renders command-error toasts without params).
- New `tests/production-depth.test.ts` — 11 tests: marketing push cost/ledger/popularity/news,
  guard matrix at both helper and command level; sequel guards, cost, tier/genre/parentId
  inheritance, busy guard, numbered completion (`Grosser Wurf 2`), chain continuation
  (`Kette` → `Kette 2` → `Kette 3`, seed-robust via forced quality); flop 25 vs 26 boundary with
  reputation and news; parentId save round-trip incl. legacy backfill; same-seed snapshot
  determinism.
- Two test-side iterations (no engine impact): TS18046 on `legacy.state.productions` (unknown
  type — fixed with an explicit cast) and a chain test that first failed because the seeded sequel
  roll missed the 80 hit threshold (fixed by forcing `sequel.quality = PRODUCTION_HIT_QUALITY`);
  the chain failure then exposed the genuine sequelTitle engine bug above.
- Balance harness passed all 7 §10 targets unmodified (in-suite balance run 18867 ms).
  Documented in GAMEPLAY_MECHANICS.md §12; PROGRESS.md and TODO.md updated.

### Commands and results
- `npm run typecheck` → first run exit 1 (test-file TS18046 above); after fix exit 0
- `npm run test` → 23 files, 172 tests passed, ≈ 20.0 s, exit 0 (incl. 7/7 balance in-suite;
  production-depth 11/11)
- `npm run build` → exit 0 (65 modules, 229.07 kB JS, 71.83 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.1 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): historical progression (MASTER_SPEC §15)
- New `src/engine/history.ts`: five-era timeline from 1991 (analog1990 → digital2000 →
  streaming2010 → fragmented2020 → speculative2030); per-era genre deltas, coverage bump
  and ad-market factor (1.0/1.05/0.95/0.9/0.95); `eraForYear()`, `eraAdFactorFor()`,
  hash-based deterministic `genreJitter()` (Math.imul mixing of seed+year+genre index,
  not the state RNG stream) and `advanceHistory()`.
- `src/engine/sim.ts`: `advanceHistory(state)` runs in `resolveDay` between genre drift
  and production completion; `createGame` initialises `lastHistoryYear`/`currentEraId`.
  Yearly shift = ±3 genre jitter + `yearTrends` news; era change = genre deltas + coverage
  bump on all alive stations + era news; `lastHistoryYear` enforces exactly-once and the
  catch-up guard (year-jumping saves apply only the latest year + current era milestone).
- `src/engine/ads.ts`: `generateOffer` market factor now multiplied by `eraAdFactorFor`
  (derived, not persisted — no save migration for the factor).
- Types/save: `GameState.lastHistoryYear` + `currentEraId`; `decodeSave` backfills both
  (SAVE_VERSION stays 1). `news.ts`: `yearTrends` → `market`, four era keys → `world`;
  five de/en `news.*` strings added.
- New `tests/history.test.ts` — 12 tests: era boundaries (1991/1999/2000/2009/2010/2020/
  2030/2045), per-era ad factor, new-game init, jitter band + determinism over 25 seeds ×
  1992–2035 × all 17 genres, annual shift exactly once (rng.state untouched, one
  yearTrends, second call no-op), same-seed determinism, catch-up guard (1991 → 2005 in
  one step), 2000-era milestone (coverage +0.1 all stations, scifi delta = +6 + exact
  expected jitter), no era news inside the analog era, 366-day `advance` integration
  (state.day 367, one 1992 yearTrends), decodeSave backfill, new-key topic mapping.
- First run: 3 failures, all test-side day-arithmetic bugs
  (`START_YEAR * DAYS_PER_YEAR + 1` is day 726736, not day 366) and one wrong
  era-milestone expectation that ignored the year's jitter; fixed in the test file only
  (day = `DAYS_PER_YEAR + 1`; scifi expected as `scifiBefore + 6 + genreJitter(seed,
  2000, scifiIndex)` with toBeCloseTo). No engine changes.
- Balance harness passed all 7 §10 targets unmodified (in-suite balance run 18841 ms;
  only the day-366 yearly jitter falls inside the 400-day window, era milestones start
  day 3286). Documented in GAMEPLAY_MECHANICS.md §14; PROGRESS.md and TODO.md updated.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 24 files, 184 tests passed, ≈ 20.5 s, exit 0 (incl. 7/7 balance in-suite;
  history 12/12)
- `npm run test:balance` → 7/7 passed, ≈ 18.8 s, exit 0
- `npm run build` → exit 0 (66 modules, 232.16 kB JS, 72.93 kB gzip)
- `npm run test:e2e -- --workers=1` → 4/4 passed, ≈ 22.2 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): rival production depth (MASTER_SPEC §11)

### Change
- `src/engine/rivals.ts` — two new deterministic policy steps in `runRivalTurn` between
  `rivalProduces` and `rivalTakesLoan`, reusing the player-facing depth APIs:
  - `rivalSequels` (30-day cycle): skipped while the rival has a running job or owns
    `MAX_LICENSES_OWNED` (6) flat titles; requires cash ≥ 100k × reserve factor and
    cash − 100k ≥ working floor; starts a mid-tier sequel of the highest-quality in-house
    hit (quality ≥ 80) with no in-flight `parentId` reference.
  - `rivalMarketsTitles` (14-day cycle): same reserve/floor gates against 25k €; pushes the
    highest-prestige in-house title.
- New `tests/rival-production-depth.test.ts` — 11 tests covering both steps: cycle timing,
  best-hit / best-prestige selection, off-cycle no-ops, no-hit skip, busy guard, reserve/
  floor skips without loans, ownership cap, ledger/news effects. Test helpers clear market
  offers and disable the contract market so cash assertions stay isolated.
- No engine API, config, save or i18n changes (SAVE_VERSION stays 1; reuses the existing
  `marketingPush` news key).

### Commands and results
- `npm run typecheck` → exit 0
- `npx vitest run tests/rival-production-depth.test.ts` → 11/11 passed, ≈ 1.2 s, exit 0
- `npm run test` → 25 files, 195 tests passed, ≈ 20.7 s, exit 0 (incl. 7/7 balance in-suite;
  engine-hygiene green — no RNG/DOM/time in the new policy code)
- `npm run test:balance` → 7/7 passed, ≈ 17.5 s, exit 0, no expectation changes
  ("rivals stay viable through year 1" and "rivals stay alive without leaning on debt"
  still green with depth spending active)
- `npm run build` → exit 0
- `npm run test:e2e -- --workers=1` → 4/4 passed (boot, clock, save/load, offline),
  ≈ 22.2 s, exit 0
- iPhone device tests remain pending (no device evidence yet).

## 2026-12-09 (later): building-screen visual overhaul (pixel-art tower view)

### Change
- New `src/ui/tower/towerModel.ts` — pure, testable tower model: `buildTowerModel` derives
  lobby (level 0) + three channel floors (levels 1–3, owned or locked) + studio (level 4) +
  non-walkable mast; floor positions stay stable regardless of purchased channels.
  `planJourney(fromLevel, toLevel, reducedMotion)` returns `JourneyStep[]`
  (walkIn → ride → walkOut with 450 ms walks, 220 ms/floor rides, 260 ms ride minimum);
  reduced motion returns an empty plan for an instant jump. `onAirProgramme` resolves the
  current schedule block per channel via `blockAt`.
- New `src/ui/tower/TowerView.tsx` — inline SVG cross-section drawn with
  `shape-rendering: crispEdges`: building shell, central lift shaft, room doors, beacon,
  per-floor channel screens coloured by `screenColourFor(programmeId)`, walking character
  animated through the journey steps with `window.setTimeout` chains tracked in a ref
  (cleared on unmount and on re-selection; UI-side timers only — engine hygiene test
  untouched and green).
- New `src/ui/tower/TowerHUD.tsx` — retro CRT HUD: scanline TV preview of the current
  on-air programme (or off-air state), cash, viewers from the latest day report (no-data
  fallback), clock from `cellLabel` + `formatDateShort`.
- `src/ui/screens/BuildingScreen.tsx` rewritten around the tower view: floor-dependent
  detail panel, all existing actions preserved (buy channel, transmission upgrade,
  production start, marketing push, sequel, daily costs). Simulation, engine and save
  format unchanged.
- i18n: 14 new `tower.*` keys in de.ts (source) and en.ts; CSS: tower section appended to
  styles.css (SVG max-width 340 px, ≥ 44 px floor touch targets, `prefers-reduced-motion`
  disables beacon blink and lift/character transitions).

### New tests
- `tests/tower-model.test.ts` — 11 tests: floor order/kind/level stability, owned/walkable
  flags, position stability across 0–3 purchased channels, `floorById`/`defaultFloorId`,
  `floorLabel` for every kind, `onAirProgramme` with a placed block, `planJourney`
  (null for same level, phase order and durations, adjacent-floor ride minimum, downward
  moves, reduced-motion empty plan).
- `e2e/building.spec.ts` — 4 tests: tower renders with six floors and lobby selected,
  floor selection moves the character (data-level attributes) and updates the detail
  panel plus keyboard access on the mast, all floor targets ≥ 44 px tall, and a 320 px
  viewport without horizontal overflow. Comparison screenshots written to gitignored
  `artifacts/visual/` (private, never committed).

### Test-side iterations (no engine/UI impact)
- TS2352 on the journey-step tuple destructuring in TowerView.tsx — replaced the cast
  with individual indexed accesses (`steps[0]!` … `steps[2]!`).
- One tower-model test initially failed because `placeProgramme` was called with the wrong
  argument order (it is `(schedule, channel, cell, programmeId, durationMin)`); fixed in
  the test only.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 26 files, 206 tests passed, exit 0 (incl. 11/11 new tower-model tests,
  7/7 balance in-suite)
- `npm run build` → exit 0 (69 modules, 242.90 kB JS, 76.20 kB gzip)
- `npm run test:e2e -- --workers=1` → 8/8 passed (4 existing app + 4 new building specs),
  ≈ 29.5 s, exit 0
- iPhone device tests remain pending (no device evidence yet).
## 2026-12-09 (later): visual overhaul v2 — illustrated tower scene + retro HUD
Simon rejected the v1 tower (commit 826e061) as a flat dark placeholder that does not
meet visual acceptance. This package replaces it with a colourful illustrated
pixel-art cutaway scene; original artwork only.

### Changes
- `src/ui/tower/TowerView.tsx` rewritten as an illustrated scene: daylight sky with
  sun/clouds, city skyline silhouettes, brick facade with pillars, ground with
  sidewalk/road, per-floor coloured interiors (cream lobby with reception desk,
  monitor, plant and carpet; blue channel floors with three CRT monitors and an
  on-air lamp; tan locked floors with crates and a "to let" sign; purple studio
  with cyclorama, light beam, camera and ON AIR sign), brass lift doors, wooden
  room doors, red/white striped mast with beacon, gold lift car and a more
  detailed 18 px employee sprite (hair/face/shirt/pants/shoes, eye dot).
  Added a `.tower-char-bob` idle animation (nested `g`, so the facing `scale`
  parent is unaffected). Fixed the dead-code double `setChar` in the
  reduced-motion path (redundant `inLift: true === false ? true : false` call
  removed). Pure model, planJourney timings, data attributes and all e2e hooks
  unchanged.
- `src/ui/tower/TowerHUD.tsx` markup unchanged (all `data-testid` hooks intact);
  restyled via CSS to a compact retro dashboard.
- `src/ui/styles.css` tower section restyled: dark warm bevelled panels for
  tower view and HUD, smaller CRT bezel (104 px / 64 px), amber LCD stat rows
  (`#ffd35e` on `#14100c`), uppercase muted labels, SVG max-width 340 → 420 px,
  `char-bob` keyframes disabled under `prefers-reduced-motion`.
- `e2e/building.spec.ts`: new fifth test captures a 1280×800 desktop full-page
  screenshot (`artifacts/visual/building-desktop.png`) for desktop-size
  comparison; mobile captures unchanged.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 26 files, 206 tests passed, exit 0 (engine hygiene green —
  all animation remains UI-side)
- `npm run build` → exit 0 (69 modules, 246.12 kB JS, 77.09 kB gzip,
  10.39 kB CSS)
- `npm run test:e2e -- --workers=1` → 9/9 passed (4 app + 5 building specs),
  ≈ 28.2 s, exit 0

### Visual acceptance: NOT granted
- Vision is unavailable in this environment: the model cannot process image
  input, so the new scene could not be visually compared against the private
  1991 DOS reference screenshots (`references/mad-tv/private-research/screenshots/`)
  or the freshly captured mobile/desktop screenshots. Comparison captures exist
  in gitignored `artifacts/visual/` (building-initial.png,
  building-studio-selected.png, building-desktop.png, building-320px.png) but
  remain human-review only. This package must not be marked visually accepted
  until Simon reviews the captures.
## 2026-12-11 increment: schedule screen visual overhaul
Retro TV-guide board restyle of the schedule screen — CSS/UI only; simulation,
engine commands and the save format are untouched.

### Changes
- `src/ui/screens/ScheduleScreen.tsx`: daypart band row inside the board
  (`sched-board`) built from `DAYPARTS`, with a leading gap spanning the
  unmapped early cells; own-production blocks marked via `data-owned`
  (`programme.heldBy === player.id`); `placing` class on the grid track while a
  placement is armed; `data-testid="sched-block"` hooks added. Typecheck fix:
  `DAYPARTS[0]!` under `noUncheckedIndexedAccess` (TS2532).
- `src/ui/styles.css`: schedule section restyled to the tower-v2 retro palette
  — bevelled board and meter panels (`#14100c` / `#241d15`, bevel
  `#4a4034 #171310 #171310 #4a4034`), hatched dead-air cells, bevelled genre
  blocks with inset highlight/shadow, gold ring on own blocks (`#ffd35e`),
  amber `now-line`, highlighted tap targets in placing mode, daypart chips;
  `.sheet` bottom-sheet restyled to the same warm panel treatment.
- `e2e/schedule.spec.ts` (new, 4 tests): retro board + daypart band + meter
  visible with German labels; deterministic placement flow (market → "Gratis"
  filter → "Planen" → tap first cell → block with `data-owned="false"` →
  sheet opens with "Qualität" → closes); 1280×800 desktop capture; 320×700
  viewport with board horizontal scroll but no page overflow.

### Commands and results
- `npm run typecheck` → exit 0 (after the one TS2532 fix above)
- `npm run test` → 26 files, 206 tests passed, exit 0 (19.67 s)
- `npm run build` → exit 0 (69 modules, 246.61 kB JS, 77.22 kB gzip,
  11.26 kB CSS, 2.99 kB gzip)
- `npm run test:e2e -- --workers=1` → 13/13 passed (4 app + 5 building +
  4 new schedule specs), ≈ 31.9 s, exit 0

### Visual acceptance: NOT granted
- Vision is unavailable in this environment, so the restyle could not be
  compared against the private 1991 DOS reference screenshots or the fresh
  captures. Comparison captures exist in gitignored `artifacts/visual/`
  (schedule-mobile.png, schedule-sheet.png, schedule-desktop.png,
  schedule-320px.png) and remain pending Simon's manual review. This package
  must not be marked visually accepted until then.

## 2026-12-12 increment: retro restyle of the remaining screens and app shell
CSS-only conversion of the last cool-palette UI (market/ads/finance/rivals and
the global chrome) to the warm retro palette already used by the tower v2 panel
and the schedule board. Simulation, engine commands and the save format are
untouched; no markup changes.

### Changes
- `src/ui/styles.css`:
  - `:root` palette swap: `--bg #14100c`, `--panel #241d15`, `--panel-2
    #2c241a`, `--text #e9e1d1`, `--muted #a08c62`, `--accent #ffd35e`,
    `--line #3a2f22` (semantic danger/ok/warn and accent-ink kept).
  - Header/nav brass trim: 2px `#4a4034` border on `.app-header`
    (bottom) and `.app-nav` (top).
  - LCD treatment for `.header-clock` and `.header-cash`: `#14100c` background,
    `1px solid #3a2f22`, 4px radius, gold `#ffd35e` text.
  - Bevel treatment (tower-v2 style `#4a4034 #171310 #171310 #4a4034`, 6px
    radius) on `.card`, `.item-row` and `.overlay-card`; `.btn` border
    `#4a4034`; `.btn.primary` gold bevel `#ffe49a #b8933a #b8933a #ffe49a`.
  - Minor: `.toast` radius 6px, `.overlay` backdrop warm `rgba(10,8,6,0.88)`.
  - Variable-driven components (speed/lang buttons, filter chips, chips,
    badges, save menu, slot rows, news separators) inherit the new palette
    automatically; semantic topic accents (e.g. production blue) and the CRT
    glass `#10141c` kept intentionally.
- `e2e/retro-screens.spec.ts` (new, 6 tests): shell computed-style checks
  (nav/cash/clock backgrounds, brass border, gold active nav), market rows on
  the retro panel, ads + finance screens, rivals station cards/badges, 320×700
  no-page-overflow across all four restyled screens, 1280×800 desktop capture.
  One spec-side fix during verification: the rivals "Nachrichten" assertion
  hit a strict-mode violation (the empty-feed text also matches) and was
  narrowed to `getByRole('heading', …)`.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 26 files, 206 tests passed, exit 0 (18.42 s)
- `npm run build` → exit 0 (69 modules, 246.61 kB JS / 77.22 kB gzip,
  11.55 kB CSS / 3.02 kB gzip, 1.54 s)
- `npm run test:e2e -- --workers=1` (run 1) → 18/19 passed, 1 failed
  (strict-mode locator bug in the new spec), exit 1 (39.1 s)
- `npm run test:e2e -- --workers=1` (run 2, after the spec fix) → 19/19
  passed (4 app + 5 building + 6 retro-screens + 4 schedule specs), 38.0 s,
  exit 0

### Visual acceptance: NOT granted
- Vision is unavailable in this environment, so the restyle could not be
  compared against the private 1991 DOS reference screenshots or the fresh
  captures. Comparison captures exist in gitignored `artifacts/visual/`
  (retro-shell-mobile.png, retro-market-mobile.png, retro-ads-mobile.png,
  retro-finance-mobile.png, retro-rivals-mobile.png, retro-320px.png,
  retro-desktop.png) and remain pending Simon's manual review — together with
  the tower v2 and schedule captures. This package must not be marked
  visually accepted until then.

## 2026-12-12 increment: tower employee animation enrichment
SVG/CSS-only pass on the building screen: a shared rect-based `EmployeeSprite`
component (palette-parameterised), a hard-stop CSS walk cycle (leg/arm frames
at 0.44 s, activated by the existing `walkIn`/`walkOut` phases), an idle eye
blink on top of the existing bob, and a receptionist NPC colleague in the
lobby. `towerModel.ts`, the engine, the simulation and the save format are
untouched; all existing `data-testid`/`data-phase`/`data-level` hooks are
preserved.

### Changes
- `src/ui/tower/TowerView.tsx`:
  - New `EmployeePalette` + `EMPLOYEE_PALETTE` (player employee) /
    `NPC_PALETTE` (receptionist) and a shared `EmployeeSprite` component
    (hair/face/eye/shirt/arm/two leg groups as crisp rects).
  - Walking employee now uses the shared sprite and gains the
    `tower-char-walking` class while `phase` is `walkIn`/`walkOut`.
  - Lobby gains a receptionist NPC (`data-testid="tower-npc"`) behind the
    reception desk, idle with a 370 ms animation offset so her bob/blink are
    desynchronised from the main employee.
- `src/ui/styles.css`:
  - Walk-cycle keyframes `emp-step-l`/`emp-step-r`/`emp-arm-swing`
    (hard-stop 0–49 % / 50–100 % keyframes keep the pixel steps crisp),
    scoped to `.tower-char-walking`.
  - Idle variation `emp-blink` (3.4 s period) on `.tower-emp-eye`.
  - `prefers-reduced-motion` block extended: `.tower-emp-eye` and the three
    `.tower-char-walking .tower-emp-*` selectors added to `animation: none`.
- `e2e/tower-animation.spec.ts` (new, 2 tests): lobby NPC presence + idle
  blink computed style + capture; walk-cycle assertions (idle → walking class
  during the studio journey, `animation-name: emp-step-l` on the leg via
  polling, back to idle afterwards) + capture.

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 26 files, 206 tests passed, exit 0 (19.15 s) — towerModel
  unchanged, so no unit-test changes were needed
- `npm run build` → exit 0 (69 modules, 247.43 kB JS / 77.57 kB gzip,
  12.28 kB CSS / 3.16 kB gzip, 1.46 s)
- `npm run test:e2e -- --workers=1` → 21/21 passed (4 app + 5 building +
  6 retro-screens + 4 schedule + 2 tower-animation specs), 41.6 s, exit 0

### Visual acceptance: NOT granted
- Vision is unavailable in this environment, so the animation could not be
  compared against the private 1991 DOS reference screenshots. Comparison
  captures exist in gitignored `artifacts/visual/` (tower-npc-lobby.png,
  tower-walk-cycle.png) and remain pending Simon's manual review — together
  with the tower v2, schedule and retro captures. This package must not be
  marked visually accepted until then.

## 2026-12-12 increment: pixel-font pass (display/HUD text)
Press Start 2P (SIL OFL 1.1) is bundled as the display font and applied to
display/HUD text only; all body copy, buttons, lists and grid text stay on
the readable system stack. Engine, simulation, save format and all UI logic
are untouched — CSS, one font asset, one license file.

### Changes
- `src/ui/fonts/PressStart2P-Regular.ttf` (new): OFL-1.1 font binary fetched
  from `https://github.com/google/fonts/tree/main/ofl/pressstart2p`,
  Vite-bundled as a hashed asset (118.20 kB); the service worker's cache-first
  runtime fill caches it after the first online load (offline e2e still green).
- `public/assets/fonts/OFL-PressStart2P.txt` (new): the full OFL licence text,
  per the LICENSES.md font policy location.
- `src/ui/styles.css`: new `@font-face` + `--font-pixel` variable; pixel font
  applied to `.app-name` (11 px, ellipsis-guarded), `.header-clock` (12 px),
  `.header-cash` (9 px), `.section-title` (10 px), `.hud-crt-label` (7 px) and
  `.hud-stat` (9 px, value span now wraps instead of nowrap so long fallback
  strings fit the narrow HUD column at 320 px).
- `e2e/pixel-font.spec.ts` (new, 2 tests): `document.fonts.check` proves the
  font actually loads; computed-style assertions that display text uses
  Press Start 2P while `body` does not; building-HUD pixel font plus a 320 px
  no-overflow check; two captures.
- `LICENSES.md`: font policy entry replaced with the actual bundle
  (name, copyright, OFL-1.1, provenance URL, bundling/caching details).

### Commands and results
- `npm run typecheck` → exit 0
- `npm run test` → 26 files, 206 tests passed, exit 0 (19.32 s) — no engine or
  model changes, so no unit-test changes were needed
- `npm run build` → exit 0 (69 modules, 247.43 kB JS / 77.57 kB gzip,
  12.68 kB CSS / 3.30 kB gzip, plus 118.20 kB font asset, 1.63 s)
- `npm run test:e2e -- --workers=1` → 23/23 passed (4 app + 5 building +
  6 retro-screens + 4 schedule + 2 tower-animation + 2 pixel-font specs),
  43.6 s, exit 0 — including the offline service-worker test

### Visual acceptance: NOT granted
- Vision is unavailable in this environment, so the typography could not be
  compared against the private 1991 DOS reference screenshots. Comparison
  captures exist in gitignored `artifacts/visual/` (pixel-font-mobile.png,
  pixel-font-hud-320.png) and remain pending Simon's manual review — together
  with the tower v2, schedule, retro and animation captures. This package must
  not be marked visually accepted until then.

## 2026-12-13 increment: era display + classic mode (MASTER_SPEC §15 follow-up)
Era badge in the app header (current era label under the date, "Klassik · 90er"
in classic games) and an opt-in classic mode that keeps a game permanently in
the 1990s analog era while the calendar keeps advancing. Engine changes are
additive: `GameState.classic`, `eraForState`, the classic `advanceHistory`
guard, `createGame(seedText, classic = false)` and a `classic ?? false` save
backfill (SAVE_VERSION stays 1). The default (non-classic) path is untouched —
the 7/7 balance suite passes unmodified.

### Changes
- `src/engine/types.ts` — required `classic: boolean` on `GameState`.
- `src/engine/history.ts` — `eraForState(state)` (classic → analog 1990 era);
  `eraAdFactorFor` routes through it so classic games keep the 1.0 analog ad
  factor past 2000; `advanceHistory` early-returns in classic after updating
  `lastHistoryYear` (no jitter, no era news, RNG stream untouched, idempotent).
- `src/engine/sim.ts` — `createGame(seedText, classic = false)`.
- `src/engine/serialize.ts` — `decodeSave` backfills `classic ?? false`.
- `src/app/gameStore.ts` — `newGame` pass-through for the classic flag.
- `src/ui/App.tsx` — era badge (`data-testid="era-badge"`) in the header title
  column; game-over restart preserves `state.classic`.
- `src/ui/SaveMenu.tsx` — classic toggle (`data-testid="classic-toggle"`).
- `src/ui/i18n/de.ts` + `en.ts` — `menu.classic` + six `era.*` labels;
  `src/ui/styles.css` — `.header-era` pill, `.classic-toggle` row.
- `tests/era-classic.test.ts` (new, 7 tests): default/opt-in init, era pinning
  at year 2020, analog ad factor 1.0 past 2000 (regular game 1.05 contrast),
  `advanceHistory` no-op (RNG state, genre snapshot and news length unchanged,
  idempotent), catch-up jump to 2035 safety, regular-game contrast, save
  round-trip + legacy backfill.
- `e2e/era-classic.spec.ts` (new, 3 tests): era badge shows "Analog · 90er";
  classic toggle → "Klassik · 90er" badge + "Dienstag, 1. Januar 1991" reset;
  320 px no-overflow. Captures in gitignored `artifacts/visual/era-*.png`.

### Commands and results
- `npm run typecheck` → exit 0. Note: the first run failed (exit 1,
  `src/ui/i18n/de.ts(33,2): TS1136` plus cascading TS1005 errors) because an
  earlier edit had corrupted de.ts with a literal `<arg_value>` artifact that
  replaced three era keys; repaired in source, a repo-wide grep confirmed no
  other file carried the artifact, and the re-run was clean.
- `npm run test` → 27 files, 213 tests passed, exit 0 (19.35 s) — includes the
  7 new era-classic tests and the 7/7 balance targets in-suite.
- `npm run build` → exit 0 (69 modules, 248.48 kB JS / 77.93 kB gzip,
  13.04 kB CSS / 3.37 kB gzip, plus the 118.20 kB font asset).
- `npm run test:e2e -- --workers=1` → 26/26 passed (4 app + 5 building +
  6 retro-screens + 4 schedule + 2 tower-animation + 2 pixel-font + 3
  era-classic specs), 45.7 s, exit 0 — including the offline
  service-worker test.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment, so the era badge could not be
  compared against the private 1991 DOS reference screenshots. Comparison
  captures exist in gitignored `artifacts/visual/` (era-*.png) and remain
  pending Simon's manual review — together with the tower v2, schedule, retro,
  animation and pixel-font captures. This package must not be marked visually
  accepted until then.

## 2026-12-12 increment: supplied artwork integration + door-crossing room entry
The five user-supplied generated webp scenes are implemented directly (tower
backdrop with HTML overlay hitboxes; player-office, boss-office, archive and
schedule interiors) and room entry follows the corrected behaviour: a floor
tap plans walk → lift → walk-to-door → door crossing (`planRoomEntry`), the
illustrated room opens only after the crossing completes, exiting returns the
character to the doorway, locked floors deliver to the lift without a room,
and reduced motion jumps straight in. Each interior carries at least two
interactive gimmicks with on/off fx state.

### Changes
- `src/ui/tower/roomArt.ts` (new) — artwork layout constants (provisional
  coordinates), `roomArtForFloor` mapping, `ROOM_GIMMICKS`.
- `src/ui/tower/RoomView.tsx` (new) — room panel (`room-panel`/`room-view`
  testids, `data-room`), gimmick buttons (`aria-pressed` + `is-on`), exit.
- `src/ui/tower/towerModel.ts` — `planRoomEntry` with walkIn/ride/walkToDoor/
  crossDoor phases and reduced-motion handling.
- `src/ui/tower/TowerView.tsx` — `.tower-art` with `img.tower-art-bg`
  (tower.webp) and overlay `.tower-hitbox` buttons; character
  `data-phase`/`data-level`/`data-atdoor`; crossing class.
- `src/ui/screens/BuildingScreen.tsx` — travel state machine; room opens in
  `handleArrive` after crossDoor only for floors with an interior; tower
  section hidden while inside a room.
- `src/ui/i18n/de.ts` + `en.ts` room strings; `src/ui/styles.css` room/gimmick
  styles and `min-height: 44px` on `.tower-hitbox`.
- `tests/room-art.test.ts` (new, 14 tests); `tests/tower-model.test.ts` and
  `tests/i18n.test.ts` updated.
- `e2e/room-entry.spec.ts` (new, 7 tests); `e2e/building.spec.ts` and
  `e2e/tower-animation.spec.ts` updated for the artwork backdrop and the
  post-journey room opening (room-exit steps after floor taps).

### Mid-run failures and fixes (no loosened checks)
- e2e "every floor tap target is at least 44 px tall" measured 35.8 px — the
  artwork bands are ~36 px tall on a 390 px phone. Fixed in source with
  `min-height: 44px` on `.tower-hitbox` (test expectation unchanged).
- e2e gimmick toggle hung 60 s on the second pointer click: the active shake
  animation keeps the bounding box moving so Playwright's stability check
  never settles. The test now activates via `focus()` + Enter (equivalent to
  a real second tap); first click stays a real pointer click.
- A typecheck TS2367 (dead `crossDoor` comparison inside the narrowed
  walking branch in TowerView) was removed from source; a float-rounding
  assertion in room-art.test.ts got a 1e-9 tolerance (96 − 2·15.2 + 15.2).

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → 28 files, 232 tests passed, exit 0 (incl. 14 new
  room-art tests and the 7/7 balance targets in-suite).
- `npm run build` → exit 0 (15.48 kB CSS, 247.13 kB JS).
- `npm run test:e2e -- --workers=1` → **33/33 passed** (4 app + 5 building +
  6 retro-screens + 4 schedule + 2 tower-animation + 2 pixel-font + 7
  room-entry), 1.2 m, exit 0 — including the offline service-worker test.
  Captures in gitignored `artifacts/visual/` (room-schedule-entered.png,
  tower-artwork.png, …).

### Visual acceptance: NOT granted
- Vision is unavailable in this environment, so all tower overlay and room
  hitbox coordinates are **provisional** and could not be compared against
  the private 1991 DOS reference screenshots or the supplied artwork. This
  package must not be marked visually accepted until Simon's manual review;
  real iPhone tests remain pending device evidence.

## 2026-12-12 increment: schedule advertising visualization
The schedule screen now visualises ad contracts chronologically over the
programme plan: an ad-plan card above the board lists every signed contract
with covered/required block counts, deadline day and progress bar; each
scheduled cell carries a gold `.ad-dot` badge with the number of qualifying
contracts (`data-ads`), and the block sheet names the advertisers whose
contracts a block fulfils. A new pure engine helper `src/engine/scheduleAds.ts`
computes the block→contract mapping from the existing forecast/eligibility
APIs; no GameState or save changes (SAVE_VERSION stays 1).

### Changes
- `src/engine/scheduleAds.ts` (new) — `scheduleAdBlockKey`, `scheduleAdPlan`
  (qualifying contracts per block, covered blocks per contract; open
  contracts only; deterministic, no mutation; engine-hygiene pass).
- `src/ui/screens/ScheduleScreen.tsx` — `sched-ad-plan` card with
  `sched-ad-row` per contract, `data-ads` + `.ad-dot` badge on cells,
  qualifying-advertisers kv row in the block sheet.
- `src/ui/i18n/de.ts` + `en.ts` — `schedule.ads.title`,
  `schedule.ads.covered`, `schedule.ads.qualifies` (de/en parity green).
- `src/ui/styles.css` — `.ad-dot` badge style.
- `tests/schedule-ads.test.ts` (new, 6 tests) — coverage computation,
  exclusions (completed/expired/foreign), multi-contract blocks,
  determinism with a state JSON snapshot.
- `e2e/schedule.spec.ts` — 2 new tests: badge-attribute presence on placed
  blocks (structural, threshold-independent) and the day-4 flow (wait for
  the first offers at 4× speed, sign a contract, verify advertiser,
  deadline and 0-progress on the ad-plan card; capture
  `artifacts/visual/schedule-ads.png`).

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → 29 files, 238 tests passed, 22.79 s, exit 0 (incl. the
  6 new schedule-ads tests).
- `npm run build` → exit 0 (vite 5.4.21, 72 modules, JS 249.24 kB /
  78.21 kB gzip, CSS 15.68 kB / 3.88 kB gzip, font asset 118.20 kB, 1.75 s).
- `npm run test:e2e -- --workers=1` → **35/35 passed** (33 existing + 2 new:
  badge attribute 1.3 s, day-4 ad-contract preview 37.2 s), 1.8 m, exit 0.

No mid-run failures this session — all four gates passed on the first run.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment, so the new ad-plan card and
  badges could not be compared against the private 1991 DOS reference
  screenshots. The capture exists in gitignored `artifacts/visual/`
  (schedule-ads.png) and remains pending Simon's manual review — this
  package must not be marked visually accepted until then.

## 2026-12-12 increment: mobile usability pass (MASTER_SPEC §19, browser-verifiable subset)
Every rendered control on all six screens plus the save-menu overlay is now
audited in e2e against the 44×44 px touch minimum and horizontal clipping,
with a documented allowlist for the dense schedule-board cells/blocks and the
decorative room hotspots. The CSS was fixed to raise sub-44px controls
(header speed/lang buttons, `.btn`/`.btn.small`, placing banner, filter
chips, slot actions, save-menu actions), the header now wraps instead of
clipping, landscape got a compact media query + manifest `orientation:
"any"`, and a 320 px audit guards against overflow/clipping on narrow
phones. Haptics were skipped (not verifiable in Chromium e2e). No
GameState/save changes (SAVE_VERSION stays 1); simulation untouched.

### Changes
- `e2e/mobile-usability.spec.ts` (new, 3 tests) — `auditTouchTargets` helper
  (size + clipping, allowlist `.cell, .block, .room-hotspot`, scrollable-
  ancestor clipping exemption), all-screen audit at 390×844 incl. save menu,
  320×568 no-overflow/no-clipping audit, 844×390 landscape audit.
- `src/ui/styles.css` — 44 px minimums on `.speed-btn`, `.lang-btn`, `.btn`
  (min-width), `.btn.small`, `.placing-banner button`, `.filter-chip`,
  `.slot-actions button`, `.save-menu-actions button`; `flex-wrap` on
  `.header-row`/`.header-controls`; `touch-action: manipulation` on
  `button`; `overscroll-behavior` containment on `.app-main`/`.grid-wrap`;
  classic-toggle checkbox 18→24 px; landscape media query
  (`orientation: landscape and max-height: 500px`).
- `public/manifest.webmanifest` — `orientation: "portrait"` → `"any"`
  (§19 landscape support).

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 72 modules, CSS 16.13 kB /
  3.95 kB gzip, JS 249.24 kB / 78.21 kB gzip, font 118.20 kB, 1.70 s).
  First targeted e2e run failed against a stale dist (old 32 px controls
  still served); resolved by the documented build-before-e2e lifecycle.
- `npm run test:e2e -- --workers=1 mobile-usability.spec.ts` → **3/3
  passed** (7.5 s), exit 0 (after two source-side refinements: the
  scrollable-ancestor clipping exemption, see below).
- `npm run test` → 29 files, 238 tests passed, 22.20 s, exit 0.
- `npm run test:e2e -- --workers=1` → **38/38 passed** (35 existing + 3 new:
  touch audit 1.6 s, 320 px 1.5 s, landscape 1.6 s), 1.9 m, exit 0.

Mid-run issues (all resolved in source, no test expectations loosened):
- Stale `dist` served by `vite preview` made the first targeted run fail on
  pre-fix control sizes; fixed by running `npm run build` first.
- False-positive clipping on the loan-amount filter-chip row and the genre
  `<select>` inside horizontally scrollable containers; fixed by exempting
  controls with an `overflow-x: auto/scroll` ancestor up to `body` (they are
  reachable by scrolling).

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; the three new captures in
  gitignored `artifacts/visual/` (mobile-touch-audit-390.png,
  mobile-usability-320.png, mobile-landscape-844x390.png) are unreviewed and
  this package must not be marked visually accepted until Simon's manual
  review. Real iPhone device testing remains pending hardware evidence.

## 2026-12-13 increment: statistics screen (MASTER_SPEC §21)
The seventh screen (Statistik/Statistics) shows the player's day-by-day history
as inline-SVG line charts (viewers, market share, ad revenue vs. costs with a
dashed zero line, and cash) over 30/90/all-day ranges, plus a summary card
(valuation, coverage, reported days), the in-house production record (hits,
flops, best title using the exported quality thresholds) and a current
station-comparison list. Backed by a new pure engine helper `src/engine/stats.ts`
(engine-hygiene scan clean); no GameState/save changes (SAVE_VERSION stays 1),
simulation untouched.

### Changes
- `src/engine/stats.ts` (new) — `reportSeries` (per-metric arrays from
  `state.reports`), `stationSnapshots` (per-station values with player flag),
  `productionRecord` (hit/flop/best via `PRODUCTION_HIT_QUALITY`/
  `PRODUCTION_FLOP_QUALITY`, in-house player titles only).
- `src/ui/screens/StatsScreen.tsx` (new) — dependency-free chart component
  (dot markers ≤ 45 points, polyline from 2 points, zero line, day labels,
  legend), range chips with `aria-pressed` (default 90 days), empty states,
  summary/production/station-comparison cards.
- `src/ui/App.tsx` — seventh nav entry `stats`; `src/ui/i18n/de.ts`/`en.ts` —
  `nav.stats` + 21 `stats.*` keys each (parity test green).
- `src/ui/styles.css` — `.chart-card`/`.chart-svg`/`.chart-days`/
  `.chart-legend`/`.legend-dot`; nav fix: `.app-nav { overflow-x: auto }` +
  `.nav-btn { flex: 1 0 auto; min-width: 44px }` so the seventh button is not
  clipped at 320 px.
- `tests/stats.test.ts` (new, 7 tests) — series mapping, snapshot coverage and
  value copy, hit/flop/best counting, exclusions (market/rival/unheld), purity
  + determinism via state JSON snapshots.
- `e2e/stats.spec.ts` (new, 3 tests) — day-1 empty state, charts + range-chip
  toggle after the first resolved day (4× speed), 320 px fit with capture.
- `e2e/mobile-usability.spec.ts` — NAV_BUTTONS extended to seven screens.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, CSS 16.66 kB / 4.05 kB
  gzip, JS 256.32 kB / 80.05 kB gzip, 1.71 s; rebuilt after the nav CSS fix,
  CSS hash index-DgQUERNv.css).
- `npm run test` → 30 files, 245 tests passed, 22.23 s, exit 0.
- `npm run test:e2e -- --workers=1` (first full run) → **40 passed, 1 failed**,
  exit 1: `e2e/mobile-usability.spec.ts:86 'keeps every screen free of
  overflow and clipping at 320 px'` with problems
  `["button.nav-btn is 40×48 (minimum 44×44)", "button.nav-btn is clipped
  horizontally"]` on the Sendeplan screen. Root cause: seven `.nav-btn { flex:
  1 }` buttons at 320 px could not shrink below label width (`min-width: auto`
  = min-content) and `.app { overflow: hidden }` hid the page overflow, so the
  last button clipped while the scrollWidth check passed. Fixed in source via
  the scrollable-nav CSS above (the audit's documented scrollable-ancestor
  exemption applies); no test expectations loosened.
- After the fix + rebuild: `npm run test:e2e -- --workers=1` → **41/41
  passed** (38 existing + 3 new), 2.3 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; the new capture in gitignored
  `artifacts/visual/` (stats-320.png) is unreviewed and this package must not
  be marked visually accepted until Simon's manual review. Real iPhone device
  testing remains pending hardware evidence.

## 2026-12-13 increment: world-event expansion batch 2 (MASTER_SPEC §16)
Eight additional simulation-affecting world-event defs (16 → 24 of §16's 100+):
writersStrike (day 25+, −1800 € per distinct producing station), piracyWave
(−10 popularity on the top-audience show), electionUncertainty (day 40+, 6-day
adFactor × 0.9), rerunMarathon (−12 fatigue relief on up to 3 aired titles,
safe under the existing Math.max(0, …) guards), tasteShift (+6/−6 on two
shuffled genres), publicBacklash (−2 reputation on the top station),
satelliteDishCraze (+0.06 coverage for all alive stations) and summerSlump
(−4 popularity on every aired show). All eight reuse the existing seven effect
kinds and the seeded RNG helpers only — no engine API expansion, no save
migration (active events persist defId/params/modifier inline; SAVE_VERSION
stays 1). News topics mapped for all 8 new keys and de/en strings added;
RivalsScreen genre-param translation generalized to `genre`/`genreUp`/
`genreDown`.

### Changes
- `src/engine/worldEvents.ts` — 14 new balance constants and 8 new
  `WorldEventDef` entries after `sportsCraze`. One source-side typing fix
  during implementation: `tasteShift` array destructuring produced
  `Genre | undefined` under `noUncheckedIndexedAccess`; replaced with indexed
  access + non-null assertion (test expectations untouched).
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (writersStrike → finance; electionUncertainty, tasteShift → market;
  piracyWave, rerunMarathon, publicBacklash, satelliteDishCraze, summerSlump →
  world).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each in the
  established humorous-1990s tone (parity + non-empty tests green).
- `src/ui/screens/RivalsScreen.tsx` — news feed translates `genreUp`/
  `genreDown` params via `genreLabel` alongside the existing `genre` key.
- `tests/world-events-expansion-2.test.ts` (new, 12 tests) — exact delta
  assertions per def, condition gating before/after state setup, minDay
  behavior, params shape, same-seed determinism for tasteShift and
  rerunMarathon, and `topicForKey` mappings.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → 31 files, 257 tests passed, exit 0 (30/245 baseline + 1
  file / 12 new tests; balance suite unmodified and green in-suite).
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, CSS 16.66 kB, JS
  259.77 kB).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.3 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment. This package adds no new screens
  or captures (only news-feed strings and a generalized genre-label
  translation); no visual acceptance is claimed. Real iPhone device testing
  remains pending hardware evidence.

## 2026-12-13 increment: satellite coverage expansion (MASTER_SPEC §14)
Third expansion lever next to channels and the transmitter mast: a one-time
satellite uplink. `buySatellite` costs 500 000 €, adds +0.75 coverage and a
permanent +350/day premium folded into the transmitter line (bills under the
existing `Senderbetrieb` ledger label); coverage feeds reach, rival
competition and valuation, so the lever also raises loan capacity. No era
gating. SAVE_VERSION stays 1 (`decodeSave` backfills `satellite ?? false`).
Builder rivals buy the uplink once channels and mast are maxed and cash ≥
1M (SATELLITE_COST × BUILDER_RESERVE 2.0), announced as `rivalSatellite`.

### Changes
- `src/engine/types.ts` — `Station.satellite`, `Command` variant
  `buySatellite`, `CommandError` reason `alreadyHasSatellite`.
- `src/engine/config.ts` — `SATELLITE_COST` 500 000, `SATELLITE_COVERAGE`
  0.75, `SATELLITE_DAILY_COST` 350.
- `src/engine/sim.ts` — `applyCommand` case with `alreadyHasSatellite` /
  `insufficientFunds` guards, `Satelliten-Ausrüstung` ledger entry.
- `src/engine/finance.ts` — `dailyCostsFor` transmitter carries the uplink
  premium when owned.
- `src/engine/serialize.ts` — satellite backfill next to `towerLevel`.
- `src/engine/news.ts` — `rivalSatellite` → `rivals` topic.
- `src/engine/rivals.ts` — builder satellite branch after the tower branch.
- `src/ui/screens/BuildingScreen.tsx` — satellite row in the mast card
  (status, buy button with price + reach/operating-cost hint, running hint).
- `src/ui/i18n/de.ts` / `en.ts` — 6 `building.satellite*` keys,
  `news.rivalSatellite`, `error.alreadyHasSatellite` (parity test green).
- `tests/satellite.test.ts` (new, 9 tests) — purchase effects (coverage,
  cash, ledger, command log), duplicate/funds guards, daily-cost premium,
  save round-trip + backfill, builder purchase/gate/never-twice.
- `tests/room-art.test.ts` / `tests/tower-model.test.ts` — Station fixtures
  gained `satellite: false` (typecheck fix only, no test logic changes).

### Commands and results
- `npm run typecheck` → first run **exit 1**: two TS2741 errors — the two
  test-file `makeStation` fixtures lacked the new required `satellite` field.
  Fixed by adding `satellite: false`; second run → exit 0.
- `npm run test` → first run **1 failed / 265 passed**, exit 1:
  `tests/satellite.test.ts` purchase test assumed start cash affords the
  uplink, but `START_CASH` is 250 000 < 500 000 (`insufficientFunds`, as
  designed). Fixed in the test file only — the test now funds the player
  explicitly and asserts `cash === START_CASH` after the purchase; engine and
  expectations otherwise untouched. Second run → **32 files, 266 tests
  passed** (balance suite 7/7 in-suite), 21.74 s, exit 0 — rival satellite
  purchases do not break rival viability, the debt-free ≥ 60% target or the
  positive-final-cash target.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, CSS 16.66 kB / 4.05 kB
  gzip, JS 261.87 kB / 81.42 kB gzip, 1.81 s).
- `npm run test:e2e -- --workers=1` → **41/41 passed**, 2.3 m, exit 0 (no
  new e2e tests; full existing suite re-verified against the changed bundle).

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; the satellite row rides the
  existing building-screen mast card with no new layout, and the 320 px
  usability audit e2e passes. No visual acceptance is claimed. Real iPhone
  device testing remains pending hardware evidence.

## 2026-12-13 increment: world-event expansion batch 3 (MASTER_SPEC §16)
Eight further simulation-affecting world-event defs (24 → 32 of §16's 100+):
syndicationDeal (holder of the most popular licensed show sells it abroad for
3 000 €), broadcastJinx (+15 fatigue on the most-aired show), viewerPollWin
(+12 popularity on a random aired show, +1 reputation to its holder when one
exists), familyHour (+6 popularity on kids and cartoon), regionalHero (+3
reputation on the lowest-rep alive station), uplinkLicenseFee (day 40+, every
alive satellite-owning station pays 1 200 €; cable-only and insolvent stations
exempt), sweepsSpecial (+15 popularity and +18 fatigue on one random aired
show) and adWarmUp (day 30+, 6-day adFactor × 1.15). All eight reuse the
existing effect kinds and seeded RNG helpers only — no engine API expansion,
no save migration (SAVE_VERSION stays 1).

### Changes
- `src/engine/worldEvents.ts` — 13 new balance constants and 8 new
  `WorldEventDef` entries after `summerSlump`. One source-side fix during
  implementation before any gate ran: `syndicationDeal` initially looked the
  show title up by station ID (`state.catalogue[holderId]`); the catalogue is
  keyed by programme ID, so the build now tracks the full target programme and
  uses `target!.title` / `target!.heldBy!`.
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (syndicationDeal, uplinkLicenseFee → finance; familyHour, adWarmUp → market;
  broadcastJinx, viewerPollWin, regionalHero, sweepsSpecial → world).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each with the
  established 1990s tone and correct German („{title}") / English ("{title}")
  quote styles (parity test green).
- `tests/world-events-expansion-3.test.ts` (new, 12 tests) — syndication
  condition gating + highest-popularity holder payout; uplink fee minDay,
  condition and alive-satellite-owners-only billing (dead stations excluded);
  jinx targeting the max-`broadcastCount` show; poll-win popularity delta,
  reputation branch (held vs unheld) and same-seed determinism; familyHour
  both genres; adWarmUp modifier/duration/minDay; regionalHero lowest-rep
  alive station; sweepsSpecial both effects landing on the same show +
  determinism; `topicForKey` mapping for all 8 new keys.
- No existing test pins `WORLD_EVENT_DEFS.length` (verified by inspection:
  `WORLD_NEWS_KEYS` in `tests/world-events.test.ts` is derived from the defs
  array, not a fixed count), so no prior expectations were touched.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → **33 files, 278 tests passed** (balance suite 7/7 unmodified
  — the new event weights are conservative enough that no §10 target needed
  retuning), ≈ 21.9 s, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, CSS 16.66 kB, JS
  265.69 kB / 82.42 kB gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.3 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; this package adds no new screens
  or captures (only engine defs and news-feed strings), and no visual package
  is marked accepted. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-14 increment: station takeover (MASTER_SPEC §14, last expansion lever)
The player can now buy out a rival station: `acquireStation` command priced at
`takeoverPriceFor()` = round(`valuationFor` × `TAKEOVER_PREMIUM_FACTOR` 1.25),
ownership capped at `MAX_PLAYER_STATIONS` 2. The acquired station keeps its own
cash, schedule, contracts and licences, runs its daily costs from its own wallet,
is skipped by `runRivalTurn` (style set to null), and its viewership aggregates
into the player's day report for market share; `warnContractDeadlines` covers
every owned station. `placeProgramme`/`clearSlot` accept an optional `stationId`
(default player; `stationNotOwned` guard). UI: takeover rows on the rivals screen
(price + acquire button disabled at cap/insufficient funds) and a station tab bar
on the schedule screen (filter-chip pattern, shown when > 1 station owned) with
grid/forecast/ad-plan/heldBy/clear all targeting the selected station. New
`stationTakeover` news topic (rivals), de/en strings (parity test green).
SAVE_VERSION stays 1 — no serialize changes; existing saves decode unchanged.
Accepted scope limit: ad offers remain bound to the main station (`ads.ts`
finds the first `isPlayer` station).

### Changes
- `src/engine/config.ts` — `TAKEOVER_PREMIUM_FACTOR` 1.25, `MAX_PLAYER_STATIONS` 2.
- `src/engine/finance.ts` — `takeoverPriceFor()`.
- `src/engine/types.ts` — `acquireStation` command variant, optional `stationId`
  on place/clear commands, `stationNotForSale`/`stationNotOwned` error reasons.
- `src/engine/sim.ts` — acquireStation case (validation, wallet transfer, ledger
  entry, news), all-station viewer aggregation in `resolveDay`, all-station
  deadline warnings, stationId resolution with guards in place/clear.
- `src/engine/news.ts` — `stationTakeover` → rivals topic.
- `src/ui/screens/RivalsScreen.tsx` — takeover rows; `src/ui/screens/ScheduleScreen.tsx` —
  station tab bar + per-station targeting; `src/ui/i18n/de.ts` / `en.ts` — 5 keys each.
- `tests/station-takeover.test.ts` (new, 16 tests) — pricing formula and cap
  constant; purchase flow (cash deduction, ownership flip, style nulling, ledger,
  news params, command log); acquired-asset preservation (cash, schedule,
  reputation); errors for dead/own/unknown/capped/unaffordable targets;
  place+clear via `stationId` incl. `stationNotOwned` on rival and
  bankrupt-acquired stations; rival-AI exclusion; viewer aggregation (same-seed
  single vs doubled schedule fill — see test notes below); per-station cost
  drawdown; save round-trip of multi-station ownership.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → **34 files, 294 tests passed** (balance suite 7/7 unmodified),
  ≈ 23 s, exit 0. Two earlier red runs were bugs in the new test file only — a
  market-share assertion that saturated at 1.0 (rivals idle on day 1) and a
  missing `stationId` in the `fillSchedule` helper — fixed in the test file;
  no source changes and no existing expectations were touched.
- `npm run test:balance` → **7/7 passed**, ≈ 19.8 s, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, CSS 16.66 kB / 4.05 kB
  gzip, JS 268.00 kB / 83.10 kB gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed**, 2.3 m, exit 0 (no new
  e2e tests; the full existing suite re-verified against the changed bundle).

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; the rivals-screen takeover rows and
  the schedule-screen station tab bar reuse existing retro card/filter-chip
  patterns with no new captures. All prior visual packages remain pending
  Simon's manual review. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-14 increment: world-event expansion batch 4 (MASTER_SPEC §16)

Eight further simulation-affecting world-event defs (32 → 40 of §16's 100+):
sponsorBoycott (day 35+, 8-day adFactor × 0.85), culturalGrant (day 45+, every
alive station with reputation ≥ 55 receives 2 500 €), uplinkGlitch (day 40+, a
random alive satellite station loses 0.1 coverage), retroRevival (the
least-popular genre gains 6 popularity), mastMaintenanceFee (day 55+, every
alive station with towerLevel ≥ 2 pays 1 200 €), talentAuction (day 50+, the
wealthiest alive station with ≥ 100 000 € cash pays 1 800 €), criticDiscovery
(the least-popular aired show gains 8 popularity) and feudOfWeek (with ≥ 2 alive
stations, the reputation leader loses 1 and the runner-up gains 1). All eight
reuse the existing effect kinds, the `adFactor` market modifier and seeded RNG
helpers only — no engine API expansion, no save migration (SAVE_VERSION stays
1).

### Changes
- `src/engine/worldEvents.ts` — 18 new balance constants and 8 new
  `WorldEventDef` entries after `adWarmUp`. Two issues fixed before any gate
  went green, both caught by the gates themselves: 7 instant defs initially
  omitted `durationDays` (the field is required; instant events use
  `durationDays: 0`) — typecheck TS2741; and the feudOfWeek "alone" test
  fixture killed only stations 1–2, leaving two alive so the ≥ 2-alive
  condition was unexpectedly true — the fixture now kills station 3 as well.
  No source behaviour change beyond the fixture fix.
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (sponsorBoycott, retroRevival → market; culturalGrant, mastMaintenanceFee,
  talentAuction → finance; uplinkGlitch, criticDiscovery → world;
  feudOfWeek → rivals).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each with the
  established 1990s tone and correct German („…") / English ("…") quote styles
  (parity test green).
- `tests/world-events-expansion-4.test.ts` (new, 10 tests) — sponsorBoycott
  modifier/duration/minDay and empty effects; culturalGrant reputation gate +
  alive-only payout; mastMaintenanceFee minDay/level gate and dead-station
  exemption; talentAuction cash floor (both branches) and wealthiest-alive-only
  selection; uplinkGlitch satellite-only selection and same-seed determinism;
  retroRevival and criticDiscovery least-popular targeting; feudOfWeek
  leader/underdog deltas and the ≥ 2-alive condition; `topicForKey` mapping for
  all 8 new keys.
- No existing test pins `WORLD_EVENT_DEFS.length`, so no prior expectations
  were touched; balance targets passed unmodified.

### Commands and results
- `npm run typecheck` → exit 0 (second run, after the `durationDays: 0` fix).
- `npm run test` → **35 files, 304 tests passed** (balance suite 7/7
  unmodified), ≈ 23 s, exit 0.
- `npm run test:balance` → **7/7 passed**, ≈ 21 s, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, JS 271.89 kB / 84.09 kB
  gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.3 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; this package adds no new screens
  or captures (only engine defs and news-feed strings), and no visual package
  is marked accepted. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-14 increment: world-event expansion batch 5 (MASTER_SPEC §16)

Eight further simulation-affecting world-event defs (40 → 48 of §16's 100+):
mastSabotage (day 45+, one random alive station with towerLevel ≥ 2 loses 0.15
coverage), cableExpansion (day 50+, every alive non-satellite station gains
0.05 coverage), formatRefresh (the most exhausted aired title gets 15 fatigue
relief), hitMerchandise (day 50+, the holder of the most popular licensed aired
title receives 1 500 €), emergencyRepairs (day 60+, every alive station below
0.75 coverage pays 1 400 €), marketConfusion (day 45+, 5-day adFactor × 0.9),
sympathyVotes (day 55+, every alive single-mast station gains 1 reputation)
and comedyWave (genre comedy gains 7 popularity). All eight reuse the existing
effect kinds, the `adFactor` market modifier and seeded RNG helpers only — no
engine API expansion, no save migration (SAVE_VERSION stays 1).

### Changes
- `src/engine/worldEvents.ts` — 18 new balance constants and 8 new
  `WorldEventDef` entries after `feudOfWeek`. Design notes: mastSabotage reuses
  the mast-level gate thematically; emergencyRepairs' coverage < 0.75 gate is
  naturally false at game start (START_COVERAGE 1.0), giving a clean both-branch
  test; formatRefresh uses a negative `applyFatigue` delta following the
  rerunMarathon precedent; hitMerchandise filters `heldBy !== null` and targets
  the most popular among those; comedyWave is a fixed-genre craze, distinct from
  random genreBoom and weakest-genre retroRevival. Two i18n issues fixed before
  any gate ran: a stray English fragment in the German sympathyVotes string and
  a `news.sympathyyVotes` typo in en.ts (would have failed the i18n parity
  test). No source behaviour changes beyond the new defs.
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (mastSabotage, cableExpansion → world; formatRefresh → production;
  hitMerchandise, emergencyRepairs → finance; marketConfusion, comedyWave →
  market; sympathyVotes → rivals).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each,
  parameter format matching the emitted params; de/en parity test green.
- `tests/world-events-expansion-5.test.ts` (new, 11 tests) — mastSabotage level
  gate + alive-only selection + same-seed determinism; cableExpansion
  non-satellite-only payout + all-satellite false branch; emergencyRepairs
  coverage gate (both branches, dead-station exemption, coverage-1.0 start);
  formatRefresh most-exhausted targeting; hitMerchandise heldBy-required +
  most-popular-held targeting; marketConfusion modifier/duration/minDay;
  sympathyVotes single-mast + alive gating; comedyWave comedy-only lift;
  `topicForKey` mapping for all 8 new keys.
- No existing test pins `WORLD_EVENT_DEFS.length`, so no prior expectations
  were touched; balance targets passed unmodified — the new event weights (5–6)
  and conservative fees stay far below the daily cost base.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → **36 files, 315 tests passed** (balance suite 7/7
  unmodified), ≈ 23 s, exit 0.
- `npm run test:balance` → **7/7 passed**, ≈ 20 s, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, JS 275.65 kB / 84.98 kB
  gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.3 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; this package adds no new screens
  or captures (only engine defs and news-feed strings), and no visual package
  is marked accepted. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-14 increment: world-event expansion batch 6 (MASTER_SPEC §16)

Eight further world-event defs (48 → 56 of §16's 100+): royalWedding (genre
news gains 8 popularity), musicVideoBoom (genre music gains 8), videoRentalFees
(day 45+, every aired licensed hit earns its holder 600 €, aggregated per
station), charityTelethon (day 50+, each alive station with ≥ 50 000 € pays
800 € and gains 1 reputation), taxAudit (day 60+, each alive station below
25 000 € pays 600 €), sleeperHit (the least popular aired title gains 14
popularity), rainFade (day 50+, every alive satellite station loses 0.08
coverage) and holidayAdRush (day 35+, 4-day adFactor × 1.08). All reuse the
existing effect kinds and the `adFactor` market modifier — no engine API
expansion, no save migration (SAVE_VERSION stays 1).

### Changes
- `src/engine/worldEvents.ts` — 17 new balance constants and 8 new
  `WorldEventDef` entries after `comedyWave`. Design notes: charityTelethon and
  taxAudit are opposite-gated cash events (≥ 50 000 € donor pool vs < 25 000 €
  strain pool); videoRentalFees aggregates multiple hits per holder into one
  `adjustCash` effect via a Map; sleeperHit mirrors formatRefresh's
  lowest-scan targeting but on popularity, giving a deterministic catch-up
  mechanic distinct from the random unexpectedHit; rainFade is the
  deterministic satellite counterpart to uplinkGlitch; holidayAdRush follows
  the adWarmUp precedent as a positive market modifier. No source behaviour
  changes beyond the new defs.
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (royalWedding, charityTelethon, rainFade → world; musicVideoBoom,
  holidayAdRush → market; videoRentalFees, taxAudit → finance; sleeperHit →
  production).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each,
  parameter format matching the emitted params (`{amount}`, `{count}`,
  `{title}`); de/en parity test green.
- `tests/world-events-expansion-6.test.ts` (new, 10 tests) — royalWedding
  news-only lift; musicVideoBoom music-only lift; videoRentalFees heldBy gate +
  per-holder aggregation (a two-hit holder receives 2 × 600 € in one effect) +
  unheld exclusion; charityTelethon cash-floor gate (both branches,
  dead-station exemption, cash + reputation deltas); taxAudit cash-ceiling gate
  (both branches, alive-only); sleeperHit least-popular targeting with
  normalised popularity across all aired titles; rainFade satellite-only +
  alive gating (both branches); holidayAdRush modifier/duration/minDay;
  `topicForKey` mapping for all 8 new keys. One test-setup bug was caught by
  the first suite run (unrelated aired free programmes kept default popularity
  below the targeted value, so sleeperHit correctly picked another title); the
  test was fixed by normalising popularity — no source or expectation was
  loosened.
- No existing test pins `WORLD_EVENT_DEFS.length`, so no prior expectations
  were touched; balance targets passed unmodified — the new event weights (4–6)
  and conservative fees stay far below the daily cost base.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → **37 files, 325 tests passed** (balance suite 7/7
  unmodified), ≈ 22 s, exit 0.
- `npm run test:balance` → **7/7 passed**, ≈ 21 s, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, JS 279.34 kB / 85.90 kB
  gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.3 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; this package adds no new screens
  or captures (only engine defs and news-feed strings), and no visual package
  is marked accepted. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-14 increment: world-event expansion batch 7 (MASTER_SPEC §16)

Eight further world-event defs (56 → 64 of §16's 100+): seriesCraze (genre
serie gains 6 popularity), horrorWave (genre horror gains 6), sleeperGenreRise
(the least popular genre gains 5), overplayBacklash (the most fatigued aired
title loses 8 popularity), cableTheft (a random alive station pays 450 €),
industrySolidarityFund (day 55+, each alive station below 20 000 € receives
1 000 €), towerHeightPermit (a random alive station gains 0.06 coverage) and
springAdSurge (day 40+, 3-day adFactor × 1.06). All reuse the existing effect
kinds and the `adFactor` market modifier — no engine API expansion, no save
migration (SAVE_VERSION stays 1).

### Changes
- `src/engine/worldEvents.ts` — 12 new balance constants and 8 new
  `WorldEventDef` entries after `holidayAdRush`. Design notes: sleeperGenreRise
  mirrors sleeperHit's lowest-scan targeting at genre level instead of title
  level; overplayBacklash adds a fatigue-to-popularity consequence (max-fatigue
  scan → `adjustProgrammePopularity`), a new mechanic shape distinct from the
  applyFatigue-only events; cableTheft and towerHeightPermit use the
  random-alive-station pick shared with stormDamage/uplinkGlitch, but
  towerHeightPermit is a positive single-station coverage event beside the
  negative stormDamage; industrySolidarityFund is the bailout counterpart to
  taxAudit's strain pool (opposite cash gate, opposite cash direction);
  springAdSurge follows the adWarmUp/holidayAdRush precedent. A non-satellite
  coverage event and a further applyFatigue event were considered and dropped
  as duplicates of cableExpansion and the existing fatigue events. No source
  behaviour changes beyond the new defs.
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (seriesCraze, horrorWave, sleeperGenreRise, springAdSurge → market;
  overplayBacklash, towerHeightPermit → world; cableTheft,
  industrySolidarityFund → finance).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each,
  parameter format matching the emitted params (`{genre}`, `{title}`,
  `{station}`, `{amount}`, `{count}`); de/en parity test green.
- `tests/world-events-expansion-7.test.ts` (new, 9 tests) — seriesCraze
  serie-only lift; horrorWave horror-only lift; sleeperGenreRise least-popular
  genre targeting on normalised genre popularity (only the min genre moves);
  overplayBacklash aired gate (condition false with nothing aired) +
  max-fatigue targeting; cableTheft all-dead gate + random-station cash delta
  + params; industrySolidarityFund minDay gate, all-above-ceiling branch,
  dead-station exemption and per-strained-station grant; towerHeightPermit
  all-dead branch + random-station coverage delta + params; springAdSurge
  minDay/duration/modifier/empty-effects; `topicForKey` mapping for all 8 new
  keys.
- No existing test pins `WORLD_EVENT_DEFS.length`, so no prior expectations
  were touched; balance targets passed unmodified — the new event weights (5–6)
  and conservative amounts stay far below the daily cost base.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → **38 files, 334 tests passed** (balance suite 7/7
  unmodified), ≈ 24 s, exit 0.
- `npm run test:balance` → **7/7 passed**, ≈ 21 s, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, JS 282.76 kB / 86.75 kB
  gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.3 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; this package adds no new screens
  or captures (only engine defs and news-feed strings), and no visual package
  is marked accepted. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-14 increment: world-event expansion batch 8 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted `WorldEventDef` entries after
  `springAdSurge` (64 → 72 of §16's 100+), reusing only existing effect kinds
  (no engine API or save changes; SAVE_VERSION stays 1). Ten new balance
  constants: `SCIFI_CRAZE_DELTA` 6, `DOCUMENTARY_WAVE_DELTA` 5,
  `FAD_FADE_DELTA` 5, `EXPORT_DEAL_AMOUNT` 1 200, `EXPORT_DEAL_MIN_DAY` 30,
  `GOODWILL_REPUTATION` 3, `DOUBLE_BILL_FATIGUE` 4,
  `SIGNAL_UPGRADE_COVERAGE` 0.05, `SHOWDOWN_WINNER_POPULARITY` 4,
  `SHOWDOWN_LOSER_POPULARITY` −3. Design notes: scifiCraze and documentaryWave
  extend the fixed-genre craze family (seriesCraze/horrorWave/comedyWave) to
  two previously untouched genres; fadFade adds genre-level cooling — the
  most-popular-genre scan with a negative delta, the downside counterpart of
  the craze family and distinct from sleeperGenreRise's least-popular
  catch-up; exportDeal is a positive random-alive-station windfall
  (`adjustCash`) beside cableTheft's loss and industrySolidarityFund's
  bailout; goodwillVisit adds single-station `adjustReputation` targeting via
  the shared random-alive-station pick; doubleBillNight is the mass
  `applyFatigue` night (every aired title) beside single-title events;
  signalUpgrade targets the lowest-coverage alive station with a positive
  `adjustCoverage` (targeted help vs towerHeightPermit's random positive);
  showdownNight settles a two-programme duel among distinct random aired
  titles — winner `adjustProgrammePopularity` +4, loser −3 — a new
  winner/loser swing shape. No source behaviour changes beyond the new defs.
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (scifiCraze, documentaryWave, fadFade → market; exportDeal → finance;
  goodwillVisit, doubleBillNight, signalUpgrade, showdownNight → world).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each,
  parameter format matching the emitted params (`{genre}`, `{station}`,
  `{amount}`, `{count}`, `{winnerTitle}`, `{loserTitle}`); de/en parity test
  green.
- `tests/world-events-expansion-8.test.ts` (new, 9 tests) — scifiCraze
  scifi-only lift; documentaryWave documentary-only lift; fadFade
  most-popular-genre targeting with an explicitly lowered non-target genre
  left untouched; exportDeal minDay/condition gates + single-recipient
  positive cash delta + params; goodwillVisit all-dead gate +
  single-recipient reputation delta; signalUpgrade lowest-coverage targeting
  + coverage delta + params; doubleBillNight aired gate + all-aired fatigue
  delta; showdownNight aired gate + distinct winner/loser ids + popularity
  swing + untouched bystanders; `topicForKey` mapping for all 8 new keys.
- One test-authoring fix during development: the fadFade test initially
  asserted every non-scifi genre equalled 50 while intentionally setting
  drama to 20; fixed to exclude drama from the sweep and assert it
  separately. No prior test expectations were touched.
- No existing test pins `WORLD_EVENT_DEFS.length`, so no prior expectations
  were touched; balance targets passed unmodified — the new event weights (5–6)
  and conservative amounts stay far below the daily cost base.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → **38 files, 343 tests passed** (balance suite 7/7
  unmodified), exit 0.
- `npm run test:balance` → **7/7 passed**, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, CSS 16.66 kB, JS 286.30 kB
  / 87.55 kB gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.4 m, exit 0.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; this package adds no new screens
  or captures (only engine defs and news-feed strings), and no visual package
  is marked accepted. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-15 increment: world-event expansion batch 9 (MASTER_SPEC §16)
- `src/engine/worldEvents.ts` — 8 new weighted `WorldEventDef` entries after
  `showdownNight` (72 → 80 of §16's 100+), reusing only existing effect kinds
  (no engine API or save changes; SAVE_VERSION stays 1). Sixteen new balance
  constants: `LATE_NIGHT_SLEEPER_POPULARITY` 10,
  `TREND_JACKER_POPULARITY` 5, `RIVAL_SUBSIDY_AMOUNT` 900,
  `SIGNAL_RACE_GAIN` 0.08, `SIGNAL_RACE_LOSS` −0.06,
  `UNDERDOG_FUND_GRANT` 1 000, `INVESTOR_GRANT_COVERAGE` 0.05,
  `INVESTOR_GRANT_CASH_FLOOR` 40 000, `INVESTOR_GRANT_MIN_DAY` 45,
  `FATIGUE_LEVY_COST` 700, `FATIGUE_LEVY_THRESHOLD` 60,
  `FATIGUE_LEVY_MIN_DAY` 50, `AD_WAR_FACTOR` 0.93, `AD_WAR_DAYS` 5,
  `AD_WAR_MIN_DAY` 40, `AD_WAR_LEGAL_COST` 600. Design notes:
  lateNightSleeper adds a minimum-`broadcastCount` selection axis (the
  least-aired aired title gets the catch-up lift); trendJackers is the first
  def that derives its programme set from `genrePopularity` state (every aired
  title of the hottest genre); rivalSubsidy is the first inter-station cash
  transfer (richest → poorest alive station, two `adjustCash` effects);
  signalRace duels the richest and poorest alive stations on the coverage axis
  (+0.08 / −0.06, both inside the 0.25–10 clamp); underdogFund is the first
  lowest-reputation → cash-grant combo; investorGrant gates on a cash floor
  and lifts every cash-rich alive station's coverage; fatigueLevy is the first
  fatigue-threshold condition → deduplicated holder levy (each distinct holder
  of a worn-out licensed hit pays once); adWar is the first def combining a
  market modifier (`adFactor` 0.93, 5 days) and non-empty effects (a 600 €
  legal bill on one random alive station) in one build — `rollWorldEvents`
  supports both independently. No source behaviour changes beyond the new defs.
- `src/engine/news.ts` — `NEWS_TOPIC_BY_KEY` entries for the 8 new keys
  (lateNightSleeper → world; trendJackers, adWar → market; rivalSubsidy,
  signalRace → rivals; underdogFund, investorGrant, fatigueLevy → finance).
- `src/ui/i18n/de.ts` / `src/ui/i18n/en.ts` — 8 `news.*` strings each,
  parameter format matching the emitted params (`{programme}`, `{genre}`,
  `{count}`, `{station}`, `{amount}`); de/en parity test green.
- `tests/world-events-expansion-9.test.ts` (new, 10 tests) — lateNightSleeper
  aired gate + least-aired targeting with distinct broadcast counts;
  trendJackers aired gate + hottest-genre set targeting (non-target genres
  untouched); rivalSubsidy all-dead gate + zero-sum donor/receiver transfer +
  dead bystanders' cash unchanged (verified against a pre-build snapshot);
  signalRace all-dead gate + richest/poorest coverage duel + middle bystander
  untouched; underdogFund lowest-reputation grant + params; investorGrant
  cash-floor gate + per-station coverage lift + poor stations untouched;
  fatigueLevy threshold gate + single levy per holder despite two worn-out
  titles from one station + params `{amount, count: 2}`; adWar minDay/alive
  gates + modifier equality + legal bill on exactly one alive station;
  `topicForKey` mapping for all 8 new keys; registry uniqueness with
  `WORLD_EVENT_DEFS.length === 80`.
- One test-authoring fix during development: the rivalSubsidy dead-bystander
  assertion was initially a self-comparison tautology; replaced with a
  `cashBefore` snapshot comparison before the first gate run. No prior test
  expectations were touched.
- The batch-9 registry test now pins `WORLD_EVENT_DEFS.length` at 80 (first
  batch to do so); balance targets passed unmodified — the new event weights
  (5–6) and conservative amounts stay far below the daily cost base.

### Commands and results
- `npm run typecheck` → exit 0.
- `npm run test` → **40 files, 353 tests passed** (balance suite 7/7
  unmodified), exit 0.
- `npm run test:balance` → **7/7 passed**, exit 0.
- `npm run build` → exit 0 (vite 5.4.21, 74 modules, CSS 16.66 kB, JS 290.92 kB
  / 88.64 kB gzip).
- `npm run test:e2e -- --workers=1` → **41/41 passed** (no new e2e tests; the
  full existing suite re-verified against the changed bundle), 2.3 m, exit 0.
  The first attempt was aborted by a network/tooling failure before any test
  ran; the retry passed cleanly.

### Visual acceptance: NOT granted
- Vision is unavailable in this environment; this package adds no new screens
  or captures (only engine defs and news-feed strings), and no visual package
  is marked accepted. Real iPhone device testing remains pending hardware
  evidence.

## 2026-12-21 · Senderhaus release checks

`npm run typecheck`, `npm test` (366 tests in 42 files), `npm run test:balance` (7), `npm run build`, `npm run test:pwa` (3 Node checks) and `npm run audit:licenses` (150 packages) passed. Balance now runs separately from unit tests. Playwright discovered 47 Chromium cases. No E2E case ran because the sandbox refused the local preview port. See [release review](ASTRA_RELEASE_REVIEW.md) for the remaining browser and device verification.
