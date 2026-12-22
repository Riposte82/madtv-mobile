import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { useSyncExternalStore } from 'react';
import type { GameState } from '../engine/types';
import { GameStore, randomSeedText } from './gameStore';
import { SaveSlots } from '../persist/saveSlots';
import { createIdbStore } from '../persist/storage';
import { translate } from '../ui/i18n';
import type { Lang, TranslateParams } from '../ui/i18n';

interface GameContextValue {
  store: GameStore;
  state: GameState;
  version: number;
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, params?: TranslateParams) => string;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const storeRef = useRef<GameStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = new GameStore(randomSeedText(), new SaveSlots(createIdbStore()));
  }
  const store = storeRef.current;

  const [ready, setReady] = useState(false);
  const [lang, setLang] = useState<Lang>(() => {
    try { return localStorage.getItem('senderhaus.lang') === 'de' ? 'de' : 'en'; }
    catch { return 'en'; }
  });
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem('senderhaus.lang', lang); } catch { /* Optional preference */ }
  }, [lang]);
  useEffect(() => {
    void store.restore().then(() => setReady(true));
  }, [store]);

  const t = useCallback(
    (key: string, params?: TranslateParams): string => translate(lang, key, params),
    [lang],
  );

  useEffect(() => {
    if (!ready) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      store.tick(now - last);
      last = now;
    }, 100);
    const onVisibility = () => {
      last = performance.now();
      store.setPausedByVisibility(document.hidden);
    };
    const hide = () => store.setPausedByVisibility(true);
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', onVisibility);
    };
  }, [store, ready]);

  const version = useSyncExternalStore(store.subscribe, store.getVersion);
  const state = store.state;

  const value = useMemo<GameContextValue>(
    () => ({ store, state, version, lang, setLang, t }),
    [store, state, version, lang, t],
  );

  return <GameContext.Provider value={value}>{ready ? children : <p role="status">Broadcast Madness …</p>}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
