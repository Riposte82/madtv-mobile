// Independently drawn pixel-art cross-section of the Senderhaus, rendered as
// inline SVG with crisp edges. Original artwork only; the DOS screenshots in
// references/ served as layout research and are never copied.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { MAX_CHANNELS } from '../../engine/config';
import {
  MAST_FLOOR_ID,
  onAirProgramme,
  planJourney,
  WALK_STEP_MS,
  buildTowerModel,
  floorById,
  floorLabel,
} from './towerModel';
import type { JourneyPhase, TowerFloor } from './towerModel';

const VIEW_W = 132;
const FLOOR_H = 26;
const BLD_X = 16;
const BLD_W = 100;
const SHAFT_X = 58;
const SHAFT_W = 16;
const DOOR_X = 98;
const LIFT_X = SHAFT_X + SHAFT_W / 2;
const CHAR_H = 14;
const BASE_ROOF_H = 12;
const ROOF_STEP_H = 6;

const SCREEN_PALETTE = ['#e2574c', '#4c8fe2', '#4ce28a', '#e2c14c', '#b04ce2', '#4cd6e2'];

export function screenColourFor(programmeId: number): string {
  return SCREEN_PALETTE[Math.abs(programmeId) % SCREEN_PALETTE.length] ?? '#e2574c';
}

interface CharState {
  level: number;
  x: number;
  inLift: boolean;
  facing: 1 | -1;
}

interface TowerViewProps {
  selectedId: string;
  onSelect: (floorId: string) => void;
}

