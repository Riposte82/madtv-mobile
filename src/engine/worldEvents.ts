import { GENRES } from './config';
import { emitWithEffects } from './events';
import { nextInt, nextRange, pick, shuffle } from './rng';
import type { ActiveWorldEvent, Effect, GameState, MarketModifier, Station } from './types';

// Dynamic world events (MASTER_SPEC §16): market and industry situations that
// fire on their own pace and must influence actual simulation variables —
// genre popularity, programme fatigue/popularity, station reputation and cash,
// transmission coverage and the ad-market factor. No notification-only events.
export const WORLD_EVENT_FIRST_DAY = 5;
export const WORLD_EVENT_MIN_GAP_DAYS = 8;
export const WORLD_EVENT_MAX_GAP_DAYS = 16;
export const MAX_ACTIVE_WORLD_EVENTS = 2;

export const GENRE_BOOM_DELTA = 12;
export const GENRE_BUST_DELTA = -10;
export const AD_BOOM_FACTOR = 1.3;
export const AD_SLUMP_FACTOR = 0.8;
export const RECESSION_FACTOR = 0.75;
export const AD_BOOM_DAYS = 10;
export const AD_SLUMP_DAYS = 10;
export const RECESSION_DAYS = 20;
export const TECH_GLITCH_FATIGUE = 25;
export const TECH_GLITCH_COUNT = 3;
export const SCANDAL_POPULARITY_DELTA = -15;
export const AWARD_REPUTATION_DELTA = 2;
export const REGULATION_FINE = 1500;
export const TAX_REBATE_AMOUNT = 1000;
export const TECH_BREAKTHROUGH_COVERAGE = 0.25;
export const STORM_COVERAGE_DELTA = -0.2;
export const UNEXPECTED_HIT_POPULARITY = 20;
export const UNEXPECTED_HIT_GENRE_DELTA = 6;
export const STAR_DEPARTURE_POPULARITY = -18;
export const STAR_DEPARTURE_REPUTATION = -2;
export const PRODUCTION_BLUNDER_COST = 1200;
export const SPORTS_CRAZE_DELTA = 10;
export const REGULATION_FINE_MIN_DAY = 20;
export const TAX_REBATE_MIN_DAY = 30;
export const WRITERS_STRIKE_SETTLEMENT = 1800;
export const WRITERS_STRIKE_MIN_DAY = 25;
export const PIRACY_POPULARITY_DELTA = -10;
export const ELECTION_FACTOR = 0.9;
export const ELECTION_DAYS = 6;
export const ELECTION_MIN_DAY = 40;
export const RERUN_FATIGUE_RELIEF = 12;
export const RERUN_COUNT = 3;
export const TASTE_UP_DELTA = 6;
export const TASTE_DOWN_DELTA = -6;
export const BACKLASH_REPUTATION = -2;
export const DISH_COVERAGE = 0.06;
export const SUMMER_POPULARITY_DELTA = -4;
export const SYNDICATION_FEE = 3000;
export const BROADCAST_JINX_FATIGUE = 15;
export const VIEWER_POLL_POPULARITY = 12;
export const VIEWER_POLL_REPUTATION = 1;
export const FAMILY_HOUR_DELTA = 6;
export const REGIONAL_HERO_REPUTATION = 3;
export const UPLINK_FEE = 1200;
export const UPLINK_FEE_MIN_DAY = 40;
export const SWEEPS_POPULARITY = 15;
export const SWEEPS_FATIGUE = 18;
export const AD_WARMUP_FACTOR = 1.15;
export const AD_WARMUP_DAYS = 6;
export const AD_WARMUP_MIN_DAY = 30;
export const SPONSOR_BOYCOTT_FACTOR = 0.85;
export const SPONSOR_BOYCOTT_DAYS = 8;
export const SPONSOR_BOYCOTT_MIN_DAY = 35;
export const CULTURAL_GRANT_AMOUNT = 2500;
export const CULTURAL_GRANT_REPUTATION = 55;
export const CULTURAL_GRANT_MIN_DAY = 45;
export const UPLINK_GLITCH_COVERAGE = -0.1;
export const UPLINK_GLITCH_MIN_DAY = 40;
export const RETRO_REVIVAL_DELTA = 6;
export const MAST_MAINTENANCE_FEE = 1200;
export const MAST_MAINTENANCE_MIN_DAY = 55;
export const MAST_MAINTENANCE_LEVEL = 2;
export const TALENT_AUCTION_COST = 1800;
export const TALENT_AUCTION_MIN_DAY = 50;
export const TALENT_AUCTION_CASH_FLOOR = 100_000;
export const CRITIC_DISCOVERY_POPULARITY = 8;
export const FEUD_LEADER_DELTA = -1;
export const FEUD_UNDERDOG_DELTA = 1;
export const MAST_SABOTAGE_COVERAGE = -0.15;
export const MAST_SABOTAGE_MIN_DAY = 45;
export const CABLE_EXPANSION_COVERAGE = 0.05;
export const CABLE_EXPANSION_MIN_DAY = 50;
export const FORMAT_REFRESH_RELIEF = 15;
export const HIT_MERCH_ROYALTY = 1500;
export const HIT_MERCH_MIN_DAY = 50;
export const EMERGENCY_REPAIRS_COST = 1400;
export const EMERGENCY_REPAIRS_MIN_DAY = 60;
export const EMERGENCY_REPAIRS_COVERAGE = 0.75;
export const MARKET_CONFUSION_FACTOR = 0.9;
export const MARKET_CONFUSION_DAYS = 5;
export const MARKET_CONFUSION_MIN_DAY = 45;
export const SYMPATHY_REPUTATION = 1;
export const SYMPATHY_MIN_DAY = 55;
export const COMEDY_WAVE_DELTA = 7;
export const ROYAL_WEDDING_DELTA = 8;
export const MUSIC_VIDEO_DELTA = 8;
export const VIDEO_RENTAL_FEE = 600;
export const VIDEO_RENTAL_MIN_DAY = 45;
export const CHARITY_COST = 800;
export const CHARITY_REPUTATION = 1;
export const CHARITY_CASH_FLOOR = 50_000;
export const CHARITY_MIN_DAY = 50;
export const TAX_AUDIT_COST = 600;
export const TAX_AUDIT_MIN_DAY = 60;
export const TAX_AUDIT_CASH_CEILING = 25_000;
export const SLEEPER_HIT_POPULARITY = 14;
export const RAIN_FADE_COVERAGE = -0.08;
export const RAIN_FADE_MIN_DAY = 50;
export const HOLIDAY_RUSH_FACTOR = 1.08;
export const HOLIDAY_RUSH_DAYS = 4;
export const HOLIDAY_RUSH_MIN_DAY = 35;
export const SERIES_CRAZE_DELTA = 6;
export const HORROR_WAVE_DELTA = 6;
export const SLEEPER_GENRE_DELTA = 5;
export const OVERPLAY_BACKLASH_POPULARITY = -8;
export const CABLE_THEFT_LOSS = 450;
export const SOLIDARITY_GRANT = 1_000;
export const SOLIDARITY_CASH_CEILING = 20_000;
export const SOLIDARITY_MIN_DAY = 55;
export const TOWER_PERMIT_COVERAGE = 0.06;
export const SPRING_AD_SURGE_FACTOR = 1.06;
export const SPRING_AD_SURGE_DAYS = 3;
export const SPRING_AD_SURGE_MIN_DAY = 40;
export const SCIFI_CRAZE_DELTA = 6;
export const DOCUMENTARY_WAVE_DELTA = 5;
export const FAD_FADE_DELTA = 5;
export const EXPORT_DEAL_AMOUNT = 1_200;
export const EXPORT_DEAL_MIN_DAY = 30;
export const GOODWILL_REPUTATION = 3;
export const DOUBLE_BILL_FATIGUE = 4;
export const SIGNAL_UPGRADE_COVERAGE = 0.05;
export const SHOWDOWN_WINNER_POPULARITY = 4;
export const SHOWDOWN_LOSER_POPULARITY = -3;
export const LATE_NIGHT_SLEEPER_POPULARITY = 10;
export const TREND_JACKER_POPULARITY = 5;
export const RIVAL_SUBSIDY_AMOUNT = 900;
export const SIGNAL_RACE_GAIN = 0.08;
export const SIGNAL_RACE_LOSS = -0.06;
export const UNDERDOG_FUND_GRANT = 1_000;
export const INVESTOR_GRANT_COVERAGE = 0.05;
export const INVESTOR_GRANT_CASH_FLOOR = 40_000;
export const INVESTOR_GRANT_MIN_DAY = 45;
export const FATIGUE_LEVY_COST = 700;
export const FATIGUE_LEVY_THRESHOLD = 60;
export const FATIGUE_LEVY_MIN_DAY = 50;
export const AD_WAR_FACTOR = 0.93;
export const AD_WAR_DAYS = 5;
export const AD_WAR_MIN_DAY = 40;
export const AD_WAR_LEGAL_COST = 600;
export const GENRE_GLUT_POPULARITY = -5;
export const FRESH_REBOOT_RELIEF = 18;
export const FRESH_REBOOT_THRESHOLD = 50;
export const DEBT_FORGIVENESS_AMOUNT = 1_200;
export const DEBT_FORGIVENESS_MIN_DAY = 45;
export const BAD_PRESS_BAND = 25;
export const BAD_PRESS_REPUTATION = 2;
export const AD_BOYCOTT_FACTOR = 0.88;
export const AD_BOYCOTT_DAYS = 4;
export const AD_BOYCOTT_MIN_DAY = 35;
export const AD_BOYCOTT_REPUTATION = -1;
export const QUALITY_PURGE_BAND = 20;
export const QUALITY_PURGE_DELTA = -6;
export const SPECTRUM_TAX_COVERAGE = 1.5;
export const SPECTRUM_TAX_DELTA = -0.05;
export const SPECTRUM_TAX_MIN_DAY = 50;
export const SPONSOR_INCENTIVE_AMOUNT = 400;

