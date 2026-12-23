import { TowerArt, Car, Door, Employee, trims } from './TowerArt';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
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
  facadeSize, floorBaselinePct, floorY, landing, HEIGHT, ROOF, STOREY,
  roomArtForFloor,
  roomArtLabel,
} from './roomArt';

const staff = [['runner', 1], ['editor', 2], ['sound', 4]] as const;
const pct = (n: number, total = HEIGHT) => `${100*n/total}%`;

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
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(() => facadeSize(390, 720));
  useLayoutEffect(() => {
    const node = frame.current!;
    const measure = () => {
      if (node.clientWidth && node.clientHeight) setSize(facadeSize(node.clientWidth, node.clientHeight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const [level, setLevel] = useState(0);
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
      if (steps === null) { onArrive(floor.id); return; }
      if (steps.length === 0) {
        // Reduced motion: jump straight to the floor and door.
        levelRef.current = floor.level;
        atDoorRef.current = enterable;
        setAtDoor(enterable);
        setLevel(floor.level);
        applyPhase('idle');
        onArrive(floor.id);
        return;
      }
      const applyStep = (step: JourneyStep): void => {
        if (step.phase === 'ride') {
          setRideMs(step.durationMs);
          levelRef.current = floor.level;
          setLevel(floor.level);
        }
        if (step.phase === 'crossDoor') {
          atDoorRef.current = true;
          setAtDoor(true);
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
  const { units } = size;
  const { wait, facing } = landing(units, level);
  const direction = phase === 'walkIn' ? -facing : facing;
  const x = phase === 'walkToDoor' || atDoor ? wait : units/2;
  const bottom = `${floorBaselinePct(level)}%`;
  return (
    <div className="tower-frame" ref={frame}>
      <div className="tower-art tower-front" role="group" data-testid="tower-view"
        aria-label={t('tower.title')} style={{ width: size.w, height: size.h }}>
        <TowerArt night={state.cell < 14 || state.cell >= 40} channels={player.channels} width={units}/>
        {model.floors.filter(f => f.walkable).map(f => (
          <div key={f.id} aria-hidden="true" className="tower-door" data-door={f.id}
            data-motion={f.level !== level ? 'closed' :
              phase === 'crossDoor' ? 'enter' : returning ? 'exit' : 'closed'}
            onAnimationEnd={() => { if (returning) setReturning(false); }}
            style={{ left: pct(landing(units, f.level).door-8, units),
              bottom: `${floorBaselinePct(f.level)}%`, width: pct(16, units),
              height: pct(18), animationDuration: `${CROSS_DOOR_MS}ms` }}>
            <Door locked={!f.owned} />
          </div>
        ))}
        {staff.map(([role, floor]) => {
          const east = floor % 2 !== 0;
          return <div key={role} aria-hidden="true" className={`crew stride ${role}`}
            style={{ bottom: `${floorBaselinePct(floor)}%`, width: pct(13, units), height: pct(16),
              '--from': east ? '64%' : '7%', '--to': east ? '84%' : '27%' } as CSSProperties}>
            <Employee role={role} />
          </div>;
        })}
        {model.floors.map(floor => {
          const roof = floor.kind === 'mast';
          const room = roomArtForFloor(floor);
          const name = floorLabel(t, floor);
          const label = !floor.owned ? t('tower.lease') : room ? roomArtLabel(t, room) : name;
          const centre = roof ? .892*units : landing(units, floor.level).door;
          const height = roof ? ROOF : STOREY;
          const y = roof ? 0 : floorY(floor.level);
          return <button key={floor.id} type="button" className="tower-floor tower-hitbox"
            data-testid={`tower-floor-${floor.kind}`} data-floor-id={floor.id}
            data-selected={selectedId === floor.id}
            aria-label={name === label ? name : `${name} · ${label}`}
            aria-pressed={selectedId === floor.id}
            style={{ left: pct(centre, units), top: `clamp(22px, ${pct(y+height/2)}, calc(100% - 22px))`, height: pct(height),
              width: roof ? '21%' : '43%', '--trim': trims[floor.level] ?? '#ffcf58',
              '--sign-size': `${Math.max(11, Math.min(20, size.h / 43, size.w / 24))}px`
            } as CSSProperties}
            disabled={phase !== 'idle'}
            onClick={() => { onSelect(floor.id); startJourney(floor); }}>
            <span>{label}</span>
            {floor.kind === 'channel' && <small>{t('tower.channelFloor', { n: floor.level })}</small>}
          </button>;
        })}
        <div data-testid="tower-lift" className="tower-lift" aria-hidden="true"
          style={{ left: '50%', bottom, width: pct(22, units), height: pct(25),
            transitionDuration: phase === 'ride' ? `${rideMs}ms` : '0ms' }}>
          <Car/>
        </div>
        <div data-testid="tower-char" data-phase={phase} data-level={level}
          data-atdoor={atDoor} aria-hidden="true"
          className={isWalking ? 'tower-char tower-char-walking stride'
            : `tower-char${phase === 'crossDoor' ? ' tower-char-crossing' : returning ? ' tower-return' : ''}`}
          style={{ left: pct(x, units), bottom, height: pct(20), width: pct(16, units),
            '--cross': `${facing*81.25-50}%`, animationDuration: `${CROSS_DOOR_MS}ms`,
            transitionDuration: `${moveDuration}ms` } as CSSProperties}>
          <div style={{ transform: `scaleX(${direction})`, height: '100%' }}><Employee role="operator" /></div>
        </div>
      </div>
    </div>
  );
}
