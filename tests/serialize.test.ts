import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../src/engine/config';
import { nextFloat } from '../src/engine/rng';
import { SaveFormatError, decodeSave, encodeSave, snapshot, stableStringify } from '../src/engine/serialize';
import { createGame } from '../src/engine/sim';
import type { SaveDocument } from '../src/engine/types';

describe('serialize', () => {
  it('round-trips a fresh game to an identical snapshot', () => {
    const state = createGame('serialize-roundtrip');
    const decoded = decodeSave(encodeSave(state));
    expect(snapshot(decoded)).toBe(snapshot(state));
  });

  it('restores the catalogue title index as a Map', () => {
    const state = createGame('serialize-map');
    const decoded = decodeSave(encodeSave(state));
    expect(decoded.catalogueByTitleId).toBeInstanceOf(Map);
    expect(decoded.catalogueByTitleId.size).toBe(state.catalogueByTitleId.size);
    for (const [key, value] of state.catalogueByTitleId) {
      expect(decoded.catalogueByTitleId.get(key)).toBe(value);
    }
  });

  it('continues the RNG stream identically after a load', () => {
    const state = createGame('serialize-rng');
    for (let i = 0; i < 10; i += 1) nextFloat(state.rng);
    const decoded = decodeSave(encodeSave(state));
    expect(decoded.rng.state).toBe(state.rng.state);
    for (let i = 0; i < 10; i += 1) {
      expect(nextFloat(decoded.rng)).toBe(nextFloat(state.rng));
    }
  });

  it('rejects wrong versions, seeds and malformed documents', () => {
    const state = createGame('serialize-invalid');
    const doc = encodeSave(state);
    expect(() => decodeSave({ ...doc, version: SAVE_VERSION + 1 })).toThrow(SaveFormatError);
    expect(() => decodeSave({ ...doc, seed: doc.seed + 1 })).toThrow(SaveFormatError);
    expect(() => decodeSave(null as unknown as SaveDocument)).toThrow(SaveFormatError);
    expect(() => decodeSave({ version: SAVE_VERSION, seed: 1, state: { day: 'x' } } as unknown as SaveDocument)).toThrow(SaveFormatError);
  });

  it('migrates a legacy save at the original half-hour boundary and preserves new minutes', () => {
    const state = createGame('legacy-minute');
    state.cell = 17;
    const doc = encodeSave(state);
    delete doc.state.minuteInCell;
    const legacy = decodeSave(doc);
    expect([legacy.cell, legacy.minuteInCell]).toEqual([17, 0]);
    legacy.minuteInCell = 23;
    expect(decodeSave(encodeSave(legacy)).minuteInCell).toBe(23);
    expect(() => decodeSave({ ...doc, state: { ...doc.state, minuteInCell: 30 } })).toThrow(SaveFormatError);
  });

  it('stableStringify sorts keys but preserves arrays', () => {
    expect(stableStringify({ b: 1, a: 2 })).toBe(stableStringify({ a: 2, b: 1 }));
    expect(stableStringify({ list: [3, 1, 2] })).toBe(stableStringify({ list: [3, 1, 2] }));
    expect(stableStringify({ list: [3, 1, 2] })).not.toBe(stableStringify({ list: [1, 3, 2] }));
  });
});