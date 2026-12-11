import { describe, expect, it } from 'vitest';
import { CELLS_PER_DAY, LOAN_MIN } from '../src/engine/config';
import { announce, emit } from '../src/engine/events';
import { topicForKey } from '../src/engine/news';
import { runRivalTurn } from '../src/engine/rivals';
import { decodeSave, encodeSave } from '../src/engine/serialize';
import { advance, createGame } from '../src/engine/sim';
import type { Contract, GameState, Programme } from '../src/engine/types';

function makeProgramme(overrides: Partial<Programme> & { id: number }): Programme {
  return {
    title: 'Testtitel',
    genre: 'serie',
    productionYear: 1990,
    country: 'DE',
    quality: 50,
    popularity: 50,
    targetSegments: ['youngAdults'],
    ageRating: 'all',
    durationMin: 30,
    licenceType: 'flat',
    licenceCost: 0,
    perBroadcastCost: 0,
    licenceScope: 'open',
    licenceExpiryDay: null,
    broadcastCount: 0,
    fatigue: 0,
    heldBy: null,
    ...overrides,
  };
}

function makeOffer(state: GameState, id: number, overrides: Partial<Contract> = {}): Contract {
  // Object.assign instead of a Partial spread: the spread would widen every
  // overridden field to `T | undefined` under noUncheckedIndexedAccess.
  const offer: Contract = {
    id,
    advertiser: 'Test advertiser',
    category: 'Test category',
    genre: null,
    segments: ['youngAdults'],
    // Zero threshold: any schedule (even an empty one) clears the rival margin.
    minSegmentViewers: 0,
    requiredBroadcasts: 4,
    broadcastsDone: 0,
    paymentKind: 'lumpSum',
    amount: 100_000,
    deadlineDay: state.day + 5,
    penalty: 50_000,
    signedDay: 0,
    stationId: null,
  };
  return Object.assign(offer, overrides);
}

function newsWithKey(state: GameState, key: string) {
  return state.news.filter((item) => item.key === key);
}

describe('news topics', () => {
  it('maps every known key to its editorial topic', () => {
    const expected: Array<[string, string]> = [
      ['contractFulfilled', 'contracts'],
      ['contractFailed', 'contracts'],
      ['contractDeadline', 'contracts'],
      ['licenceExpired', 'market'],
      ['genreBoom', 'market'],
      ['genreBust', 'market'],
      ['adBoom', 'market'],
      ['adSlump', 'market'],
      ['recession', 'market'],
      ['techGlitch', 'world'],
      ['starScandal', 'world'],
      ['awardNight', 'world'],
      ['stationBankrupt', 'rivals'],
      ['rivalLicence', 'rivals'],
      ['rivalContract', 'rivals'],
      ['rivalChannel', 'rivals'],
      ['rivalTower', 'rivals'],
      ['rivalLoan', 'finance'],
      ['productionResult', 'production'],
    ];
    for (const [key, topic] of expected) {
      expect(topicForKey(key)).toBe(topic);
    }
  });

  it('falls back to world for unknown keys', () => {
    expect(topicForKey('someFutureKey')).toBe('world');
    expect(topicForKey('')).toBe('world');
  });
});

describe('news emission', () => {
  it('enriches licence-expiry news with the programme title and event day', () => {
    const state = createGame('nd-emit-licence');
    const programme = makeProgramme({ id: state.catalogue.length, title: 'Abendshow' });
    state.catalogue.push(programme);
    emit(state, { type: 'licenceExpired', programmeId: programme.id, day: 42 });
    const items = newsWithKey(state, 'licenceExpired');
    expect(items).toHaveLength(1);
    expect(items[0]!.topic).toBe('market');
    expect(items[0]!.day).toBe(42);
    expect(items[0]!.params).toMatchObject({ programmeId: programme.id, title: 'Abendshow', day: 42 });
  });

  it('enriches bankruptcy news with the station name', () => {
    const state = createGame('nd-emit-bankrupt');
    emit(state, { type: 'stationBankrupt', stationId: 2, day: state.day });
    const items = newsWithKey(state, 'stationBankrupt');
    expect(items).toHaveLength(1);
    expect(items[0]!.topic).toBe('rivals');
    expect(items[0]!.params.station).toBe(state.stations[2]!.name);
    expect(items[0]!.day).toBe(state.day);
  });

  it('announce() appends dated topic news without a bus event', () => {
    const state = createGame('nd-announce');
    expect(state.events).toHaveLength(0);
    announce(state, 'rivalLoan', { station: 'Rivale Drei', amount: 120_000 });
    announce(state, 'someUnknownKey', { x: 1 });
    expect(state.events).toHaveLength(0);
    expect(state.news).toHaveLength(2);
    expect(state.news[0]).toEqual({
      day: state.day,
      key: 'rivalLoan',
      topic: 'finance',
      params: { station: 'Rivale Drei', amount: 120_000 },
    });
    expect(state.news[1]!.topic).toBe('world');
    expect(state.news[1]!.day).toBe(state.day);
  });
});

