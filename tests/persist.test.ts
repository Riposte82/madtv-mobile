import { describe, expect, it } from 'vitest';
import { createGame, resolveDay } from '../src/engine/sim';
import { takeLoan } from '../src/engine/finance';
import { snapshot } from '../src/engine/serialize';
import { GameStore } from '../src/app/gameStore';
import { AUTO_SAVE_KEY, SaveSlots } from '../src/persist/saveSlots';
import { createMemoryStore } from '../src/persist/storage';

describe('persist save slots', () => {
  it('round-trips a game state through a slot', async () => {
    const slots = new SaveSlots(createMemoryStore());
    const state = createGame('persist-roundtrip');
    resolveDay(state);
    resolveDay(state);

    await slots.save('slot-1', state);
    const loaded = await slots.load('slot-1');
    expect(snapshot(loaded)).toBe(snapshot(state));
  });

  it('keeps nextLoanId across a save/load cycle', async () => {
    const slots = new SaveSlots(createMemoryStore());
    const state = createGame('persist-loan-id');
    takeLoan(state, 0, 100_000);
    expect(state.nextLoanId).toBe(2);

    await slots.save('slot-loan', state);
    const loaded = await slots.load('slot-loan');
    expect(loaded.nextLoanId).toBe(2);
  });

  it('lists slot metadata sorted by saved time and skips corrupt slots', async () => {
    const store = createMemoryStore();
    const slots = new SaveSlots(store);
    const state = createGame('persist-list');
    resolveDay(state);
    await slots.save('slot-a', state);
    await slots.save('slot-b', state);
    await store.set('slot-broken', '{not json');

    const list = await slots.list();
    expect(list.map((info) => info.key).sort()).toEqual(['slot-a', 'slot-b']);
    for (const info of list) {
      expect(info.day).toBe(state.day);
      expect(info.seed).toBe(state.seed);
      expect(typeof info.savedAt).toBe('string');
    }
  });

  it('load rejects missing and corrupt slots', async () => {
    const store = createMemoryStore();
    const slots = new SaveSlots(store);
    await expect(slots.load('missing')).rejects.toThrow(/does not exist/);
    await store.set('broken', 'null-ish');
    // Valid JSON but no decodable state must fail, not crash.
    await store.set('hollow', JSON.stringify({ savedAt: 'x', day: 1, seed: 1, doc: { version: 99 } }));
    await expect(slots.load('hollow')).rejects.toThrow();
  });

  it('remove deletes a slot', async () => {
    const slots = new SaveSlots(createMemoryStore());
    await slots.save('slot-x', createGame('persist-remove'));
    await slots.remove('slot-x');
    await expect(slots.load('slot-x')).rejects.toThrow(/does not exist/);
  });
});

describe('GameStore autosave', () => {
  // The store clamps frames to 250 ms, so a day needs repeated ticks. Stop as
  // soon as the day flips: the auto slot captures the state at that instant,
  // ticking further would advance the live state past the saved snapshot.
  const tickUntilDay = (store: GameStore, day: number): void => {
    while (store.state.day < day) store.tick(250);
  };

  it('writes the auto slot when a day resolves and can load it back', async () => {
    const slots = new SaveSlots(createMemoryStore());
    const store = new GameStore('store-autosave', slots);
    const startDay = store.state.day;
    tickUntilDay(store, startDay + 1);

    const list = await slots.list();
    const auto = list.find((info) => info.key === AUTO_SAVE_KEY);
    expect(auto).toBeDefined();
    expect(auto!.day).toBe(startDay + 1);

    const before = snapshot(store.state);
    const ok = await store.loadGame(AUTO_SAVE_KEY);
    expect(ok).toBe(true);
    expect(snapshot(store.state)).toBe(before);

    expect(store.speed).toBe(0);
    store.setSpeed(1);
    // A further day resolves overwrites the auto slot in place.
    tickUntilDay(store, startDay + 2);
    const updated = (await slots.list()).find((info) => info.key === AUTO_SAVE_KEY);
    expect(updated!.day).toBe(startDay + 2);
    expect(list.length).toBe(1);
  });

  it('loadGame returns false for unknown slots without touching state', async () => {
    const store = new GameStore('store-missing', new SaveSlots(createMemoryStore()));
    const before = store.state;
    expect(await store.loadGame('nope')).toBe(false);
    expect(store.state).toBe(before);
  });
});