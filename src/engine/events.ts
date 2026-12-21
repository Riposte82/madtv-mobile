import { MARKETING_PUSH_POPULARITY_DELTA } from './config';
import { addLedgerEntry } from './finance';
import { topicForKey } from './news';
import type { BusEvent, Effect, GameEvent, GameState } from './types';

export const EVENT_CAP = 200;
export const NEWS_CAP = 120;
export const FATIGUE_PER_BROADCAST = 8;
export const FATIGUE_DECAY_PER_DAY = 3;

const GENRE_POP_MIN = 0;
const GENRE_POP_MAX = 100;
const REPUTATION_MIN = 0;
const REPUTATION_MAX = 100;
// Coverage is a small multiplier (start 1, ~2 when fully expanded); a world
// event may chip away at it but never below the survival floor.
const COVERAGE_MIN = 0.25;
const COVERAGE_MAX = 10;
// Popular genres get slightly less popular when overexposed; kept declarative via effects.
const GENRE_POP_OVERUSE_DELTA = -0.4;
// A hit in-house production (MASTER_SPEC §11) lifts the station's reputation and
// unlocks a sequel; a flop costs reputation, which feeds directly back into
// audience reference values, ad-offer thresholds and bankruptcy valuation.
export const PRODUCTION_HIT_QUALITY = 80;
const PRODUCTION_HIT_REPUTATION = 3;
export const PRODUCTION_FLOP_QUALITY = 25;
const PRODUCTION_FLOP_REPUTATION = -2;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// Declarative effects derived from an event; handlers below apply them. State is
// read-only here so derivation stays deterministic and side-effect free.
export function deriveEffects(state: GameState, event: GameEvent): Effect[] {
  const effects: Effect[] = [];
  switch (event.type) {
    case 'broadcastCompleted': {
      effects.push({ kind: 'applyFatigue', programmeId: event.programmeId });
      const programme = state.catalogue[event.programmeId];
      if (programme && event.viewers > 120_000) {
        effects.push({ kind: 'modifyGenrePopularity', genre: programme.genre, delta: GENRE_POP_OVERUSE_DELTA });
      }
      break;
    }
    case 'contractFulfilled': {
      const contract = state.contracts.find((entry) => entry.id === event.contractId);
      if (contract) {
        effects.push({ kind: 'emitNews', key: 'contractFulfilled', params: { advertiser: contract.advertiser, day: event.day } });
      }
      break;
    }
    case 'contractFailed': {
      const contract = state.contracts.find((entry) => entry.id === event.contractId);
      if (contract) {
        effects.push({ kind: 'emitNews', key: 'contractFailed', params: { advertiser: contract.advertiser, penalty: contract.penalty, day: event.day } });
      }
      break;
    }
    case 'licenceExpired': {
      const programme = state.catalogue[event.programmeId];
      effects.push({
        kind: 'emitNews',
        key: 'licenceExpired',
        params: {
          programmeId: event.programmeId,
          title: programme?.title ?? `#${event.programmeId}`,
          day: event.day,
        },
      });
      break;
    }
    case 'stationBankrupt': {
      const station = state.stations[event.stationId];
      effects.push({
        kind: 'emitNews',
        key: 'stationBankrupt',
        params: { stationId: event.stationId, station: station?.name ?? `#${event.stationId}`, day: event.day },
      });
      break;
    }
    case 'productionCompleted': {
      const programme = state.catalogue[event.programmeId];
      const station = state.stations[event.stationId];
      if (programme) {
        effects.push({
          kind: 'emitNews',
          key: 'productionResult',
          params: {
            title: programme.title,
            quality: programme.quality,
            station: station?.name ?? `#${event.stationId}`,
            day: event.day,
          },
        });
        if (programme.quality >= PRODUCTION_HIT_QUALITY) {
          effects.push({ kind: 'adjustReputation', stationId: event.stationId, delta: PRODUCTION_HIT_REPUTATION });
        } else if (programme.quality <= PRODUCTION_FLOP_QUALITY) {
          effects.push({
            kind: 'emitNews',
            key: 'productionFlop',
            params: {
              title: programme.title,
              quality: programme.quality,
              station: station?.name ?? `#${event.stationId}`,
              day: event.day,
            },
          });
          effects.push({ kind: 'adjustReputation', stationId: event.stationId, delta: PRODUCTION_FLOP_REPUTATION });
        }
      }
      break;
    }
    case 'marketingPush': {
      const programme = state.catalogue[event.programmeId];
      const station = state.stations[event.stationId];
      if (programme) {
        effects.push({
          kind: 'emitNews',
          key: 'marketingPush',
          params: {
            title: programme.title,
            station: station?.name ?? `#${event.stationId}`,
            delta: MARKETING_PUSH_POPULARITY_DELTA,
            day: event.day,
          },
        });
        effects.push({
          kind: 'adjustProgrammePopularity',
          programmeId: event.programmeId,
          delta: MARKETING_PUSH_POPULARITY_DELTA,
        });
      }
      break;
    }
    default:
      break;
  }
  return effects;
}