describe('contract deadline warnings', () => {
  function playerContract(state: GameState, overrides: Partial<Contract>): Contract {
    const contract: Contract = {
      id: 9100 + state.contracts.length,
      advertiser: 'Deadline AG',
      category: 'Test category',
      genre: null,
      segments: [],
      minSegmentViewers: 0,
      requiredBroadcasts: 4,
      broadcastsDone: 0,
      paymentKind: 'lumpSum',
      amount: 1_000,
      penalty: 500,
      deadlineDay: state.day + 3,
      signedDay: state.day,
      stationId: state.stations[0]!.id,
    };
    return Object.assign(contract, overrides);
  }

  it('warns exactly once three days before the deadline', () => {
    const state = createGame('nd-deadline-warn');
    const warnDay = state.day;
    state.contracts.push(
      playerContract(state, { deadlineDay: warnDay + 3 }),
      // Farther out than the warning horizon: stays silent for the whole run.
      playerContract(state, { deadlineDay: warnDay + 10 }),
      // Already fulfilled: the warning skips it.
      playerContract(state, { deadlineDay: warnDay + 3, broadcastsDone: 4 }),
    );
    advance(state, CELLS_PER_DAY);
    const warnings = newsWithKey(state, 'contractDeadline');
    expect(warnings).toHaveLength(1);
    expect(warnings[0]!.topic).toBe('contracts');
    expect(warnings[0]!.params).toMatchObject({
      advertiser: 'Deadline AG',
      remaining: 4,
      deadlineDay: warnDay + 3,
    });
    // The equality check fires once, not on every following day.
    advance(state, CELLS_PER_DAY);
    expect(newsWithKey(state, 'contractDeadline')).toHaveLength(1);
  });

  it('keeps rival contracts out of the player warning feed', () => {
    const state = createGame('nd-deadline-rival');
    const rival = state.stations[1]!;
    state.contracts.push(
      playerContract(state, { id: 9200, stationId: rival.id, deadlineDay: state.day + 3 }),
    );
    advance(state, CELLS_PER_DAY);
    expect(newsWithKey(state, 'contractDeadline')).toHaveLength(0);
  });
});

