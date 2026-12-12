import { useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { CELLS_PER_DAY, DAYPARTS, REQUIRED_CELLS_PER_DAY } from '../../engine/config';
import { cellLabel } from '../../engine/clock';
import { forecast } from '../../engine/audience';
import { activeContractsFor } from '../../engine/ads';
import type { ScheduleBlock } from '../../engine/schedule';
import { blocksInSchedule, liveCellsPerDay, remainingRequiredCells } from '../../engine/schedule';
import { scheduleAdBlockKey, scheduleAdPlan } from '../../engine/scheduleAds';
import { formatViewers } from '../format';
import { genreColor } from '../genreColors';
import { genreLabel, licenceLabel } from '../labels';

export const CELL_W = 26;

const DAYPART_STARTS = new Set<number>(DAYPARTS.map((d) => d.firstCell));
const CELLS = Array.from({ length: CELLS_PER_DAY }, (_, i) => i);

interface Props {
  placing: number | null;
  onPlaced: () => void;
}

export function ScheduleScreen({ placing, onPlaced }: Props) {
  const { store, state, t } = useGame();
  const player = playerStation(state);
  const [sheet, setSheet] = useState<ScheduleBlock | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<number | null>(null);

  // Multi-station mode (MASTER_SPEC §14): after a takeover the schedule screen
  // shows every owned station as a tab; the selection falls back to the main
  // station whenever the picked one went bankrupt or was never owned.
  const ownedStations = state.stations.filter((s) => s.isPlayer && s.alive);
  const station = ownedStations.find((s) => s.id === selectedStationId) ?? player;
  const isMainStation = station.id === player.id;

  const live = liveCellsPerDay(station.schedule);
  const remaining = remainingRequiredCells(station.schedule);
  const blocks = blocksInSchedule(station.schedule);
  const placingProgramme = placing !== null ? state.catalogue[placing] : undefined;
  const adContracts = activeContractsFor(state, station.id);
  const adPlan = scheduleAdPlan(state, station.id);

  const tapCell = (channel: number, cell: number): void => {
    if (placing === null) return;
    const result = store.dispatch({
      type: 'placeProgramme',
      programmeId: placing,
      channel,
      cell,
      ...(isMainStation ? {} : { stationId: station.id }),
    });
    if (result.ok) onPlaced();
  };

  const sheetProgramme = sheet ? state.catalogue[sheet.programmeId] : undefined;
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
              onClick={() => setSelectedStationId(s.id)}
            >
              {s.name}
            </button>
          ))}
        </div>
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
      </div>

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
                <div className="item-title">{contract.advertiser}</div>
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

      {blocks.length === 0 && placing === null && <p className="hint">{t('schedule.hint')}</p>}

      <div className="grid-wrap" data-testid="sched-board">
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
                  {cell % 4 === 0 ? cellLabel(cell) : ''}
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
                      key={cell}
                      type="button"
                      aria-label={`${t('schedule.channel')} ${channel + 1} ${cellLabel(cell)}`}
                      className={`cell${DAYPART_STARTS.has(cell) ? ' daypart-start' : ''}`}
                      onClick={() => tapCell(channel, cell)}
                    />
                  ) : null,
                )}
                {blocks
                  .filter((b) => b.channel === channel)
                  .map((b) => {
                    const programme = state.catalogue[b.programmeId];
                    const own = programme !== undefined && programme.heldBy === station.id;
                    const adCount =
                      adPlan.qualifyingByBlock.get(scheduleAdBlockKey(b.channel, b.startCell))
                        ?.length ?? 0;
                    return (
                      <button
                        key={`${b.channel}-${b.startCell}`}
                        type="button"
                        data-testid="sched-block"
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
                        {programme?.title ?? `#${b.programmeId}`}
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

      {sheet && sheetProgramme && (
        <div className="sheet">
          <h3>{sheetProgramme.title}</h3>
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
              <span>{sheetAdMatches.map((contract) => contract.advertiser).join(', ')}</span>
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
        </div>
      )}

      {placing !== null && placingProgramme === undefined && (
        <p className="hint">{t('schedule.hint')}</p>
      )}
    </div>
  );
}