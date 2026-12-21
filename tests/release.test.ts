import { describe, expect, it } from 'vitest';
import { GameStore } from '../src/app/gameStore';
import { isFeatureFilm } from '../src/engine/catalog';
import { CELLS_PER_DAY, REQUIRED_CELLS_PER_DAY } from '../src/engine/config';
import { applyCommand, createGame, advance } from '../src/engine/sim';
import { blocksInSchedule, cellsForDuration, liveCellsPerDay } from '../src/engine/schedule';
import { scheduleAdPlan } from '../src/engine/scheduleAds';
import { AUTO_SAVE_KEY, SaveSlots } from '../src/persist/saveSlots';
import { createMemoryStore } from '../src/persist/storage';

describe('opening campaign and programme rights', () => {
  it.each(['Morgenrot', 'Hafen', 'Weitblick'])('buys a film, earns, resumes and fulfils the campaign (%s)', async (seed) => {
    const slots = new SaveSlots(createMemoryStore());
    const game = new GameStore(seed, slots);
    const station = game.state.stations[0]!;
    const start = station.cash;
    const film = game.state.catalogue.filter(isFeatureFilm).sort((a,b) => a.licenceCost - b.licenceCost)[0]!;
    const place = { type: 'placeProgramme', programmeId: film.id, channel: 0, cell: 32 } as const;
    expect(game.dispatch(place)).toMatchObject({ ok: false, reason: 'licenceNotAllowed' });
    expect(game.dispatch({ type: 'acquireLicence', programmeId: film.id }).ok).toBe(true);
    expect(game.dispatch({ type: 'acquireLicence', programmeId: film.id }).ok).toBe(false);
    expect(station.cash).toBe(start - film.licenceCost);
    expect(game.dispatch(place).ok).toBe(true);
    expect(game.dispatch({ ...place, cell: 33 })).toMatchObject({ ok: false, reason: 'slotOccupied' });
    expect(game.dispatch({ ...place, cell: 47 })).toMatchObject({ ok: false, reason: 'cellOutOfRange' });
    expect(liveCellsPerDay(station.schedule)).toBe(film.durationMin / 30);
    expect(game.dispatch({ type: 'signContract', offerId: 1 }).ok).toBe(true);
    expect(scheduleAdPlan(game.state, 0).blocksPerContract.get(1)).toBe(1);
    const before = station.cash;
    game.finishDay();
    expect(game.state.reports[0]?.adRevenue).toBe(950);
    expect(station.cash).toBeGreaterThan(before);
    const next = new GameStore('different', slots);
    await next.restore();
    expect(next.speed).toBe(0);
    expect(next.state.stations[0]!.cash).toBe(station.cash);
    expect(next.state.contracts[0]!.broadcastsDone).toBe(1);
    expect(next.dispatch({ type: 'fillSchedule', stationId: 0 }).ok).toBe(true);
    const plan = next.state.stations[0]!.schedule;
    expect(plan[0]![32]).toBe(film.id);
    expect(liveCellsPerDay(plan)).toBe(REQUIRED_CELLS_PER_DAY);
    expect(next.state.stations[0]!.cash).toBe(station.cash);
    next.finishDay();
    expect(next.state.reports[1]?.adRevenue).toBe(2850);
    expect(next.state.contracts.some((c) => c.stationId === 0)).toBe(false);
    next.finishDay();
    expect(next.state.reports[2]?.adRevenue).toBe(0);
    const net = next.state.ledger.filter((e) => e.stationId === 0).reduce((sum, e) => sum + e.amount, 0);
    expect(next.state.stations[0]!.cash).toBe(start + net);
  });

  it('bills adjacent pay-per-airing runs separately and clears only the selected run', () => {
    const state = createGame('repeat');
    const station = state.stations[0]!;
    const p = state.catalogue.find((entry) => entry.licenceType === 'perBroadcast' && entry.durationMin > 30)!;
    const length = cellsForDuration(p.durationMin);
    for (const cell of [0, length]) {
      expect(applyCommand(state, { type: 'placeProgramme', programmeId: p.id, channel: 0, cell }).ok).toBe(true);
    }
    expect(blocksInSchedule(station.schedule, state.catalogue)).toHaveLength(2);
    advance(state, CELLS_PER_DAY);
    expect(p.broadcastCount).toBe(2);
    expect(state.ledger.filter((e) => e.stationId === 0 && e.amount === -p.perBroadcastCost && e.label === 'Lizenzen')).toHaveLength(2);
    applyCommand(state, { type: 'clearSlot', channel: 0, cell: 2 * length - 1 });
    expect(station.schedule[0]!.slice(0, length)).toEqual(Array(length).fill(p.id));
    expect(station.schedule[0]![length]).toBe(-1);
  });

  it.each([true, false])('allows final-day lump sums and charges a missed deadline once (qualifies %s)', (qualifies) => {
    const state = createGame('deadline');
    const offer = state.offers[0]!;
    offer.paymentKind = 'lumpSum';
    offer.requiredBroadcasts = 2;
    const free = state.catalogue.find((p) => p.licenceType === 'free')!;
    applyCommand(state, { type: 'placeProgramme', channel: 0, cell: 32, programmeId: free.id });
    applyCommand(state, { type: 'signContract', offerId: offer.id });
    const contract = state.contracts[0]!;
    contract.deadlineDay = 2;
    advance(state, CELLS_PER_DAY);
    expect(contract.broadcastsDone).toBe(1);
    expect(state.reports[0]?.adRevenue).toBe(0);
    if (!qualifies) contract.minSegmentViewers = 99_000_000;
    expect(scheduleAdPlan(state, 0).blocksPerContract.has(offer.id)).toBe(qualifies);
    advance(state, 2 * CELLS_PER_DAY);
    expect(state.reports[1]?.adRevenue).toBe(qualifies ? offer.amount : 0);
    const entries = state.ledger.filter((e) => e.label.includes(offer.advertiser));
    expect(entries.map((e) => e.amount)).toEqual([qualifies ? offer.amount : -offer.penalty]);
  });
});

