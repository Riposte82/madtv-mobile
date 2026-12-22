import { useEffect, useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { GENRES } from '../../engine/config';
import { isFeatureFilm } from '../../engine/catalog';
import { cellLabel } from '../../engine/clock';
import { forecast } from '../../engine/audience';
import { canBroadcastLicence, isMarketOffer, perBroadcastFee } from '../../engine/licensing';
import { canPlaceAt, cellsForDuration } from '../../engine/schedule';
import type { Genre, Station } from '../../engine/types';
import { useDisplay } from '../format';
import { genreLabel, licenceLabel, scopeLabel } from '../labels';

interface Props {
  station: Station;
  target: { channel: number; cell: number } | null;
  onPlan: (programmeId: number) => void;
}

const filters = ['all', 'free', 'films', 'offers', 'mine', 'perBroadcast'] as const;
type Filter = typeof filters[number];
const PAGE_SIZE = 12;

export function MarketScreen({ station, target, onPlan }: Props) {
  const { store, state, t } = useGame();
  const { formatMoney, formatViewers, label, title } = useDisplay();
  const [filter, setFilter] = useState<Filter>('all');
  const [genre, setGenre] = useState<Genre | 'all'>('all');
  const [search, setSearch] = useState('');
  useEffect(() => { setSearch(''); }, [title]);
  const [count, setCount] = useState(PAGE_SIZE);
  const buying = filter === 'offers' || filter === 'films';
  const query = search.trim().toLowerCase();
  const titles = state.catalogue.filter((p) => {
    if (genre !== 'all' && p.genre !== genre) return false;
    if (query && !title(p.title).toLowerCase().includes(query)) return false;
    if (target && !canPlaceAt(station.schedule, target.channel, target.cell, cellsForDuration(p.durationMin)).ok) return false;
    if (buying) return isMarketOffer(p) && (filter !== 'films' || isFeatureFilm(p));
    if (!canBroadcastLicence(state, station.id, p)) return false;
    if (filter === 'mine') return p.heldBy === station.id;
    return filter === 'all' || p.licenceType === filter;
  });
  titles.sort((a, b) => buying
    ? a.licenceCost - b.licenceCost
    : Number(b.heldBy === station.id) - Number(a.heldBy === station.id) ||
      perBroadcastFee(a) - perBroadcastFee(b) || b.popularity - a.popularity);

  return (
    <div>
      <h2 className="section-title">{t('market.library')} · {label(station.name)}</h2>
      {target && <p className="hint">{t('schedule.channel')} {target.channel + 1} · {cellLabel(target.cell)} · {t('market.fits')}</p>}
      <div className="filter-row market-filters">
        {filters.map((id) => ((id !== 'offers' && id !== 'films') || station.id === 0) && (
          <button key={id} type="button" className={`filter-chip${filter === id ? ' active' : ''}`}
            aria-pressed={filter === id} onClick={() => { setFilter(id); setCount(PAGE_SIZE); }}>
            {t(id === 'offers' ? 'market.offers' : `market.filter.${id}`)}
          </button>
        ))}
      </div>
      <div className="filter-row search-row">
        <input type="search" placeholder={t('market.search')} aria-label={t('market.search')} value={search}
          onChange={(e) => { setSearch(e.target.value); setCount(PAGE_SIZE); }} />
        <select className="filter-chip" value={genre} aria-label={t('ads.genre')}
          onChange={(e) => { setGenre(e.target.value as Genre | 'all'); setCount(PAGE_SIZE); }}>
          <option value="all">{t('ads.genre')} · {t('market.filter.all')}</option>
          {GENRES.map((g) => <option key={g} value={g}>{genreLabel(t, g)}</option>)}
        </select>
      </div>
      {titles.length === 0 && <p className="empty">{t('market.none')}</p>}
      <div className="catalogue">
        {titles.slice(0, count).map((p) => {
          const expected = forecast(state, station.id, p.id, target?.channel ?? 0, target?.cell ?? 34);
          const price = buying ? p.licenceCost : perBroadcastFee(p);
          return (
            <article className="item-row" key={p.id} data-testid="market-title">
              <div className="item-title">{title(p.title)}</div>
              <div className="item-meta">
                {isFeatureFilm(p) && t('market.film') + ' · '}{genreLabel(t, p.genre)} · {t('schedule.minutes', { n: p.durationMin })} · {p.productionYear} · {p.country}
              </div>
              <div className="item-meta">
                {t('market.quality')} {p.quality} · {t('market.popularity')} {p.popularity} ·{' '}
                {t(target ? 'schedule.expected' : 'market.expected')} {formatViewers(expected.totalViewers)}
              </div>
              <div className="item-actions">
                <span className="grow">
                  {licenceLabel(t, p.licenceType)}
                  {p.licenceType === 'flat' && <> · {p.licenceExpiryDay
                    ? t('market.expires', { day: p.licenceExpiryDay }) : scopeLabel(t, p.licenceScope)}</>}
                  {price > 0 && <strong> · {formatMoney(price)}</strong>}
                </span>
                <button className="btn primary" type="button" disabled={buying && station.cash < price}
                  onClick={() => {
                    if (buying && !store.dispatch({ type: 'acquireLicence', programmeId: p.id }).ok) return;
                    onPlan(p.id);
                  }}>
                  {t(buying ? 'market.buy' : 'market.plan')}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {titles.length > count && <button className="btn more" type="button" onClick={() => setCount(count + PAGE_SIZE)}>
        {t('market.more')} · {count}/{titles.length}
      </button>}
    </div>
  );
}
