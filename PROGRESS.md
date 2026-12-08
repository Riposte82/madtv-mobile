# Development progress

## Milestone 1: Research and documentation foundation (committed, 949c6f4)
- Research notes collected in `references/` (Mad TV 1991 on MobyGames, TVTower repository), with license analysis in `LICENSES.md`.
- Design documents: `GAME_DESIGN.md`, `GAMEPLAY_MECHANICS.md`, `MASTER_SPEC.md`, `ARCHITECTURE.md`, `SOURCE_REGISTER.md`, `ORIGINAL_GAME_ANALYSIS.md`, `VISUAL_REFERENCE.md`.
- Decision: original game only, no TVTower code port (licence incompatible with the project's original-asset rule). German-first, English-localizable, offline PWA.

## Milestone 2: Toolchain and deterministic simulation engine (implemented, verified, awaiting commit)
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

## Known gaps
- `npm run audit:licenses` references `scripts/audit-licenses.mjs`, which does not exist yet.
- `npm run test:balance` expects `tests/balance/`, which does not exist yet (next milestone).
- No UI yet: React screens, IndexedDB persistence, PWA service worker, Playwright e2e are outstanding.

## Next
1. Balance harness (`tests/balance/`) with `npm run test:balance`.
2. Add `scripts/audit-licenses.mjs` or adjust the script.
3. React UI vertical slice: schedule editor, licence market, contracts, finance, touch controls; then persist (IndexedDB) and PWA shell.