describe('rival news', () => {
  // Station layout from createGame: 0 player, 1 aggressor, 2 specialist, 3 builder.

  it('announces a builder loan when cash drops below the trigger', () => {
    const state = createGame('nd-rival-loan');
    const builder = state.stations[3]!;
    builder.cash = 30_000;
    runRivalTurn(state, builder);
    const items = newsWithKey(state, 'rivalLoan');
    expect(items).toHaveLength(1);
    expect(items[0]!.topic).toBe('finance');
    expect(items[0]!.params.station).toBe(builder.name);
    expect(Number(items[0]!.params.amount)).toBeGreaterThanOrEqual(LOAN_MIN);
    expect(state.loans).toHaveLength(1);
  });

  it('announces a rival channel purchase and keeps cheap licences quiet', () => {
    const state = createGame('nd-rival-channel');
    const builder = state.stations[3]!;
    builder.cash = 500_000;
    const channelsBefore = builder.channels;
    runRivalTurn(state, builder);
    expect(builder.channels).toBe(channelsBefore + 1);
    const items = newsWithKey(state, 'rivalChannel');
    expect(items).toHaveLength(1);
    expect(items[0]!.topic).toBe('rivals');
    expect(items[0]!.params.station).toBe(builder.name);
    // Generated licences cap at 60k, below the 80k news threshold.
    expect(newsWithKey(state, 'rivalLicence')).toHaveLength(0);
  });

  it('announces big rival contract signings with advertiser and value', () => {
    const state = createGame('nd-rival-contract');
    const aggressor = state.stations[1]!;
    aggressor.cash = 100_000;
    state.offers = [
      makeOffer(state, 9001, { amount: 500_000, advertiser: 'MegaWERBUNG' }),
      makeOffer(state, 9002, { amount: 10_000 }),
    ];
    runRivalTurn(state, aggressor);
    const items = newsWithKey(state, 'rivalContract');
    expect(items).toHaveLength(1);
    expect(items[0]!.topic).toBe('rivals');
    expect(items[0]!.params).toMatchObject({
      station: aggressor.name,
      advertiser: 'MegaWERBUNG',
      amount: 500_000,
    });
    expect(state.contracts).toHaveLength(1);
    expect(state.contracts[0]!.stationId).toBe(aggressor.id);
  });

  it('keeps sub-threshold rival signings out of the news', () => {
    const state = createGame('nd-rival-quiet');
    const aggressor = state.stations[1]!;
    aggressor.cash = 100_000;
    state.offers = [
      makeOffer(state, 9003, { amount: 50_000 }),
      makeOffer(state, 9004, { amount: 10_000 }),
    ];
    runRivalTurn(state, aggressor);
    expect(newsWithKey(state, 'rivalContract')).toHaveLength(0);
    // The signing itself still happened; only the feed stays quiet.
    expect(state.contracts).toHaveLength(1);
  });

  it('announces expensive rival licence buys by title', () => {
    const state = createGame('nd-rival-licence');
    const aggressor = state.stations[1]!;
    aggressor.cash = 200_000;
    state.offers = [];
    state.catalogue = [
      makeProgramme({ id: 0, title: 'Goldkiste', quality: 80, popularity: 80, licenceCost: 100_000 }),
    ];
    runRivalTurn(state, aggressor);
    const items = newsWithKey(state, 'rivalLicence');
    expect(items).toHaveLength(1);
    expect(items[0]!.topic).toBe('rivals');
    expect(items[0]!.params).toMatchObject({
      station: aggressor.name,
      title: 'Goldkiste',
      cost: 100_000,
    });
    expect(state.catalogue[0]!.heldBy).toBe(aggressor.id);
  });

  it('keeps cheap rival licence buys out of the news', () => {
    const state = createGame('nd-rival-licence-cheap');
    const aggressor = state.stations[1]!;
    aggressor.cash = 200_000;
    state.offers = [];
    state.catalogue = [
      makeProgramme({ id: 0, title: 'Budgetkiste', quality: 80, popularity: 80, licenceCost: 50_000 }),
    ];
    runRivalTurn(state, aggressor);
    expect(newsWithKey(state, 'rivalLicence')).toHaveLength(0);
    expect(state.catalogue[0]!.heldBy).toBe(aggressor.id);
  });
});

describe('news persistence', () => {
  it('backfills missing topics on decode and defaults a missing feed to empty', () => {
    const state = createGame('nd-save');
    announce(state, 'rivalLoan', { station: 'Rivale Drei', amount: 120_000 });
    announce(state, 'contractFulfilled', { advertiser: 'WerbeAG' });

    const legacy = encodeSave(state);
    const wireNews = legacy.state.news as Array<{ key: string; topic?: string }>;
    for (const item of wireNews) delete item.topic;
    const restored = decodeSave(legacy);
    expect(restored.news.map((item) => item.topic)).toEqual(['finance', 'contracts']);
    expect(restored.news.map((item) => item.key)).toEqual(['rivalLoan', 'contractFulfilled']);

    const missing = encodeSave(state);
    delete missing.state.news;
    const backfilled = decodeSave(missing);
    expect(backfilled.news).toEqual([]);
  });
});