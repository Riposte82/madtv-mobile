import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import type { Contract } from '../../engine/types';
import { formatMoney, formatNumber } from '../format';
import { genreLabel, segmentLabel } from '../labels';

export function AdsScreen() {
  const { store, state, t } = useGame();
  const player = playerStation(state);

  const offers = state.offers;
  const active = state.contracts.filter((c) => c.stationId === player.id);
  const marketEvents = state.activeEvents.filter((entry) => entry.modifier !== null && entry.endsDay > state.day);

  return (
    <div>
      <h2 className="section-title">{t('ads.offers')}</h2>
      {marketEvents.length > 0 && (
        <div className="card">
          <div className="item-title">{t('ads.market')}</div>
          {marketEvents.map((entry) => (
            <div className="item-meta" key={entry.defId}>
              {t(`news.${entry.defId}`, entry.params)} · {t('ads.daysLeft', { n: entry.endsDay - state.day })}
            </div>
          ))}
        </div>
      )}
      {offers.length === 0 && <p className="empty">{t('ads.none.offers')}</p>}
      {offers.map((offer) => (
        <ContractRow
          key={offer.id}
          contract={offer}
          onSign={() => store.dispatch({ type: 'signContract', offerId: offer.id })}
        />
      ))}

      <h2 className="section-title">{t('ads.active')}</h2>
      {active.length === 0 && <p className="empty">{t('ads.none.active')}</p>}
      {active.map((contract) => (
        <ActiveContractRow key={contract.id} contract={contract} day={state.day} />
      ))}
    </div>
  );

  function ContractRow({ contract, onSign }: { contract: Contract; onSign: () => void }) {
    const daysLeft = contract.deadlineDay - state.day;
    return (
      <div className="item-row">
        <div className="item-title">{contract.advertiser}</div>
        <div className="item-meta">
          {t('ads.category')}: {contract.category} ·{' '}
          {contract.genre ? genreLabel(t, contract.genre) : t('ads.any')}
        </div>
        <div className="item-meta">
          {t('ads.segments')}:{' '}
          {contract.segments.length > 0
            ? contract.segments.map((s) => segmentLabel(t, s)).join(', ')
            : t('ads.any')}
        </div>
        <div className="item-meta">
          {t('ads.minViewers')}: {formatNumber(contract.minSegmentViewers)} ·{' '}
          {t('ads.progress', { done: 0, need: contract.requiredBroadcasts })}
        </div>
        <div className="item-meta">
          {formatMoney(contract.amount)}{' '}
          {contract.paymentKind === 'perBroadcast' ? t('ads.perAiring') : t('ads.lumpSum')} ·{' '}
          {t('ads.deadline')}: {t('common.day')} {contract.deadlineDay} (
          {t('ads.daysLeft', { n: daysLeft })}) · {t('ads.penalty')}: {formatMoney(contract.penalty)}
        </div>
        <div className="item-actions">
          <span className="grow" />
          <button type="button" className="btn small primary" onClick={onSign}>
            {t('ads.sign')}
          </button>
        </div>
      </div>
    );
  }

  function ActiveContractRow({ contract, day }: { contract: Contract; day: number }) {
    const daysLeft = contract.deadlineDay - day;
    const progress =
      contract.requiredBroadcasts > 0
        ? Math.min(100, (contract.broadcastsDone / contract.requiredBroadcasts) * 100)
        : 0;
    return (
      <div className="item-row">
        <div className="item-title">{contract.advertiser}</div>
        <div className="item-meta">
          {t('ads.progress', {
            done: contract.broadcastsDone,
            need: contract.requiredBroadcasts,
          })}{' '}
          · {t('ads.deadline')}: {t('common.day')} {contract.deadlineDay}
        </div>
        <div className={`item-meta${daysLeft <= 3 ? ' warn' : ''}`}>
          {t('ads.daysLeft', { n: daysLeft })}
        </div>
        <div className="bar">
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>
    );
  }
}