import { Prop, StudioArt } from './StudioArt';
import type { ScreenId } from '../App';
import { useState } from 'react';
import { useGame } from '../../app/GameProvider';
import type { TowerFloor } from './towerModel';
import { ROOM_GIMMICKS, roomArtForFloor, roomArtLabel } from './roomArt';

interface RoomViewProps {
  floor: TowerFloor;
  onExit: () => void;
  navigate: (id: ScreenId) => void;
}

export function RoomView({ floor, onExit, navigate }: RoomViewProps) {
  const { t, state } = useGame();
  const artKey = roomArtForFloor(floor);
  const [activated, setActivated] = useState<Record<string, boolean>>({});


  if (artKey === null) return null;
  const gimmicks = ROOM_GIMMICKS[artKey];
  const routes: Record<typeof artKey, ScreenId[]> = {
    'player-office': ['ads', 'finance', 'rivals'],
    'boss-office': ['finance', 'stats'],
    archive: ['market', 'schedule'],
    schedule: ['schedule', 'ads'],
    studio: ['market', 'stats'],
  };

  return (
    <section className="tower-panel room-panel" data-testid="room-panel">
      <p className="muted tower-hint">{roomArtLabel(t, artKey)}</p>
      <div className="room-art" data-testid="room-view" data-room={artKey}>
        <StudioArt room={artKey} night={state.cell < 14 || state.cell >= 40} />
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
            ><Prop id={g.id} /></button>
          );
        })}
      </div>
      <div className="plan-actions">
        {routes[artKey].map((id) => <button key={id} type="button" className="btn primary"
          data-testid={`room-go-${id}`} onClick={() => navigate(id)}>{t(`nav.${id}`)}</button>)}
        <button type="button" autoFocus className="btn" data-testid="room-exit" onClick={onExit}>
          {t('room.exit')}
        </button>
      </div>
      <p className="muted room-caption">{t('room.gimmickHint')}</p>
    </section>
  );
}