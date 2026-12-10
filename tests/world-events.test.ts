import { describe, expect, it } from 'vitest';
import { generateOffer } from '../src/engine/ads';
import { CELLS_PER_DAY } from '../src/engine/config';
import { FATIGUE_PER_BROADCAST, emitWithEffects } from '../src/engine/events';
import { decodeSave, encodeSave, snapshot } from '../src/engine/serialize';
import { advance, applyCommand, createGame } from '../src/engine/sim';
import type { GameEvent } from '../src/engine/types';
import {
  AD_BOOM_FACTOR,
  AD_SLUMP_FACTOR,
  MAX_ACTIVE_WORLD_EVENTS,
  RECESSION_FACTOR,
  WORLD_EVENT_DEFS,
  WORLD_EVENT_FIRST_DAY,
  WORLD_EVENT_MAX_GAP_DAYS,
  WORLD_EVENT_MIN_GAP_DAYS,
  adFactorFor,
  rollWorldEvents,
} from '../src/engine/worldEvents';

const WORLD_NEWS_KEYS = new Set(WORLD_EVENT_DEFS.map((def) => def.id));

function freeProgrammeId(state: ReturnType<typeof createGame>): number {
  return state.catalogue.find((programme) => programme.licenceType === 'free')!.id;
}

function adBoomEvent(startedDay: number, endsDay: number) {
  return {
    defId: 'adBoom',
    startedDay,
    endsDay,
    params: {},
    modifier: { kind: 'adFactor' as const, factor: AD_BOOM_FACTOR },
  };
}

describe('world events: pacing', () => {
  it('stays silent before WORLD_EVENT_FIRST_DAY and fires on the first day', () => {
    const state = createGame('we-first-day');
    advance(state, (WORLD_EVENT_FIRST_DAY - 1) * CELLS_PER_DAY);
    expect(state.day).toBe(WORLD_EVENT_FIRST_DAY);
    expect(state.activeEvents).toHaveLength(0);
    expect(state.news.filter((item) => WORLD_NEWS_KEYS.has(item.key))).toHaveLength(0);
    expect(state.nextWorldEventDay).toBe(WORLD_EVENT_FIRST_DAY);
    advance(state, CELLS_PER_DAY);
    expect(state.activeEvents).toHaveLength(1);
    expect(state.news.some((item) => WORLD_NEWS_KEYS.has(item.key))).toBe(true);
  });

  it('schedules the next roll within the configured gap after each roll', () => {
    const state = createGame('we-pacing');
    // Resolves days 1..5; the first roll happens during day 5.
    advance(state, 5 * CELLS_PER_DAY);
    expect(state.nextWorldEventDay).toBeGreaterThanOrEqual(WORLD_EVENT_FIRST_DAY + WORLD_EVENT_MIN_GAP_DAYS);
    expect(state.nextWorldEventDay).toBeLessThanOrEqual(WORLD_EVENT_FIRST_DAY + WORLD_EVENT_MAX_GAP_DAYS);
  });

  it('keeps at most MAX_ACTIVE_WORLD_EVENTS concurrent events', () => {
    const state = createGame('we-cap');
    state.day = 30;
    state.nextWorldEventDay = 30;
    state.activeEvents.push(
      { defId: 'manualA', startedDay: 25, endsDay: 40, params: {}, modifier: null },
      { defId: 'manualB', startedDay: 26, endsDay: 45, params: {}, modifier: null },
    );
    rollWorldEvents(state);
    // The roll is still paced (next day advances) but no third event joins.
    expect(state.activeEvents.map((entry) => entry.defId).sort()).toEqual(['manualA', 'manualB']);
    expect(state.nextWorldEventDay).toBeGreaterThan(30);
    expect(state.nextWorldEventDay).toBeLessThanOrEqual(30 + WORLD_EVENT_MAX_GAP_DAYS);
  });

  it('drops expired events on the next roll', () => {
    const state = createGame('we-expiry');
    state.day = 20;
    state.nextWorldEventDay = 100; // no new roll, only expiry filtering
    state.activeEvents.push(
      adBoomEvent(10, 20), // ends exactly at day 20: no longer active
      { defId: 'recession', startedDay: 15, endsDay: 25, params: {}, modifier: { kind: 'adFactor', factor: RECESSION_FACTOR } },
    );
    rollWorldEvents(state);
    expect(state.activeEvents.map((entry) => entry.defId)).toEqual(['recession']);
  });
});