export function TowerView({ selectedId, onSelect }: TowerViewProps) {
  const { state, t } = useGame();
  const player = playerStation(state);
  const model = buildTowerModel(player);
  const studioLevel = MAX_CHANNELS + 1;
  const roofH = BASE_ROOF_H + player.towerLevel * ROOF_STEP_H;
  const bodyTop = roofH;
  const bodyH = (studioLevel + 1) * FLOOR_H;
  const viewH = roofH + bodyH + 4;

  const [reducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [phase, setPhase] = useState<'idle' | JourneyPhase>('idle');
  const [char, setChar] = useState<CharState>({ level: 0, x: DOOR_X, inLift: false, facing: -1 });
  const [rideMs, setRideMs] = useState(0);
  const levelRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = (): void => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  useEffect(() => {
    const floor = floorById(model, selectedId);
    if (!floor || !floor.walkable) return;
    clearTimers();
    const steps = planJourney(levelRef.current, floor.level, reducedMotion);
    if (steps === null) return;
    if (steps.length === 0) {
      levelRef.current = floor.level;
      setChar({ level: floor.level, x: DOOR_X, inLift: false, facing: 1 });
      return;
    }
    const walkIn = steps[0]!;
    const ride = steps[1]!;
    const walkOut = steps[2]!;
    setPhase('walkIn');
    setChar((c) => ({ ...c, x: LIFT_X, facing: LIFT_X > c.x ? 1 : -1 }));
    let acc = walkIn.durationMs;
    timersRef.current.push(
      window.setTimeout(() => {
        setRideMs(ride.durationMs);
        setPhase('ride');
        levelRef.current = floor.level;
        setChar((c) => ({ level: floor.level, x: LIFT_X, inLift: true, facing: c.facing }));
      }, acc),
    );
    acc += ride.durationMs;
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('walkOut');
        setChar((c) => ({ ...c, x: DOOR_X, inLift: false, facing: 1 }));
      }, acc),
    );
    acc += walkOut.durationMs;
    timersRef.current.push(window.setTimeout(() => setPhase('idle'), acc));
    // model is derived from state and only the selection drives movement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, reducedMotion]);

  const floorTop = (level: number): number => bodyTop + (studioLevel - level) * FLOOR_H;
  const carTop = (level: number): number => floorTop(level) + 3;
  const carY = carTop(char.level);
  const charY = char.inLift
    ? carTop(char.level) + 4
    : floorTop(char.level) + FLOOR_H - 2 - CHAR_H;
  const moveDuration =
    phase === 'ride' ? rideMs : phase === 'idle' ? 0 : WALK_STEP_MS;

  const mastFloor: TowerFloor = {
    id: MAST_FLOOR_ID,
    kind: 'mast',
    level: studioLevel + 1,
    channelIndex: null,
    owned: true,
    walkable: false,
  };

  const activate = (floor: TowerFloor): void => {
    onSelect(floor.id);
  };

  const keyActivate = (floor: TowerFloor) => (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(floor);
    }
  };

  const renderFloorContent = (floor: TowerFloor): JSX.Element => {
    const y = floorTop(floor.level);
    const slabY = y + FLOOR_H - 3;
    const onAir =
      floor.kind === 'channel' && floor.channelIndex !== null
        ? onAirProgramme(state, player, floor.channelIndex)
        : null;
    const interior =
      floor.kind === 'lobby'
        ? '#2a3142'
        : floor.kind === 'studio'
          ? '#242e40'
          : floor.owned
            ? '#1c2230'
            : '#151922';
    return (
      <g
        key={floor.id}
        role="button"
        tabIndex={0}
        aria-label={floorLabel(t, floor)}
        aria-pressed={selectedId === floor.id}
        className="tower-floor"
        data-testid={`tower-floor-${floor.kind}`}
        data-floor-id={floor.id}
        data-selected={selectedId === floor.id}
        onClick={() => activate(floor)}
        onKeyDown={keyActivate(floor)}
      >
        <rect x={BLD_X} y={y} width={BLD_W} height={FLOOR_H} fill={interior} />
        {floor.kind === 'lobby' && (
          <>
            <rect x={BLD_X + 8} y={slabY - 9} width={26} height={9} fill="#6b5636" />
            <rect x={BLD_X + 10} y={slabY - 13} width={8} height={4} fill="#8a7048" />
            <rect x={BLD_X + 84} y={y + 4} width={6} height={12} fill="#3f7a4a" />
            <rect x={BLD_X + 85} y={y + 2} width={4} height={3} fill="#4ca05c" />
          </>
        )}
        {floor.kind === 'channel' && floor.owned && (
          <>
            <rect
              x={BLD_X + 10}
              y={y + 4}
              width={28}
              height={15}
              fill="#10141c"
              stroke="#39415a"
              strokeWidth={1}
            />
            <rect
              x={BLD_X + 12}
              y={y + 6}
              width={24}
              height={11}
              fill={onAir ? screenColourFor(onAir.id) : '#10141c'}
              className="tower-screen"
              data-onair={onAir ? 'yes' : 'no'}
            />
            <rect x={BLD_X + 44} y={slabY - 6} width={10} height={6} fill="#39415a" />
          </>
        )}
        {floor.kind === 'channel' && !floor.owned && (
          <>
            <rect x={BLD_X + 6} y={y + 6} width={44} height={4} fill="#3a3325" />
            <rect x={BLD_X + 6} y={y + 14} width={44} height={4} fill="#3a3325" />
          </>
        )}
        {floor.kind === 'studio' && (
          <>
            <rect x={BLD_X + 8} y={y + 5} width={12} height={8} fill="#39415a" />
            <rect x={BLD_X + 20} y={y + 7} width={4} height={4} fill="#e8ecf4" />
            <rect x={BLD_X + 30} y={y + 10} width={18} height={9} fill="#39415a" />
            <rect x={BLD_X + 33} y={y + 6} width={5} height={4} fill="#4cd6e2" />
            <rect x={BLD_X + 39} y={y + 6} width={5} height={4} fill="#4cd6e2" />
          </>
        )}
        {floor.walkable && (
          <>
            <rect x={DOOR_X - 2} y={slabY - 17} width={11} height={17} fill="#46516a" />
            <rect x={DOOR_X + 6} y={slabY - 10} width={2} height={2} fill="#e8ecf4" />
          </>
        )}
        <rect x={BLD_X} y={slabY} width={BLD_W} height={3} fill="#0e1118" />
        {selectedId === floor.id && (
          <rect
            x={BLD_X + 0.5}
            y={y + 0.5}
            width={BLD_W - 1}
            height={FLOOR_H - 1}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.5}
          />
        )}
        <rect
          x={BLD_X}
          y={y}
          width={BLD_W}
          height={FLOOR_H}
          fill="transparent"
          className="tower-hit"
        />
      </g>
    );
  };

  const mastPoleTop = 2;
  const mastSegments = player.towerLevel;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${viewH}`}
      className="tower-svg"
      data-testid="tower-view"
      aria-label={t('tower.title')}
    >
      {/* Mast and roof above the top floor */}
      <g
        role="button"
        tabIndex={0}
        aria-label={t('tower.mast')}
        aria-pressed={selectedId === 'mast'}
        className="tower-floor"
        data-testid="tower-floor-mast"
        data-floor-id="mast"
        data-selected={selectedId === 'mast'}
        onClick={() => activate(mastFloor)}
        onKeyDown={keyActivate(mastFloor)}
      >
        <rect
          x={BLD_X}
          y={0}
          width={BLD_W}
          height={roofH}
          fill="transparent"
          className="tower-hit"
        />
        <rect x={64} y={mastPoleTop} width={4} height={bodyTop - mastPoleTop} fill="#8a93a8" />
        {Array.from({ length: mastSegments }, (_, i) => (
          <rect
            key={i}
            x={58 - i * 3}
            y={mastPoleTop + 4 + i * 6}
            width={16 + i * 6}
            height={2}
            fill="#8a93a8"
          />
        ))}
        <rect x={63} y={0} width={6} height={3} fill="#e2574c" className="tower-beacon" />
        {selectedId === 'mast' && (
          <rect
            x={BLD_X + 0.5}
            y={0.5}
            width={BLD_W - 1}
            height={roofH - 1}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.5}
          />
        )}
      </g>

      {/* Building shell pillars */}
      <rect x={BLD_X - 3} y={bodyTop - 2} width={4} height={bodyH + 2} fill="#39415a" />
      <rect x={BLD_X + BLD_W - 1} y={bodyTop - 2} width={4} height={bodyH + 2} fill="#39415a" />

      {model.floors
        .filter((floor) => floor.kind !== 'mast')
        .map(renderFloorContent)}

      {/* Lift shaft and car */}
      <rect
        x={SHAFT_X}
        y={bodyTop}
        width={SHAFT_W}
        height={bodyH}
        fill="#0e1118"
        opacity={0.85}
        pointerEvents="none"
      />
      <g
        data-testid="tower-lift"
        className="tower-lift"
        style={{
          transform: `translateY(${carY}px)`,
          transitionDuration: `${phase === 'ride' ? rideMs : 0}ms`,
        }}
        pointerEvents="none"
      >
        <rect x={SHAFT_X + 1} y={0} width={SHAFT_W - 2} height={FLOOR_H - 6} fill="#8a93a8" />
        <rect x={SHAFT_X + SHAFT_W / 2 - 0.5} y={0} width={1} height={FLOOR_H - 6} fill="#10141c" />
      </g>

      {/* Walking character */}
      <g
        data-testid="tower-char"
        data-phase={phase}
        data-level={char.level}
        className="tower-char"
        style={{
          transform: `translate(${char.x}px, ${charY}px)`,
          transitionDuration: `${moveDuration}ms`,
        }}
        pointerEvents="none"
      >
        <g transform={`scale(${char.facing},1)`}>
          <rect x={-3} y={-CHAR_H} width={6} height={5} fill="#e8c39e" />
          <rect x={-4} y={-9} width={8} height={6} fill="#4c8fe2" />
          <rect x={-4} y={-3} width={3} height={3} fill="#232c3d" />
          <rect x={1} y={-3} width={3} height={3} fill="#232c3d" />
        </g>
      </g>

      {/* Ground */}
      <rect x={0} y={bodyTop + bodyH} width={VIEW_W} height={4} fill="#2a3142" />
    </svg>
  );
}