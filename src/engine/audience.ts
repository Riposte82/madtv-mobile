import { daypartForCell, isWeekendDay } from './clock';
import { DAYPARTS, GENRE_AFFINITY, SEGMENTS, TOTAL_POPULATION } from './config';
import { DEAD_AIR, blocksInSchedule } from './schedule';
import type {
  AudienceSegmentResult,
  Forecast,
  GameState,
  Genre,
  Programme,
  SegmentId,
  Station,
} from './types';

const FATIGUE_FLOOR = 0.35;
const FATIGUE_PER_POINT = 100;
const WEEKEND_FACTOR = 1.08;
const COMPETITION_WEIGHT = 0.2;
const REPETITION_PENALTY = 0.3;
const GENRE_POP_BASE = 50;

const SEGMENT_POPULATION: Record<SegmentId, number> = (() => {
  const table = {} as Record<SegmentId, number>;
  for (const segment of SEGMENTS) {
    table[segment.id] = segment.weight * TOTAL_POPULATION;
  }
  return table;
})();

export function segmentPopulation(segment: SegmentId): number {
  return SEGMENT_POPULATION[segment] ?? 0;
}

export function freshnessFor(fatigue: number): number {
  return Math.max(FATIGUE_FLOOR, 1 - Math.max(0, fatigue) / FATIGUE_PER_POINT);
}

export function repetitionFor(sameDayCount: number): number {
  const extra = Math.max(0, sameDayCount - 1);
  return 1 / (1 + REPETITION_PENALTY * extra);
}

// Genre overlap in [0,1]: how much two genres compete for the same segments.
export function genreOverlap(a: Genre, b: Genre): number {
  if (a === b) return 1;
  let overlap = 0;
  for (const segment of SEGMENTS) {
    const affA = GENRE_AFFINITY[a][segment.id] ?? 0;
    const affB = GENRE_AFFINITY[b][segment.id] ?? 0;
    overlap += Math.min(affA, affB);
  }
  return overlap / SEGMENTS.length;
}

export function daypartAudienceFactor(daypart: Forecast['daypart']): number {
  const def = DAYPARTS.find((entry) => entry.id === daypart);
  return def?.audienceFactor ?? 1;
}

export function reachFor(station: Station): number {
  return station.coverage * (1 + station.reputation / 200);
}

export function countSameDayBroadcasts(schedule: readonly number[][], programmeId: number, catalogue?: readonly Programme[]): number {
  let count = 0;
  for (const block of blocksInSchedule(schedule, catalogue)) {
    if (block.programmeId === programmeId) count += 1;
  }
  return count;
}

export function competitionFor(
  state: GameState,
  stationId: number,
  daypart: Forecast['daypart'],
  genre: Genre,
): number {
  let draw = 0;
  for (const station of state.stations) {
    if (station.id === stationId || !station.alive) continue;
    // A continuous run of the same show is one competing choice. Count
    // individual airings separately for fatigue, licence fees and ads.
    for (const block of blocksInSchedule(station.schedule)) {
      if (block.programmeId === DEAD_AIR) continue;
      if (daypartForCell(block.startCell) !== daypart) continue;
      const rivalProgramme = state.catalogue[block.programmeId];
      if (!rivalProgramme) continue;
      draw += genreOverlap(genre, rivalProgramme.genre) * station.coverage;
    }
  }
  return 1 / (1 + COMPETITION_WEIGHT * draw);
}

export function genrePopularityFactor(state: GameState, genre: Genre): number {
  const popularity = state.genrePopularity[genre] ?? GENRE_POP_BASE;
  return 0.7 + (0.6 * popularity) / 100;
}

export interface BroadcastAudience {
  totalViewers: number;
  segments: AudienceSegmentResult[];
}

export function broadcastAudience(
  state: GameState,
  station: Station,
  programme: Programme,
  daypart: Forecast['daypart'],
  sameDayCount: number,
): BroadcastAudience {
  const reach = reachFor(station);
  const daypartFactor = daypartAudienceFactor(daypart);
  const freshness = freshnessFor(programme.fatigue);
  const repetition = repetitionFor(sameDayCount);
  const competition = competitionFor(state, station.id, daypart, programme.genre);
  const popFactor = genrePopularityFactor(state, programme.genre);
  const weekend = isWeekendDay(state.day) ? WEEKEND_FACTOR : 1;
  const qualityTerm = 0.5 + (0.5 * programme.quality) / 100;
  const popularityTerm = 0.6 + (0.4 * programme.popularity) / 100;

  const segments: AudienceSegmentResult[] = [];
  let totalViewers = 0;
  for (const segment of SEGMENTS) {
    const affinity = GENRE_AFFINITY[programme.genre][segment.id] ?? 0;
    const appeal = affinity * qualityTerm * popularityTerm * popFactor;
    const viewers = reach * daypartFactor * appeal * freshness * competition * repetition * weekend * segmentPopulation(segment.id);
    const rounded = Math.max(0, Math.round(viewers));
    totalViewers += rounded;
    segments.push({ segment: segment.id, viewers: rounded, share: 0 });
  }
  for (const result of segments) {
    result.share = totalViewers > 0 ? result.viewers / totalViewers : 0;
  }
  return { totalViewers, segments };
}

export function forecast(
  state: GameState,
  stationId: number,
  programmeId: number | null,
  channel: number,
  cell: number,
): Forecast {
  const station = state.stations[stationId];
  const daypart = daypartForCell(cell);
  const programme = programmeId === null ? null : state.catalogue[programmeId] ?? null;
  if (!station || !programme) {
    return {
      day: state.day,
      daypart,
      stationId,
      channelId: channel,
      programmeId: null,
      totalViewers: 0,
      segments: [],
      factors: {
        quality: 0,
        popularity: 0,
        fatigue: 0,
        repetition: 0,
        competition: 0,
        daypartAudience: daypartAudienceFactor(daypart),
      },
    };
  }
  const sameDayCount = Math.max(1, countSameDayBroadcasts(station.schedule, programme.id, state.catalogue));
  const audience = broadcastAudience(state, station, programme, daypart, sameDayCount);
  return {
    day: state.day,
    daypart,
    stationId,
    channelId: channel,
    programmeId,
    totalViewers: audience.totalViewers,
    segments: audience.segments,
    factors: {
      quality: 0.5 + (0.5 * programme.quality) / 100,
      popularity: 0.6 + (0.4 * programme.popularity) / 100,
      fatigue: freshnessFor(programme.fatigue),
      repetition: repetitionFor(sameDayCount),
      competition: competitionFor(state, station.id, daypart, programme.genre),
      daypartAudience: daypartAudienceFactor(daypart),
    },
  };
}