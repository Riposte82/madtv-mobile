import { newsParams } from '../i18n/content';
import { useGame } from '../../app/GameProvider';
import { scheduleAdPlan } from '../../engine/scheduleAds';
import { FULFIL_DAYS } from '../../engine/ads';
import { playerStation } from '../../app/gameStore';
import type { Contract } from '../../engine/types';
import { useDisplay } from '../format';
import { genreLabel, segmentLabel } from '../labels';

export function AdsScreen() {
  const { store, state, lang, t } = useGame();

  const player = playerStation(state);

  const offers = state.offers.filter((offer) => offer.deadlineDay >= state.day);
  const plan = scheduleAdPlan(state, player.id, offers);
  const active = state.contracts.filter((c) => c.stationId === player.id);
  const marketEvents = state.activeEvents.filter((entry) => entry.modifier !== null && entry.endsDay > state.day);

  return (
    <div>
      <h2 className="section-title">{t('ads.offers')}</h2>
      <p className="hint">{t('ads.how', { days: FULFIL_DAYS })}</p>
      {marketEvents.length > 0 && (
        <div className="card">
          <div className="item-title">{t('ads.market')}</div>
          {marketEvents.map((entry) => (
            <div className="item-meta" key={entry.defId}>
              {t(`news.${entry.defId}`, newsParams(lang, t, entry.params))} · {t('ads.daysLeft', { n: entry.endsDay - state.day })}
            </div>
          ))}
        </div>
      )}
      {offers.length === 0 && <p className="empty">{t('ads.none.offers')} {t('ads.next', { day: state.nextContractDay + 1 })}</p>}
      {offers.map((offer) => (
        <ContractRow
          key={offer.id}
          contract={offer}
          covered={plan.blocksPerContract.get(offer.id) ?? 0}
          day={state.day}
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
}

function ContractRow({ contract, onSign, covered, day }: {
  contract: Contract; onSign: () => void; covered: number; day: number;
}) {
  const { t } = useGame();
  const { formatMoney, formatNumber, label } = useDisplay();
  const daysLeft = contract.deadlineDay - day;
  return (
    <div className="item-row">
      <div className="item-title">{label(contract.advertiser)}</div>
      <div className="item-meta">
        {t('ads.category')}: {label(contract.category)} ·{' '}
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
        {t('ads.acceptBy')} {contract.deadlineDay} (
        {t('ads.daysLeft', { n: daysLeft })}) · {t('ads.penalty')}: {formatMoney(contract.penalty)}
      </div>
      <div className="item-actions">
        <span className={`grow ${covered ? 'positive' : 'warn'}`}>{t('schedule.ads.covered', { n: covered })}</span>
        <button type="button" className="btn small primary" onClick={onSign}>
          {t('ads.sign')}
        </button>
      </div>
    </div>
  );
}

function ActiveContractRow({ contract, day }: { contract: Contract; day: number }) {
  const { t } = useGame();
  const { formatMoney, formatNumber, label } = useDisplay();
  const daysLeft = contract.deadlineDay - day;
  const progress =
    contract.requiredBroadcasts > 0
      ? Math.min(100, (contract.broadcastsDone / contract.requiredBroadcasts) * 100)
      : 0;
  return (
    <div className="item-row" data-testid="active-contract">
      <div className="item-title">{label(contract.advertiser)}</div>
      <div className="item-meta">
        {formatMoney(contract.amount)} {t(contract.paymentKind === 'perBroadcast' ? 'ads.perAiring' : 'ads.lumpSum')}
        {' · '}{contract.segments.map((s) => segmentLabel(t, s)).join(', ')} ≥ {formatNumber(contract.minSegmentViewers)}
        {' · '}{t('ads.penalty')} {formatMoney(contract.penalty)}
      </div>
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
