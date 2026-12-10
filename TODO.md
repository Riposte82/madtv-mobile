# Next development steps

## Current milestone: playable vertical slice
- [x] Balance harness: `tests/balance/*.test.ts` run via `npm run test:balance` — 5/5 passing, §10 targets verified, artifact `artifacts/balance/balance-report.json` (see TEST_RESULTS.md 2026-12-08 increment).
- [x] Normalised `DayReport.marketShare` fix + unit tests (found via balance harness).
- [x] `scripts/audit-licenses.mjs` created — audits `package-lock.json` against GPL-3.0-or-later, fails on incompatible/unknown; `caniuse-lite` CC-BY-4.0 documented as dev-only exception (LICENSES.md). 150 packages, exit 0.
- [x] Engine defect fixes with regression tests first (`tests/engine-fixes.test.ts`, 6 tests red → green): loan ownership in `processLoanPayments`, unique loan ids via `GameState.nextLoanId`, rival schedule resize on channel upgrade, `findBlockStart` boundary fix + `clearProgramme`, expired-licence schedule cleanup in `resolveDay` (Milestone 6, see PROGRESS.md/TEST_RESULTS.md).
- [ ] Tune rival economy: rivals go bankrupt ≈ day 175 on every seed (dead-air burn ≈ idle trajectory; contract income insufficient). Target: rivals stay viable through year 1+ so competition is real.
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