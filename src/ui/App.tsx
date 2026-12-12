import { useEffect, useState } from 'react';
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

type ScreenId = 'schedule' | 'market' | 'ads' | 'finance' | 'building' | 'rivals' | 'stats';

const SCREENS: { id: ScreenId; navKey: string }[] = [
  { id: 'schedule', navKey: 'nav.schedule' },
  { id: 'market', navKey: 'nav.market' },
  { id: 'ads', navKey: 'nav.ads' },
  { id: 'finance', navKey: 'nav.finance' },
  { id: 'building', navKey: 'nav.building' },
  { id: 'rivals', navKey: 'nav.rivals' },
  { id: 'stats', navKey: 'nav.stats' },
];

const SPEEDS: Speed[] = [0, 1, 2, 4];

export default function App() {
  const { store, state, lang, setLang, t } = useGame();
  const player = playerStation(state);

  const [screen, setScreen] = useState<ScreenId>('schedule');
  const [menuOpen, setMenuOpen] = useState(false);
  const [placing, setPlacing] = useState<number | null>(null);
  const [toast, setToast] = useState<{ id: number; reason: CommandError } | null>(null);

  const notice = store.notice;
  useEffect(() => {
    if (!notice) return;
    setToast(notice);
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const placingProgramme = placing !== null ? state.catalogue[placing] : undefined;

  const startPlacing = (programmeId: number): void => {
    setPlacing(programmeId);
    setScreen('schedule');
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
          <div className="header-clock">{cellLabel(state.cell)}</div>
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
              onClick={() => setMenuOpen(true)}
            >
              {t('menu.open')}
            </button>
            <button
              type="button"
              className="lang-btn"
              onClick={() => setLang(lang === 'de' ? 'en' : 'de')}
            >
              {t('lang.switch')}
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        {screen === 'schedule' && (
          <ScheduleScreen placing={placing} onPlaced={() => setPlacing(null)} />
        )}
        {screen === 'market' && <MarketScreen onPlan={startPlacing} />}
        {screen === 'ads' && <AdsScreen />}
        {screen === 'finance' && <FinanceScreen />}
        {screen === 'building' && <BuildingScreen />}
        {screen === 'rivals' && <RivalsScreen />}
        {screen === 'stats' && <StatsScreen />}
      </main>

      {placing !== null && placingProgramme && (
        <div className="placing-banner">
          <span>{t('schedule.placing', { title: placingProgramme.title })}</span>
          <button type="button" onClick={() => setPlacing(null)}>
            {t('schedule.cancel')}
          </button>
        </div>
      )}

      <nav className="app-nav">
        {SCREENS.map(({ id, navKey }) => (
          <button
            key={id}
            type="button"
            className={`nav-btn${screen === id ? ' active' : ''}`}
            onClick={() => setScreen(id)}
          >
            {t(navKey)}
          </button>
        ))}
      </nav>

      {toast && (
        <div key={toast.id} className="toast">
          {t(`error.${toast.reason}`)}
        </div>
      )}

      {menuOpen && (
        <SaveMenu
          onClose={() => {
            setMenuOpen(false);
            setPlacing(null);
          }}
        />
      )}

      {gameOver && (
        <div className="overlay">
          <div className="overlay-card">
            <h2>{t('gameover.title')}</h2>
            <p>{t('gameover.text')}</p>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                store.newGame(randomSeedText(), state.classic);
                setPlacing(null);
                setScreen('schedule');
              }}
            >
              {t('gameover.restart')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}