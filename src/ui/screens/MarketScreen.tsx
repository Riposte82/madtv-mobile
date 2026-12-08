import { useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { GENRES } from '../../engine/config';
import { forecast } from '../../engine/audience';
import { marketOfferIds } from '../../engine/licensing';
import type { Genre, Programme } from '../../engine/types';
import { formatMoney, formatViewers } from '../format';
import { genreLabel, licenceLabel, scopeLabel } from '../labels';

interface Props {
  onPlan: (programmeId: number) => void;
}

type LibraryFilter = 'all' | 'free' | 'perBroadcast' | 'mine';

const PAGE_SIZE = 40;
const PRIME_CELL = 34;

const FILTER_KEYS: { id: LibraryFilter; key: string }[] = [
  { id: 'all', key: 'market.filter.all' },
  { id: 'free', key: 'market.filter.free' },
  { id: 'perBroadcast', key: 'market.filter.perBroadcast' },
  { id: 'mine', key: 'market.filter.mine' },
];

function inLibraryPool(programme: Programme, filter: LibraryFilter, playerId: number): boolean {
  switch (filter) {
    case 'free':
      return programme.licenceType === 'free';
    case 'perBroadcast':
      return programme.licenceType === 'perBroadcast';
    case 'mine':
      return programme.licenceType === 'flat' && programme.heldBy === playerId;
    default:
      return (
        programme.licenceType === 'free' ||
        programme.licenceType === 'perBroadcast' ||
        (programme.licenceType === 'flat' && programme.heldBy === null)
      );
  }
}

export function MarketScreen({ onPlan }: Props) {
  const { store, state, t } = useGame();
  const player = playerStation(state);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [genreFilter, setGenreFilter] = useState<Genre | 'all'>('all');
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);

  const offers = marketOfferIds(state)
    .map((id) => state.catalogue[id])
    .filter((p): p is Programme => p !== undefined)
    .sort((a, b) => a.licenceCost - b.licenceCost);

  const mine = state.catalogue.filter(
    (p) => p.licenceType === 'flat' && p.heldBy === player.id,
  );

  const library = state.catalogue
    .filter((p) => inLibraryPool(p, filter, player.id))
    .filter((p) => genreFilter === 'all' || p.genre === genreFilter)
    .sort((a, b) => b.popularity - a.popularity);

  const visible = library.slice(0, displayCount);

  return (
    <div>
      <h2 className="section-title">{t('market.offers')}</h2>
      {offers.length === 0 && <p className="empty">{t('market.none')}</p>}
      {offers.map((programme) => {
        const expected = forecast(state, player.id, programme.id, 0, PRIME_CELL).totalViewers;
        return (
          <div className="item-row" key={programme.id}>
            <div className="item-title">{programme.title}</div>
            <div className="item-meta">
              {genreLabel(t, programme.genre)} · {licenceLabel(t, programme.licenceType)} ·{' '}
              {scopeLabel(t, programme.licenceScope)} · {t('market.expected')}:{' '}
              {formatViewers(expected)}
            </div>
            <div className="item-actions">
              <span className="grow muted">
                {t('market.cost')}: {formatMoney(programme.licenceCost)}
              </span>
              <button
                type="button"
                className="btn small primary"
                disabled={player.cash < programme.licenceCost}
                onClick={() => store.dispatch({ type: 'acquireLicence', programmeId: programme.id })}
              >
                {t('market.buy')}
              </button>
            </div>
          </div>
        );
      })}

      {mine.length > 0 && (
        <>
          <h2 className="section-title">{t('market.mine')}</h2>
          {mine.map((programme) => (
            <div className="item-row" key={programme.id}>
              <div className="item-title">{programme.title}</div>
              <div className="item-meta">
                {genreLabel(t, programme.genre)} ·{' '}
                {programme.licenceScope === 'year' && programme.licenceExpiryDay !== null
                  ? t('market.expires', { day: programme.licenceExpiryDay })
                  : scopeLabel(t, programme.licenceScope)}
              </div>
              <div className="item-actions">
                <span className="grow" />
                <button type="button" className="btn small" onClick={() => onPlan(programme.id)}>
                  {t('market.plan')}
                </button>
              </div>
            </div>
          ))}
        </>
      )}

      <h2 className="section-title">{t('market.library')}</h2>
      <div className="filter-row">
        {FILTER_KEYS.map(({ id, key }) => (
          <button
            key={id}
            type="button"
            className={`filter-chip${filter === id ? ' active' : ''}`}
            onClick={() => {
              setFilter(id);
              setDisplayCount(PAGE_SIZE);
            }}
          >
            {t(key)}
          </button>
        ))}
        <select
          className="filter-chip"
          value={genreFilter}
          onChange={(event) => {
            setGenreFilter(event.target.value as Genre | 'all');
            setDisplayCount(PAGE_SIZE);
          }}
        >
          <option value="all">{t('market.filter.all')}</option>
          {GENRES.map((genre) => (
            <option key={genre} value={genre}>
              {genreLabel(t, genre)}
            </option>
          ))}
        </select>
      </div>
      {visible.length === 0 && <p className="empty">{t('market.none')}</p>}
      {visible.map((programme) => (
        <div className="item-row" key={programme.id}>
          <div className="item-title">{programme.title}</div>
          <div className="item-meta">
            {genreLabel(t, programme.genre)} · {licenceLabel(t, programme.licenceType)} ·{' '}
            {programme.productionYear} · {programme.country} ·{' '}
            {t('market.popularity')}: {programme.popularity}
          </div>
          <div className="item-actions">
            <span className="grow" />
            <button type="button" className="btn small" onClick={() => onPlan(programme.id)}>
              {t('market.plan')}
            </button>
          </div>
        </div>
      ))}
      {library.length > displayCount && (
        <div className="item-actions" style={{ padding: '4px 12px' }}>
          <button
            type="button"
            className="btn small"
            onClick={() => setDisplayCount((count) => count + PAGE_SIZE)}
          >
            {t('market.more')}
          </button>
        </div>
      )}
    </div>
  );
}