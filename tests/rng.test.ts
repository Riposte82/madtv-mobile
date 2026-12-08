import { describe, expect, it } from 'vitest';
import { gaussian, hashSeed, nextFloat, nextInt, nextU32, pick, seedRng, shuffle } from '../src/engine/rng';

describe('rng', () => {
  it('produces the same sequence for the same seed', () => {
    const a = seedRng(12345);
    const b = seedRng(12345);
    for (let i = 0; i < 50; i += 1) {
      expect(nextU32(a)).toBe(nextU32(b));
    }
  });

  it('produces different sequences for different seeds', () => {
    const a = seedRng(1);
    const b = seedRng(2);
    expect(nextU32(a)).not.toBe(nextU32(b));
  });

  it('keeps nextFloat in [0,1)', () => {
    const box = seedRng(999);
    for (let i = 0; i < 200; i += 1) {
      const value = nextFloat(box);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('keeps nextInt within bounds', () => {
    const box = seedRng(7);
    for (let i = 0; i < 200; i += 1) {
      const value = nextInt(box, 10);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(10);
    }
    expect(nextInt(box, 0)).toBe(0);
  });

  it('hashSeed is deterministic and input-sensitive', () => {
    expect(hashSeed('madtv-demo')).toBe(hashSeed('madtv-demo'));
    expect(hashSeed('madtv-demo')).not.toBe(hashSeed('madtv-demo2'));
    const hashed = hashSeed('x');
    expect(Number.isInteger(hashed)).toBe(true);
    expect(hashed).toBeGreaterThanOrEqual(0);
    expect(hashed).toBeLessThanOrEqual(0xffffffff);
  });

  it('pick returns only pool members', () => {
    const box = seedRng(5);
    const pool = ['a', 'b', 'c'];
    for (let i = 0; i < 50; i += 1) {
      expect(pool).toContain(pick(box, pool));
    }
  });

  it('shuffle preserves elements', () => {
    const box = seedRng(11);
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = shuffle(box, items);
    expect(shuffled.slice().sort((a, b) => a - b)).toEqual(items);
    expect(shuffled).not.toBe(items);
  });

  it('gaussian returns finite values around the mean', () => {
    const box = seedRng(3);
    let sum = 0;
    for (let i = 0; i < 500; i += 1) {
      const value = gaussian(box, 50, 10);
      expect(Number.isFinite(value)).toBe(true);
      sum += value;
    }
    expect(sum / 500).toBeGreaterThan(45);
    expect(sum / 500).toBeLessThan(55);
  });
});