export function applyEffect(state: GameState, effect: Effect): void {
  switch (effect.kind) {
    case 'modifyGenrePopularity': {
      const current = state.genrePopularity[effect.genre] ?? 50;
      state.genrePopularity[effect.genre] = clamp(current + effect.delta, GENRE_POP_MIN, GENRE_POP_MAX);
      break;
    }
    case 'applyFatigue': {
      const programme = state.catalogue[effect.programmeId];
      if (programme) programme.fatigue += effect.delta ?? FATIGUE_PER_BROADCAST;
      break;
    }
    case 'adjustProgrammePopularity': {
      const programme = state.catalogue[effect.programmeId];
      if (programme) {
        programme.popularity = clamp(programme.popularity + effect.delta, GENRE_POP_MIN, GENRE_POP_MAX);
      }
      break;
    }
    case 'adjustReputation': {
      const station = state.stations[effect.stationId];
      if (station) {
        station.reputation = clamp(station.reputation + effect.delta, REPUTATION_MIN, REPUTATION_MAX);
      }
      break;
    }
    case 'adjustCash': {
      // Deliberately unclamped: a heavy fine may push a station into the red
      // and the bankruptcy check in resolveDay then decides its fate.
      const station = state.stations[effect.stationId];
      if (station) {
        station.cash += effect.delta;
        addLedgerEntry(state, station.id, state.day, 'Sonderbuchung', effect.delta);
      }
      break;
    }
    case 'adjustCoverage': {
      const station = state.stations[effect.stationId];
      if (station) {
        station.coverage = clamp(station.coverage + effect.delta, COVERAGE_MIN, COVERAGE_MAX);
      }
      break;
    }
    case 'emitNews': {
      state.news.push({
        day: Number(effect.params.day ?? state.day),
        key: effect.key,
        topic: topicForKey(effect.key),
        params: effect.params,
      });
      if (state.news.length > NEWS_CAP) {
        state.news.splice(0, state.news.length - NEWS_CAP);
      }
      break;
    }
  }
}

export function emit(state: GameState, event: GameEvent): BusEvent {
  return emitWithEffects(state, event, deriveEffects(state, event));
}

// Pushes the event with pre-derived effects (world events carry effects that
// deriveEffects cannot compute, e.g. programme-specific scandal targets).
export function emitWithEffects(state: GameState, event: GameEvent, effects: readonly Effect[]): BusEvent {
  const busEvent: BusEvent = { event, effects: effects.slice() };
  state.events.push(busEvent);
  if (state.events.length > EVENT_CAP) {
    state.events.splice(0, state.events.length - EVENT_CAP);
  }
  for (const effect of busEvent.effects) {
    applyEffect(state, effect);
  }
  return busEvent;
}

export function emitAll(state: GameState, events: readonly GameEvent[]): BusEvent[] {
  return events.map((event) => emit(state, event));
}

// Direct news announcement for purely informational happenings (rival
// activity, deadline warnings) that carry no simulation effect and therefore
// need no bus event.
export function announce(
  state: GameState,
  key: string,
  params: Record<string, string | number>,
): void {
  applyEffect(state, { kind: 'emitNews', key, params });
}