describe('clock and recovery', () => {
  it('stops during menu, background and bankruptcy, and handles 8× and manual rollover', () => {
    const game = new GameStore('clock');
    game.setSpeed(8);
    game.setPausedByVisibility(true);
    game.tick(250);
    game.setPausedByVisibility(false);
    game.setMenuOpen(true);
    game.tick(250);
    expect(game.state.cell).toBe(0);
    game.setMenuOpen(false);
    game.tick(250);
    expect([game.state.cell, game.state.minuteInCell]).toEqual([0, 2]);
    for (let n = 0; n < 14; n++) game.tick(250);
    expect([game.state.cell, game.state.minuteInCell]).toEqual([1, 0]);
    game.finishDay();
    expect([game.state.day, game.state.cell, game.speed]).toEqual([2, 0, 0]);
    game.state.stations[0]!.alive = false;
    game.setSpeed(1);
    for (let n = 0; n < 8; n++) game.tick(250);
    game.finishDay();
    expect([game.state.day, game.state.cell]).toEqual([2, 0]);
  });

  it('recovers a mid-day command and clock without waiting for midnight', async () => {
    const slots = new SaveSlots(createMemoryStore());
    const game = new GameStore('old', slots);
    game.setSpeed(4);
    game.tick(250);
    game.dispatch({ type: 'fillSchedule', stationId: 0 });
    const resume = new GameStore('new', slots);
    await resume.restore();
    expect([resume.state.cell, resume.state.minuteInCell, resume.state.day, resume.state.seed]).toEqual([0, 1, 1, game.state.seed]);
    expect(resume.state.stations[0]!.schedule).toEqual(game.state.stations[0]!.schedule);
  });

  it('protects corrupt saves and reports unavailable storage', async () => {
    const memory = createMemoryStore();
    await memory.set(AUTO_SAVE_KEY, 'bad data');
    const game = new GameStore('fallback', new SaveSlots(memory));
    await game.restore();
    game.finishDay();
    expect(game.storageError).toBe(true);
    expect(await memory.get(AUTO_SAVE_KEY)).toBe('bad data');
    const denied = new GameStore('denied', new SaveSlots({
      ...memory, async set() { throw new Error('quota exceeded'); },
    }));
    denied.finishDay();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(denied.storageError).toBe(true);
  });
});

describe('minute clock', () => {
  it('advances one displayed minute per second at 1x, freezes on pause, and rolls over at midnight', () => {
    const game = new GameStore('minute-clock');
    for (let n = 0; n < 3; n++) game.tick(250);
    expect(game.state.minuteInCell).toBe(0);
    game.tick(250);
    expect([game.state.cell, game.state.minuteInCell]).toEqual([0, 1]);
    game.setSpeed(0);
    game.tick(250);
    expect(game.state.minuteInCell).toBe(1);
    game.state.cell = 47; game.state.minuteInCell = 29;
    game.setSpeed(4); game.tick(250);
    expect([game.state.day, game.state.cell, game.state.minuteInCell]).toEqual([2, 0, 0]);
    expect(game.state.reports).toHaveLength(1);
  });
});
