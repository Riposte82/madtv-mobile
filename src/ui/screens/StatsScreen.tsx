import { useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { valuationFor } from '../../engine/finance';
import { productionRecord, reportSeries, stationSnapshots } from '../../engine/stats';
import type { Translate } from '../i18n';
import { useDisplay } from '../format';

// Retro palette hex values for SVG strokes/fills (CSS variables cannot be
// resolved inside inline SVG attributes without currentColor tricks).
const COLORS = {
  accent: '#ffd35e',
  ok: '#34d399',
  danger: '#e05656',
  warn: '#fb923c',
  line: '#3a2f22',
};

const CHART_W = 320;
const CHART_H = 120;
const CHART_PAD = 8;
// Above this many points, markers would clutter the line; the trend stays on.
const DOT_LIMIT = 45;

interface ChartSeries {
  label: string;
  color: string;
  values: number[];
}

function LineChart({
  t,
  days,
  series,
  formatValue,
  testId,
}: {
  t: Translate;
  days: number[];
  series: ChartSeries[];
  formatValue: (value: number) => string;
  testId: string;
}) {
  const count = days.length;
  if (count === 0) return null;
  const all = series.flatMap((s) => s.values);
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const margin = (max - min) * 0.1;
  min -= margin;
  max += margin;
  const xAt = (index: number): number =>
    count <= 1 ? CHART_W / 2 : CHART_PAD + (index * (CHART_W - 2 * CHART_PAD)) / (count - 1);
  const yAt = (value: number): number =>
    CHART_H - CHART_PAD - ((value - min) * (CHART_H - 2 * CHART_PAD)) / (max - min);
  const showDots = count <= DOT_LIMIT;

  return (
    <div className="chart-card" data-testid={testId}>
      <svg className="chart-svg" viewBox={`0 0 ${CHART_W} ${CHART_H}`} role="img">
        {min < 0 && max > 0 && (
          <line
            x1={0}
            x2={CHART_W}
            y1={yAt(0)}
            y2={yAt(0)}
            stroke={COLORS.line}
            strokeWidth="1"
            strokeDasharray="4 3"
          />
        )}
        {series.map((s) => (
          <g key={s.label}>
            {count > 1 && (
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={s.values.map((v, i) => `${xAt(i)},${yAt(v)}`).join(' ')}
              />
            )}
            {showDots &&
              s.values.map((v, i) => (
                <circle key={i} cx={xAt(i)} cy={yAt(v)} r="2.5" fill={s.color} />
              ))}
          </g>
        ))}
      </svg>
      <div className="chart-days">
        <span>
          {t('common.day')} {days[0]}
        </span>
        <span>
          {t('common.day')} {days[count - 1]}
        </span>
      </div>
      <div className="chart-legend">
        {series.map((s) => (
          <span key={s.label}>
            <span className="legend-dot" style={{ background: s.color }} />
            {s.label}: {formatValue(s.values[s.values.length - 1]!)}
          </span>
        ))}
      </div>
    </div>
  );
}

const RANGES: { days: number | null; key: string }[] = [
  { days: 30, key: 'stats.range.30' },
  { days: 90, key: 'stats.range.90' },
  { days: null, key: 'stats.range.all' },
];

export function StatsScreen() {
  const { state, t } = useGame();
  const { formatMoney, formatNumber, formatPercent, formatViewers, label, title } = useDisplay();
  const player = playerStation(state);
  const [rangeDays, setRangeDays] = useState<number | null>(90);

  const full = reportSeries(state);
  const start = rangeDays === null ? 0 : Math.max(0, full.days.length - rangeDays);
  const slice = (values: number[]): number[] => values.slice(start);
  const days = slice(full.days);

  const record = productionRecord(state);
  const snapshots = stationSnapshots(state);
  const valuation = valuationFor(state, player);

  return (
    <div>
      <h2 className="section-title">{t('stats.title')}</h2>

      <div className="filter-row" role="group" aria-label={t('stats.range')}>
        {RANGES.map(({ days: range, key }) => (
          <button
            key={key}
            type="button"
            className={`filter-chip${rangeDays === range ? ' active' : ''}`}
            aria-pressed={rangeDays === range}
            onClick={() => setRangeDays(range)}
          >
            {t(key)}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="kv">
          <span className="muted">{t('finance.valuation')}</span>
          <span>{formatMoney(valuation)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('building.coverage')}</span>
          <span>{formatPercent(player.coverage)}</span>
        </div>
        <div className="kv">
          <span className="muted">{t('stats.days')}</span>
          <span>{formatNumber(full.days.length)}</span>
        </div>
      </div>

      {full.days.length === 0 ? (
        <p className="empty">{t('stats.noData')}</p>
      ) : (
        <>
          <LineChart
            t={t}
            testId="chart-viewers"
            days={days}
            formatValue={formatViewers}
            series={[{ label: t('stats.viewers'), color: COLORS.accent, values: slice(full.viewers) }]}
          />
          <LineChart
            t={t}
            testId="chart-market-share"
            days={days}
            formatValue={formatPercent}
            series={[
              { label: t('stats.marketShare'), color: COLORS.ok, values: slice(full.marketShare) },
            ]}
          />
          <LineChart
            t={t}
            testId="chart-money"
            days={days}
            formatValue={formatMoney}
            series={[
              { label: t('stats.adRevenue'), color: COLORS.accent, values: slice(full.adRevenue) },
              { label: t('stats.costs'), color: COLORS.danger, values: slice(full.costs) },
              { label: t('stats.profit'), color: COLORS.ok, values: slice(full.profit) },
            ]}
          />
          <LineChart
            t={t}
            testId="chart-cash"
            days={days}
            formatValue={formatMoney}
            series={[{ label: t('stats.cash'), color: COLORS.warn, values: slice(full.cash) }]}
          />
        </>
      )}

      <h2 className="section-title">{t('stats.production')}</h2>
      {record.total === 0 ? (
        <p className="empty">{t('stats.noProductions')}</p>
      ) : (
        <div className="card">
          <div className="kv">
            <span className="muted">{t('stats.totalProductions')}</span>
            <span>{formatNumber(record.total)}</span>
          </div>
          <div className="kv">
            <span className="muted">{t('stats.hits')}</span>
            <span className="positive">{formatNumber(record.hits)}</span>
          </div>
          <div className="kv">
            <span className="muted">{t('stats.flops')}</span>
            <span className="negative">{formatNumber(record.flops)}</span>
          </div>
          <div className="kv">
            <span className="muted">{t('stats.bestTitle')}</span>
            <span>
              {record.best
                ? t('stats.bestValue', { title: title(record.best.title), quality: record.best.quality })
                : t('stats.noBest')}
            </span>
          </div>
        </div>
      )}

      <h2 className="section-title">{t('stats.rivals')}</h2>
      {snapshots.map((station) => (
        <div className="item-row station-card" key={station.id}>
          <div className="item-title">
            {label(station.name)}
            {station.isPlayer && <span className="badge you">{t('rivals.you')}</span>}
            <span className={`badge ${station.alive ? 'alive' : 'dead'}`}>
              {station.alive ? t('rivals.alive') : t('rivals.dead')}
            </span>
          </div>
          <div className="item-meta">
            {t('header.cash')}: {formatMoney(station.cash)} · {t('building.channels')}:{' '}
            {station.channels} · {t('building.coverage')}: {formatPercent(station.coverage)} ·{' '}
            {t('building.reputation')}: {Math.round(station.reputation)}/100
          </div>
        </div>
      ))}
    </div>
  );
}
