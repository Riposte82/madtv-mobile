import { contractQualifies, launchOffer, refreshOffers, signContractOffer } from './ads';
import { broadcastAudience, countSameDayBroadcasts, forecast } from './audience';
import { advanceCell, daypartForCell, yearForDay } from './clock';
import { createCatalogue } from './catalog';
import {
  BUILDING_UPGRADE_BASE_COST,
  CELLS_PER_DAY,
  COVERAGE_PER_CHANNEL,
  COVERAGE_PER_TOWER_LEVEL,
  CONTRACT_OFFER_MIN_DAY,
  DAYPARTS,
  GENRES,
  MAX_CHANNELS,
  MAX_PLAYER_STATIONS,
  MAX_TOWER_LEVEL,
  RIVAL_STYLES,
  SATELLITE_COST,
  SATELLITE_COVERAGE,
  SAVE_VERSION,
  START_CASH,
  START_DAY,
  TOTAL_POPULATION,
} from './config';
import { announce, emit, FATIGUE_DECAY_PER_DAY } from './events';
import { advanceHistory, eraForYear } from './history';
import {
  addLedgerEntry,
  chargeDailyCosts,
  checkBankruptcy,
  dailyCostsFor,
  loanCapacity,
  processLoanPayments,
  takeLoan,
  takeoverPriceFor,
  transmissionUpgradeCostFor,
} from './finance';
import { RIVAL_NAMES, STATION_NAMES } from './names';
import { acquireLicence, acquisitionCost, canBroadcastLicence, checkExpiries, isMarketOffer, perBroadcastFee } from './licensing';
import { completeProductions, marketingPush, startProduction, startSequel } from './production';
import { runRivalTurn } from './rivals';
import { rollWorldEvents, WORLD_EVENT_FIRST_DAY } from './worldEvents';
import { blockAt, blocksInSchedule, canPlaceAt, cellsForDuration, clearProgramme, clearRange, liveCellsPerDay, placeProgramme, remainingRequiredCells, resizeSchedule } from './schedule';
import { hashSeed } from './rng';
import type { AudienceSegmentResult, Command, CommandError, CommandResult, DayReport, DaypartId, GameState, Genre, Station } from './types';

export { forecast };

const REPORT_CAP = 400;
const COMMAND_LOG_CAP = 400;
const START_CHANNELS = 2;
const START_COVERAGE = 1;
const START_REPUTATION = 50;
const GENRE_POP_BASE = 50;
const GENRE_POP_DRIFT = 0.01;
const REPUTATION_MAX = 100;
const REF_VIEWERS_BASE = 80_000;
const REF_VIEWERS_PER_REPUTATION = 1_200;

const DAYPART_INDEX: Record<DaypartId, number> = {} as Record<DaypartId, number>;
for (const [index, part] of DAYPARTS.entries()) {
  DAYPART_INDEX[part.id] = index;
}

function makeStation(id: number, name: string, isPlayer: boolean, style: Station['style']): Station {
  return {
    id,
    name,
    isPlayer,
    style,
    channels: START_CHANNELS,
    towerLevel: 1,
    satellite: false,
    coverage: START_COVERAGE,
    schedule: resizeSchedule([], START_CHANNELS),
    cash: START_CASH,
    reputation: START_REPUTATION,
    negativeDays: 0,
    alive: true,
  };
}

function makeGenrePopularity(): Record<Genre, number> {
  const table = {} as Record<Genre, number>;
  for (const genre of GENRES) table[genre] = GENRE_POP_BASE;
  return table;
}

export function createGame(seedText: string, classic = false): GameState {
  const seed = hashSeed(seedText);
  const { catalogue, rng } = createCatalogue(seed);
  const catalogueByTitleId = new Map<number, number>();
  for (const programme of catalogue) {
    if (!catalogueByTitleId.has(programme.id)) catalogueByTitleId.set(programme.id, programme.id);
  }
  const player = makeStation(0, STATION_NAMES[0] ?? 'Kanal Eins', true, null);
  const rivals: Station[] = RIVAL_STYLES.map((style, index) =>
    makeStation(index + 1, RIVAL_NAMES[index] ?? `Rivale ${index + 1}`, false, style),
  );
  return {
    version: SAVE_VERSION,
    seed,
    rng,
    day: START_DAY,
    cell: 0,
    minuteInCell: 0,
    year: yearForDay(START_DAY),
    catalogue,
    catalogueByTitleId,
    stations: [player, ...rivals],
    contracts: [],
    offers: [launchOffer()],
    loans: [],
    nextLoanId: 1,
    ledger: [],
    news: [],
    events: [],
    reports: [],
    genrePopularity: makeGenrePopularity(),
    nextContractDay: CONTRACT_OFFER_MIN_DAY,
    activeEvents: [],
    nextWorldEventDay: WORLD_EVENT_FIRST_DAY,
    productions: [],
    nextProductionId: 1,
    lastHistoryYear: yearForDay(START_DAY),
    currentEraId: eraForYear(yearForDay(START_DAY)).id,
    classic,
    commandLog: [],
  };
}

