import { useEffect, useRef, useState } from 'react';
import { useGame } from '../app/GameProvider';
import { playerStation, randomSeedText } from '../app/gameStore';
import type { Speed } from '../app/gameStore';
import { gameClockLabel } from '../engine/clock';
import { eraForState } from '../engine/history';
import type { CommandError } from '../engine/types';
import { formatDate, formatDateShort } from './i18n';
import { useDisplay } from './format';
import { ScheduleScreen } from './screens/ScheduleScreen';
import { MarketScreen } from './screens/MarketScreen';
import { AdsScreen } from './screens/AdsScreen';
import { FinanceScreen } from './screens/FinanceScreen';
import { BuildingScreen } from './screens/BuildingScreen';
import { RivalsScreen } from './screens/RivalsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SaveMenu } from './SaveMenu';

export type ScreenId = 'schedule' | 'market' | 'ads' | 'finance' | 'building' | 'rivals' | 'stats' | 'production' | 'transmission';

const SPEEDS: Speed[] = [0, 1, 2, 4, 8];

export default function App() {
  const { store, state, lang, setLang, t } = useGame();
  const { formatMoney, title } = useDisplay();
  const player = playerStation(state);

  const [screen, setScreen] = useState<ScreenId>('building');
  const [menuOpen, setMenuOpen] = useState(false);
  const [placing, setPlacing] = useState<number | null>(null);
  const [stationId, setStationId] = useState(player.id);
  const station = state.stations.find((s) => s.id === stationId && s.isPlayer && s.alive) ?? player;
  const [focusCell, setFocusCell] = useState<number | null>(null);
  const [target, setTarget] = useState<{ channel: number; cell: number } | null>(null);
  const main = useRef<HTMLElement>(null);
  const [toast, setToast] = useState<{ id: number; reason: CommandError } | null>(null);

  const notice = store.notice;
  useEffect(() => {
    if (!notice) { setToast(null); return; }
    setToast(notice);
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const placingProgramme = placing !== null ? state.catalogue[placing] : undefined;

  // Keep the tower mounted while a workflow is open, including a trip
  // from the schedule to the catalogue and back for a placement.
  const source = useRef<HTMLElement | null>(null);
  const navigate = (id: ScreenId): void => {
    if (screen === 'building') source.current = document.activeElement as HTMLElement;
    setPlacing(null);
    setTarget(null);
    setFocusCell(null);
    setScreen(id);
    main.current?.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
    if (id === 'building') requestAnimationFrame(() => {
      if (source.current?.isConnected) source.current.focus({ preventScroll: true });
    });
  };

  const startPlacing = (programmeId: number): void => {
    if (target) {
      const result = store.dispatch({ type: 'placeProgramme', programmeId, ...target, stationId: station.id });
      if (!result.ok) return;
    }
    navigate('schedule');
    if (target) setFocusCell(target.cell);
    else setPlacing(programmeId);
  };

  const openMenu = (): void => {
    store.setMenuOpen(true);
    setMenuOpen(true);
  };

  const gameOver = !player.alive;

  return (
    <div className="app" data-stage={screen === 'building'} onKeyDown={event => {
      if (event.key === 'Escape' && screen !== 'building' && !menuOpen && !gameOver &&
          !event.defaultPrevented && !(event.target as Element).closest('dialog')) navigate('building');
    }}>
      <header className="app-header">
        <div className="header-row">
          <div className="header-title">
            <span className="app-name">{t('app.name')}</span>
            <span className="header-date">{formatDate(state.day, lang)}</span>
            <time className="header-short" aria-label={formatDate(state.day, lang)}>{formatDateShort(state.day, lang)}</time>
            <span className="header-era" data-testid="era-badge">
              {t(state.classic ? 'era.classic' : `era.${eraForState(state).id}`)}
            </span>
          </div>
          <div className="header-clock">{gameClockLabel(state)}</div>
        </div>
        <div className="header-row">
          <div className="header-cash" data-testid="hud-cash">
            <span className="muted">{t('header.cash')}</span> {formatMoney(player.cash)}
          </div>
          <div className="header-controls">
            <div className="speed-group">
              {SPEEDS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  className={`speed-btn${store.speed === speed ? ' active' : ''}`}
                  aria-pressed={store.speed === speed}
                  onClick={() => store.setSpeed(speed)}
                >
                  {speed === 0 ? t('speed.pause') : `${speed}×`}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="lang-btn"
              data-testid="menu-open"
              onClick={openMenu}
            >
              {t('menu.open')}
            </button>
            <button
              type="button"
              className="lang-btn"
              aria-label={lang === 'de' ? 'English' : 'Deutsch'}
              onClick={() => setLang(lang === 'de' ? 'en' : 'de')}
            >
              {t('lang.switch')}
            </button>
          </div>
        </div>
      </header>

      {store.storageError && <div role="alert" className="warning">{t('menu.error')}</div>}
      {screen !== 'building' && <div className="workflow-header">
        <button type="button" className="btn" data-testid="workflow-back" onClick={() => navigate('building')}>
          ← {t('common.back')}
        </button>
        <strong>{t(`nav.${screen}`)}</strong>
      </div>}
      <main className="app-main" tabIndex={-1} ref={main} aria-label={t(`nav.${screen}`)} key={store.session}>
        <div className="building-host" hidden={!['building', 'production', 'transmission'].includes(screen)}>
          <BuildingScreen navigate={navigate} screen={screen} />
        </div>
        {screen === 'schedule' && (
          <ScheduleScreen
            station={station}
            onStation={(id) => { setStationId(id); setPlacing(null); setFocusCell(null); }}
            focusCell={focusCell}
            placing={placing}
            onPlaced={(cell) => { setFocusCell(cell); setPlacing(null); }}
            onPick={(channel, cell) => {
              navigate('market');
              setTarget({ channel, cell });
            }}
            navigate={navigate}
          />
        )}
        {screen === 'market' && <MarketScreen station={station} target={target} onPlan={startPlacing} />}
        {screen === 'ads' && <AdsScreen />}
        {screen === 'finance' && <FinanceScreen />}
        {screen === 'rivals' && <RivalsScreen />}
        {screen === 'stats' && <StatsScreen />}
      </main>

      {placing !== null && placingProgramme && (
        <div className="placing-banner" role="status">
          <span>{t('schedule.placing', { title: title(placingProgramme.title) })}</span>
          <button type="button" onClick={() => setPlacing(null)}>
            {t('schedule.cancel')}
          </button>
        </div>
      )}

      {toast && (
        <div key={toast.id} className="toast" role="alert">
          {t(`error.${toast.reason}`)}
        </div>
      )}

      {menuOpen && (
        <SaveMenu
          onClose={(changed) => {
            store.setMenuOpen(false);
            setMenuOpen(false);
            if (changed) {
              setStationId(player.id);
              navigate('building');
            }
          }}
        />
      )}

      {gameOver && !menuOpen && (
        <dialog className="overlay" aria-labelledby="gameover" onCancel={(event) => event.preventDefault()}
          ref={(dialog) => { if (dialog && !dialog.open) dialog.showModal(); }}>
          <div className="overlay-card">
            <h2 id="gameover">{t('gameover.title')}</h2>
            <p>{t('gameover.text')}</p>
            <button className="btn" type="button" onClick={openMenu}>{t('menu.load')}</button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                store.newGame(randomSeedText(), state.classic);
                setStationId(player.id);
                navigate('building');
              }}
            >
              {t('gameover.restart')}
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
