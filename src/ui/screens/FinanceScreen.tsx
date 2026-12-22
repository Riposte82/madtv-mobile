import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { LOAN_MAX, LOAN_MIN } from '../../engine/config';
import { loanCapacity, valuationFor } from '../../engine/finance';
import { useDisplay } from '../format';

export function FinanceScreen() {
  const { store, state, t } = useGame();
  const { formatMoney, formatPercent, label } = useDisplay();
  const player = playerStation(state);

  const capacity = loanCapacity(state, player);
  const loans = state.loans.filter((loan) => loan.stationId === player.id);
  const outstanding = loans.reduce((sum, loan) => sum + loan.remaining, 0);
  const reports = state.reports.slice(-7).reverse();
  const ledger = state.ledger
    .filter((entry) => entry.stationId === player.id)
    .slice(-15)
    .reverse();

  const chipMax = Math.min(LOAN_MAX, capacity);
  const chips: number[] = [];
  for (let amount = LOAN_MIN; amount <= chipMax; amount += LOAN_MIN) {
    chips.push(amount);
  }

  return (
    <div>
      <div className="card">
        <div className="kv">
          <span className="muted">{t('finance.cash')}</span>
          <span>{formatMoney(player.cash)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('finance.valuation')}</span>
          <span>{formatMoney(valuationFor(state, player))}</span>
        </div>
      </div>

      <h2 className="section-title">{t('finance.loans')}</h2>
      <div className="card">
        <div className="kv">
          <span className="muted">{t('finance.capacity')}</span>
          <span>{formatMoney(capacity)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('finance.outstanding')}</span>
          <span>{formatMoney(outstanding)}</span>
        </div>
        {chips.length > 0 ? (
          <>
            <div className="item-meta" style={{ marginTop: 8 }}>
              {t('finance.takeLoan')}
            </div>
            <div className="filter-row" style={{ padding: '6px 0 0' }}>
              {chips.map((amount) => (
                <button
                  key={amount}
                  type="button"
                  className="filter-chip"
                  onClick={() => store.dispatch({ type: 'takeLoan', amount })}
                >
                  {formatMoney(amount)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="empty" style={{ margin: '8px 0 0' }}>
            {t('error.loanLimitReached')}
          </p>
        )}
      </div>
      {loans.map((loan) => (
        <div className="item-row" key={loan.id}>
          <div className="item-title">{formatMoney(loan.principal)}</div>
          <div className="item-meta">
            {t('finance.outstanding')}: {formatMoney(loan.remaining)} ·{' '}
            {Math.round(loan.annualRate * 100)} %
          </div>
          <div className="item-meta">{t('finance.weekly', { amount: formatMoney(loan.weeklyPayment) })}</div>
        </div>
      ))}
      {loans.length === 0 && <p className="empty">{t('finance.none.loans')}</p>}

      <h2 className="section-title">{t('finance.recentDays')}</h2>
      {reports.length === 0 && <p className="empty">{t('rivals.noShare')}</p>}
      {reports.map((report) => (
        <div className="item-row" key={report.day}>
          <div className="row">
            <span>
              {t('common.day')} {report.day}
            </span>
            <span className={report.profit >= 0 ? 'positive' : 'negative'}>
              {formatMoney(report.profit)}
            </span>
          </div>
          <div className="item-meta">
            {t('finance.revenue')} {formatMoney(report.adRevenue)} · {t('market.cost')} {formatMoney(report.costs)}
            <br />{t('finance.share')}: {formatPercent(report.marketShare)} · {t('finance.cashShort')}:{' '}
            {formatMoney(report.cash)}
          </div>
        </div>
      ))}

      <h2 className="section-title">{t('finance.ledger')}</h2>
      {ledger.length === 0 && <p className="empty">{t('finance.none.ledger')}</p>}
      {ledger.map((entry, index) => (
        <div className="item-row" key={`${entry.day}-${index}`}>
          <div className="row">
            <span className="muted">
              {t('common.day')} {entry.day} · {label(entry.label)}
            </span>
            <span className={entry.amount >= 0 ? 'positive' : 'negative'}>
              {formatMoney(entry.amount)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
