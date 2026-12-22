import { StudioArt } from './StudioArt';
import type { ScreenId } from '../App';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameProvider';
import type { TowerFloor } from './towerModel';
import { Door } from './TowerArt';
import { WORK_OBJECTS, ROOM_GIMMICKS, roomArtForFloor, roomArtLabel } from './roomArt';

interface RoomViewProps {
  floor: TowerFloor;
  hidden?: boolean;
  onExit: () => void;
  navigate: (id: ScreenId) => void;
}

export function RoomView({ floor, onExit, navigate, hidden }: RoomViewProps) {
  const { t } = useGame();
  const artKey = roomArtForFloor(floor);
  const [activated, setActivated] = useState<Record<string, boolean>>({});

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest('main')?.scrollTo(0, 0);
  }, [artKey]);

  if (artKey === null) return null;
  const gimmicks = ROOM_GIMMICKS[artKey];

  return (
    <section hidden={hidden} className="tower-panel room-panel" onKeyDown={event => {
      if (event.key === 'Escape') onExit();
    }} data-testid="room-panel">
      <div className="room-heading">
        <h2 className="tower-hint" ref={heading} tabIndex={-1}>{roomArtLabel(t, artKey)}</h2>
        <button type="button" className="corridor-door" data-testid="room-exit" onClick={onExit}>
          <Door locked={false}/>{t('room.exit')}
        </button>
      </div>
      <div className="room-art" data-testid="room-view" data-room={artKey}>
        <StudioArt room={artKey} active={activated} />
        {gimmicks.map((g) => {
          const on = activated[g.id] === true;
          return (
            <button
              key={g.id}
              type="button"
              className={`room-hotspot room-gimmick${on ? ' is-on' : ''}`}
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
        {WORK_OBJECTS[artKey].map(([id, x, y, w, h]) =>
          <button key={id} type="button" className="room-object"
            data-testid={`room-go-${id}`} onClick={() => navigate(id)}
            style={{ left: `${x/1.6}%`, top: `${y/.96}%`, width: `${w/1.6}%`, height: `${h/.96}%` }}>
            <span>{t(`nav.${id}`)}</span>
          </button>)}
      </div>
      <p className="muted room-caption">{t('room.objects')} {t('room.gimmickHint')}</p>
    </section>
  );
}
