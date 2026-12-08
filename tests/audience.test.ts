import { describe, expect, it } from 'vitest';
import { broadcastAudience, competitionFor, freshnessFor, genreOverlap, repetitionFor } from '../src/engine/audience';
import { SEGMENTS } from '../src/engine/config';
import { createGame } from '../src/engine/sim';

function freeProgrammeIds(state: ReturnType<typeof createGame>): number[] {
  return state.catalogue.filter((programme) => programme.licenceType === 'free').map((programme) => programme.id);
}

describe('audience', () => {
  it('freshness floors at 0.35 and decays with fatigue', () => {
    expect(freshnessFor(0)).toBe(1);
    expect(freshnessFor(50)).toBeCloseTo(0.5);
    expect(freshnessFor(100)).toBeCloseTo(0.35);
    expect(freshnessFor(500)).toBe(0.35);
  });

  it('repetition penalises same-day repeat airings', () => {
    expect(repetitionFor(1)).toBe(1);
    expect(repetitionFor(2)).toBeCloseTo(1 / 1.3);
    expect(repetitionFor(3)).toBeCloseTo(1 / 1.6);
  });

  it('genre overlap is 1 for identical genres and bounded', () => {
    expect(genreOverlap('serie', 'serie')).toBe(1);
    expect(genreOverlap('serie', 'kids')).toBeLessThan(1);
    expect(genreOverlap('serie', 'kids')).toBeGreaterThanOrEqual(0);
  });

  it('competition drops when rivals air overlapping genres', () => {
    const state = createGame('competition-test');
    const playerGenre = state.catalogue[0]!.genre;
    const base = competitionFor(state, 0, 'primetime', playerGenre);
    // Fill a rival's primetime with the same genre to draw audience away.
    const rival = state.stations[1]!;
    const match = state.catalogue.find((programme) => programme.genre === playerGenre)!;
    rival.schedule[0]![32] = match.id;
    const withCompetition = competitionFor(state, 0, 'primetime', playerGenre);
    expect(withCompetition).toBeLessThan(base);
  });

  it('broadcast audience is positive, deterministic and segment-consistent', () => {
    const state = createGame('audience-test');
    const programme = state.catalogue[freeProgrammeIds(state)[0]!]!;
    const station = state.stations[0]!;
    const a = broadcastAudience(state, station, programme, 'primetime', 1);
    const b = broadcastAudience(state, station, programme, 'primetime', 1);
    expect(a.totalViewers).toBeGreaterThan(0);
    expect(a.totalViewers).toBe(b.totalViewers);
    expect(a.segments).toHaveLength(SEGMENTS.length);
    const summed = a.segments.reduce((sum, entry) => sum + entry.viewers, 0);
    expect(summed).toBe(a.totalViewers);
    for (const segment of a.segments) {
      expect(segment.viewers).toBeGreaterThanOrEqual(0);
      expect(segment.share).toBeGreaterThanOrEqual(0);
      expect(segment.share).toBeLessThanOrEqual(1);
    }
  });

  it('primetime draws more viewers than late night', () => {
    const state = createGame('daypart-test');
    const programme = state.catalogue[freeProgrammeIds(state)[0]!]!;
    const station = state.stations[0]!;
    const prime = broadcastAudience(state, station, programme, 'primetime', 1);
    const late = broadcastAudience(state, station, programme, 'lateNight', 1);
    expect(prime.totalViewers).toBeGreaterThan(late.totalViewers);
  });

  it('higher coverage raises reach', () => {
    const state = createGame('coverage-test');
    const programme = state.catalogue[freeProgrammeIds(state)[0]!]!;
    const station = state.stations[0]!;
    const low = broadcastAudience(state, station, programme, 'primetime', 1);
    station.coverage = 2;
    const high = broadcastAudience(state, station, programme, 'primetime', 1);
    expect(high.totalViewers).toBeGreaterThan(low.totalViewers);
  });
});