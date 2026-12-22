import { TowerArt, Car, Door, Employee } from './TowerArt';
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
  roomArtLabel,
} from './roomArt';

const SCREEN_PALETTE = ['#e2574c', '#4c8fe2', '#4ce28a', '#e2c14c', '#b04ce2', '#4cd6e2'];

// Used by TowerHUD for the live programme screen colour.
export function screenColourFor(programmeId: number): string {
  return SCREEN_PALETTE[Math.abs(programmeId) % SCREEN_PALETTE.length] ?? '#e2574c';
}

// Stand beside the door. The crossing animation covers the last 14 grid pixels.
const waitingX = TOWER_ART_LAYOUT.doorX - 14 / 1.8;
const staff = [['runner', 1], ['editor', 2], ['sound', 4]] as const;

interface CharState {
  level: number;
  // Horizontal position in percent of the artwork.
  xPct: number;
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

  const [phase, setPhase] = useState<'idle' | JourneyPhase>('idle');
  const [char, setChar] = useState<CharState>({
    level: 0,
    xPct: waitingX,
    facing: 1,
  });
  const [rideMs, setRideMs] = useState(0);
  const [returning, setReturning] = useState(false);
  const [atDoor, setAtDoor] = useState(true);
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
      setReturning(false);
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
        atDoorRef.current = enterable;
        setAtDoor(enterable);
        setChar({ level: floor.level, xPct: enterable ? waitingX : TOWER_ART_LAYOUT.liftX, facing: 1 });
        applyPhase('idle');
        onArrive(floor.id);
        return;
      }
      const applyStep = (step: JourneyStep): void => {
        const layout = TOWER_ART_LAYOUT;
        if (step.phase === 'ride') {
          setRideMs(step.durationMs);
          levelRef.current = floor.level;
          setChar((c) => ({ level: floor.level, xPct: layout.liftX, facing: c.facing }));
        } else if (step.phase === 'walkToDoor') {
          setChar((c) => ({ ...c, xPct: waitingX, facing: 1 }));
        } else if (step.phase === 'crossDoor') {
          atDoorRef.current = true;
          setAtDoor(true);
          setChar((c) => ({ ...c, xPct: waitingX, facing: 1 }));
        } else {
          setChar((c) => ({ ...c, xPct: layout.liftX, facing: layout.liftX > c.xPct ? 1 : -1 }));
        }
        applyPhase(step.phase);
      };
      atDoorRef.current = false;
      setAtDoor(false);
      applyStep(steps[0]!);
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
        setReturning(enterable);
        onArrive(targetId);
      }, acc));
    },
    [onArrive, applyPhase],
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
  const { liftCar: car, door } = TOWER_ART_LAYOUT;

  return (
    <div className="tower-art" role="group" data-testid="tower-view" aria-label={t('tower.title')}>
      <TowerArt night={state.cell < 14 || state.cell >= 40} channels={player.channels} />
      {model.floors.filter(f => f.walkable).map(f => (
        <div key={f.id} aria-hidden="true" className="tower-door" data-door={f.id}
          data-motion={f.level !== char.level ? 'closed' :
            phase === 'crossDoor' ? 'enter' : returning ? 'exit' : 'closed'}
          onAnimationEnd={() => { if (returning) setReturning(false); }}
          style={{ left: `${door.x}%`, bottom: `${floorBaselinePct(f.level)}%`,
            width: `${door.w}%`, height: `${door.h}%`, animationDuration: `${CROSS_DOOR_MS}ms` }}>
          <Door locked={!f.owned} />
        </div>
      ))}
      {staff.map(([role, level]) => (
        <div key={role} aria-hidden="true" className={`crew stride ${role}`}
          style={{ bottom: `${floorBaselinePct(level)}%` }}>
          <Employee role={role} />
        </div>
      ))}

      {model.floors.map((floor) => {
        const box = floor.kind === 'mast' ? roofBand(model.maxLevel) : floorBand(floor.level);
        const room = roomArtForFloor(floor);
        const name = floorLabel(t, floor);
        const label = room ? roomArtLabel(t, room) : name;
        return (
          <button
            key={floor.id}
            type="button"
            className="tower-floor tower-hitbox"
            data-testid={`tower-floor-${floor.kind}`}
            data-floor-id={floor.id}
            data-selected={selectedId === floor.id}
            aria-label={name === label ? name : `${name} · ${label}`}
            aria-pressed={selectedId === floor.id}
            style={{
              left: `${box.x}%`,
              top: `${box.y}%`,
              width: `${box.w}%`,
              height: `${box.h}%`,
            }}
            disabled={phase !== 'idle'}
            onClick={() => {
              onSelect(floor.id);
              startJourney(floor);
            }}
          >
            <span>{floor.kind === 'channel' && <small>{t('tower.channelFloor', { n: floor.level })}</small>}
              {floor.owned ? label : t('tower.locked')}</span>
          </button>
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
      ><Car /></div>

      <div
        data-testid="tower-char"
        data-phase={phase}
        data-level={char.level}
        data-atdoor={atDoor}
        aria-hidden="true"
        className={
          isWalking
            ? 'tower-char tower-char-walking stride'
            : `tower-char${phase === 'crossDoor' ? ' tower-char-crossing' : returning ? ' tower-return' : ''}`
        }
        style={{
          left: `${char.xPct}%`,
          bottom: `${floorBaselinePct(char.level)}%`,
          height: `${20 / 1.8}%`,
          width: `${16 / 1.8}%`,
          animationDuration: `${CROSS_DOOR_MS}ms`,
          transitionDuration: `${moveDuration}ms`,
        }}
      >
        <div style={{ transform: `scaleX(${char.facing})`, height: '100%' }}>
          <Employee role="operator" />
        </div>
      </div>
    </div>
  );
}