interface WorldEventBuild {
  effects: Effect[];
  modifier?: MarketModifier;
  params: Record<string, string | number>;
}

export interface WorldEventDef {
  id: string;
  weight: number;
  // 0 marks an instant event: it applies its effects once and never lingers.
  durationDays: number;
  minDay?: number;
  condition?: (state: GameState) => boolean;
  build: (state: GameState) => WorldEventBuild;
}

function broadcastProgrammes(state: GameState): number[] {
  const ids: number[] = [];
  for (const programme of state.catalogue) {
    if (programme.broadcastCount > 0) ids.push(programme.id);
  }
  return ids;
}

function aliveStations(state: GameState): Station[] {
  return state.stations.filter((station) => station.alive);
}

export const WORLD_EVENT_DEFS: readonly WorldEventDef[] = [
  {
    id: 'genreBoom',
    weight: 16,
    durationDays: 0,
    build: (state) => {
      const genre = pick(state.rng, GENRES);
      return {
        effects: [{ kind: 'modifyGenrePopularity', genre, delta: GENRE_BOOM_DELTA }],
        params: { genre },
      };
    },
  },
  {
    id: 'genreBust',
    weight: 12,
    durationDays: 0,
    build: (state) => {
      const genre = pick(state.rng, GENRES);
      return {
        effects: [{ kind: 'modifyGenrePopularity', genre, delta: GENRE_BUST_DELTA }],
        params: { genre },
      };
    },
  },
  {
    id: 'adBoom',
    weight: 13,
    durationDays: AD_BOOM_DAYS,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: AD_BOOM_FACTOR },
      params: {},
    }),
  },
  {
    id: 'adSlump',
    weight: 12,
    durationDays: AD_SLUMP_DAYS,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: AD_SLUMP_FACTOR },
      params: {},
    }),
  },
  {
    id: 'recession',
    weight: 4,
    durationDays: RECESSION_DAYS,
    minDay: 60,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: RECESSION_FACTOR },
      params: {},
    }),
  },
  {
    id: 'techGlitch',
    weight: 12,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      const pool = shuffle(state.rng, broadcastProgrammes(state));
      const targets = pool.slice(0, Math.min(TECH_GLITCH_COUNT, pool.length));
      return {
        effects: targets.map((programmeId) => ({
          kind: 'applyFatigue' as const,
          programmeId,
          delta: TECH_GLITCH_FATIGUE,
        })),
        params: { count: targets.length },
      };
    },
  },
  {
    id: 'starScandal',
    weight: 10,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      const programmeId = pick(state.rng, broadcastProgrammes(state));
      const title = state.catalogue[programmeId]?.title ?? `#${programmeId}`;
      return {
        effects: [{ kind: 'adjustProgrammePopularity', programmeId, delta: SCANDAL_POPULARITY_DELTA }],
        params: { programmeId, title },
      };
    },
  },
  {
    id: 'awardNight',
    weight: 8,
    durationDays: 0,
    build: (state) => ({
      effects: aliveStations(state).map((station) => ({
        kind: 'adjustReputation' as const,
        stationId: station.id,
        delta: AWARD_REPUTATION_DELTA,
      })),
      params: {},
    }),
  },
  {
    id: 'regulationFine',
    weight: 6,
    durationDays: 0,
    minDay: REGULATION_FINE_MIN_DAY,
    build: (state) => ({
      effects: aliveStations(state).map((station) => ({
        kind: 'adjustCash' as const,
        stationId: station.id,
        delta: -REGULATION_FINE,
      })),
      params: { amount: REGULATION_FINE },
    }),
  },
  {
    id: 'taxRebate',
    weight: 5,
    durationDays: 0,
    minDay: TAX_REBATE_MIN_DAY,
    build: (state) => ({
      effects: aliveStations(state).map((station) => ({
        kind: 'adjustCash' as const,
        stationId: station.id,
        delta: TAX_REBATE_AMOUNT,
      })),
      params: { amount: TAX_REBATE_AMOUNT },
    }),
  },
  {
    id: 'techBreakthrough',
    weight: 7,
    durationDays: 0,
    build: (state) => ({
      effects: aliveStations(state).map((station) => ({
        kind: 'adjustCoverage' as const,
        stationId: station.id,
        delta: TECH_BREAKTHROUGH_COVERAGE,
      })),
      params: {},
    }),
  },
  {
    id: 'stormDamage',
    weight: 6,
    durationDays: 0,
    build: (state) => {
      const station = pick(state.rng, aliveStations(state));
      return {
        effects: [{ kind: 'adjustCoverage', stationId: station.id, delta: STORM_COVERAGE_DELTA }],
        params: { stationId: station.id, station: station.name },
      };
    },
  },
  {
    id: 'unexpectedHit',
    weight: 9,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      const programmeId = pick(state.rng, broadcastProgrammes(state));
      const programme = state.catalogue[programmeId]!;
      return {
        effects: [
          { kind: 'adjustProgrammePopularity', programmeId, delta: UNEXPECTED_HIT_POPULARITY },
          { kind: 'modifyGenrePopularity', genre: programme.genre, delta: UNEXPECTED_HIT_GENRE_DELTA },
        ],
        params: { programmeId, title: programme.title, genre: programme.genre },
      };
    },
  },
  {
    id: 'starDeparture',
    weight: 9,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      const programmeId = pick(state.rng, broadcastProgrammes(state));
      const programme = state.catalogue[programmeId]!;
      const effects: Effect[] = [
        { kind: 'adjustProgrammePopularity', programmeId, delta: STAR_DEPARTURE_POPULARITY },
      ];
      // The station whose flat licence holds the show loses face with it.
      if (programme.heldBy !== null) {
        effects.push({ kind: 'adjustReputation', stationId: programme.heldBy, delta: STAR_DEPARTURE_REPUTATION });
      }
      return {
        effects,
        params: { programmeId, title: programme.title },
      };
    },
  },
  {
    id: 'productionBlunder',
    weight: 7,
    durationDays: 0,
    condition: (state) => state.productions.length > 0,
    build: (state) => {
      const production = pick(state.rng, state.productions);
      const station = state.stations[production.stationId];
      return {
        effects: [{ kind: 'adjustCash', stationId: production.stationId, delta: -PRODUCTION_BLUNDER_COST }],
        params: {
          stationId: production.stationId,
          station: station?.name ?? `#${production.stationId}`,
          amount: PRODUCTION_BLUNDER_COST,
        },
      };
    },
  },
  {
    id: 'sportsCraze',
    weight: 5,
    durationDays: 0,
    build: () => ({
      effects: [{ kind: 'modifyGenrePopularity', genre: 'sports', delta: SPORTS_CRAZE_DELTA }],
      params: { genre: 'sports' },
    }),
  },
  {
    id: 'writersStrike',
    weight: 6,
    durationDays: 0,
    minDay: WRITERS_STRIKE_MIN_DAY,
    condition: (state) => state.productions.length > 0,
    build: (state) => {
      // Each station with at least one running production pays the settlement
      // once, no matter how many shows it has in the making.
      const stationIds = [...new Set(state.productions.map((production) => production.stationId))];
      return {
        effects: stationIds.map((stationId) => ({
          kind: 'adjustCash' as const,
          stationId,
          delta: -WRITERS_STRIKE_SETTLEMENT,
        })),
        params: { amount: WRITERS_STRIKE_SETTLEMENT, count: stationIds.length },
      };
    },
  },
  {
    id: 'piracyWave',
    weight: 7,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // Pirate feeds hurt the biggest ratings grabber the most.
      const pool = broadcastProgrammes(state);
      let targetId = pool[0]!;
      for (const id of pool) {
        if (state.catalogue[id]!.popularity > state.catalogue[targetId]!.popularity) targetId = id;
      }
      return {
        effects: [
          { kind: 'adjustProgrammePopularity', programmeId: targetId, delta: PIRACY_POPULARITY_DELTA },
        ],
        params: { programmeId: targetId, title: state.catalogue[targetId]!.title },
      };
    },
  },
  {
    id: 'electionUncertainty',
    weight: 5,
    durationDays: ELECTION_DAYS,
    minDay: ELECTION_MIN_DAY,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: ELECTION_FACTOR },
      params: {},
    }),
  },
  {
    id: 'rerunMarathon',
    weight: 7,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // Familiar repeats let audiences catch their breath: fatigue relief is
      // applied without clamping, and every fatigue consumer guards against
      // negative values (audience factor, daily decay).
      const pool = shuffle(state.rng, broadcastProgrammes(state));
      const targets = pool.slice(0, Math.min(RERUN_COUNT, pool.length));
      return {
        effects: targets.map((programmeId) => ({
          kind: 'applyFatigue' as const,
          programmeId,
          delta: -RERUN_FATIGUE_RELIEF,
        })),
        params: { count: targets.length },
      };
    },
  },
  {
    id: 'tasteShift',
    weight: 8,
    durationDays: 0,
    build: (state) => {
      const picked = shuffle(state.rng, [...GENRES]);
      const genreUp = picked[0]!;
      const genreDown = picked[1]!;
      return {
        effects: [
          { kind: 'modifyGenrePopularity', genre: genreUp, delta: TASTE_UP_DELTA },
          { kind: 'modifyGenrePopularity', genre: genreDown, delta: TASTE_DOWN_DELTA },
        ],
        params: { genreUp, genreDown },
      };
    },
  },
  {
    id: 'publicBacklash',
    weight: 6,
    durationDays: 0,
    build: (state) => {
      // Outrage travels fastest where the station sits highest.
      let target = aliveStations(state)[0]!;
      for (const station of aliveStations(state)) {
        if (station.reputation > target.reputation) target = station;
      }
      return {
        effects: [{ kind: 'adjustReputation', stationId: target.id, delta: BACKLASH_REPUTATION }],
        params: { stationId: target.id, station: target.name },
      };
    },
  },
  {
    id: 'satelliteDishCraze',
    weight: 5,
    durationDays: 0,
    build: (state) => ({
      effects: aliveStations(state).map((station) => ({
        kind: 'adjustCoverage' as const,
        stationId: station.id,
        delta: DISH_COVERAGE,
      })),
      params: {},
    }),
  },
  {
    id: 'summerSlump',
    weight: 5,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // Holiday crowds drift to the beach: every running show loses pull.
      const ids = broadcastProgrammes(state);
      return {
        effects: ids.map((programmeId) => ({
          kind: 'adjustProgrammePopularity' as const,
          programmeId,
          delta: SUMMER_POPULARITY_DELTA,
        })),
        params: { count: ids.length },
      };
    },
  },
  {
    id: 'syndicationDeal',
    weight: 5,
    durationDays: 0,
    condition: (state) => state.catalogue.some((programme) => programme.heldBy !== null),
    build: (state) => {
      // The station behind the most popular licensed show sells it abroad.
      let target = null;
      let bestPopularity = -1;
      for (const programme of state.catalogue) {
        if (programme.heldBy === null) continue;
        if (programme.popularity > bestPopularity) {
          bestPopularity = programme.popularity;
          target = programme;
        }
      }
      const holderId = target!.heldBy!;
      const station = state.stations[holderId];
      return {
        effects: [{ kind: 'adjustCash', stationId: holderId, delta: SYNDICATION_FEE }],
        params: {
          stationId: holderId,
          station: station?.name ?? `#${holderId}`,
          title: target!.title,
          amount: SYNDICATION_FEE,
        },
      };
    },
  },
  {
    id: 'broadcastJinx',
    weight: 6,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // The most-aired show burns out its audience first.
      const pool = broadcastProgrammes(state);
      let targetId = pool[0]!;
      for (const id of pool) {
        if (state.catalogue[id]!.broadcastCount > state.catalogue[targetId]!.broadcastCount) targetId = id;
      }
      return {
        effects: [{ kind: 'applyFatigue', programmeId: targetId, delta: BROADCAST_JINX_FATIGUE }],
        params: { programmeId: targetId, title: state.catalogue[targetId]!.title },
      };
    },
  },
  {
    id: 'viewerPollWin',
    weight: 7,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      const programmeId = pick(state.rng, broadcastProgrammes(state));
      const programme = state.catalogue[programmeId]!;
      const effects: Effect[] = [
        { kind: 'adjustProgrammePopularity', programmeId, delta: VIEWER_POLL_POPULARITY },
      ];
      // A poll winner also lifts the standing of the station that holds it.
      if (programme.heldBy !== null) {
        effects.push({ kind: 'adjustReputation', stationId: programme.heldBy, delta: VIEWER_POLL_REPUTATION });
      }
      return {
        effects,
        params: { programmeId, title: programme.title },
      };
    },
  },
  {
    id: 'familyHour',
    weight: 7,
    durationDays: 0,
    build: () => ({
      effects: [
        { kind: 'modifyGenrePopularity', genre: 'kids', delta: FAMILY_HOUR_DELTA },
        { kind: 'modifyGenrePopularity', genre: 'cartoon', delta: FAMILY_HOUR_DELTA },
      ],
      params: { delta: FAMILY_HOUR_DELTA },
    }),
  },
  {
    id: 'regionalHero',
    weight: 5,
    durationDays: 0,
    build: (state) => {
      // Underdog boost: the weakest-reputation alive station becomes the
      // regional favourite overnight.
      let target = aliveStations(state)[0]!;
      for (const station of aliveStations(state)) {
        if (station.reputation < target.reputation) target = station;
      }
      return {
        effects: [{ kind: 'adjustReputation', stationId: target.id, delta: REGIONAL_HERO_REPUTATION }],
        params: { stationId: target.id, station: target.name, delta: REGIONAL_HERO_REPUTATION },
      };
    },
  },
  {
    id: 'uplinkLicenseFee',
    weight: 5,
    durationDays: 0,
    minDay: UPLINK_FEE_MIN_DAY,
    condition: (state) => aliveStations(state).some((station) => station.satellite),
    build: (state) => {
      // Satellite owners pay the uplink licence fee; cable-only stations are
      // exempt and insolvent stations owe nothing.
      const payers = aliveStations(state).filter((station) => station.satellite);
      return {
        effects: payers.map((station) => ({
          kind: 'adjustCash' as const,
          stationId: station.id,
          delta: -UPLINK_FEE,
        })),
        params: { amount: UPLINK_FEE, count: payers.length },
      };
    },
  },
  {
    id: 'sweepsSpecial',
    weight: 6,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // A sweeps-week special pulls viewers in — and wears the studio down.
      const programmeId = pick(state.rng, broadcastProgrammes(state));
      return {
        effects: [
          { kind: 'adjustProgrammePopularity', programmeId, delta: SWEEPS_POPULARITY },
          { kind: 'applyFatigue', programmeId, delta: SWEEPS_FATIGUE },
        ],
        params: { programmeId, title: state.catalogue[programmeId]!.title },
      };
    },
  },
  {
    id: 'adWarmUp',
    weight: 7,
    durationDays: AD_WARMUP_DAYS,
    minDay: AD_WARMUP_MIN_DAY,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: AD_WARMUP_FACTOR },
      params: {},
    }),
  },
  {
    id: 'sponsorBoycott',
    weight: 5,
    durationDays: SPONSOR_BOYCOTT_DAYS,
    minDay: SPONSOR_BOYCOTT_MIN_DAY,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: SPONSOR_BOYCOTT_FACTOR },
      params: {},
    }),
  },
  {
    id: 'culturalGrant',
    weight: 5,
    durationDays: 0,
    minDay: CULTURAL_GRANT_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.reputation >= CULTURAL_GRANT_REPUTATION),
    build: (state) => {
      const qualifiers = aliveStations(state).filter(
        (station) => station.reputation >= CULTURAL_GRANT_REPUTATION,
      );
      return {
        effects: qualifiers.map((station) => ({
          kind: 'adjustCash',
          stationId: station.id,
          delta: CULTURAL_GRANT_AMOUNT,
        })),
        params: { amount: CULTURAL_GRANT_AMOUNT, count: qualifiers.length },
      };
    },
  },
  {
    id: 'uplinkGlitch',
    weight: 5,
    durationDays: 0,
    minDay: UPLINK_GLITCH_MIN_DAY,
    condition: (state) => aliveStations(state).some((station) => station.satellite),
    build: (state) => {
      const satellites = aliveStations(state).filter((station) => station.satellite);
      const station = pick(state.rng, satellites);
      return {
        effects: [{ kind: 'adjustCoverage', stationId: station.id, delta: UPLINK_GLITCH_COVERAGE }],
        params: { stationId: station.id, station: station.name },
      };
    },
  },
  {
    id: 'retroRevival',
    weight: 6,
    durationDays: 0,
    build: (state) => {
      let genre = GENRES[0]!;
      let lowest = state.genrePopularity[genre]!;
      for (const candidate of GENRES) {
        const popularity = state.genrePopularity[candidate]!;
        if (popularity < lowest) {
          genre = candidate;
          lowest = popularity;
        }
      }
      return {
        effects: [{ kind: 'modifyGenrePopularity', genre, delta: RETRO_REVIVAL_DELTA }],
        params: { genre },
      };
    },
  },
  {
    id: 'mastMaintenanceFee',
    weight: 5,
    durationDays: 0,
    minDay: MAST_MAINTENANCE_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.towerLevel >= MAST_MAINTENANCE_LEVEL),
    build: (state) => {
      const payers = aliveStations(state).filter(
        (station) => station.towerLevel >= MAST_MAINTENANCE_LEVEL,
      );
      return {
        effects: payers.map((station) => ({
          kind: 'adjustCash',
          stationId: station.id,
          delta: -MAST_MAINTENANCE_FEE,
        })),
        params: { amount: MAST_MAINTENANCE_FEE, count: payers.length },
      };
    },
  },
  {
    id: 'talentAuction',
    weight: 5,
    durationDays: 0,
    minDay: TALENT_AUCTION_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.cash >= TALENT_AUCTION_CASH_FLOOR),
    build: (state) => {
      let buyer = aliveStations(state)[0]!;
      for (const station of aliveStations(state)) {
        if (station.cash > buyer.cash) buyer = station;
      }
      return {
        effects: [{ kind: 'adjustCash', stationId: buyer.id, delta: -TALENT_AUCTION_COST }],
        params: { stationId: buyer.id, station: buyer.name, amount: TALENT_AUCTION_COST },
      };
    },
  },
  {
    id: 'criticDiscovery',
    weight: 6,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      let programmeId = broadcastProgrammes(state)[0]!;
      let lowest = state.catalogue[programmeId]!.popularity;
      for (const id of broadcastProgrammes(state)) {
        const popularity = state.catalogue[id]!.popularity;
        if (popularity < lowest) {
          programmeId = id;
          lowest = popularity;
        }
      }
      return {
        effects: [
          { kind: 'adjustProgrammePopularity', programmeId, delta: CRITIC_DISCOVERY_POPULARITY },
        ],
        params: { programmeId, title: state.catalogue[programmeId]!.title },
      };
    },
  },
  {
    id: 'feudOfWeek',
    weight: 6,
    durationDays: 0,
    condition: (state) => aliveStations(state).length >= 2,
    build: (state) => {
      const stations = aliveStations(state);
      let leader = stations[0]!;
      let underdog = stations[1]!;
      for (const station of stations) {
        if (station.reputation > leader.reputation) {
          underdog = leader;
          leader = station;
        } else if (station.reputation > underdog.reputation) {
          underdog = station;
        }
      }
      return {
        effects: [
          { kind: 'adjustReputation', stationId: leader.id, delta: FEUD_LEADER_DELTA },
          { kind: 'adjustReputation', stationId: underdog.id, delta: FEUD_UNDERDOG_DELTA },
        ],
        params: {
          leaderId: leader.id,
          leader: leader.name,
          underdogId: underdog.id,
          underdog: underdog.name,
        },
      };
    },
  },
  {
    id: 'mastSabotage',
    weight: 5,
    durationDays: 0,
    minDay: MAST_SABOTAGE_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.towerLevel >= MAST_MAINTENANCE_LEVEL),
    build: (state) => {
      const masted = aliveStations(state).filter(
        (station) => station.towerLevel >= MAST_MAINTENANCE_LEVEL,
      );
      const station = pick(state.rng, masted);
      return {
        effects: [{ kind: 'adjustCoverage', stationId: station.id, delta: MAST_SABOTAGE_COVERAGE }],
        params: { stationId: station.id, station: station.name },
      };
    },
  },
  {
    id: 'cableExpansion',
    weight: 6,
    durationDays: 0,
    minDay: CABLE_EXPANSION_MIN_DAY,
    condition: (state) => aliveStations(state).some((station) => !station.satellite),
    build: (state) => {
      const cable = aliveStations(state).filter((station) => !station.satellite);
      return {
        effects: cable.map((station) => ({
          kind: 'adjustCoverage',
          stationId: station.id,
          delta: CABLE_EXPANSION_COVERAGE,
        })),
        params: { delta: CABLE_EXPANSION_COVERAGE, count: cable.length },
      };
    },
  },
  {
    id: 'formatRefresh',
    weight: 6,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      let programmeId = broadcastProgrammes(state)[0]!;
      let highest = state.catalogue[programmeId]!.fatigue;
      for (const id of broadcastProgrammes(state)) {
        const fatigue = state.catalogue[id]!.fatigue;
        if (fatigue > highest) {
          programmeId = id;
          highest = fatigue;
        }
      }
      return {
        effects: [
          { kind: 'applyFatigue', programmeId, delta: -FORMAT_REFRESH_RELIEF },
        ],
        params: {
          programmeId,
          title: state.catalogue[programmeId]!.title,
          relief: FORMAT_REFRESH_RELIEF,
        },
      };
    },
  },
  {
    id: 'hitMerchandise',
    weight: 5,
    durationDays: 0,
    minDay: HIT_MERCH_MIN_DAY,
    condition: (state) =>
      broadcastProgrammes(state).some((id) => state.catalogue[id]!.heldBy !== null),
    build: (state) => {
      let programmeId = -1;
      let highest = -1;
      for (const id of broadcastProgrammes(state)) {
        const programme = state.catalogue[id]!;
        if (programme.heldBy === null) continue;
        if (programme.popularity > highest) {
          programmeId = id;
          highest = programme.popularity;
        }
      }
      const programme = state.catalogue[programmeId]!;
      const holder = state.stations[programme.heldBy!]!;
      return {
        effects: [
          { kind: 'adjustCash', stationId: holder.id, delta: HIT_MERCH_ROYALTY },
        ],
        params: {
          programmeId,
          title: programme.title,
          stationId: holder.id,
          station: holder.name,
          amount: HIT_MERCH_ROYALTY,
        },
      };
    },
  },
  {
    id: 'emergencyRepairs',
    weight: 5,
    durationDays: 0,
    minDay: EMERGENCY_REPAIRS_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.coverage < EMERGENCY_REPAIRS_COVERAGE),
    build: (state) => {
      const damaged = aliveStations(state).filter(
        (station) => station.coverage < EMERGENCY_REPAIRS_COVERAGE,
      );
      return {
        effects: damaged.map((station) => ({
          kind: 'adjustCash',
          stationId: station.id,
          delta: -EMERGENCY_REPAIRS_COST,
        })),
        params: { amount: EMERGENCY_REPAIRS_COST, count: damaged.length },
      };
    },
  },
  {
    id: 'marketConfusion',
    weight: 5,
    durationDays: MARKET_CONFUSION_DAYS,
    minDay: MARKET_CONFUSION_MIN_DAY,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: MARKET_CONFUSION_FACTOR },
      params: {},
    }),
  },
  {
    id: 'sympathyVotes',
    weight: 5,
    durationDays: 0,
    minDay: SYMPATHY_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.towerLevel === 1),
    build: (state) => {
      const small = aliveStations(state).filter((station) => station.towerLevel === 1);
      return {
        effects: small.map((station) => ({
          kind: 'adjustReputation',
          stationId: station.id,
          delta: SYMPATHY_REPUTATION,
        })),
        params: { delta: SYMPATHY_REPUTATION, count: small.length },
      };
    },
  },
  {
    id: 'comedyWave',
    weight: 6,
    durationDays: 0,
    build: () => ({
      effects: [{ kind: 'modifyGenrePopularity', genre: 'comedy', delta: COMEDY_WAVE_DELTA }],
      params: { genre: 'comedy' },
    }),
  },
  {
    id: 'royalWedding',
    weight: 6,
    durationDays: 0,
    build: () => ({
      effects: [{ kind: 'modifyGenrePopularity', genre: 'news', delta: ROYAL_WEDDING_DELTA }],
      params: { genre: 'news' },
    }),
  },
  {
    id: 'musicVideoBoom',
    weight: 6,
    durationDays: 0,
    build: () => ({
      effects: [{ kind: 'modifyGenrePopularity', genre: 'music', delta: MUSIC_VIDEO_DELTA }],
      params: { genre: 'music' },
    }),
  },
  {
    id: 'videoRentalFees',
    weight: 5,
    durationDays: 0,
    minDay: VIDEO_RENTAL_MIN_DAY,
    condition: (state) =>
      broadcastProgrammes(state).some((id) => state.catalogue[id]!.heldBy !== null),
    build: (state) => {
      // One fee per aired licensed hit, aggregated per holder station.
      const fees = new Map<number, number>();
      for (const id of broadcastProgrammes(state)) {
        const holder = state.catalogue[id]!.heldBy;
        if (holder === null) continue;
        fees.set(holder, (fees.get(holder) ?? 0) + VIDEO_RENTAL_FEE);
      }
      const effects: Effect[] = [];
      for (const [stationId, delta] of fees) {
        effects.push({ kind: 'adjustCash', stationId, delta });
      }
      return { effects, params: { amount: VIDEO_RENTAL_FEE, count: fees.size } };
    },
  },
  {
    id: 'charityTelethon',
    weight: 5,
    durationDays: 0,
    minDay: CHARITY_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.cash >= CHARITY_CASH_FLOOR),
    build: (state) => {
      const donors = aliveStations(state).filter((station) => station.cash >= CHARITY_CASH_FLOOR);
      const effects: Effect[] = [];
      for (const station of donors) {
        effects.push({ kind: 'adjustCash', stationId: station.id, delta: -CHARITY_COST });
        effects.push({ kind: 'adjustReputation', stationId: station.id, delta: CHARITY_REPUTATION });
      }
      return { effects, params: { amount: CHARITY_COST, count: donors.length } };
    },
  },
  {
    id: 'taxAudit',
    weight: 4,
    durationDays: 0,
    minDay: TAX_AUDIT_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.cash < TAX_AUDIT_CASH_CEILING),
    build: (state) => {
      const strained = aliveStations(state).filter((station) => station.cash < TAX_AUDIT_CASH_CEILING);
      return {
        effects: strained.map((station) => ({
          kind: 'adjustCash',
          stationId: station.id,
          delta: -TAX_AUDIT_COST,
        })),
        params: { amount: TAX_AUDIT_COST, count: strained.length },
      };
    },
  },
  {
    id: 'sleeperHit',
    weight: 5,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      let programmeId = broadcastProgrammes(state)[0]!;
      let lowest = state.catalogue[programmeId]!.popularity;
      for (const id of broadcastProgrammes(state)) {
        const popularity = state.catalogue[id]!.popularity;
        if (popularity < lowest) {
          programmeId = id;
          lowest = popularity;
        }
      }
      return {
        effects: [
          { kind: 'adjustProgrammePopularity', programmeId, delta: SLEEPER_HIT_POPULARITY },
        ],
        params: { programmeId, title: state.catalogue[programmeId]!.title },
      };
    },
  },
  {
    id: 'rainFade',
    weight: 5,
    durationDays: 0,
    minDay: RAIN_FADE_MIN_DAY,
    condition: (state) => aliveStations(state).some((station) => station.satellite),
    build: (state) => {
      const satellite = aliveStations(state).filter((station) => station.satellite);
      return {
        effects: satellite.map((station) => ({
          kind: 'adjustCoverage',
          stationId: station.id,
          delta: RAIN_FADE_COVERAGE,
        })),
        params: { count: satellite.length },
      };
    },
  },
  {
    id: 'holidayAdRush',
    weight: 5,
    durationDays: HOLIDAY_RUSH_DAYS,
    minDay: HOLIDAY_RUSH_MIN_DAY,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: HOLIDAY_RUSH_FACTOR },
      params: {},
    }),
  },
  {
    id: 'seriesCraze',
    weight: 6,
    durationDays: 0,
    build: () => ({
      effects: [{ kind: 'modifyGenrePopularity', genre: 'serie', delta: SERIES_CRAZE_DELTA }],
      params: { genre: 'serie' },
    }),
  },
  {
    id: 'horrorWave',
    weight: 5,
    durationDays: 0,
    build: () => ({
      effects: [{ kind: 'modifyGenrePopularity', genre: 'horror', delta: HORROR_WAVE_DELTA }],
      params: { genre: 'horror' },
    }),
  },
  {
    id: 'sleeperGenreRise',
    weight: 5,
    durationDays: 0,
    build: (state) => {
      let genre = GENRES[0]!;
      let lowest = state.genrePopularity[genre];
      for (const candidate of GENRES) {
        const popularity = state.genrePopularity[candidate];
        if (popularity < lowest) {
          genre = candidate;
          lowest = popularity;
        }
      }
      return {
        effects: [{ kind: 'modifyGenrePopularity', genre, delta: SLEEPER_GENRE_DELTA }],
        params: { genre },
      };
    },
  },
  {
    id: 'overplayBacklash',
    weight: 5,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      let programmeId = broadcastProgrammes(state)[0]!;
      let highest = state.catalogue[programmeId]!.fatigue;
      for (const id of broadcastProgrammes(state)) {
        const fatigue = state.catalogue[id]!.fatigue;
        if (fatigue > highest) {
          programmeId = id;
          highest = fatigue;
        }
      }
      return {
        effects: [
          { kind: 'adjustProgrammePopularity', programmeId, delta: OVERPLAY_BACKLASH_POPULARITY },
        ],
        params: { programmeId, title: state.catalogue[programmeId]!.title },
      };
    },
  },
  {
    id: 'cableTheft',
    weight: 5,
    durationDays: 0,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      const station = pick(state.rng, aliveStations(state));
      return {
        effects: [{ kind: 'adjustCash', stationId: station.id, delta: -CABLE_THEFT_LOSS }],
        params: { stationId: station.id, station: station.name, amount: CABLE_THEFT_LOSS },
      };
    },
  },
  {
    id: 'industrySolidarityFund',
    weight: 5,
    durationDays: 0,
    minDay: SOLIDARITY_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.cash < SOLIDARITY_CASH_CEILING),
    build: (state) => {
      const strained = aliveStations(state).filter(
        (station) => station.cash < SOLIDARITY_CASH_CEILING,
      );
      return {
        effects: strained.map((station) => ({
          kind: 'adjustCash',
          stationId: station.id,
          delta: SOLIDARITY_GRANT,
        })),
        params: { amount: SOLIDARITY_GRANT, count: strained.length },
      };
    },
  },
  {
    id: 'towerHeightPermit',
    weight: 5,
    durationDays: 0,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      const station = pick(state.rng, aliveStations(state));
      return {
        effects: [{ kind: 'adjustCoverage', stationId: station.id, delta: TOWER_PERMIT_COVERAGE }],
        params: { stationId: station.id, station: station.name },
      };
    },
  },
  {
    id: 'springAdSurge',
    weight: 5,
    durationDays: SPRING_AD_SURGE_DAYS,
    minDay: SPRING_AD_SURGE_MIN_DAY,
    build: () => ({
      effects: [],
      modifier: { kind: 'adFactor', factor: SPRING_AD_SURGE_FACTOR },
      params: {},
    }),
  },
  {
    id: 'scifiCraze',
    weight: 6,
    durationDays: 0,
    build: () => ({
      effects: [{ kind: 'modifyGenrePopularity', genre: 'scifi', delta: SCIFI_CRAZE_DELTA }],
      params: { genre: 'scifi' },
    }),
  },
  {
    id: 'documentaryWave',
    weight: 6,
    durationDays: 0,
    build: () => ({
      effects: [
        { kind: 'modifyGenrePopularity', genre: 'documentary', delta: DOCUMENTARY_WAVE_DELTA },
      ],
      params: { genre: 'documentary' },
    }),
  },
  {
    id: 'fadFade',
    weight: 5,
    durationDays: 0,
    build: (state) => {
      let genre = GENRES[0]!;
      let highest = state.genrePopularity[genre];
      for (const candidate of GENRES) {
        const popularity = state.genrePopularity[candidate];
        if (popularity > highest) {
          genre = candidate;
          highest = popularity;
        }
      }
      return {
        effects: [{ kind: 'modifyGenrePopularity', genre, delta: -FAD_FADE_DELTA }],
        params: { genre },
      };
    },
  },
  {
    id: 'exportDeal',
    weight: 5,
    durationDays: 0,
    minDay: EXPORT_DEAL_MIN_DAY,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      const station = pick(state.rng, aliveStations(state));
      return {
        effects: [{ kind: 'adjustCash', stationId: station.id, delta: EXPORT_DEAL_AMOUNT }],
        params: { stationId: station.id, station: station.name, amount: EXPORT_DEAL_AMOUNT },
      };
    },
  },
  {
    id: 'goodwillVisit',
    weight: 5,
    durationDays: 0,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      const station = pick(state.rng, aliveStations(state));
      return {
        effects: [{ kind: 'adjustReputation', stationId: station.id, delta: GOODWILL_REPUTATION }],
        params: { stationId: station.id, station: station.name },
      };
    },
  },
  {
    id: 'doubleBillNight',
    weight: 5,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      const ids = broadcastProgrammes(state);
      return {
        effects: ids.map((programmeId) => ({
          kind: 'applyFatigue' as const,
          programmeId,
          delta: DOUBLE_BILL_FATIGUE,
        })),
        params: { count: ids.length },
      };
    },
  },
  {
    id: 'signalUpgrade',
    weight: 5,
    durationDays: 0,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      let station = aliveStations(state)[0]!;
      for (const candidate of aliveStations(state)) {
        if (candidate.coverage < station.coverage) station = candidate;
      }
      return {
        effects: [
          { kind: 'adjustCoverage', stationId: station.id, delta: SIGNAL_UPGRADE_COVERAGE },
        ],
        params: { stationId: station.id, station: station.name },
      };
    },
  },
  {
    id: 'showdownNight',
    weight: 5,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length >= 2,
    build: (state) => {
      const pool = shuffle(state.rng, broadcastProgrammes(state));
      const winnerId = pool[0]!;
      const loserId = pool[1]!;
      return {
        effects: [
          {
            kind: 'adjustProgrammePopularity',
            programmeId: winnerId,
            delta: SHOWDOWN_WINNER_POPULARITY,
          },
          {
            kind: 'adjustProgrammePopularity',
            programmeId: loserId,
            delta: SHOWDOWN_LOSER_POPULARITY,
          },
        ],
        params: {
          winnerId,
          winnerTitle: state.catalogue[winnerId]?.title ?? `#${winnerId}`,
          loserId,
          loserTitle: state.catalogue[loserId]?.title ?? `#${loserId}`,
        },
      };
    },
  },
  {
    id: 'lateNightSleeper',
    weight: 6,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // The least-aired title in the schedule suddenly finds a cult following.
      const ids = broadcastProgrammes(state);
      let programmeId = ids[0]!;
      let fewest = state.catalogue[programmeId]!.broadcastCount;
      for (const id of ids) {
        const count = state.catalogue[id]!.broadcastCount;
        if (count < fewest) {
          programmeId = id;
          fewest = count;
        }
      }
      return {
        effects: [
          {
            kind: 'adjustProgrammePopularity',
            programmeId,
            delta: LATE_NIGHT_SLEEPER_POPULARITY,
          },
        ],
        params: { programmeId, title: state.catalogue[programmeId]!.title },
      };
    },
  },
  {
    id: 'trendJackers',
    weight: 5,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // Every aired title of the currently hottest genre surfs the wave.
      let genre = GENRES[0]!;
      let highest = state.genrePopularity[genre];
      for (const candidate of GENRES) {
        const popularity = state.genrePopularity[candidate];
        if (popularity > highest) {
          genre = candidate;
          highest = popularity;
        }
      }
      const targets = broadcastProgrammes(state).filter(
        (id) => state.catalogue[id]!.genre === genre,
      );
      return {
        effects: targets.map((programmeId) => ({
          kind: 'adjustProgrammePopularity' as const,
          programmeId,
          delta: TREND_JACKER_POPULARITY,
        })),
        params: { genre, count: targets.length },
      };
    },
  },
  {
    id: 'rivalSubsidy',
    weight: 5,
    durationDays: 0,
    condition: (state) => aliveStations(state).length >= 2,
    build: (state) => {
      // Zero-sum transfer: the richest alive station quietly bankrolls the
      // poorest one it can find.
      const stations = aliveStations(state);
      let donor = stations[0]!;
      for (const station of stations) {
        if (station.cash > donor.cash) donor = station;
      }
      const others = stations.filter((station) => station.id !== donor.id);
      let receiver = others[0]!;
      for (const station of others) {
        if (station.cash < receiver.cash) receiver = station;
      }
      return {
        effects: [
          { kind: 'adjustCash', stationId: donor.id, delta: -RIVAL_SUBSIDY_AMOUNT },
          { kind: 'adjustCash', stationId: receiver.id, delta: RIVAL_SUBSIDY_AMOUNT },
        ],
        params: {
          donorId: donor.id,
          donor: donor.name,
          receiverId: receiver.id,
          receiver: receiver.name,
          amount: RIVAL_SUBSIDY_AMOUNT,
        },
      };
    },
  },
  {
    id: 'signalRace',
    weight: 5,
    durationDays: 0,
    condition: (state) => aliveStations(state).length >= 2,
    build: (state) => {
      // A duel on reach instead of reputation: the cash-rich station upgrades
      // its uplink while the cash-poor one falls behind.
      const stations = aliveStations(state);
      let leader = stations[0]!;
      for (const station of stations) {
        if (station.cash > leader.cash) leader = station;
      }
      const others = stations.filter((station) => station.id !== leader.id);
      let laggard = others[0]!;
      for (const station of others) {
        if (station.cash < laggard.cash) laggard = station;
      }
      return {
        effects: [
          { kind: 'adjustCoverage', stationId: leader.id, delta: SIGNAL_RACE_GAIN },
          { kind: 'adjustCoverage', stationId: laggard.id, delta: SIGNAL_RACE_LOSS },
        ],
        params: {
          leaderId: leader.id,
          leader: leader.name,
          laggardId: laggard.id,
          laggard: laggard.name,
        },
      };
    },
  },
  {
    id: 'underdogFund',
    weight: 5,
    durationDays: 0,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      // The development fund backs the weakest-reputation station with a cash
      // grant instead of the goodwill boost a media visit would bring.
      let target = aliveStations(state)[0]!;
      for (const station of aliveStations(state)) {
        if (station.reputation < target.reputation) target = station;
      }
      return {
        effects: [{ kind: 'adjustCash', stationId: target.id, delta: UNDERDOG_FUND_GRANT }],
        params: { stationId: target.id, station: target.name, amount: UNDERDOG_FUND_GRANT },
      };
    },
  },
  {
    id: 'investorGrant',
    weight: 5,
    durationDays: 0,
    minDay: INVESTOR_GRANT_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.cash >= INVESTOR_GRANT_CASH_FLOOR),
    build: (state) => {
      // Cash-rich stations reinvest their profits into transmission gear.
      const investors = aliveStations(state).filter(
        (station) => station.cash >= INVESTOR_GRANT_CASH_FLOOR,
      );
      return {
        effects: investors.map((station) => ({
          kind: 'adjustCoverage',
          stationId: station.id,
          delta: INVESTOR_GRANT_COVERAGE,
        })),
        params: { delta: INVESTOR_GRANT_COVERAGE, count: investors.length },
      };
    },
  },
  {
    id: 'fatigueLevy',
    weight: 5,
    durationDays: 0,
    minDay: FATIGUE_LEVY_MIN_DAY,
    condition: (state) =>
      broadcastProgrammes(state).some(
        (id) =>
          state.catalogue[id]!.heldBy !== null &&
          state.catalogue[id]!.fatigue >= FATIGUE_LEVY_THRESHOLD,
      ),
    build: (state) => {
      // Stations leaning on worn-out licensed hits pay a quality levy once
      // each, no matter how many tired titles they run.
      const stationIds = new Set<number>();
      for (const id of broadcastProgrammes(state)) {
        const programme = state.catalogue[id]!;
        if (programme.heldBy !== null && programme.fatigue >= FATIGUE_LEVY_THRESHOLD) {
          stationIds.add(programme.heldBy);
        }
      }
      return {
        effects: [...stationIds].map((stationId) => ({
          kind: 'adjustCash' as const,
          stationId,
          delta: -FATIGUE_LEVY_COST,
        })),
        params: { amount: FATIGUE_LEVY_COST, count: stationIds.size },
      };
    },
  },
  {
    id: 'adWar',
    weight: 5,
    durationDays: AD_WAR_DAYS,
    minDay: AD_WAR_MIN_DAY,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      // The only def that both dents the ad market and bills a station: the
      // price war drags everyone down while one station fronts the legal fees.
      const station = pick(state.rng, aliveStations(state));
      return {
        effects: [{ kind: 'adjustCash', stationId: station.id, delta: -AD_WAR_LEGAL_COST }],
        modifier: { kind: 'adFactor', factor: AD_WAR_FACTOR },
        params: { stationId: station.id, station: station.name, amount: AD_WAR_LEGAL_COST },
      };
    },
  },
  {
    id: 'genreGlut',
    weight: 4,
    durationDays: 0,
    condition: (state) => broadcastProgrammes(state).length > 0,
    build: (state) => {
      // The coldest genre everywhere suddenly has too many similar shows:
      // every aired title of it loses pull (trendJackers in reverse).
      let genre = GENRES[0]!;
      let lowest = state.genrePopularity[genre];
      for (const candidate of GENRES) {
        const popularity = state.genrePopularity[candidate];
        if (popularity < lowest) {
          genre = candidate;
          lowest = popularity;
        }
      }
      const targets = broadcastProgrammes(state).filter(
        (id) => state.catalogue[id]!.genre === genre,
      );
      return {
        effects: targets.map((programmeId) => ({
          kind: 'adjustProgrammePopularity' as const,
          programmeId,
          delta: GENRE_GLUT_POPULARITY,
        })),
        params: { genre, count: targets.length },
      };
    },
  },
  {
    id: 'freshReboot',
    weight: 4,
    durationDays: 0,
    condition: (state) =>
      broadcastProgrammes(state).some(
        (id) => state.catalogue[id]!.fatigue >= FRESH_REBOOT_THRESHOLD,
      ),
    build: (state) => {
      // A scheduling overhaul gives every worn-out title a proper break at
      // once — unlike formatRefresh, which refreshes only the single worst.
      const targets = broadcastProgrammes(state).filter(
        (id) => state.catalogue[id]!.fatigue >= FRESH_REBOOT_THRESHOLD,
      );
      return {
        effects: targets.map((programmeId) => ({
          kind: 'applyFatigue' as const,
          programmeId,
          delta: -FRESH_REBOOT_RELIEF,
        })),
        params: { relief: FRESH_REBOOT_RELIEF, count: targets.length },
      };
    },
  },
  {
    id: 'debtForgiveness',
    weight: 4,
    durationDays: 0,
    minDay: DEBT_FORGIVENESS_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.cash < 0),
    build: (state) => {
      // A restructuring write-off clears part of the red for every insolvent
      // station; cash-rich and break-even stations get nothing.
      const insolvent = aliveStations(state).filter((station) => station.cash < 0);
      return {
        effects: insolvent.map((station) => ({
          kind: 'adjustCash',
          stationId: station.id,
          delta: DEBT_FORGIVENESS_AMOUNT,
        })),
        params: { amount: DEBT_FORGIVENESS_AMOUNT, count: insolvent.length },
      };
    },
  },
  {
    id: 'badPressSympathy',
    weight: 4,
    durationDays: 0,
    condition: (state) =>
      aliveStations(state).some((station) => station.reputation < BAD_PRESS_BAND),
    build: (state) => {
      // Stations whose reputation has been beaten down win sympathy votes
      // from viewers tired of seeing them kick around.
      const battered = aliveStations(state).filter(
        (station) => station.reputation < BAD_PRESS_BAND,
      );
      return {
        effects: battered.map((station) => ({
          kind: 'adjustReputation',
          stationId: station.id,
          delta: BAD_PRESS_REPUTATION,
        })),
        params: { delta: BAD_PRESS_REPUTATION, count: battered.length },
      };
    },
  },
  {
    id: 'adBoycottScandal',
    weight: 4,
    durationDays: AD_BOYCOTT_DAYS,
    minDay: AD_BOYCOTT_MIN_DAY,
    condition: (state) => aliveStations(state).length > 0,
    build: (state) => {
      // A scandal at one station makes advertisers pull budgets everywhere
      // for a few days — and the offending station loses standing too.
      const station = pick(state.rng, aliveStations(state));
      return {
        effects: [
          { kind: 'adjustReputation', stationId: station.id, delta: AD_BOYCOTT_REPUTATION },
        ],
        modifier: { kind: 'adFactor', factor: AD_BOYCOTT_FACTOR },
        params: { stationId: station.id, station: station.name },
      };
    },
  },
  {
    id: 'qualityPurge',
    weight: 4,
    durationDays: 0,
    condition: (state) =>
      broadcastProgrammes(state).some(
        (id) => state.catalogue[id]!.popularity < QUALITY_PURGE_BAND,
      ),
    build: (state) => {
      // A critics' roundup names the weakest titles by name: every already
      // unpopular aired show loses what audience it has left.
      const targets = broadcastProgrammes(state).filter(
        (id) => state.catalogue[id]!.popularity < QUALITY_PURGE_BAND,
      );
      return {
        effects: targets.map((programmeId) => ({
          kind: 'adjustProgrammePopularity' as const,
          programmeId,
          delta: QUALITY_PURGE_DELTA,
        })),
        params: { delta: QUALITY_PURGE_DELTA, count: targets.length },
      };
    },
  },
  {
    id: 'spectrumTax',
    weight: 4,
    durationDays: 0,
    minDay: SPECTRUM_TAX_MIN_DAY,
    condition: (state) =>
      aliveStations(state).some((station) => station.coverage > SPECTRUM_TAX_COVERAGE),
    build: (state) => {
      // Regulators trim the reach of the widest transmitters: only stations
      // broadcasting well beyond the standard footprint pay it back.
      const wide = aliveStations(state).filter(
        (station) => station.coverage > SPECTRUM_TAX_COVERAGE,
      );
      return {
        effects: wide.map((station) => ({
          kind: 'adjustCoverage',
          stationId: station.id,
          delta: SPECTRUM_TAX_DELTA,
        })),
        params: { count: wide.length },
      };
    },
  },
  {
    id: 'sponsorIncentive',
    weight: 4,
    durationDays: 0,
    condition: (state) => state.productions.length > 0,
    build: (state) => {
      // Sponsors reward fresh content: every station with a show in
      // production gets an incentive cheque once (writersStrike in reverse).
      const stationIds = [...new Set(state.productions.map((production) => production.stationId))];
      return {
        effects: stationIds.map((stationId) => ({
          kind: 'adjustCash',
          stationId,
          delta: SPONSOR_INCENTIVE_AMOUNT,
        })),
        params: { amount: SPONSOR_INCENTIVE_AMOUNT, count: stationIds.length },
      };
    },
  },
];

