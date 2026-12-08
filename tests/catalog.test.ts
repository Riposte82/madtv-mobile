import { describe, expect, it } from 'vitest';
import { createCatalogue } from '../src/engine/catalog';
import { CATALOGUE_SIZE, CELLS_PER_DAY } from '../src/engine/config';
import { cellsForDuration } from '../src/engine/schedule';

describe('catalog', () => {
  it('generates the configured catalogue size with unique ids and titles', () => {
    const { catalogue } = createCatalogue(42);
    expect(catalogue).toHaveLength(CATALOGUE_SIZE);
    const ids = new Set(catalogue.map((programme) => programme.id));
    expect(ids.size).toBe(CATALOGUE_SIZE);
    const titles = new Set(catalogue.map((programme) => programme.title));
    expect(titles.size).toBeGreaterThan(CATALOGUE_SIZE * 0.9);
  });

  it('is deterministic for the same seed', () => {
    const a = createCatalogue(777);
    const b = createCatalogue(777);
    expect(JSON.stringify(a.catalogue)).toBe(JSON.stringify(b.catalogue));
    expect(a.rng.state).toBe(b.rng.state);
  });

  it('differs across seeds', () => {
    const a = createCatalogue(1);
    const b = createCatalogue(2);
    expect(a.catalogue[0]?.title).not.toBe(b.catalogue[0]?.title);
  });

  it('contains all licence types and plausible values', () => {
    const { catalogue } = createCatalogue(31337);
    const types = new Set(catalogue.map((programme) => programme.licenceType));
    expect(types.has('free')).toBe(true);
    expect(types.has('flat')).toBe(true);
    expect(types.has('perBroadcast')).toBe(true);
    for (const programme of catalogue) {
      expect(programme.quality).toBeGreaterThanOrEqual(0);
      expect(programme.quality).toBeLessThanOrEqual(100);
      expect(programme.popularity).toBeGreaterThanOrEqual(0);
      expect(programme.popularity).toBeLessThanOrEqual(100);
      expect(programme.durationMin).toBeGreaterThanOrEqual(10);
      expect(programme.heldBy).toBeNull();
      expect(programme.licenceExpiryDay).toBeNull();
      const cellCount = cellsForDuration(programme.durationMin);
      expect(cellCount).toBeGreaterThanOrEqual(1);
      expect(cellCount).toBeLessThanOrEqual(CELLS_PER_DAY);
    }
  });
});