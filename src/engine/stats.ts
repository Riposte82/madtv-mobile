// Pure statistics helpers for the stats screen (MASTER_SPEC §21). Everything
// derives from already-resolved state: no mutation, no randomness, no timers,
// so the engine-hygiene scan and save compatibility stay intact.
import { PRODUCTION_FLOP_QUALITY, PRODUCTION_HIT_QUALITY } from './events';
import type { GameState } from './types';

export interface StatsSeries {
  days: number[];
  viewers: number[];
  marketShare: number[];
  adRevenue: number[];
  costs: number[];
  profit: number[];
  cash: number[];
}

// Flattens the stored day reports into parallel arrays for charting.
export function reportSeries(state: GameState): StatsSeries {
  const series: StatsSeries = {
    days: [],
    viewers: [],
    marketShare: [],
    adRevenue: [],
    costs: [],
    profit: [],
    cash: [],
  };
  for (const report of state.reports) {
    series.days.push(report.day);
    series.viewers.push(report.viewers);
    series.marketShare.push(report.marketShare);
    series.adRevenue.push(report.adRevenue);
    series.costs.push(report.costs);
    series.profit.push(report.profit);
    series.cash.push(report.cash);
  }
  return series;
}

export interface StationSnapshot {
  id: number;
  name: string;
  isPlayer: boolean;
  alive: boolean;
  cash: number;
  coverage: number;
  channels: number;
  reputation: number;
}

// Current per-station comparison values (rivals have no daily history).
export function stationSnapshots(state: GameState): StationSnapshot[] {
  return state.stations.map((station) => ({
    id: station.id,
    name: station.name,
    isPlayer: station.isPlayer,
    alive: station.alive,
    cash: station.cash,
    coverage: station.coverage,
    channels: station.channels,
    reputation: station.reputation,
  }));
}

export interface ProductionRecord {
  total: number;
  hits: number;
  flops: number;
  best: { title: string; quality: number } | null;
}

// Hit/flop record over the player's own in-house titles, using the same
// quality thresholds as the production news and sequel rules.
export function productionRecord(state: GameState): ProductionRecord {
  const player = state.stations.find((station) => station.isPlayer);
  const own = state.catalogue.filter(
    (programme) => programme.inHouse === true && programme.heldBy === player?.id,
  );
  let hits = 0;
  let flops = 0;
  let best: { title: string; quality: number } | null = null;
  for (const programme of own) {
    if (programme.quality >= PRODUCTION_HIT_QUALITY) hits += 1;
    if (programme.quality <= PRODUCTION_FLOP_QUALITY) flops += 1;
    if (best === null || programme.quality > best.quality) {
      best = { title: programme.title, quality: programme.quality };
    }
  }
  return { total: own.length, hits, flops, best };
}