function logCommand(state: GameState, command: Command): void {
  state.commandLog.push(JSON.stringify(command));
  if (state.commandLog.length > COMMAND_LOG_CAP) {
    state.commandLog.splice(0, state.commandLog.length - COMMAND_LOG_CAP);
  }
}

function referenceViewersFor(station: Station): number {
  return REF_VIEWERS_BASE + station.reputation * REF_VIEWERS_PER_REPUTATION;
}

function resolveContractsFor(
  state: GameState,
  station: Station,
  audience: readonly AudienceSegmentResult[],
  report: DayReport | null,
): void {
  for (const contract of [...state.contracts]) {
    if (contract.stationId !== station.id) continue;
    if (contract.deadlineDay < state.day || !contractQualifies(contract, audience)) continue;
    contract.broadcastsDone += 1;
    const complete = contract.broadcastsDone >= contract.requiredBroadcasts;
    // lumpSum pays only on completion; perBroadcast pays with every qualifying airing.
    if (complete || contract.paymentKind === 'perBroadcast') {
      station.cash += contract.amount;
      if (report) report.adRevenue += contract.amount;
      addLedgerEntry(state, station.id, state.day, `Werbung ${contract.advertiser}`, contract.amount);
    }
    if (!complete) continue;
    // Emit before removal so deriveEffects can look the contract up by id.
    emit(state, { type: 'contractFulfilled', stationId: station.id, contractId: contract.id, day: state.day });
    state.contracts = state.contracts.filter((entry) => entry.id !== contract.id);
  }
}

function resolveBroadcasts(
  state: GameState,
  station: Station,
  report: DayReport | null,
  daypartViewers: number[] | null,
): void {
  for (const block of blocksInSchedule(station.schedule, state.catalogue)) {
    const programme = state.catalogue[block.programmeId];
    if (!programme || !canBroadcastLicence(state, station.id, programme)) continue;
    const fee = perBroadcastFee(programme);
    if (fee > 0) {
      station.cash -= fee;
      if (report) report.costs += fee;
      addLedgerEntry(state, station.id, state.day, 'Lizenzen', -fee);
    }
    const daypart = daypartForCell(block.startCell);
    const sameDayCount = countSameDayBroadcasts(station.schedule, programme.id, state.catalogue);
    const audience = broadcastAudience(state, station, programme, daypart, sameDayCount);
    programme.broadcastCount += 1;
    if (report) report.viewers += audience.totalViewers;
    if (daypartViewers) {
      const index = DAYPART_INDEX[daypart];
      if (index !== undefined) daypartViewers[index] = (daypartViewers[index] ?? 0) + audience.totalViewers;
    }
    emit(state, {
      type: 'broadcastCompleted',
      stationId: station.id,
      programmeId: programme.id,
      day: state.day,
      viewers: audience.totalViewers,
      share: audience.totalViewers / TOTAL_POPULATION,
    });
    resolveContractsFor(state, station, audience.segments, report);
    if (audience.totalViewers >= referenceViewersFor(station)) {
      station.reputation = Math.min(REPUTATION_MAX, station.reputation + 0.4);
    }
  }
}

function resolveDeadAirAndCosts(state: GameState, station: Station, report: DayReport | null): void {
  const live = liveCellsPerDay(station.schedule);
  const costs = dailyCostsFor(state, station, live);
  chargeDailyCosts(state, station, costs);
  if (report) report.costs += costs.total;
  const loanPaid = processLoanPayments(state, station);
  if (report && loanPaid > 0) report.costs += loanPaid;
}

