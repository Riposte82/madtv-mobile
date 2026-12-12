// Senderhaus tower view driven by the supplied generated artwork (tower.webp,
// closed doors only) with HTML overlay layers: floor hitboxes, lift car and
// the walking employee. Tapping a floor plans walk → lift → walk-to-door →
// door crossing; BuildingScreen opens the room artwork once the character
// has crossed the door (onArrive).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import {
  planRoomEntry,
  WALK_STEP_MS,
  WALK_TO_DOOR_MS,
  CROSS_DOOR_MS,
  buildTowerModel,
  floorLabel,
} from './towerModel';
import type { JourneyPhase, JourneyStep, TowerFloor } from './towerModel';
import {
  TOWER_ART_LAYOUT,
  floorBand,
  roofBand,
  floorBaselinePct,
  roomArtForFloor,
  roomArtPath,
} from './roomArt';

const SCREEN_PALETTE = ['#e2574c', '#4c8fe2', '#4ce28a', '#e2c14c', '#b04ce2', '#4cd6e2'];

// Used by TowerHUD for the live programme screen colour.
export function screenColourFor(programmeId: number): string {
  return SCREEN_PALETTE[Math.abs(programmeId) % SCREEN_PALETTE.length] ?? '#e2574c';
}

const CHAR_H = 18;

interface EmployeePalette {
  hair: string;
  shirt: string;
  shirtDark: string;
  pants: string;
}

const EMPLOYEE_PALETTE: EmployeePalette = {
  hair: '#5a3a1e',
  shirt: '#d94f3d',
  shirtDark: '#b23a2b',
  pants: '#2b3a55',
};

// Rect-based pixel employee. walking=true activates the CSS leg/arm walk
// cycle; idle only bobs and blinks.
function EmployeeSprite({ palette, walking }: { palette: EmployeePalette; walking: boolean }) {
  return (
    <g className={walking ? 'tower-employee tower-employee-walking' : 'tower-employee'}>
      <g className="tower-char-bob">
        <rect x={-3} y={-CHAR_H} width={6} height={3} fill={palette.hair} />
        <rect x={-3} y={-CHAR_H + 3} width={6} height={4} fill="#f0c8a0" />
        <rect
          className="tower-emp-eye"
          x={1}
          y={-CHAR_H + 4}
          width={1}
          height={1}
          fill="#2b2333"
        />
        <rect x={-4} y={-CHAR_H + 7} width={8} height={6} fill={palette.shirt} />
        <rect x={-4} y={-CHAR_H + 8} width={1} height={4} fill={palette.shirtDark} />
        <rect
          className="tower-emp-arm"
          x={3}
          y={-CHAR_H + 8}
          width={1}
          height={4}
          fill={palette.shirtDark}
        />
        <g className="tower-emp-leg-l">
          <rect x={-4} y={-CHAR_H + 13} width={3} height={4} fill={palette.pants} />
          <rect x={-4} y={-1} width={3} height={1} fill="#14161c" />
        </g>
        <g className="tower-emp-leg-r">
          <rect x={1} y={-CHAR_H + 13} width={3} height={4} fill={palette.pants} />
          <rect x={1} y={-1} width={3} height={1} fill="#14161c" />
        </g>
      </g>
    </g>
  );
}

interface CharState {
  level: number;
  // Horizontal position in percent of the artwork.
  xPct: number;
  inLift: boolean;
  facing: 1 | -1;
}

interface TowerViewProps {
  selectedId: string;
  onSelect: (floorId: string) => void;
  // Fires once the journey ends (door crossed, or lift reached on a locked
  // floor); the parent decides whether a room opens.
  onArrive: (floorId: string) => void;
  onPhaseChange: (phase: 'idle' | JourneyPhase) => void;
}