function pickWeightedDef(state: GameState, candidates: readonly WorldEventDef[]): WorldEventDef {
  let total = 0;
  for (const def of candidates) total += def.weight;
  let roll = nextInt(state.rng, total);
  for (const def of candidates) {
    roll -= def.weight;
    if (roll < 0) return def;
  }
  return candidates[candidates.length - 1]!;
}

// Called once per resolved day, after genre drift and before offer refresh so
// a freshly rolled ad-market event already shapes the offers of that day.
export function rollWorldEvents(state: GameState): void {
  state.activeEvents = state.activeEvents.filter((entry) => entry.endsDay > state.day);
  if (state.day < state.nextWorldEventDay) return;
  state.nextWorldEventDay = state.day + nextRange(state.rng, WORLD_EVENT_MIN_GAP_DAYS, WORLD_EVENT_MAX_GAP_DAYS);
  if (state.activeEvents.length >= MAX_ACTIVE_WORLD_EVENTS) return;
  const activeIds = new Set(state.activeEvents.map((entry) => entry.defId));
  const candidates = WORLD_EVENT_DEFS.filter(
    (def) =>
      !activeIds.has(def.id) &&
      (def.minDay === undefined || state.day >= def.minDay) &&
      (def.condition === undefined || def.condition(state)),
  );
  if (candidates.length === 0) return;
  const def = pickWeightedDef(state, candidates);
  const built = def.build(state);
  const activeEvent: ActiveWorldEvent = {
    defId: def.id,
    startedDay: state.day,
    endsDay: def.durationDays > 0 ? state.day + def.durationDays : state.day,
    params: built.params,
    modifier: built.modifier ?? null,
  };
  state.activeEvents.push(activeEvent);
  emitWithEffects(
    state,
    { type: 'worldEvent', defId: def.id, day: state.day, params: built.params },
    [...built.effects, { kind: 'emitNews', key: def.id, params: { day: state.day, ...built.params } }],
  );
}

// Product of all active ad-market factors; 1 when no market event is running.
export function adFactorFor(state: GameState): number {
  let factor = 1;
  for (const entry of state.activeEvents) {
    if (entry.endsDay <= state.day) continue;
    if (entry.modifier !== null && entry.modifier.kind === 'adFactor') {
      factor *= entry.modifier.factor;
    }
  }
  return factor;
}