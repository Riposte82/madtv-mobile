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
- `npm run test:balance` — `tests/balance/` not written yet (next milestone).
- `npm run audit:licenses` — `scripts/audit-licenses.mjs` missing.
- `npm run build` / `npm run test:e2e` — no UI yet.