# Next development steps

## Current milestone: playable vertical slice
- [ ] Balance harness: `tests/balance/*.test.ts` run via `npm run test:balance` (config already expects this path; 300 s timeout). Simulate multi-year games with several seeds; assert cash flow, market share spread, offer/contract throughput stay in playable ranges; write artifacts to `artifacts/balance/`.
- [ ] Create `scripts/audit-licenses.mjs` so `npm run audit:licenses` works (check dependency licences against GPL-3.0-or-later; fail on incompatible/unknown).
- [ ] React UI: game shell with day clock, schedule grid editor (touch drag/tap), licence market, contract list, finance panel, news ticker; wire to `applyCommand`/`advance`.
- [ ] Persistence: IndexedDB save slots via `src/persist/` using `encodeSave`/`decodeSave`; autosave on day resolution.
- [ ] PWA: vite-plugin or hand-rolled manifest + service worker for offline iPhone use; add to `vite.config.ts` and `index.html`.
- [ ] Playwright e2e smoke test against built app (`npm run test:e2e`).
- [ ] Update PROGRESS.md / TODO.md / TEST_RESULTS.md and commit each verified increment.

## Later milestones
- [ ] News system depth, dynamic events, historical progression (year-by-year genre/meta shifts).
- [ ] Original pixel art assets and animation (Phaser only if clearly useful).
- [ ] Localization plumbing (German default, English secondary), runtime language switch.
- [ ] Mobile/offline device testing pass; performance tuning for low-end iPhones.
- [ ] Production deployment (separate approval required).