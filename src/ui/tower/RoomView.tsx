// Illustrated room interior for a floor, opened only after the character has
// crossed the door on the tower view. Uses the supplied generated artwork as
// background with hotspot overlays for small interactive gimmicks. Overlay
// coordinates are provisional (see roomArt.ts header).
import { useState } from 'react';
import { useGame } from '../../app/GameProvider';
import type { TowerFloor } from './towerModel';
import { ROOM_GIMMICKS, roomArtForFloor, roomArtLabel, roomArtPath } from './roomArt';

interface RoomViewProps {
  floor: TowerFloor;
  onExit: () => void;
}

export function RoomView({ floor, onExit }: RoomViewProps) {
  const { t } = useGame();
  const artKey = roomArtForFloor(floor);
  const [activated, setActivated] = useState<Record<string, boolean>>({});
  const [artFailed, setArtFailed] = useState(false);

  if (artKey === null) return null;
  const gimmicks = ROOM_GIMMICKS[artKey];

  return (
    <section className="tower-panel room-panel" data-testid="room-panel">
      <p className="muted tower-hint">{roomArtLabel(t, artKey)}</p>
      <div className="room-art" data-testid="room-view" data-room={artKey}>
        {artFailed ? (
          <div className="room-art-missing" />
        ) : (
          <img
            className="room-art-bg"
            src={roomArtPath(artKey)}
            alt=""
            draggable={false}
            onError={() => setArtFailed(true)}
          />
        )}
        {gimmicks.map((g) => {
          const on = activated[g.id] === true;
          return (
            <button
              key={g.id}
              type="button"
              className={`room-hotspot room-gimmick fx-${g.fx}${on ? ' is-on' : ''}`}
              data-testid={`room-gimmick-${g.id}`}
              data-gimmick={g.id}
              aria-pressed={on}
              aria-label={t(g.labelKey)}
              style={{
                left: `${g.cx}%`,
                top: `${g.cy}%`,
                width: `${g.w}%`,
                height: `${g.h}%`,
              }}
              onClick={() =>
                setActivated((a) => ({ ...a, [g.id]: a[g.id] !== true }))
              }
            />
          );
        })}
        <button type="button" className="btn room-exit" data-testid="room-exit" onClick={onExit}>
          {t('room.exit')}
        </button>
      </div>
      <p className="muted room-caption">{t('room.gimmickHint')}</p>
    </section>
  );
}