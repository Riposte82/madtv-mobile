import {
  BANKRUPTCY_GRACE_DAYS,
  DEAD_AIR_PENALTY_PER_CELL,
  LOAN_ANNUAL_RATE,
  LOAN_FEE_RATE,
  LOAN_MAX,
  LOAN_WEEKS,
  SATELLITE_DAILY_COST,
  STAFF_COST_PER_CELL,
  TAKEOVER_PREMIUM_FACTOR,
  TRANSMITTER_COST_PER_DAY,
  TRANSMITTER_COST_PER_LEVEL,
  TRANSMITTER_UPGRADE_BASE_COST,
  TRANSMITTER_UPGRADE_COST_FACTOR,
} from './config';
import { remainingRequiredCells } from './schedule';
import type { GameState, Loan, Station } from './types';

const LEDGER_CAP = 1_200;
const WEEK_DAYS = 7;
const VALUATION_REPUTATION_FACTOR = 2_500;
const VALUATION_CHANNEL_FACTOR = 60_000;
const VALUATION_COVERAGE_FACTOR = 250_000;

export function addLedgerEntry(state: GameState, stationId: number, day: number, label: string, amount: number): void {
  state.ledger.push({ day, label, amount, stationId });
  if (state.ledger.length > LEDGER_CAP) {
    state.ledger.splice(0, state.ledger.length - LEDGER_CAP);
  }
}

export interface DailyCosts {
  staff: number;
  transmitter: number;
  deadAir: number;
  total: number;
}

export function dailyCostsFor(state: GameState, station: Station, liveCells: number): DailyCosts {
  const staff = liveCells * STAFF_COST_PER_CELL;
  // The satellite uplink bills through the transmitter line: it is part of
  // keeping the signal on air, so it shares the "Senderbetrieb" ledger label.
  const transmitter =
    TRANSMITTER_COST_PER_DAY +
    TRANSMITTER_COST_PER_LEVEL * Math.max(0, station.towerLevel - 1) +
    (station.satellite ? SATELLITE_DAILY_COST : 0);
  const deadAir = remainingRequiredCells(station.schedule) * DEAD_AIR_PENALTY_PER_CELL;
  return { staff, transmitter, deadAir, total: staff + transmitter + deadAir };
}

// Escalating price for the next transmitter upgrade; level 1 buys the first
// upgrade at the base cost, so cost(level) = base * factor^(level - 1).
export function transmissionUpgradeCostFor(station: Station): number {
  const level = Math.max(1, station.towerLevel);
  return Math.round(TRANSMITTER_UPGRADE_BASE_COST * TRANSMITTER_UPGRADE_COST_FACTOR ** (level - 1));
}

export function chargeDailyCosts(state: GameState, station: Station, costs: DailyCosts): void {
  if (costs.staff > 0) addLedgerEntry(state, station.id, state.day, 'Personal', -costs.staff);
  if (costs.transmitter > 0) addLedgerEntry(state, station.id, state.day, 'Senderbetrieb', -costs.transmitter);
  if (costs.deadAir > 0) addLedgerEntry(state, station.id, state.day, 'Sendeausfaelle', -costs.deadAir);
  station.cash -= costs.total;
}

export function createLoan(state: GameState, stationId: number, principal: number): Loan {
  const withInterest = Math.round(principal * (1 + (LOAN_ANNUAL_RATE * LOAN_WEEKS) / 52));
  // Monotonic counter: fully repaid loans leave the list, so ids cannot be derived from it.
  const id = state.nextLoanId;
  state.nextLoanId += 1;
  return {
    id,
    stationId,
    principal,
    remaining: withInterest,
    annualRate: LOAN_ANNUAL_RATE,
    weeklyPayment: Math.ceil(withInterest / LOAN_WEEKS),
  };
}

export function totalOutstandingLoans(state: GameState, stationId: number): number {
  return state.loans.reduce((sum, loan) => (loan.stationId === stationId ? sum + Math.max(0, loan.remaining) : sum), 0);
}

export function loanCapacity(state: GameState, station: Station): number {
  const valuation = valuationFor(state, station);
  const cap = Math.min(LOAN_MAX, Math.round(valuation * 0.8));
  return Math.max(0, cap - totalOutstandingLoans(state, station.id));
}

export function takeLoan(state: GameState, stationId: number, amount: number): Loan | null {
  const station = state.stations[stationId];
  if (!station || !station.alive) return null;
  if (amount <= 0) return null;
  const capacity = loanCapacity(state, station);
  if (amount > capacity) return null;
  const fee = Math.round(amount * LOAN_FEE_RATE);
  const loan = createLoan(state, stationId, amount);
  state.loans.push(loan);
  station.cash += amount - fee;
  addLedgerEntry(state, station.id, state.day, `Kredit ${amount}`, amount - fee);
  return loan;
}

export function processLoanPayments(state: GameState, station: Station): number {
  if (state.day % WEEK_DAYS !== 0) return 0;
  let paid = 0;
  for (const loan of state.loans) {
    if (loan.stationId !== station.id || loan.remaining <= 0) continue;
    const payment = Math.min(loan.weeklyPayment, loan.remaining);
    loan.remaining -= payment;
    station.cash -= payment;
    paid += payment;
  }
  if (paid > 0) {
    addLedgerEntry(state, station.id, state.day, 'Kreditrate', -paid);
    state.loans = state.loans.filter((loan) => loan.remaining > 0);
  }
  return paid;
}

export function valuationFor(state: GameState, station: Station): number {
  return Math.max(
    0,
    Math.round(
      station.cash +
        station.reputation * VALUATION_REPUTATION_FACTOR +
        (station.channels - 1) * VALUATION_CHANNEL_FACTOR +
        station.coverage * VALUATION_COVERAGE_FACTOR,
    ),
  );
}

// Takeover price (MASTER_SPEC §14): the rival's valuation plus the takeover
// premium, paid from the buyer's main wallet.
export function takeoverPriceFor(state: GameState, station: Station): number {
  return Math.round(valuationFor(state, station) * TAKEOVER_PREMIUM_FACTOR);
}

// Returns true when the station went bankrupt on this resolution.
export function checkBankruptcy(state: GameState, station: Station): boolean {
  if (!station.alive) return false;
  if (station.cash >= 0) {
    station.negativeDays = 0;
    return false;
  }
  station.negativeDays += 1;
  if (station.negativeDays > BANKRUPTCY_GRACE_DAYS) {
    station.alive = false;
    return true;
  }
  return false;
}