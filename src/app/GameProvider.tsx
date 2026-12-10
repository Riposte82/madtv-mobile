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
import type { Lang, Translate, TranslateParams } from '../ui/i18n';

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

  const [lang, setLang] = useState<Lang>('de');

  const t = useCallback(
    (key: string, params?: TranslateParams): string => translate(lang, key, params),
    [lang],
  );

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number): void => {
      store.tick(now - last);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onVisibility = (): void => {
      store.setPausedByVisibility(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [store]);

  const version = useSyncExternalStore(store.subscribe, store.getVersion);
  const state = store.state;

  const value = useMemo<GameContextValue>(
    () => ({ store, state, version, lang, setLang, t }),
    [store, state, version, lang, t],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}