export function TowerView({ selectedId, onSelect, onArrive, onPhaseChange }: TowerViewProps) {
  const { state, t } = useGame();
  const player = playerStation(state);
  const model = buildTowerModel(player);

  const [reducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [phase, setPhase] = useState<'idle' | JourneyPhase>('idle');
  const [char, setChar] = useState<CharState>({
    level: 0,
    xPct: TOWER_ART_LAYOUT.doorX,
    inLift: false,
    facing: -1,
  });
  const [rideMs, setRideMs] = useState(0);
  const [atDoor, setAtDoor] = useState(true);
  const [artFailed, setArtFailed] = useState(false);
  const levelRef = useRef(0);
  const atDoorRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  const clearTimers = (): void => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const applyPhase = useCallback(
    (p: 'idle' | JourneyPhase): void => {
      setPhase(p);
      onPhaseChange(p);
    },
    [onPhaseChange],
  );

  const startJourney = useCallback(
    (floor: TowerFloor): void => {
      if (!floor.walkable) return;
      clearTimers();
      const enterable = roomArtForFloor(floor) !== null;
      const steps = planRoomEntry(
        { level: levelRef.current, atDoor: atDoorRef.current },
        floor.level,
        enterable,
        reducedMotion,
      );
      if (steps === null) return;
      if (steps.length === 0) {
        // Reduced motion: jump straight to the floor and door.
        levelRef.current = floor.level;
        atDoorRef.current = true;
        setAtDoor(true);
        setChar({ level: floor.level, xPct: TOWER_ART_LAYOUT.doorX, inLift: false, facing: 1 });
        applyPhase('idle');
        onArrive(floor.id);
        return;
      }
      const applyStep = (step: JourneyStep): void => {
        const layout = TOWER_ART_LAYOUT;
        if (step.phase === 'ride') {
          setRideMs(step.durationMs);
          levelRef.current = floor.level;
          setChar((c) => ({ level: floor.level, xPct: layout.liftX, inLift: true, facing: c.facing }));
        } else if (step.phase === 'walkToDoor') {
          setChar((c) => ({ ...c, xPct: layout.doorX, inLift: false, facing: 1 }));
        } else if (step.phase === 'crossDoor') {
          atDoorRef.current = true;
          setAtDoor(true);
          setChar((c) => ({ ...c, xPct: layout.doorX + 2.5, inLift: false, facing: 1 }));
        } else {
          setChar((c) => ({ ...c, xPct: layout.liftX, inLift: false, facing: layout.liftX > c.xPct ? 1 : -1 }));
        }
        applyPhase(step.phase);
      };
      applyPhase(steps[0]!.phase);
      atDoorRef.current = false;
      setAtDoor(false);
      setChar((c) => ({ ...c, facing: TOWER_ART_LAYOUT.liftX > c.xPct ? 1 : -1 }));
      const timers = timersRef.current;
      let acc = 0;
      for (let i = 1; i < steps.length; i += 1) {
        acc += steps[i - 1]!.durationMs;
        const step = steps[i]!;
        timers.push(window.setTimeout(() => applyStep(step), acc));
      }
      acc += steps[steps.length - 1]!.durationMs;
      const targetId = floor.id;
      timers.push(window.setTimeout(() => {
        applyPhase('idle');
        onArrive(targetId);
      }, acc));
    },
    [reducedMotion, onArrive, applyPhase],
  );

  const isWalking = phase === 'walkIn' || phase === 'walkToDoor';
  const moveDuration =
    phase === 'ride'
      ? rideMs
      : phase === 'walkIn'
        ? WALK_STEP_MS
        : phase === 'walkToDoor'
          ? WALK_TO_DOOR_MS
          : phase === 'crossDoor'
            ? CROSS_DOOR_MS
            : 0;
  const car = TOWER_ART_LAYOUT.liftCar;

  return (
    <div className="tower-art" data-testid="tower-view" aria-label={t('tower.title')}>
      {artFailed ? (
        <div className="tower-art-missing" />
      ) : (
        <img
          className="tower-art-bg"
          src={roomArtPath('tower')}
          alt=""
          draggable={false}
          onError={() => setArtFailed(true)}
        />
      )}

      {model.floors.map((floor) => {
        const box = floor.kind === 'mast' ? roofBand(model.maxLevel) : floorBand(floor.level);
        return (
          <button
            key={floor.id}
            type="button"
            className="tower-floor tower-hitbox"
            data-testid={`tower-floor-${floor.kind}`}
            data-floor-id={floor.id}
            data-selected={selectedId === floor.id}
            aria-label={floorLabel(t, floor)}
            aria-pressed={selectedId === floor.id}
            style={{
              left: `${box.x}%`,
              top: `${box.y + box.h / 2}%`,
              width: `${box.w}%`,
              height: `${box.h}%`,
            }}
            onClick={() => {
              onSelect(floor.id);
              startJourney(floor);
            }}
          />
        );
      })}

      <div
        data-testid="tower-lift"
        className="tower-lift"
        aria-hidden="true"
        style={{
          left: `${TOWER_ART_LAYOUT.liftX}%`,
          bottom: `${floorBaselinePct(char.level)}%`,
          width: `${car.w}%`,
          height: `${car.h}%`,
          transitionDuration: phase === 'ride' ? `${rideMs}ms` : '0ms',
        }}
      />

      <div
        data-testid="tower-char"
        data-phase={phase}
        data-level={char.level}
        data-atdoor={atDoor}
        aria-hidden="true"
        className={
          isWalking
            ? 'tower-char tower-char-walking'
            : `tower-char${phase === 'crossDoor' ? ' tower-char-crossing' : ''}`
        }
        style={{
          left: `${char.xPct}%`,
          bottom: `${floorBaselinePct(char.level)}%`,
          height: '9%',
          transitionDuration: `${moveDuration}ms`,
        }}
      >
        <svg viewBox="-6 -20 12 22" className="tower-char-svg">
          <g transform={`scale(${char.facing},1)`}>
            <EmployeeSprite palette={EMPLOYEE_PALETTE} walking={isWalking} />
          </g>
        </svg>
      </div>
    </div>
  );
}