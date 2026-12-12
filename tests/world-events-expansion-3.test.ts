import { describe, expect, it } from 'vitest';
import { emitWithEffects } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { createGame } from '../src/engine/sim';
import type { GameEvent, GameState } from '../src/engine/types';
import {
  AD_WARMUP_DAYS,
  AD_WARMUP_FACTOR,
  AD_WARMUP_MIN_DAY,
  BROADCAST_JINX_FATIGUE,
  FAMILY_HOUR_DELTA,
  REGIONAL_HERO_REPUTATION,
  SWEEPS_FATIGUE,
  SWEEPS_POPULARITY,
  SYNDICATION_FEE,
  UPLINK_FEE,
  UPLINK_FEE_MIN_DAY,
  VIEWER_POLL_POPULARITY,
  VIEWER_POLL_REPUTATION,
  WORLD_EVENT_DEFS,
  type WorldEventDef,
} from '../src/engine/worldEvents';

const probeEvent: GameEvent = { type: 'worldEvent', defId: 'probe', day: 1, params: {} };

function def(id: string): WorldEventDef {
  const found = WORLD_EVENT_DEFS.find((entry) => entry.id === id);
  expect(found, `def ${id} exists`).toBeDefined();
  return found!;
}

// Marks every free-audience programme as aired and returns their ids.
function broadcastFreeProgrammes(state: GameState): number[] {
  const ids = state.catalogue.filter((entry) => entry.licenceType === 'free').map((entry) => entry.id);
  for (const id of ids) state.catalogue[id]!.broadcastCount = 1;
  return ids;
}

function applyBuild(state: GameState, id: string) {
  const built = def(id).build(state);
  emitWithEffects(state, probeEvent, built.effects);
  return built;
}

describe('world events: batch 3 finance defs', () => {
  it('syndicationDeal pays only the holder of the most popular licensed show', () => {
    const syndication = def('syndicationDeal');
    const state = createGame('we3-syndication');
    expect(syndication.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    state.catalogue[ids[0]!]!.heldBy = 0;
    state.catalogue[ids[0]!]!.popularity = 20;
    state.catalogue[ids[1]!]!.heldBy = 1;
    state.catalogue[ids[1]!]!.popularity = 60;
    expect(syndication.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'syndicationDeal');
    expect(built.params).toEqual({
      stationId: 1,
      station: state.stations[1]!.name,
      title: state.catalogue[ids[1]!]!.title,
      amount: SYNDICATION_FEE,
    });
    expect(state.stations[1]!.cash).toBe(cashBefore[1]! + SYNDICATION_FEE);
    expect(state.stations[0]!.cash).toBe(cashBefore[0]!);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]!);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });

  it('uplinkLicenseFee bills only alive satellite owners and waits for its min day', () => {
    const fee = def('uplinkLicenseFee');
    expect(fee.minDay).toBe(UPLINK_FEE_MIN_DAY);
    const state = createGame('we3-uplink');
    expect(fee.condition?.(state)).toBe(false);
    state.stations[0]!.satellite = true;
    state.stations[1]!.satellite = true;
    state.stations[1]!.alive = false;
    expect(fee.condition?.(state)).toBe(true);
    const cashBefore = state.stations.map((station) => station.cash);
    const built = applyBuild(state, 'uplinkLicenseFee');
    expect(built.params).toEqual({ amount: UPLINK_FEE, count: 1 });
    expect(state.stations[0]!.cash).toBe(cashBefore[0]! - UPLINK_FEE);
    expect(state.stations[1]!.cash).toBe(cashBefore[1]!);
    expect(state.stations[2]!.cash).toBe(cashBefore[2]!);
    expect(state.stations[3]!.cash).toBe(cashBefore[3]!);
  });
});

