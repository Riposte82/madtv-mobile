import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { CELLS_PER_DAY, DAYPARTS, REQUIRED_CELLS_PER_DAY } from '../../engine/config';
import { cellLabel } from '../../engine/clock';
import { forecast } from '../../engine/audience';
import { activeContractsFor } from '../../engine/ads';
import type { ScheduleBlock } from '../../engine/schedule';
import { blocksInSchedule, canPlaceAt, cellsForDuration, liveCellsPerDay, remainingRequiredCells } from '../../engine/schedule';
import { scheduleAdBlockKey, scheduleAdPlan } from '../../engine/scheduleAds';
import { useDisplay } from '../format';
import { genreColor } from '../genreColors';
import { genreLabel, licenceLabel } from '../labels';

import type { Station } from '../../engine/types';
import type { ScreenId } from '../App';
import { dailyCostsFor } from '../../engine/finance';
import { perBroadcastFee } from '../../engine/licensing';
import { DeskScene } from '../tower/StudioArt';

export const CELL_W = 48;

const DAYPART_STARTS = new Set<number>(DAYPARTS.map((d) => d.firstCell));
const CELLS = Array.from({ length: CELLS_PER_DAY }, (_, i) => i);

interface Props {
  station: Station;
  onStation: (id: number) => void;
  onPick: (channel: number, cell: number) => void;
  navigate: (id: ScreenId) => void;
  placing: number | null;
  focusCell?: number | null;
  onPlaced: (cell: number) => void;
}

