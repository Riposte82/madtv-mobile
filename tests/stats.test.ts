import { describe, expect, it } from 'vitest';
import { createGame } from '../src/engine/sim';
import { productionRecord, reportSeries, stationSnapshots } from '../src/engine/stats';
import type { DayReport, GameState, Programme } from '../src/engine/types';

// Mirrors the synthetic-title helper used in production-depth tests so the
// record checks do not depend on which quality a seeded roll happens to yield.
function addInHouseProgramme(state: GameState, overrides: Partial<Programme>): Programme {
  const player = state.stations.find((station) => station.isPlayer)!;
  const programme: Programme = {
    ...state.catalogue[0]!,
    id: state.catalogue.length,
    title: `Test-Titel ${state.catalogue.length}`,
    heldBy: player.id,
    licenceType: 'flat',
    licenceScope: 'open',
    licenceExpiryDay: null,
    quality: 50,
    popularity: 40,
    inHouse: true,
    ...overrides,
  };
  state.catalogue.push(programme);
  state.catalogueByTitleId.set(programme.id, programme.id);
  return programme;
}

function addReport(state: GameState, overrides: Partial<DayReport>): DayReport {
  const report: DayReport = {
    day: state.reports.length + 1,
    viewers: 1000,
    marketShare: 0.2,
    adRevenue: 500,
    costs: 300,
    profit: 200,
    cash: 10000,
    ...overrides,
  };
  state.reports.push(report);
  return report;
}

describe('reportSeries', () => {
  it('returns empty arrays while no day has been resolved', () => {
    const state = createGame('stats-empty');
    const series = reportSeries(state);
    expect(series.days).toEqual([]);
    expect(series.viewers).toEqual([]);
    expect(series.cash).toEqual([]);
  });

  it('maps every report field into the matching array, in order', () => {
    const state = createGame('stats-map');
    addReport(state, { day: 1, viewers: 1200, marketShare: 0.25, adRevenue: 800, costs: 400, profit: 400, cash: 9000 });
    addReport(state, { day: 2, viewers: 900, marketShare: 0.15, adRevenue: 300, costs: 450, profit: -150, cash: 8850 });
    const series = reportSeries(state);
    expect(series.days).toEqual([1, 2]);
    expect(series.viewers).toEqual([1200, 900]);
    expect(series.marketShare).toEqual([0.25, 0.15]);
    expect(series.adRevenue).toEqual([800, 300]);
    expect(series.costs).toEqual([400, 450]);
    expect(series.profit).toEqual([400, -150]);
    expect(series.cash).toEqual([9000, 8850]);
  });
});

describe('stationSnapshots', () => {
  it('covers every station, flags the player and copies current values', () => {
    const state = createGame('stats-snapshots');
    const snapshots = stationSnapshots(state);
    expect(snapshots).toHaveLength(state.stations.length);
    const player = state.stations.find((station) => station.isPlayer)!;
    const flagged = snapshots.filter((snapshot) => snapshot.isPlayer);
    expect(flagged).toHaveLength(1);
    expect(flagged[0]!.id).toBe(player.id);
    const first = snapshots[0]!;
    const source = state.stations[0]!;
    expect(first.name).toBe(source.name);
    expect(first.cash).toBe(source.cash);
    expect(first.coverage).toBe(source.coverage);
    expect(first.channels).toBe(source.channels);
    expect(first.reputation).toBe(source.reputation);
    expect(first.alive).toBe(source.alive);
  });
});

describe('productionRecord', () => {
  it('is empty without in-house titles', () => {
    const state = createGame('stats-record-empty');
    const record = productionRecord(state);
    expect(record.total).toBe(0);
    expect(record.hits).toBe(0);
    expect(record.flops).toBe(0);
    expect(record.best).toBeNull();
  });

  it('counts hits and flops by the engine thresholds and finds the best title', () => {
    const state = createGame('stats-record');
    addInHouseProgramme(state, { title: 'Hit', quality: 85 });
    addInHouseProgramme(state, { title: 'Mid', quality: 50 });
    addInHouseProgramme(state, { title: 'Flop', quality: 20 });
    const record = productionRecord(state);
    expect(record.total).toBe(3);
    expect(record.hits).toBe(1);
    expect(record.flops).toBe(1);
    expect(record.best).toEqual({ title: 'Hit', quality: 85 });
  });

  it('excludes market titles and titles held by rivals', () => {
    const state = createGame('stats-record-exclusions');
    const rival = state.stations.find((station) => !station.isPlayer)!;
    // Market title: no in-house flag, held by the player anyway.
    state.catalogue.push({
      ...state.catalogue[0]!,
      id: state.catalogue.length,
      title: 'Market',
      quality: 95,
      inHouse: undefined,
      heldBy: state.stations.find((station) => station.isPlayer)!.id,
    });
    // Rival in-house title.
    addInHouseProgramme(state, { title: 'Rival Hit', quality: 90, heldBy: rival.id });
    // Unheld in-house title (e.g. released) does not count either.
    addInHouseProgramme(state, { title: 'Released', quality: 88, heldBy: null });
    const record = productionRecord(state);
    expect(record.total).toBe(0);
    expect(record.best).toBeNull();
  });
});

describe('purity and determinism', () => {
  it('never mutates the state and returns identical results on repeat calls', () => {
    const state = createGame('stats-purity');
    addReport(state, {});
    addInHouseProgramme(state, { quality: 82 });
    const before = JSON.stringify(state);
    const first = {
      series: reportSeries(state),
      snapshots: stationSnapshots(state),
      record: productionRecord(state),
    };
    const second = {
      series: reportSeries(state),
      snapshots: stationSnapshots(state),
      record: productionRecord(state),
    };
    expect(JSON.stringify(state)).toBe(before);
    expect(second).toEqual(first);
  });
});