import { useEffect, useState } from 'react';
import { useGame } from '../app/GameProvider';
import { randomSeedText } from '../app/gameStore';
import { AUTO_SAVE_KEY } from '../persist/saveSlots';
import type { SaveSlotInfo } from '../persist/saveSlots';

export function SaveMenu({ onClose }: { onClose: () => void }) {
  const { store, lang, t } = useGame();
  const [slots, setSlots] = useState<SaveSlotInfo[] | null>(null);
  const [classic, setClassic] = useState(false);

  useEffect(() => {
    let active = true;
    void store.listSlots().then((list) => {
      if (active) setSlots(list);
    });
    return () => {
      active = false;
    };
  }, [store]);

  const refresh = (): void => {
    void store.listSlots().then(setSlots);
  };

  const onSave = (): void => {
    void store.saveGame(`save-${Date.now()}`).then(refresh);
  };

  const onLoad = (key: string): void => {
    void store.loadGame(key).then((ok) => {
      if (ok) onClose();
    });
  };

  const onDelete = (key: string): void => {
    void store.deleteSlot(key).then(refresh);
  };

  const onNewGame = (): void => {
    store.newGame(randomSeedText(), classic);
    onClose();
  };

  return (
    <div className="overlay" data-testid="save-menu">
      <div className="overlay-card save-menu-card">
        <h2>{t('menu.title')}</h2>
        {slots === null ? null : slots.length === 0 ? (
          <p className="muted">{t('menu.empty')}</p>
        ) : (
          <ul className="slot-list">
            {slots.map((info) => (
              <li key={info.key} className="slot-row" data-slot-key={info.key}>
                <div className="slot-meta">
                  <span className="slot-label">
                    {info.key === AUTO_SAVE_KEY
                      ? t('menu.autosave')
                      : t('menu.slotDay', { day: info.day })}
                  </span>
                  <span className="muted slot-time">
                    {new Date(info.savedAt).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')}
                  </span>
                </div>
                <div className="slot-actions">
                  <button type="button" onClick={() => onLoad(info.key)}>
                    {t('menu.load')}
                  </button>
                  <button type="button" onClick={() => onDelete(info.key)}>
                    {t('menu.delete')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <label className="classic-toggle">
          <input
            type="checkbox"
            data-testid="classic-toggle"
            checked={classic}
            onChange={(event) => setClassic(event.target.checked)}
          />
          <span>{t('menu.classic')}</span>
        </label>
        <p className="muted">{t('menu.hint')}</p>
        <div className="save-menu-actions">
          <button type="button" className="btn primary" data-testid="save-slot" onClick={onSave}>
            {t('menu.save')}
          </button>
          <button type="button" data-testid="new-game" onClick={onNewGame}>
            {t('menu.new')}
          </button>
          <button type="button" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}