describe('world events: determinism', () => {
  it('rolls the same event for identical seeds and state', () => {
    const first = createGame('we-roll');
    const second = createGame('we-roll');
    advance(first, (WORLD_EVENT_FIRST_DAY - 1) * CELLS_PER_DAY);
    advance(second, (WORLD_EVENT_FIRST_DAY - 1) * CELLS_PER_DAY);
    rollWorldEvents(first);
    rollWorldEvents(second);
    expect(first.activeEvents).toHaveLength(1);
    expect(first.activeEvents[0]!.defId).toBe(second.activeEvents[0]!.defId);
    expect(first.activeEvents[0]!.params).toEqual(second.activeEvents[0]!.params);
  });

  it('reproduces identical snapshots across identical long runs', () => {
    function run(seed: string): ReturnType<typeof createGame> {
      const state = createGame(seed);
      const programmeId = freeProgrammeId(state);
      expect(applyCommand(state, { type: 'placeProgramme', programmeId, channel: 0, cell: 4 }).ok).toBe(true);
      advance(state, 120 * CELLS_PER_DAY);
      return state;
    }
    const first = run('we-integration');
    const second = run('we-integration');
    expect(snapshot(first)).toBe(snapshot(second));
  });
});

describe('world events: ad-market influence', () => {
  it('multiplies active ad factors and ignores expired ones', () => {
    const state = createGame('we-factor');
    expect(adFactorFor(state)).toBe(1);
    state.day = 10;
    state.activeEvents.push(adBoomEvent(10, 20));
    expect(adFactorFor(state)).toBeCloseTo(AD_BOOM_FACTOR);
    state.activeEvents.push({
      defId: 'adSlump',
      startedDay: 10,
      endsDay: 20,
      params: {},
      modifier: { kind: 'adFactor', factor: AD_SLUMP_FACTOR },
    });
    expect(adFactorFor(state)).toBeCloseTo(AD_BOOM_FACTOR * AD_SLUMP_FACTOR);
    // Both events end at day 20, so none is active from then on.
    state.day = 20;
    expect(adFactorFor(state)).toBe(1);
  });

  it('scales freshly generated offers by the active ad factor', () => {
    const plain = createGame('we-offers');
    const boosted = createGame('we-offers');
    plain.day = 3;
    boosted.day = 3;
    // The manual event consumes no rng, so both offers draw from the same stream.
    boosted.activeEvents.push(adBoomEvent(3, 30));
    const offerA = generateOffer(plain);
    const offerB = generateOffer(boosted);
    // Everything the rng decides is identical; only the market factor differs.
    expect(offerB.id).toBe(offerA.id);
    expect(offerB.advertiser).toBe(offerA.advertiser);
    expect(offerB.category).toBe(offerA.category);
    expect(offerB.segments).toEqual(offerA.segments);
    expect(offerB.genre).toBe(offerA.genre);
    expect(offerB.minSegmentViewers).toBe(offerA.minSegmentViewers);
    expect(offerB.requiredBroadcasts).toBe(offerA.requiredBroadcasts);
    expect(offerB.paymentKind).toBe(offerA.paymentKind);
    expect(offerB.deadlineDay).toBe(offerA.deadlineDay);
    expect(offerB.amount).toBeGreaterThan(offerA.amount);
    // amount = round(base * factor): rounding allows a bounded deviation from
    // factor * round(base), strictly under 1.2 for any base value.
    expect(Math.abs(offerB.amount - offerA.amount * AD_BOOM_FACTOR)).toBeLessThan(1.2);
    // The penalty derives from the scaled amount.
    const expectedPenalty = Math.round(
      (offerB.paymentKind === 'lumpSum' ? offerB.amount : offerB.amount * offerB.requiredBroadcasts) * 0.5,
    );
    expect(offerB.penalty).toBe(expectedPenalty);
  });
});

