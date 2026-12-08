import { describe, expect, it } from 'vitest';
import {
  BANKRUPTCY_GRACE_DAYS,
  DEAD_AIR_PENALTY_PER_CELL,
  LOAN_ANNUAL_RATE,
  LOAN_FEE_RATE,
  LOAN_MAX,
  LOAN_WEEKS,
  REQUIRED_CELLS_PER_DAY,
  TRANSMITTER_COST_PER_DAY,
} from '../src/engine/config';
import {
  chargeDailyCosts,
  checkBankruptcy,
  createLoan,
  dailyCostsFor,
  loanCapacity,
  processLoanPayments,
  takeLoan,
  valuationFor,
} from '../src/engine/finance';
import { createGame } from '../src/engine/sim';

describe('finance', () => {
  it('empty schedule costs transmitter plus dead-air penalties', () => {
    const state = createGame('finance-costs');
    const station = state.stations[0]!;
    const costs = dailyCostsFor(state, station, 0);
    expect(costs.staff).toBe(0);
    expect(costs.transmitter).toBe(TRANSMITTER_COST_PER_DAY);
    expect(costs.deadAir).toBe(REQUIRED_CELLS_PER_DAY * DEAD_AIR_PENALTY_PER_CELL);
    expect(costs.total).toBe(costs.staff + costs.transmitter + costs.deadAir);
  });

  it('chargeDailyCosts deducts cash and books ledger entries', () => {
    const state = createGame('finance-charge');
    const station = state.stations[0]!;
    const costs = dailyCostsFor(state, station, 0);
    const before = station.cash;
    chargeDailyCosts(state, station, costs);
    expect(station.cash).toBe(before - costs.total);
    const labels = state.ledger.map((entry) => entry.label);
    expect(labels).toContain('Senderbetrieb');
    expect(labels).toContain('Sendeausfaelle');
    for (const entry of state.ledger) {
      expect(entry.amount).toBeLessThan(0);
    }
  });

  it('loan interest and weekly payment follow the terms', () => {
    const state = createGame('finance-loan-terms');
    const loan = createLoan(state, 0, 100_000);
    const withInterest = Math.round(100_000 * (1 + (LOAN_ANNUAL_RATE * LOAN_WEEKS) / 52));
    expect(loan.remaining).toBe(withInterest);
    expect(loan.weeklyPayment).toBe(Math.ceil(withInterest / LOAN_WEEKS));
  });

  it('valuation and capacity match the documented formula', () => {
    const state = createGame('finance-valuation');
    const station = state.stations[0]!;
    // cash 250k + rep 50*2.5k + 1 extra channel*60k + coverage 1*250k
    expect(valuationFor(state, station)).toBe(685_000);
    expect(loanCapacity(state, station)).toBe(LOAN_MAX);
  });

  it('takeLoan pays out minus fee and refuses over capacity', () => {
    const state = createGame('finance-take');
    const station = state.stations[0]!;
    const before = station.cash;
    const loan = takeLoan(state, 0, 100_000);
    expect(loan).not.toBeNull();
    const fee = Math.round(100_000 * LOAN_FEE_RATE);
    expect(station.cash).toBe(before + 100_000 - fee);
    expect(state.loans).toHaveLength(1);
    expect(takeLoan(state, 0, loanCapacity(state, station) + 1)).toBeNull();
    expect(takeLoan(state, 0, 0)).toBeNull();
    expect(takeLoan(state, 0, -5)).toBeNull();
  });

  it('loan payments run weekly only and clear repaid loans', () => {
    const state = createGame('finance-weekly');
    const station = state.stations[0]!;
    takeLoan(state, 0, 100_000);
    state.day = 3;
    expect(processLoanPayments(state, station)).toBe(0);
    state.day = 7;
    const paid = processLoanPayments(state, station);
    expect(paid).toBe(state.loans[0]!.weeklyPayment);
    expect(state.ledger.some((entry) => entry.label === 'Kreditrate')).toBe(true);
    // A loan one payment away from zero is dropped once settled.
    const loan = state.loans[0]!;
    loan.remaining = loan.weeklyPayment;
    processLoanPayments(state, station);
    expect(state.loans).toHaveLength(0);
  });

  it('bankruptcy needs cash negative beyond the grace period', () => {
    const state = createGame('finance-bankrupt');
    const station = state.stations[0]!;
    station.cash = -1;
    expect(checkBankruptcy(state, station)).toBe(false);
    expect(station.negativeDays).toBe(1);
    expect(checkBankruptcy(state, station)).toBe(false);
    expect(checkBankruptcy(state, station)).toBe(true);
    expect(station.negativeDays).toBe(BANKRUPTCY_GRACE_DAYS + 1);
    expect(station.alive).toBe(false);
    // Recovering cash resets the counter.
    const healthy = createGame('finance-bankrupt-2').stations[0]!;
    healthy.cash = 10;
    healthy.negativeDays = 5;
    expect(checkBankruptcy(state, healthy)).toBe(false);
    expect(healthy.negativeDays).toBe(0);
  });
});