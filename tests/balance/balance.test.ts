// Balance harness per GAMEPLAY_MECHANICS.md §10: ≥365 in-game days per seed
// across several seeds with a scripted "reasonable player" policy. Reports the
// cash curve, audience share, contract fulfilment rate, bankruptcy rate and
// genre mix; writes JSON artifacts to artifacts/balance/.
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  EQUILIBRIUM_WINDOW,
  IDLE_SEEDS,
  RUN_DAYS,
  SEEDS,
  YEAR_ONE_DAY,
  runCompetentGame,
  runIdleGame,
  type RunSummary,
} from './policy';

const ARTIFACT_DIR = join(process.cwd(), 'artifacts', 'balance');
const ARTIFACT_PATH = join(ARTIFACT_DIR, 'balance-report.json');
const MAX_GENRE_SHARE = 0.4;

// Simulations are expensive; run each policy once per test session.
let competentRuns: RunSummary[] | null = null;
let idleRuns: RunSummary[] | null = null;

function getCompetentRuns(): RunSummary[] {
  if (competentRuns === null) competentRuns = SEEDS.map((seed) => runCompetentGame(seed, RUN_DAYS));
  return competentRuns;
}

function getIdleRuns(): RunSummary[] {
  if (idleRuns === null) idleRuns = IDLE_SEEDS.map((seed) => runIdleGame(seed, RUN_DAYS));
  return idleRuns;
}

function writeArtifacts(): void {
  const competent = getCompetentRuns();
  const idle = getIdleRuns();
  const bankruptcyRate = idle.filter((run) => run.bankrupt).length / idle.length;
  const report = {
    targets: {
      source: 'GAMEPLAY_MECHANICS.md §10',
      competentSurvivesYearOne: true,
      idleGoesBankrupt: true,
      maxGenreShareEquilibrium: MAX_GENRE_SHARE,
      runDays: RUN_DAYS,
      equilibriumWindowDays: EQUILIBRIUM_WINDOW,
      yearOneDay: YEAR_ONE_DAY,
    },
    results: {
      competentSeeds: competent.map((run) => ({
        seed: run.seed,
        survivedYearOne: run.survivedYearOne,
        bankrupt: run.bankrupt,
        bankruptcyDay: run.bankruptcyDay,
        finalCash: run.finalCash,
        minCash: run.minCash,
        marketShareEquilibriumAvg: run.marketShareEquilibriumAvg,
        contractsFulfilled: run.contractsFulfilled,
        contractsFailed: run.contractsFailed,
        fulfilmentRate: run.fulfilmentRate,
        maxGenreShareEquilibrium: run.maxGenreShareEquilibrium,
        genreMixEquilibrium: run.genreMixEquilibrium,
        eventTruncationDays: run.eventTruncationDays,
        cashCurve: run.cashCurve,
      })),
      idleSeeds: idle.map((run) => ({
        seed: run.seed,
        bankrupt: run.bankrupt,
        bankruptcyDay: run.bankruptcyDay,
        finalCash: run.finalCash,
        minCash: run.minCash,
      })),
      idleBankruptcyRate: bankruptcyRate,
      competentSurvivalRate: competent.filter((run) => run.survivedYearOne).length / competent.length,
      worstGenreShare: Math.max(...competent.map((run) => run.maxGenreShareEquilibrium)),
    },
  };
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  writeFileSync(ARTIFACT_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
}

describe('balance harness (GAMEPLAY_MECHANICS.md §10)', () => {
  it('competent policy survives year 1 on every seed', () => {
    const runs = getCompetentRuns();
    expect(runs.length).toBe(SEEDS.length);
    for (const run of runs) {
      expect(run.survivedYearOne, `seed ${run.seed} died: bankrupt=${run.bankrupt} day=${run.bankruptcyDay} minCash=${run.minCash}`).toBe(true);
    }
  }, 300_000);

  it('competent policy actually works the licensing/contract market', () => {
    const runs = getCompetentRuns();
    for (const run of runs) {
      // Sanity: the policy must complete contracts, otherwise the run proves
      // nothing about the ad economy.
      expect(run.contractsFulfilled, `seed ${run.seed} fulfilled no contracts`).toBeGreaterThan(0);
      expect(run.fulfilmentRate ?? 0, `seed ${run.seed} fulfilment rate too low`).toBeGreaterThanOrEqual(0.5);
    }
  }, 300_000);

  it('no genre dominates equilibrium audience share beyond 40%', () => {
    const runs = getCompetentRuns();
    for (const run of runs) {
      expect(
        run.maxGenreShareEquilibrium,
        `seed ${run.seed} genre mix: ${JSON.stringify(run.genreMixEquilibrium)}`,
      ).toBeLessThanOrEqual(MAX_GENRE_SHARE);
    }
  }, 300_000);

  it('idle policy goes bankrupt well before year end', () => {
    const runs = getIdleRuns();
    expect(runs.length).toBe(IDLE_SEEDS.length);
    for (const run of runs) {
      expect(run.bankrupt, `seed ${run.seed} survived idle`).toBe(true);
      expect(run.bankruptcyDay ?? Infinity).toBeLessThan(YEAR_ONE_DAY);
      // START_CASH 250k at ~1460/day must not vanish instantly either.
      expect(run.bankruptcyDay ?? 0).toBeGreaterThan(100);
    }
  }, 300_000);

  it('writes the balance report artifact', () => {
    writeArtifacts();
    expect(ARTIFACT_PATH).toContain('artifacts/balance');
  }, 300_000);
});