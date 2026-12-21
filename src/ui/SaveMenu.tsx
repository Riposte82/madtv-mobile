import { useEffect, useRef, useState } from 'react';
import { useGame } from '../app/GameProvider';
import { randomSeedText } from '../app/gameStore';
import { AUTO_SAVE_KEY } from '../persist/saveSlots';
import type { SaveSlotInfo } from '../persist/saveSlots';

export function SaveMenu({ onClose }: { onClose: (changed?: boolean) => void }) {
  const { store, lang, t } = useGame();
  const [slots, setSlots] = useState<SaveSlotInfo[] | null>(null);
  const [classic, setClassic] = useState(false);

  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);
  const notices = document.getElementById('desktop-notices');
  const [noticeUrl, setNoticeUrl] = useState('./NOTICE.txt');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
    if (notices) {
      const url = URL.createObjectURL(new Blob([notices.textContent ?? ''], { type: 'text/plain;charset=utf-8' }));
      setNoticeUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    if ('serviceWorker' in navigator) {
      const check = () => setOffline(!!navigator.serviceWorker.controller);
      check();
      navigator.serviceWorker.addEventListener('controllerchange', check);
      return () => navigator.serviceWorker.removeEventListener('controllerchange', check);
    }
  }, [notices]);

  useEffect(() => {
    void store.listSlots().then(setSlots).catch(() => setError(true));
  }, [store]);

  const update = async (operation: () => Promise<void>): Promise<void> => {
    setBusy(true);
    setError(false);
    try {
      await operation();
      setSlots(await store.listSlots());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const onLoad = async (key: string): Promise<void> => {
    setBusy(true);
    if (await store.loadGame(key)) onClose(true);
    else {
      setError(true);
      setBusy(false);
    }
  };

  const onNewGame = (): void => {
    if (!window.confirm(t('menu.confirmNew'))) return;
    store.newGame(randomSeedText(), classic);
    onClose(true);
  };

  return (
    <dialog className="overlay" ref={dialog} data-testid="save-menu" aria-labelledby="save-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <fieldset disabled={busy} className="overlay-card save-menu-card">
        <h2 id="save-title">{t('menu.title')}</h2>
        {(error || store.storageError) && <p role="alert">{t('menu.error')}</p>}
        {slots === null ? null : slots.length === 0 ? (
          <p className="muted">{t('menu.empty')}</p>
        ) : (
          <ul className="slot-list">
            {slots.map((info) => (
              <li key={info.key} className="slot-row" data-slot-key={info.key}>
                <div className="slot-meta">
                  <span className="slot-label">
                    {info.key === AUTO_SAVE_KEY
                      ? t('menu.autosave') + ' · ' + t('menu.slotDay', { day: info.day })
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
                  {info.key !== AUTO_SAVE_KEY && <button type="button" onClick={() => {
                    if (window.confirm(t('menu.confirmDelete'))) void update(() => store.deleteSlot(info.key));
                  }}>
                    {t('menu.delete')}
                  </button>}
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
        {!notices && <p>{t('install.hint')} <strong role="status">{t(offline ? 'offline.ready' : 'offline.pending')}</strong></p>}
        {import.meta.env.PROD && <a className="notice-link" target="_blank" rel="noopener" href={noticeUrl}>GPL · MIT · OFL</a>}
        <div className="save-menu-actions">
          <button type="button" className="btn primary" data-testid="save-slot" onClick={() => void update(() => store.saveGame(`save-${Date.now()}`))}>
            {t('menu.save')}
          </button>
          <button type="button" data-testid="new-game" onClick={onNewGame}>
            {t('menu.new')}
          </button>
          <button type="button" onClick={() => onClose()}>
            {t('common.close')}
          </button>
        </div>
        <section className="game-about" data-testid="game-about" aria-label={t('app.name')}>
          <strong>{t('app.name')}</strong>
          <p>{t('app.homage')}</p>
          <p className="muted">{t('app.independent')}</p>
        </section>
      </fieldset>
    </dialog>
  );
}