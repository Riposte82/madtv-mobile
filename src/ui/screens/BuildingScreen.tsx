import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { BUILDING_UPGRADE_BASE_COST, MAX_CHANNELS } from '../../engine/config';
import { dailyCostsFor } from '../../engine/finance';
import { liveCellsPerDay } from '../../engine/schedule';
import { formatMoney, formatPercent } from '../format';

export function BuildingScreen() {
  const { store, state, t } = useGame();
  const player = playerStation(state);

  const live = liveCellsPerDay(player.schedule);
  const costs = dailyCostsFor(state, player, live);
  const atMax = player.channels >= MAX_CHANNELS;
  const canAfford = player.cash >= BUILDING_UPGRADE_BASE_COST;

  return (
    <div>
      <h2 className="section-title">{t('building.channels')}</h2>
      <div className="card">
        <div className="kv">
          <span className="muted">{t('building.channels')}</span>
          <span>{t('building.owned', { n: player.channels, max: MAX_CHANNELS })}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('building.coverage')}</span>
          <span>{formatPercent(player.coverage)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('building.reputation')}</span>
          <span>{Math.round(player.reputation)} / 100</span>
        </div>
        <div className="bar">
          <span style={{ width: `${Math.min(100, player.reputation)}%` }} />
        </div>
        <div style={{ marginTop: 12 }}>
          {atMax ? (
            <p className="empty" style={{ margin: 0 }}>
              {t('building.maxReached', { n: MAX_CHANNELS })}
            </p>
          ) : (
            <button
              type="button"
              className="btn primary"
              disabled={!canAfford}
              onClick={() => store.dispatch({ type: 'buyChannel' })}
            >
              {t('building.buyChannel')} · {formatMoney(BUILDING_UPGRADE_BASE_COST)}
            </button>
          )}
        </div>
      </div>

      <h2 className="section-title">{t('building.dailyCosts')}</h2>
      <div className="card">
        <div className="kv">
          <span className="muted">{t('building.staff')}</span>
          <span>{formatMoney(costs.staff)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('building.transmitter')}</span>
          <span>{formatMoney(costs.transmitter)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('building.deadAir')}</span>
          <span>{formatMoney(costs.deadAir)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('building.total')}</span>
          <span className="negative">{formatMoney(costs.total)}</span>
        </div>
      </div>
    </div>
  );
}