describe('world events: batch 3 popularity and fatigue defs', () => {
  it('broadcastJinx tires the most-aired programme only', () => {
    const jinx = def('broadcastJinx');
    const state = createGame('we3-jinx');
    expect(jinx.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    for (const id of ids) {
      state.catalogue[id]!.broadcastCount = 1;
      state.catalogue[id]!.fatigue = 10;
    }
    const star = ids[0]!;
    state.catalogue[star]!.broadcastCount = 9;
    expect(jinx.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'broadcastJinx');
    expect(built.params).toEqual({
      programmeId: star,
      title: state.catalogue[star]!.title,
    });
    expect(state.catalogue[star]!.fatigue).toBe(10 + BROADCAST_JINX_FATIGUE);
    for (const id of ids) {
      if (id !== star) expect(state.catalogue[id]!.fatigue).toBe(10);
    }
  });

  it('viewerPollWin boosts the picked aired show and its holder without a holder', () => {
    const poll = def('viewerPollWin');
    const state = createGame('we3-poll');
    expect(poll.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    for (const id of ids) state.catalogue[id]!.popularity = 30;
    expect(poll.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'viewerPollWin');
    const targetId = built.params.programmeId as number;
    expect(ids).toContain(targetId);
    expect(state.catalogue[targetId]!.popularity).toBe(30 + VIEWER_POLL_POPULARITY);
    expect(built.effects.every((effect) => effect.kind !== 'adjustReputation')).toBe(true);
  });

  it('viewerPollWin also lifts the reputation of the holding station', () => {
    const state = createGame('we3-poll-holder');
    const ids = broadcastFreeProgrammes(state);
    for (const id of ids) {
      state.catalogue[id]!.popularity = 30;
      state.catalogue[id]!.heldBy = 2;
    }
    const reputationBefore = state.stations[2]!.reputation;
    const built = applyBuild(state, 'viewerPollWin');
    expect(built.effects).toContainEqual({
      kind: 'adjustReputation',
      stationId: 2,
      delta: VIEWER_POLL_REPUTATION,
    });
    expect(state.stations[2]!.reputation).toBe(reputationBefore + VIEWER_POLL_REPUTATION);
  });

  it('viewerPollWin picks the same show for identical seeds', () => {
    const prepare = (state: GameState) => {
      for (const id of broadcastFreeProgrammes(state)) state.catalogue[id]!.popularity = 30;
    };
    const first = createGame('we3-poll-same');
    const second = createGame('we3-poll-same');
    prepare(first);
    prepare(second);
    expect(def('viewerPollWin').build(first).params).toEqual(def('viewerPollWin').build(second).params);
  });

  it('sweepsSpecial boosts one aired show and fatigues it in the same breath', () => {
    const sweeps = def('sweepsSpecial');
    const state = createGame('we3-sweeps');
    expect(sweeps.condition?.(state)).toBe(false);
    const ids = broadcastFreeProgrammes(state);
    for (const id of ids) {
      state.catalogue[id]!.popularity = 30;
      state.catalogue[id]!.fatigue = 5;
    }
    expect(sweeps.condition?.(state)).toBe(true);
    const built = applyBuild(state, 'sweepsSpecial');
    const targetId = built.params.programmeId as number;
    expect(ids).toContain(targetId);
    expect(built.params).toEqual({ programmeId: targetId, title: state.catalogue[targetId]!.title });
    expect(state.catalogue[targetId]!.popularity).toBe(30 + SWEEPS_POPULARITY);
    expect(state.catalogue[targetId]!.fatigue).toBe(5 + SWEEPS_FATIGUE);
    for (const id of ids) {
      if (id !== targetId) {
        expect(state.catalogue[id]!.popularity).toBe(30);
        expect(state.catalogue[id]!.fatigue).toBe(5);
      }
    }
  });

  it('sweepsSpecial picks the same show for identical seeds', () => {
    const prepare = (state: GameState) => {
      for (const id of broadcastFreeProgrammes(state)) {
        state.catalogue[id]!.popularity = 30;
        state.catalogue[id]!.fatigue = 5;
      }
    };
    const first = createGame('we3-sweeps-same');
    const second = createGame('we3-sweeps-same');
    prepare(first);
    prepare(second);
    expect(def('sweepsSpecial').build(first).params).toEqual(def('sweepsSpecial').build(second).params);
  });
});

describe('world events: batch 3 market and station defs', () => {
  it('familyHour lifts kids and cartoon genres together', () => {
    const state = createGame('we3-family');
    state.genrePopularity.kids = 40;
    state.genrePopularity.cartoon = 40;
    const built = applyBuild(state, 'familyHour');
    expect(built.params).toEqual({ delta: FAMILY_HOUR_DELTA });
    expect(state.genrePopularity.kids).toBe(40 + FAMILY_HOUR_DELTA);
    expect(state.genrePopularity.cartoon).toBe(40 + FAMILY_HOUR_DELTA);
  });

  it('adWarmUp nudges ad revenue up for a limited run', () => {
    const warmUp = def('adWarmUp');
    expect(warmUp.minDay).toBe(AD_WARMUP_MIN_DAY);
    expect(warmUp.durationDays).toBe(AD_WARMUP_DAYS);
    const state = createGame('we3-warmup');
    const built = warmUp.build(state);
    expect(built.effects).toEqual([]);
    expect(built.modifier).toEqual({ kind: 'adFactor', factor: AD_WARMUP_FACTOR });
    expect(built.params).toEqual({});
  });

  it('regionalHero boosts the lowest-reputation alive station only', () => {
    const state = createGame('we3-hero');
    state.stations[0]!.reputation = 40;
    state.stations[1]!.reputation = 10;
    state.stations[1]!.alive = false;
    state.stations[2]!.reputation = 25;
    const built = applyBuild(state, 'regionalHero');
    expect(built.params).toEqual({
      stationId: 2,
      station: state.stations[2]!.name,
      delta: REGIONAL_HERO_REPUTATION,
    });
    expect(state.stations[2]!.reputation).toBe(25 + REGIONAL_HERO_REPUTATION);
    expect(state.stations[1]!.reputation).toBe(10);
    expect(state.stations[0]!.reputation).toBe(40);
  });
});

describe('world events: batch 3 metadata', () => {
  it('maps the new news keys to typed topics', () => {
    expect(topicForKey('syndicationDeal')).toBe('finance');
    expect(topicForKey('broadcastJinx')).toBe('world');
    expect(topicForKey('viewerPollWin')).toBe('world');
    expect(topicForKey('familyHour')).toBe('market');
    expect(topicForKey('regionalHero')).toBe('world');
    expect(topicForKey('uplinkLicenseFee')).toBe('finance');
    expect(topicForKey('sweepsSpecial')).toBe('world');
    expect(topicForKey('adWarmUp')).toBe('market');
  });
});