function judgeContractDeadlines(state: GameState, station: Station, report: DayReport | null): void {
  const failed = state.contracts.filter(
    (contract) => contract.stationId === station.id && contract.deadlineDay <= state.day,
  );
  for (const contract of failed) {
    emit(state, { type: 'contractFailed', stationId: station.id, contractId: contract.id, day: state.day });
    station.cash -= contract.penalty;
    if (report) report.costs += contract.penalty;
    addLedgerEntry(state, station.id, state.day, `Kontraktstrafe ${contract.advertiser}`, -contract.penalty);
  }
  if (failed.length > 0) {
    const failedIds = new Set(failed.map((contract) => contract.id));
    state.contracts = state.contracts.filter((contract) => !failedIds.has(contract.id));
  }
}

// Warn the player exactly one day before the final stretch of an unfinished
// contract: the equality check makes the warning fire at most once, and the
// deadline judgement above has already removed contracts due that day. Covers
// every owned station so an acquired station's contracts are not silently lost.
const CONTRACT_DEADLINE_WARN_DAYS = 3;

function warnContractDeadlines(state: GameState): void {
  for (const owned of state.stations) {
    if (!owned.isPlayer) continue;
    for (const contract of state.contracts) {
      if (contract.stationId !== owned.id) continue;
      if (contract.broadcastsDone >= contract.requiredBroadcasts) continue;
      if (contract.deadlineDay - state.day !== CONTRACT_DEADLINE_WARN_DAYS) continue;
      announce(state, 'contractDeadline', {
        advertiser: contract.advertiser,
        remaining: contract.requiredBroadcasts - contract.broadcastsDone,
        deadlineDay: contract.deadlineDay,
      });
    }
  }
}

function decayFatigue(state: GameState): void {
  for (const programme of state.catalogue) {
    if (programme.fatigue > 0) {
      programme.fatigue = Math.max(0, programme.fatigue - FATIGUE_DECAY_PER_DAY);
    }
  }
}

function driftGenrePopularity(state: GameState): void {
  for (const genre of GENRES) {
    const current = state.genrePopularity[genre] ?? GENRE_POP_BASE;
    state.genrePopularity[genre] = current + (GENRE_POP_BASE - current) * GENRE_POP_DRIFT;
  }
}

// Average of the player's per-daypart shares of summed station viewership.
// report.viewers sums overlapping programme audiences, so it must not be
// divided by TOTAL_POPULATION; normalising per daypart keeps the share in
// [0, 1] and the station shares summing to 1 (GAMEPLAY_MECHANICS.md).
function normalizedMarketShare(
  playerDaypartViewers: readonly number[],
  allStationsDaypartViewers: readonly (readonly number[])[],
): number {
  let shareSum = 0;
  let counted = 0;
  for (let i = 0; i < playerDaypartViewers.length; i += 1) {
    let total = 0;
    for (const stationViewers of allStationsDaypartViewers) {
      total += stationViewers[i] ?? 0;
    }
    if (total <= 0) continue;
    shareSum += (playerDaypartViewers[i] ?? 0) / total;
    counted += 1;
  }
  return counted > 0 ? shareSum / counted : 0;
}

