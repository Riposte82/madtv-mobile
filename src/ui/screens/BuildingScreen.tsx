import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import {
  BUILDING_UPGRADE_BASE_COST,
  COVERAGE_PER_TOWER_LEVEL,
  GENRES,
  MARKETING_PUSH_COST,
  MARKETING_PUSH_POPULARITY_DELTA,
  MAX_TOWER_LEVEL,
  PRODUCTION_TIERS,
  PRODUCTION_TIER_IDS,
  SATELLITE_COST,
  SATELLITE_COVERAGE,
  SATELLITE_DAILY_COST,
  SEQUEL_COST,
  TRANSMITTER_COST_PER_LEVEL,
} from '../../engine/config';
import { PRODUCTION_HIT_QUALITY } from '../../engine/events';
import { transmissionUpgradeCostFor } from '../../engine/finance';
import type { Genre } from '../../engine/types';
import { genreLabel } from '../labels';
import { useDisplay } from '../format';
import { TowerView } from '../tower/TowerView';
import { Harbour } from '../tower/Harbour';
import { TowerHUD } from '../tower/TowerHUD';
import { StationJingle } from '../StationJingle';
import { RoomView } from '../tower/RoomView';
import { roomArtForFloor } from '../tower/roomArt';
import type { JourneyPhase } from '../tower/towerModel';
import {
  buildTowerModel,
  defaultFloorId,
  floorById,
  floorLabel,
} from '../tower/towerModel';

import type { ScreenId } from '../App';

