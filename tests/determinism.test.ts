import { describe, expect, it } from 'vitest';
import { snapshot } from '../src/engine/serialize';
import { advance, applyCommand, createGame } from '../src/engine/sim';

function freeProgrammeId(state: ReturnType<typeof createGame>): number {
  return state.catalogue.find((programme) => programme.licenceType === 'free')!.id;
}

function flatMarketProgrammeId(state: ReturnType<typeof createGame>): number {
  return state.catalogue.find((programme) => programme.licenceType === 'flat' && programme.heldBy === null)!.id;
}

describe('determinism', () => {
  it('identical seeds produce identical states', () => {
    const a = createGame('determinism-seed');
    const b = createGame('determinism-seed');
    expect(snapshot(a)).toBe(snapshot(b));
  });

  it('identical command and tick sequences stay in lockstep', () => {
    const a = createGame('determinism-play');
    const b = createGame('determinism-play');
    for (const state of [a, b]) {
      applyCommand(state, { type: 'placeProgramme', programmeId: freeProgrammeId(state), channel: 0, cell: 10 });
      applyCommand(state, { type: 'acquireLicence', programmeId: flatMarketProgrammeId(state) });
      applyCommand(state, { type: 'takeLoan', amount: 50_000 });
      advance(state, 48 * 3);
    }
    expect(snapshot(a)).toBe(snapshot(b));
    expect(a.day).toBe(b.day);
    expect(a.stations[0]!.cash).toBe(b.stations[0]!.cash);
    expect(a.reports).toHaveLength(b.reports.length);
  });

  it('different seeds diverge', () => {
    const a = createGame('seed-one');
    const b = createGame('seed-two');
    expect(snapshot(a)).not.toBe(snapshot(b));
  });
});