export function ScheduleScreen({ station, onStation, placing, onPlaced, onPick, navigate, focusCell }: Props) {
  const { store, state, t } = useGame();
  const { formatMoney, formatViewers, label, title } = useDisplay();
  const player = playerStation(state);
  const [sheet, setSheet] = useState<ScheduleBlock | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDialogElement>(null);
  const ownedStations = state.stations.filter((s) => s.isPlayer && s.alive);
  const isMainStation = station.id === player.id;

  const live = liveCellsPerDay(station.schedule);
  const remaining = remainingRequiredCells(station.schedule);
  const blocks = blocksInSchedule(station.schedule, state.catalogue);
  const placingProgramme = placing !== null ? state.catalogue[placing] : undefined;
  const adContracts = activeContractsFor(state, station.id);
  const adPlan = scheduleAdPlan(state, station.id);

  const tapCell = (channel: number, cell: number): void => {
    if (placing === null) return onPick(channel, cell);
    const result = store.dispatch({
      type: 'placeProgramme',
      programmeId: placing,
      channel,
      cell,
      ...(isMainStation ? {} : { stationId: station.id }),
    });
    if (result.ok) onPlaced(cell);
  };

  const current = sheet && blocks.find((b) => b.channel === sheet.channel &&
    b.startCell === sheet.startCell && b.programmeId === sheet.programmeId);
  const sheetProgramme = current ? state.catalogue[current.programmeId] : undefined;
  const report = state.reports.at(-1);
  const daily = dailyCostsFor(state, station, live).total +
    blocks.reduce((sum, b) => sum + perBroadcastFee(state.catalogue[b.programmeId]!), 0);
  const jump = (cell: number) => board.current?.scrollTo(cell * CELL_W, 0);
  useEffect(() => {
    if (!sheetProgramme) return;
    store.setMenuOpen(true);
    details.current?.showModal();
    return () => store.setMenuOpen(false);
  }, [sheetProgramme, store]);
  useEffect(() => {
    if (placing !== null) jump(32);
    else jump(focusCell ?? blocks[0]?.startCell ?? 0);
  }, [station.id, placing, focusCell]);

  const sheetAdMatches = sheet
    ? adPlan.qualifyingByBlock.get(scheduleAdBlockKey(sheet.channel, sheet.startCell)) ?? []
    : [];

  return (
    <div>
      {ownedStations.length > 1 && (
        <div className="filter-row" role="group" aria-label={t('schedule.station')}>
          {ownedStations.map((s) => (
            <button
              key={s.id}
              type="button"
              data-testid={`sched-station-tab-${s.id}`}
              className={`filter-chip${s.id === station.id ? ' active' : ''}`}
              aria-pressed={s.id === station.id}
              onClick={() => { setSheet(null); onStation(s.id); }}
            >
              {label(s.name)}
            </button>
          ))}
        </div>
      )}

      {placing === null && (
        <section className="transmission">
          <DeskScene station={station} />
          <div className="broadcast-copy">
            <h2>{label(station.name)} · {t('common.day')} {state.day}</h2>
            <p>{t(!blocks.length ? 'guide.start' : !adContracts.length ? 'guide.sign' : 'guide.settle')}</p>
            {report && <p data-testid="last-result" role="status">
              {t('common.day')} {report.day} · {t('finance.revenue')} <b>{formatMoney(report.adRevenue)}</b>
              {' · '}{t('finance.profit')} <b className={report.profit < 0 ? 'negative' : 'positive'}>{formatMoney(report.profit)}</b>
            </p>}
          </div>
        </section>
      )}
      <div className="card meter">
        <div className="row">
          <span>
            {t('schedule.airtime')}: {live}/{CELLS_PER_DAY}
          </span>
          <span className={remaining === 0 ? 'positive' : 'warn'}>
            {remaining === 0
              ? t('schedule.done')
              : `${t('schedule.required')}: −${remaining}`}
          </span>
        </div>
        <div className="bar">
          <span
            style={{ width: `${Math.min(100, (live / REQUIRED_CELLS_PER_DAY) * 100)}%` }}
          />
        </div>
        <div className="item-meta">{t('schedule.running')} · {formatMoney(daily)}</div>
      </div>
      {placing === null && <div className="plan-actions">
        <button type="button" className="btn primary" onClick={() => navigate('market')}>{t('schedule.choose')}</button>
        {remaining > 0 && <button type="button" className="btn" onClick={() => {
          store.dispatch({ type: 'fillSchedule', stationId: station.id });
          jump(28);
        }}>{t('schedule.fill')}</button>}
        {isMainStation && <button type="button" className="btn" onClick={() => navigate('ads')}>{t('schedule.briefs')}</button>}
        <button type="button" className="btn" data-testid="finish-day" onClick={() => store.finishDay()}>{t('speed.next')}</button>
      </div>}

      {blocks.length === 0 && placing === null && <p className="hint">{t('schedule.hint')}</p>}

      <div className="plan-actions times">
        {[0, 14, 24, 32, 40].map((cell) => <button key={cell} type="button"
          className="btn small" onClick={() => jump(cell)}>{cellLabel(cell)}</button>)}
      </div>
      <div className="grid-wrap" ref={board} data-testid="sched-board">
        <div className={`grid-track${placing !== null ? ' placing' : ''}`}>
          <div className="grid-row daypart-row" aria-hidden="true">
            <div className="row-label" />
            <div className="cells">
              <span className="daypart-gap" style={{ width: DAYPARTS[0]!.firstCell * CELL_W }} />
              {DAYPARTS.map((part) => (
                <span
                  key={part.id}
                  className="daypart"
                  style={{ width: part.cellCount * CELL_W }}
                >
                  {t(`daypart.${part.id}`)}
                </span>
              ))}
            </div>
          </div>
          <div className="grid-row time-row">
            <div className="row-label" />
            <div className="cells">
              {CELLS.map((cell) => (
                <div
                  key={cell}
                  className={`cell${DAYPART_STARTS.has(cell) ? ' daypart-start' : ''}`}
                >
                  {cellLabel(cell)}
                </div>
              ))}
            </div>
          </div>

          {station.schedule.map((row, channel) => (
            <div className="grid-row" key={channel}>
              <div className="row-label">
                {t('schedule.channel')}
                <br />
                {channel + 1}
              </div>
              <div className="cells">
                {row.map((slot, cell) =>
                  slot === -1 ? (
                    <button
                      data-cell={cell}
                      data-channel={channel}
                      disabled={!!placingProgramme && !canPlaceAt(station.schedule, channel, cell, cellsForDuration(placingProgramme.durationMin)).ok}
                      key={cell}
                      type="button"
                      aria-label={`${t('schedule.channel')} ${channel + 1} ${cellLabel(cell)}`}
                      className={`cell${DAYPART_STARTS.has(cell) ? ' daypart-start' : ''}`}
                      onClick={() => tapCell(channel, cell)}
                    />
                  ) : <span className="cell" aria-hidden="true" key={cell} />,
                )}
                {blocks
                  .filter((b) => b.channel === channel)
                  .map((b) => {
                    const programme = state.catalogue[b.programmeId];
                    const displayTitle = programme ? title(programme.title) : `#${b.programmeId}`;
                    const own = programme !== undefined && programme.heldBy === station.id;
                    const adCount =
                      adPlan.qualifyingByBlock.get(scheduleAdBlockKey(b.channel, b.startCell))
                        ?.length ?? 0;
                    return (
                      <button
                        key={`${b.channel}-${b.startCell}`}
                        type="button"
                        data-testid="sched-block"
                        data-cell={b.startCell}
                        aria-label={`${displayTitle} · ${t('schedule.channel')} ${channel+1} · ${cellLabel(b.startCell)}`}
                        data-owned={own}
                        data-ads={adCount}
                        className={`block${own ? ' own' : ''}`}
                        style={{
                          left: b.startCell * CELL_W,
                          width: b.cellCount * CELL_W - 2,
                          background: programme ? genreColor(programme.genre) : '#64748b',
                        }}
                        onClick={() => setSheet(b)}
                      >
                        {displayTitle}
                        {adCount > 0 && (
                          <span className="ad-dot" aria-hidden="true">
                            {adCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                <span className="now-line" style={{ left: state.cell * CELL_W }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {blocks.length > 0 && <p className="hint">{t('schedule.recurs')}</p>}
      {adContracts.length > 0 && (
        <div className="card ad-plan" data-testid="sched-ad-plan">
          <div className="item-title">{t('schedule.ads.title')}</div>
          {adContracts.map((contract) => {
            const covered = adPlan.blocksPerContract.get(contract.id) ?? 0;
            const progress =
              contract.requiredBroadcasts > 0
                ? Math.min(100, (contract.broadcastsDone / contract.requiredBroadcasts) * 100)
                : 0;
            return (
              <div className="item-row" key={contract.id} data-testid="sched-ad-row">
                <div className="item-title">{label(contract.advertiser)}</div>
                <div className="item-meta">
                  {t('ads.progress', {
                    done: contract.broadcastsDone,
                    need: contract.requiredBroadcasts,
                  })}{' '}
                  · {t('schedule.ads.covered', { n: covered })}
                </div>
                <div className="item-meta">
                  {t('ads.deadline')}: {t('common.day')} {contract.deadlineDay}
                </div>
                <div className="bar">
                  <span style={{ width: `${progress}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {sheet && sheetProgramme && (
        <dialog ref={details} className="sheet" aria-label={title(sheetProgramme.title)} onCancel={() => setSheet(null)}>
          <h3>{title(sheetProgramme.title)}</h3>
          <p>{t('schedule.channel')} {sheet.channel + 1} · {cellLabel(sheet.startCell)} – {cellLabel(sheet.startCell + sheet.cellCount)}
            {perBroadcastFee(sheetProgramme) > 0 && <> · {formatMoney(perBroadcastFee(sheetProgramme))}</>}
          </p>
          <div className="item-meta">
            {genreLabel(t, sheetProgramme.genre)} · {licenceLabel(t, sheetProgramme.licenceType)} ·{' '}
            {t('schedule.minutes', { n: sheetProgramme.durationMin })}
          </div>
          <div className="kv">
            <span className="muted">{t('schedule.expected')}</span>
            <span>
              {formatViewers(
                forecast(state, station.id, sheet.programmeId, sheet.channel, sheet.startCell)
                  .totalViewers,
              )}
            </span>
          </div>
          <div className="kv">
            <span className="muted">{t('schedule.quality')}</span>
            <span>{sheetProgramme.quality}</span>
          </div>
          <div className="kv">
            <span className="muted">{t('schedule.popularity')}</span>
            <span>{sheetProgramme.popularity}</span>
          </div>
          {sheetAdMatches.length > 0 && (
            <div className="kv">
              <span className="muted">{t('schedule.ads.qualifies')}</span>
              <span>{sheetAdMatches.map((contract) => label(contract.advertiser)).join(', ')}</span>
            </div>
          )}
          <div className="sheet-actions">
            <button
              type="button"
              className="btn"
              onClick={() => {
                store.dispatch({
                  type: 'clearSlot',
                  channel: sheet.channel,
                  cell: sheet.startCell,
                  ...(isMainStation ? {} : { stationId: station.id }),
                });
                setSheet(null);
              }}
            >
              {t('schedule.remove')}
            </button>
            <button type="button" className="btn" onClick={() => setSheet(null)}>
              {t('common.close')}
            </button>
          </div>
        </dialog>
      )}

      {placing !== null && placingProgramme === undefined && (
        <p className="hint">{t('schedule.hint')}</p>
      )}
    </div>
  );
}