export function BuildingScreen({ navigate, screen }: { screen: ScreenId; navigate: (id: ScreenId) => void }) {
  const { store, state, t } = useGame();
  const { formatMoney, formatPercent, title } = useDisplay();
  const player = playerStation(state);
  const [genre, setGenre] = useState<Genre>('serie');
  const model = buildTowerModel(player);
  const [selectedId, setSelectedId] = useState(defaultFloorId(model));
  const selected = floorById(model, selectedId) ?? model.floors[0]!;
  const [insideId, setInsideId] = useState<string | null>(null);
  const [traveling, setTraveling] = useState(false);
  // The tower keeps its journey timers alive while a room is open, so arrival
  // handling must read the freshest model without re-subscribing on every
  // state change.
  const modelRef = useRef(model);
  modelRef.current = model;
  const insideFloor = insideId !== null ? floorById(model, insideId) : null;
  const insideArt = insideFloor !== null ? roomArtForFloor(insideFloor) : null;

  const corridor = useRef<HTMLElement>(null);
  const [expanding, setExpanding] = useState(false);
  const expansion = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (expanding) expansion.current?.showModal();
  }, [expanding]);
  const handleArrive = useCallback((floorId: string): void => {
    const floor = floorById(modelRef.current, floorId);
    if (floor && roomArtForFloor(floor) !== null) setInsideId(floorId);
    if (floor && !floor.owned) setExpanding(true);
    setTraveling(false);
  }, []);
  const handlePhaseChange = useCallback((phase: 'idle' | JourneyPhase): void => {
    setTraveling(phase !== 'idle');
  }, []);
  const showCorridor = (): void => {
    setInsideId(null);
    setExpanding(false);
    requestAnimationFrame(() => {
      const door = corridor.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      door?.focus({ preventScroll: true });
    });
  };

  const buyChannel = (): void => {
    const result = store.dispatch({ type: 'buyChannel' });
    if (result.ok && !selected.owned) showCorridor();
  };

  const panel = screen === 'transmission' || screen === 'production';
  const canAfford = player.cash >= BUILDING_UPGRADE_BASE_COST;
  const towerAtMax = player.towerLevel >= MAX_TOWER_LEVEL;
  const upgradeCost = transmissionUpgradeCostFor(player);
  const canAffordUpgrade = player.cash >= upgradeCost;
  const canAffordSatellite = player.cash >= SATELLITE_COST;

  return (
    <div data-testid="building-screen" data-panel={panel}>
      {!panel && !insideFloor && <Harbour night={state.cell < 14 || state.cell >= 40}/>}
      <section ref={corridor} className="tower-panel" hidden={insideFloor !== null || panel}>
        <TowerView
          selectedId={selectedId}
          onSelect={id => {
            setSelectedId(id);
            if (id === 'mast') navigate('transmission');
          }}
          onArrive={handleArrive}
          onPhaseChange={handlePhaseChange}
        />
      </section>

      {insideFloor !== null && insideArt !== null && (
        <RoomView hidden={panel} navigate={navigate} floor={insideFloor} onExit={showCorridor} />
      )}

      {!panel && <TowerHUD traveling={traveling} selected={selected} inside={!!insideFloor} />}

      {expanding && <dialog className="sheet expansion-sheet" ref={expansion}
        aria-labelledby="expansion-title" onCancel={showCorridor}>
        <h2 id="expansion-title">{floorLabel(t, selected)}</h2>
        <p>{t('tower.lockedHint')}</p>
        <button type="button" className="btn primary" disabled={!canAfford} onClick={buyChannel}>
          {t('building.buyChannel')} · {formatMoney(BUILDING_UPGRADE_BASE_COST)}
        </button>
        <button type="button" className="btn" onClick={showCorridor}>{t('common.back')}</button>
      </dialog>}

      {panel && <section className="department-tool">
        <h2 className="section-title">{floorLabel(t, selected)}</h2>
        {screen === 'transmission' && (
          <div className="card">
            <div className="kv">
              <span className="muted">{t('building.towerLevel')}</span>
              <span>{t('building.owned', { n: player.towerLevel, max: MAX_TOWER_LEVEL })}</span>
            </div>
            <div className="kv">
              <span className="muted">{t('building.coverage')}</span>
              <span>{formatPercent(player.coverage)}</span>
            </div>
            <div style={{ marginTop: 12 }}>
              {towerAtMax ? (
                <p className="empty" style={{ margin: 0 }}>
                  {t('building.towerMaxReached')}
                </p>
              ) : (
                <button
                  type="button"
                  className="btn primary"
                  disabled={!canAffordUpgrade}
                  onClick={() => store.dispatch({ type: 'upgradeTransmission' })}
                >
                  {t('building.upgradeTransmission')} · {formatMoney(upgradeCost)}
                </button>
              )}
              {!towerAtMax && (
                <p className="muted" style={{ margin: '8px 0 0' }}>
                  {t('building.upgradeEffect', {
                    reach: formatPercent(COVERAGE_PER_TOWER_LEVEL),
                    cost: formatMoney(TRANSMITTER_COST_PER_LEVEL),
                  })}
                </p>
              )}
            </div>
            <div className="kv" style={{ marginTop: 12 }}>
              <span className="muted">{t('building.satellite')}</span>
              <span>
                {player.satellite ? t('building.satelliteActive') : t('building.satelliteMissing')}
              </span>
            </div>
            {player.satellite ? (
              <p className="muted" style={{ margin: '8px 0 0' }}>
                {t('building.satelliteRunning', { cost: formatMoney(SATELLITE_DAILY_COST) })}
              </p>
            ) : (
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn primary"
                  disabled={!canAffordSatellite}
                  onClick={() => store.dispatch({ type: 'buySatellite' })}
                >
                  {t('building.buySatellite')} · {formatMoney(SATELLITE_COST)}
                </button>
                <p className="muted" style={{ margin: '8px 0 0' }}>
                  {t('building.satelliteEffect', {
                    reach: formatPercent(SATELLITE_COVERAGE),
                    cost: formatMoney(SATELLITE_DAILY_COST),
                  })}
                </p>
              </div>
            )}
          </div>
        )}

        {screen === 'production' && (
          <>
            <StationJingle />
            <div className="card">
              {(() => {
                const active = state.productions.find((entry) => entry.stationId === player.id);
                if (active) {
                  return (
                    <p className="empty" style={{ margin: 0 }}>
                      {t('building.productionActive', { genre: genreLabel(t, active.genre), days: active.endsDay - state.day })}
                    </p>
                  );
                }
                return (
                  <>
                    <div className="kv" style={{ marginBottom: 8 }}>
                      <span className="muted">{t('building.productionGenre')}</span>
                      <select
                        value={genre}
                        onChange={(event) => setGenre(event.target.value as Genre)}
                        aria-label={t('building.productionGenre')}
                      >
                        {GENRES.map((entry) => (
                          <option key={entry} value={entry}>
                            {genreLabel(t, entry)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {PRODUCTION_TIER_IDS.map((tier) => {
                        const config = PRODUCTION_TIERS[tier];
                        return (
                          <button
                            key={tier}
                            type="button"
                            className="btn primary"
                            disabled={player.cash < config.cost}
                            onClick={() => store.dispatch({ type: 'startProduction', tier, genre })}
                          >
                            {t(`building.tier.${tier}`)} · {formatMoney(config.cost)} ·{' '}
                            {t('building.productionDays', { n: config.days })}
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>

            <h2 className="section-title">{t('building.ownedProductions')}</h2>
            <div className="card">
              {(() => {
                const owned = state.catalogue.filter(
                  (programme) => programme.heldBy === player.id && programme.inHouse === true,
                );
                if (owned.length === 0) {
                  return (
                    <p className="empty" style={{ margin: 0 }}>
                      {t('building.none')}
                    </p>
                  );
                }
                return (
                  <>
                    {owned.map((programme) => {
                      const isHit = programme.quality >= PRODUCTION_HIT_QUALITY;
                      return (
                        <div key={programme.id} style={{ marginBottom: 12 }}>
                          <div className="kv">
                            <span>{title(programme.title)}</span>
                            <span className="muted">
                              {genreLabel(t, programme.genre)} · {t('building.quality')} {programme.quality} ·{' '}
                              {t('building.popularity')} {programme.popularity}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                            <button
                              type="button"
                              className="btn"
                              disabled={player.cash < MARKETING_PUSH_COST}
                              title={t('building.marketingHint', { delta: MARKETING_PUSH_POPULARITY_DELTA })}
                              onClick={() => store.dispatch({ type: 'marketingPush', programmeId: programme.id })}
                            >
                              {t('building.marketing', { cost: formatMoney(MARKETING_PUSH_COST) })}
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={!isHit || player.cash < SEQUEL_COST}
                              title={t('building.sequelHint', { quality: PRODUCTION_HIT_QUALITY })}
                              onClick={() => store.dispatch({ type: 'startSequel', programmeId: programme.id })}
                            >
                              {t('building.sequel', { cost: formatMoney(SEQUEL_COST) })}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </div>
          </>
        )}
      </section>}
    </div>
  );
}
