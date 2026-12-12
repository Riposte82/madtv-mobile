import { useGame } from '../../app/GameProvider';
import { topicForKey } from '../../engine/news';
import type { Genre } from '../../engine/types';
import { formatMoney, formatPercent } from '../format';
import { genreLabel } from '../labels';

const NEWS_FEED_SIZE = 24;

export function RivalsScreen() {
  const { state, t } = useGame();

  const lastReport = state.reports[state.reports.length - 1];
  const news = state.news.slice(-NEWS_FEED_SIZE).reverse();

  return (
    <div>
      <h2 className="section-title">{t('rivals.title')}</h2>
      <div className="card">
        <div className="kv">
          <span className="muted">{t('rivals.yourShare')}</span>
          <span>
            {lastReport ? formatPercent(lastReport.marketShare) : t('rivals.noShare')}
          </span>
        </div>
      </div>
      {state.stations.map((station) => (
        <div className="item-row station-card" key={station.id}>
          <div className="item-title">
            {station.name}
            {station.isPlayer && <span className="badge you">{t('rivals.you')}</span>}
            <span className={`badge ${station.alive ? 'alive' : 'dead'}`}>
              {station.alive ? t('rivals.alive') : t('rivals.dead')}
            </span>
          </div>
          <div className="item-meta">
            {t('header.cash')}: {formatMoney(station.cash)} · {t('building.channels')}:{' '}
            {station.channels} · {t('building.coverage')}: {formatPercent(station.coverage)}
          </div>
        </div>
      ))}

      <h2 className="section-title">{t('rivals.news')}</h2>
      {news.length === 0 && <p className="empty">{t('rivals.none.news')}</p>}
      {news.map((item, index) => {
        // World events carry genre ids in params (genre, genreUp, genreDown);
        // translate them at render time so the engine stays i18n-free and
        // saves stay locale-neutral.
        const params = { ...item.params };
        for (const key of ['genre', 'genreUp', 'genreDown'] as const) {
          if (typeof params[key] === 'string') {
            params[key] = genreLabel(t, params[key] as Genre);
          }
        }
        // Migrated saves may lack the topic field; derive it like decodeSave.
        const topic = item.topic ?? topicForKey(item.key);
        return (
          <div className="news-item" key={`${item.day}-${index}`}>
            <span className={`badge news-topic news-topic-${topic}`}>{t(`topic.${topic}`)}</span>
            <span className="news-day">
              {t('common.day')} {item.day}
            </span>
            {t(`news.${item.key}`, params)}
          </div>
        );
      })}
    </div>
  );
}