// Full day resolution in a fixed, deterministic order:
// broadcasts -> costs/loans -> contract deadlines -> deadline warnings ->
// licence expiry -> fatigue decay -> genre drift -> history shift ->
// production completion -> world events -> offer refresh -> rival turns ->
// report -> bankruptcy.
export function resolveDay(state: GameState): void {
  const report: DayReport = { day: state.day, viewers: 0, marketShare: 0, adRevenue: 0, costs: 0, profit: 0, cash: 0 };
  const viewersByStation: number[][] = state.stations.map(() => new Array<number>(DAYPARTS.length).fill(0));
  for (const station of state.stations) {
    if (!station.alive) continue;
    resolveBroadcasts(state, station, station.isPlayer ? report : null, viewersByStation[station.id] ?? null);
  }
  for (const station of state.stations) {
    if (!station.alive) continue;
    resolveDeadAirAndCosts(state, station, station.isPlayer ? report : null);
    judgeContractDeadlines(state, station, station.isPlayer ? report : null);
  }
  warnContractDeadlines(state);
  for (const entry of checkExpiries(state, state.day + 1)) {
    const holder = state.stations[entry.stationId];
    if (holder) clearProgramme(holder.schedule, entry.programmeId);
    emit(state, { type: 'licenceExpired', programmeId: entry.programmeId, day: state.day });
  }
  decayFatigue(state);
  driftGenrePopularity(state);
  advanceHistory(state);
  completeProductions(state);
  rollWorldEvents(state);
  refreshOffers(state);
  for (const station of state.stations) {
    runRivalTurn(state, station);
  }
  const player = state.stations[0]!;
  // Market share counts every owned station together: an acquired station's
  // viewers are the player's audience too, even though its costs run separately.
  const ownedViewers: number[] = new Array<number>(DAYPARTS.length).fill(0);
  for (const station of state.stations) {
    if (!station.isPlayer) continue;
    const viewers = viewersByStation[station.id];
    if (!viewers) continue;
    for (let i = 0; i < ownedViewers.length; i += 1) {
      ownedViewers[i] = (ownedViewers[i] ?? 0) + (viewers[i] ?? 0);
    }
  }
  report.marketShare = normalizedMarketShare(ownedViewers, viewersByStation);
  report.profit = report.adRevenue - report.costs;
  report.cash = player.cash;
  state.reports.push(report);
  if (state.reports.length > REPORT_CAP) {
    state.reports.splice(0, state.reports.length - REPORT_CAP);
  }
  for (const station of state.stations) {
    if (!station.alive) continue;
    if (checkBankruptcy(state, station)) {
      emit(state, { type: 'stationBankrupt', stationId: station.id, day: state.day });
    }
  }
  emit(state, { type: 'dayResolved', day: state.day });
}

// Advances the in-day cell clock; resolves the finished day on rollover.
export function advance(state: GameState, ticks: number): void {
  for (let i = 0; i < ticks; i += 1) {
    const boundary = advanceCell({ day: state.day, cell: state.cell });
    state.cell = boundary.cell;
    state.minuteInCell = 0;
    if (boundary.cell === 0) {
      resolveDay(state);
      state.day = boundary.day;
      state.year = yearForDay(state.day);
    }
  }
}

function fail(reason: CommandError): CommandResult {
  return { ok: false, reason };
}