describe('world events: effects', () => {
  const probeEvent: GameEvent = { type: 'worldEvent', defId: 'probe', day: 1, params: {} };

  it('clamps programme popularity adjustments to [0, 100]', () => {
    const state = createGame('we-effects-pop');
    const programmeId = freeProgrammeId(state);
    state.catalogue[programmeId]!.popularity = 95;
    emitWithEffects(state, probeEvent, [{ kind: 'adjustProgrammePopularity', programmeId, delta: 15 }]);
    expect(state.catalogue[programmeId]!.popularity).toBe(100);
    state.catalogue[programmeId]!.popularity = 5;
    emitWithEffects(state, probeEvent, [{ kind: 'adjustProgrammePopularity', programmeId, delta: -15 }]);
    expect(state.catalogue[programmeId]!.popularity).toBe(0);
  });

  it('clamps station reputation adjustments to [0, 100]', () => {
    const state = createGame('we-effects-rep');
    state.stations[0]!.reputation = 98;
    emitWithEffects(state, probeEvent, [{ kind: 'adjustReputation', stationId: 0, delta: 5 }]);
    expect(state.stations[0]!.reputation).toBe(100);
    state.stations[1]!.reputation = 2;
    emitWithEffects(state, probeEvent, [{ kind: 'adjustReputation', stationId: 1, delta: -5 }]);
    expect(state.stations[1]!.reputation).toBe(0);
  });

  it('honours an explicit fatigue delta and falls back to the default', () => {
    const state = createGame('we-effects-fatigue');
    const programmeId = freeProgrammeId(state);
    state.catalogue[programmeId]!.fatigue = 0;
    emitWithEffects(state, probeEvent, [{ kind: 'applyFatigue', programmeId, delta: 25 }]);
    expect(state.catalogue[programmeId]!.fatigue).toBe(25);
    emitWithEffects(state, probeEvent, [{ kind: 'applyFatigue', programmeId }]);
    expect(state.catalogue[programmeId]!.fatigue).toBe(25 + FATIGUE_PER_BROADCAST);
  });
});

describe('world events: integration and persistence', () => {
  it('fires world-event news during a long run without exceeding the cap', () => {
    const state = createGame('we-long-run');
    const programmeId = freeProgrammeId(state);
    expect(applyCommand(state, { type: 'placeProgramme', programmeId, channel: 0, cell: 4 }).ok).toBe(true);
    advance(state, 120 * CELLS_PER_DAY);
    expect(state.day).toBe(121);
    const worldNews = state.news.filter((item) => WORLD_NEWS_KEYS.has(item.key));
    // Gaps are capped at 16 days, so days 5..120 guarantee at least 7 rolls;
    // allow for news-cap trimming but require evidence of live events.
    expect(worldNews.length).toBeGreaterThanOrEqual(5);
    expect(state.activeEvents.length).toBeLessThanOrEqual(MAX_ACTIVE_WORLD_EVENTS);
  });

  it('round-trips active events through save and backfills old saves', () => {
    const state = createGame('we-save');
    state.day = 40;
    state.activeEvents.push({
      defId: 'recession',
      startedDay: 30,
      endsDay: 60,
      params: {},
      modifier: { kind: 'adFactor', factor: RECESSION_FACTOR },
    });
    state.nextWorldEventDay = 48;
    const restored = decodeSave(encodeSave(state));
    expect(restored.activeEvents).toEqual(state.activeEvents);
    expect(restored.nextWorldEventDay).toBe(48);

    // Pre-world-events saves lack the fields entirely.
    const legacy = encodeSave(state);
    delete legacy.state.activeEvents;
    delete legacy.state.nextWorldEventDay;
    const backfilled = decodeSave(legacy);
    expect(backfilled.activeEvents).toEqual([]);
    expect(backfilled.nextWorldEventDay).toBe(state.day + WORLD_EVENT_MIN_GAP_DAYS);
  });
});