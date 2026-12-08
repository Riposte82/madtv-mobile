import type { RngBox } from './types';

const STEP = 0x6d2b79f5;

export function seedRng(seed: number): RngBox {
  return { state: (seed | 0) || 0x6d2b79f5 };
}

// FNV-1a based string hash so textual seeds (e.g. "madtv-demo") map to a stable u32.
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function nextU32(box: RngBox): number {
  box.state = (box.state + STEP) | 0;
  let t = Math.imul(box.state ^ (box.state >>> 15), 1 | box.state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (t ^ (t >>> 14)) >>> 0;
}

export function nextFloat(box: RngBox): number {
  return nextU32(box) / 4294967296;
}

export function nextInt(box: RngBox, maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  return nextU32(box) % maxExclusive;
}

export function nextRange(box: RngBox, min: number, max: number): number {
  return min + nextInt(box, max - min + 1);
}

export function pick<T>(box: RngBox, items: readonly T[]): T {
  const item = items[nextInt(box, items.length)];
  if (item === undefined) throw new Error('pick from empty list');
  return item;
}

export function shuffle<T>(box: RngBox, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = nextInt(box, i + 1);
    const tmp = out[i] as T;
    out[i] = out[j] as T;
    out[j] = tmp;
  }
  return out;
}

export function gaussian(box: RngBox, mean: number, deviation: number): number {
  let sum = 0;
  for (let i = 0; i < 6; i += 1) sum += nextFloat(box);
  return mean + (sum - 3) * deviation;
}