export function applyCommand(state: GameState, command: Command): CommandResult {
  const player = state.stations[0]!;
  if (!player.alive) return fail('gameOver');
  switch (command.type) {
    case 'fillSchedule': {
      const target = state.stations[command.stationId];
      if (!target?.alive || !target.isPlayer) return fail('stationNotOwned');
      const used = new Set(target.schedule.flat());
      const score = (p: GameState['catalogue'][number]) => p.quality + p.popularity - p.fatigue;
      const free = state.catalogue.filter((p) => p.licenceType === 'free' && !used.has(p.id))
        .sort((a, b) => score(b) - score(a) || a.id - b.id);
      // Fill uncovered hours only. Prefer the afternoon and peak hours.
      let missing = remainingRequiredCells(target.schedule);
      for (let i = 0; i < CELLS_PER_DAY && missing > 0; i++) {
        const cell = (28 + i) % CELLS_PER_DAY;
        const index = free.findIndex((p) => {
          const length = cellsForDuration(p.durationMin);
          return length <= missing && target.schedule.every((_, channel) =>
            canPlaceAt(target.schedule, channel, cell, length).ok);
        });
        if (index < 0) continue;
        const programme = free.splice(index, 1)[0]!;
        placeProgramme(target.schedule, 0, cell, programme.id, programme.durationMin);
        missing -= cellsForDuration(programme.durationMin);
      }
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'placeProgramme': {
      const programme = state.catalogue[command.programmeId];
      if (!programme) return fail('unknownProgramme');
      const target = command.stationId !== undefined ? state.stations[command.stationId] : player;
      if (!target || !target.alive || !target.isPlayer) return fail('stationNotOwned');
      if (!canBroadcastLicence(state, target.id, programme)) return fail('licenceNotAllowed');
      if (command.channel < 0 || command.channel >= target.channels) return fail('unknownChannel');
      if (command.cell < 0 || command.cell >= CELLS_PER_DAY) return fail('cellOutOfRange');
      const check = canPlaceAt(target.schedule, command.channel, command.cell, cellsForDuration(programme.durationMin));
      if (!check.ok) return fail(check.reason === 'occupied' ? 'slotOccupied' : 'cellOutOfRange');
      placeProgramme(target.schedule, command.channel, command.cell, programme.id, programme.durationMin);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'clearSlot': {
      const target = command.stationId !== undefined ? state.stations[command.stationId] : player;
      if (!target || !target.alive || !target.isPlayer) return fail('stationNotOwned');
      if (command.channel < 0 || command.channel >= target.channels) return fail('unknownChannel');
      if (command.cell < 0 || command.cell >= CELLS_PER_DAY) return fail('cellOutOfRange');
      const block = blockAt(target.schedule, command.channel, command.cell, state.catalogue);
      if (!block) return fail('slotEmpty');
      clearRange(target.schedule, command.channel, block.startCell, block.cellCount);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'acquireLicence': {
      const programme = state.catalogue[command.programmeId];
      if (!programme) return fail('unknownProgramme');
      if (!isMarketOffer(programme)) return fail('licenceNotAllowed');
      if (player.cash < acquisitionCost(programme)) return fail('insufficientFunds');
      if (!acquireLicence(state, player.id, programme)) return fail('licenceNotAllowed');
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'signContract': {
      const offer = state.offers.find((entry) => entry.id === command.offerId);
      if (!offer) return fail('unknownOffer');
      if (offer.deadlineDay < state.day) return fail('offerExpired');
      const signed = signContractOffer(state, player.id, command.offerId);
      if (!signed) return fail('offerExpired');
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'takeLoan': {
      if (command.amount <= 0) return fail('loanLimitReached');
      if (command.amount > loanCapacity(state, player)) return fail('loanLimitReached');
      const loan = takeLoan(state, player.id, command.amount);
      if (!loan) return fail('loanLimitReached');
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'buyChannel': {
      if (player.channels >= MAX_CHANNELS) return fail('channelLimitReached');
      if (player.cash < BUILDING_UPGRADE_BASE_COST) return fail('insufficientFunds');
      player.cash -= BUILDING_UPGRADE_BASE_COST;
      addLedgerEntry(state, player.id, state.day, 'Kanalausbau', -BUILDING_UPGRADE_BASE_COST);
      player.channels += 1;
      player.coverage += COVERAGE_PER_CHANNEL;
      player.schedule = resizeSchedule(player.schedule, player.channels);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'upgradeTransmission': {
      if (player.towerLevel >= MAX_TOWER_LEVEL) return fail('towerLimitReached');
      const cost = transmissionUpgradeCostFor(player);
      if (player.cash < cost) return fail('insufficientFunds');
      player.cash -= cost;
      player.towerLevel += 1;
      player.coverage += COVERAGE_PER_TOWER_LEVEL;
      addLedgerEntry(state, player.id, state.day, 'Sendemast-Ausbau', -cost);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'buySatellite': {
      if (player.satellite) return fail('alreadyHasSatellite');
      if (player.cash < SATELLITE_COST) return fail('insufficientFunds');
      player.cash -= SATELLITE_COST;
      player.satellite = true;
      player.coverage += SATELLITE_COVERAGE;
      addLedgerEntry(state, player.id, state.day, 'Satelliten-Ausrüstung', -SATELLITE_COST);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'acquireStation': {
      const target = state.stations[command.stationId];
      if (!target || !target.alive || target.isPlayer) return fail('stationNotForSale');
      const ownedCount = state.stations.reduce((sum, station) => (station.isPlayer ? sum + 1 : sum), 0);
      if (ownedCount >= MAX_PLAYER_STATIONS) return fail('stationNotForSale');
      const price = takeoverPriceFor(state, target);
      if (player.cash < price) return fail('insufficientFunds');
      player.cash -= price;
      target.isPlayer = true;
      target.style = null;
      addLedgerEntry(state, player.id, state.day, `Senderübernahme ${target.name}`, -price);
      announce(state, 'stationTakeover', { station: target.name, price, day: state.day });
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'startProduction': {
      const result = startProduction(state, player, command.tier, command.genre);
      if (!result.ok) return fail(result.reason);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'startSequel': {
      const programme = state.catalogue[command.programmeId];
      if (!programme) return fail('unknownProgramme');
      const result = startSequel(state, player, programme);
      if (!result.ok) return fail(result.reason);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    case 'marketingPush': {
      const programme = state.catalogue[command.programmeId];
      if (!programme) return fail('unknownProgramme');
      const result = marketingPush(state, player, programme);
      if (!result.ok) return fail(result.reason);
      logCommand(state, command);
      return { ok: true, events: [] };
    }
    default:
      return fail('unknownProgramme');
  }
}