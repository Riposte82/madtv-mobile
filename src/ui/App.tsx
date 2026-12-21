import { useEffect, useRef, useState } from 'react';
import { useGame } from '../app/GameProvider';
import { playerStation, randomSeedText } from '../app/gameStore';
import type { Speed } from '../app/gameStore';
import { cellLabel } from '../engine/clock';
import { eraForState } from '../engine/history';
import type { CommandError } from '../engine/types';
import { formatDate } from './i18n';
import { formatMoney } from './format';
import { ScheduleScreen } from './screens/ScheduleScreen';
import { MarketScreen } from './screens/MarketScreen';
import { AdsScreen } from './screens/AdsScreen';
import { FinanceScreen } from './screens/FinanceScreen';
import { BuildingScreen } from './screens/BuildingScreen';
import { RivalsScreen } from './screens/RivalsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SaveMenu } from './SaveMenu';

export type ScreenId = 'schedule' | 'market' | 'ads' | 'finance' | 'building' | 'rivals' | 'stats';

const SCREENS: { id: ScreenId; navKey: string }[] = [
  { id: 'schedule', navKey: 'nav.schedule' },
  { id: 'market', navKey: 'nav.market' },
  { id: 'ads', navKey: 'nav.ads' },
  { id: 'finance', navKey: 'nav.finance' },
  { id: 'building', navKey: 'nav.building' },
  { id: 'rivals', navKey: 'nav.rivals' },
  { id: 'stats', navKey: 'nav.stats' },
];

const SPEEDS: Speed[] = [0, 1, 2, 4, 8];

export default function App() {
  const { store, state, lang, setLang, t } = useGame();
  const player = playerStation(state);

  const [screen, setScreen] = useState<ScreenId>('schedule');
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

  const navigate = (id: ScreenId): void => {
    setPlacing(null);
    setTarget(null);
    setFocusCell(null);
    setScreen(id);
    main.current?.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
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
    <div className="app">
      <header className="app-header">
        <div className="header-row">
          <div className="header-title">
            <span className="app-name">{t('app.name')}</span>
            <span className="header-date">{formatDate(state.day, lang)}</span>
            <span className="header-era" data-testid="era-badge">
              {t(state.classic ? 'era.classic' : `era.${eraForState(state).id}`)}
            </span>
          </div>
          <div className="header-clock">{cellLabel(state.cell, state.minuteInCell)}</div>
        </div>
        <div className="header-row">
          <div className="header-cash">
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
      <main className="app-main" tabIndex={-1} ref={main} aria-label={t(`nav.${screen}`)} key={store.session}>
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
        {screen === 'building' && <BuildingScreen navigate={navigate} />}
        {screen === 'rivals' && <RivalsScreen />}
        {screen === 'stats' && <StatsScreen />}
      </main>

      {placing !== null && placingProgramme && (
        <div className="placing-banner" role="status">
          <span>{t('schedule.placing', { title: placingProgramme.title })}</span>
          <button type="button" onClick={() => setPlacing(null)}>
            {t('schedule.cancel')}
          </button>
        </div>
      )}

      <nav className="app-nav" aria-label={t('nav.title')}>
        {SCREENS.map(({ id, navKey }) => (
          <button
            key={id}
            type="button"
            className={`nav-btn${screen === id ? ' active' : ''}`}
            aria-current={screen === id ? 'page' : undefined}
            onClick={() => navigate(id)}
          >
            {t(navKey)}
          </button>
        ))}
      </nav>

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
              navigate('schedule');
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
                navigate('schedule');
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