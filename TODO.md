# Next development steps

## Current milestone: playable vertical slice
- [x] Balance harness: `tests/balance/*.test.ts` run via `npm run test:balance` — 5/5 passing, §10 targets verified, artifact `artifacts/balance/balance-report.json` (see TEST_RESULTS.md 2026-12-08 increment).
- [x] Normalised `DayReport.marketShare` fix + unit tests (found via balance harness).
- [x] `scripts/audit-licenses.mjs` created — audits `package-lock.json` against GPL-3.0-or-later, fails on incompatible/unknown; `caniuse-lite` CC-BY-4.0 documented as dev-only exception (LICENSES.md). 150 packages, exit 0.
- [x] Engine defect fixes with regression tests first (`tests/engine-fixes.test.ts`, 6 tests red → green): loan ownership in `processLoanPayments`, unique loan ids via `GameState.nextLoanId`, rival schedule resize on channel upgrade, `findBlockStart` boundary fix + `clearProgramme`, expired-licence schedule cleanup in `resolveDay` (Milestone 6, see PROGRESS.md/TEST_RESULTS.md).
- [x] Tune rival economy: rivals used to go bankrupt ≈ day 175 on every seed. Fixed via forecast-based rival signing (`SIGN_MARGIN` 1.05 + niche fallback), contract penalty formula fix, offer difficulty band `ref × (0.22 + 0.22·rand)`, `CONTRACT_VISIBLE_SLOTS` 4, licence-buy caps, 12-day schedule rotation and working-capital loans (`src/engine/rivals.ts`, `src/engine/ads.ts`, `src/engine/config.ts`); balance target "rivals stay viable through year 1" added to the harness and passing on all 5 seeds — all 15 rivals survive day 400 with positive cash and real contract income (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 rival-economy increment).
- [x] Deepen rival economy: rebalanced rival fixed costs and removed loan lifeline — the old "~117–125k fixed costs" figure was a ledger-truncation artifact; true fixed costs were ~429–431k/400 days (84% transmitter at 900/day/station). `TRANSMITTER_COST_PER_DAY` 900 → 300, removed the inverted `SIGN_FALLBACK_MARGIN_BONUS`, schedule rotation now keeps contract-needed blocks (`contractProtectedIds` + `clearRange`). Result: fixed costs ~190k/rival, 12/15 rivals never carry a loan, all rivals finish with positive cash; new harness target "rivals stay alive without leaning on debt" (see PROGRESS.md / TEST_RESULTS.md 2026-12-09 rival-economy deepening).
- [ ] Follow-up (optional): specialists/builders still run operationally cash-negative (opNet −115k to −208k) and survive on starting-cash drawdown; candidates are more rival airtime, higher `AD_BASE_CPM` or lower staff cost — measure before tuning.
- [x] React UI vertical slice: game shell with day clock, schedule grid editor (tap-to-place), licence market, contract list, finance panel, building, rivals/news; wired to `applyCommand`/`advance` via GameStore (Milestone 5, see PROGRESS.md/TEST_RESULTS.md). Follow-up: drag support on the grid, browser/device verification.
- [x] Persistence: IndexedDB save slots via `src/persist/` (`storage.ts` key/value abstraction, `saveSlots.ts` with reserved `auto` key); autosave on day resolution; save/load/delete menu in `src/ui/SaveMenu.tsx`; 7 tests (`tests/persist.test.ts`) (Milestone 7, see PROGRESS.md/TEST_RESULTS.md).
- [x] PWA: hand-rolled `public/sw.js` + `public/manifest.webmanifest`, registered from `src/main.tsx`; precache shell + hashed assets, network-first navigations, cache-first runtime fill (Milestone 7).
- [x] Playwright e2e against built app: `e2e/app.spec.ts`, 4 tests passing on Chromium mobile viewport (`npm run test:e2e -- --workers=1`, Milestone 7).
- [ ] Update PROGRESS.md / TODO.md / TEST_RESULTS.md and commit each verified increment.

## Later milestones
- [ ] News system depth, dynamic events, historical progression (year-by-year genre/meta shifts).
- [ ] Original pixel art assets and animation (Phaser only if clearly useful).
- [x] Localization plumbing (German default, English secondary), runtime language switch (done in Milestone 5; i18n date bugs fixed in Milestone 7).
- [ ] Mobile/offline device testing pass; performance tuning for low-end iPhones.
- [ ] Production deployment (separate approval required).