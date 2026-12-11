// Independently drawn pixel-art cross-section of the Senderhaus, rendered as
// inline SVG with crisp edges. Colourful illustrated scene (sky, skyline,
// furnished rooms) — original artwork only; original-game assets are never
// copied.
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

const VIEW_W = 140;
const FLOOR_H = 34;
const BLD_X = 20;
const BLD_W = 100;
const SHAFT_X = 64;
const SHAFT_W = 14;
const DOOR_X = 100;
const LIFT_X = SHAFT_X + SHAFT_W / 2;
const CHAR_H = 18;
const CAR_H = FLOOR_H - 6;
const BASE_ROOF_H = 14;
const ROOF_STEP_H = 6;

const SCREEN_PALETTE = ['#e2574c', '#4c8fe2', '#4ce28a', '#e2c14c', '#b04ce2', '#4cd6e2'];

export function screenColourFor(programmeId: number): string {
  return SCREEN_PALETTE[Math.abs(programmeId) % SCREEN_PALETTE.length] ?? '#e2574c';
}

// Scene palette: warm daylight sky, brick facade, colourful room interiors.
const SKY = '#8fd3e8';
const CLOUD = '#f4fbfd';
const SUN = '#ffd94a';
const SKYLINE = '#5f7d99';
const SKYLINE_DARK = '#4c6880';
const BRICK = '#a8542f';
const BRICK_DARK = '#8a4226';
const SLAB = '#4a3226';
const WOOD = '#8a5a2b';
const WOOD_DARK = '#6b4423';
const WALL_LOBBY = '#f2dfae';
const WALL_CHANNEL = '#6fa7c9';
const WALL_LOCKED = '#e0b98a';
const WALL_STUDIO = '#8a5fb0';
const LIFT_CAR = '#e8a52e';
const LIFT_CAR_TOP = '#ffd35e';
const DOOR_FRAME = '#c9a227';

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

const NPC_PALETTE: EmployeePalette = {
  hair: '#241d15',
  shirt: '#3f6fb5',
  shirtDark: '#2e5488',
  pants: '#3a3f4a',
};

// Rect-based pixel employee. walking=true activates the CSS leg/arm walk
// cycle; idle employees only bob and blink. idleOffsetMs desynchronises the
// idle animations between employees.
function EmployeeSprite({
  palette,
  walking,
  idleOffsetMs = 0,
}: {
  palette: EmployeePalette;
  walking: boolean;
  idleOffsetMs?: number;
}) {
  const idleDelay = idleOffsetMs > 0 ? { animationDelay: `${idleOffsetMs}ms` } : undefined;
  return (
    <g className={walking ? 'tower-employee tower-employee-walking' : 'tower-employee'}>
      <g className="tower-char-bob" style={idleDelay}>
        <rect x={-3} y={-CHAR_H} width={6} height={3} fill={palette.hair} />
        <rect x={-3} y={-CHAR_H + 3} width={6} height={4} fill="#f0c8a0" />
        <rect
          className="tower-emp-eye"
          x={1}
          y={-CHAR_H + 4}
          width={1}
          height={1}
          fill="#2b2333"
          style={idleDelay}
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
  const groundY = bodyTop + bodyH;
  const viewH = groundY + 8;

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
  const charY = char.inLift ? carTop(char.level) + CAR_H - CHAR_H - 1 : floorTop(char.level) + FLOOR_H - 3;
  const moveDuration = phase === 'ride' ? rideMs : phase === 'idle' ? 0 : WALK_STEP_MS;
  const isWalking = phase === 'walkIn' || phase === 'walkOut';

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
    const wall =
      floor.kind === 'lobby'
        ? WALL_LOBBY
        : floor.kind === 'studio'
          ? WALL_STUDIO
          : floor.owned
            ? WALL_CHANNEL
            : WALL_LOCKED;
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
        <rect x={BLD_X} y={y} width={BLD_W} height={FLOOR_H - 3} fill={wall} />
        {floor.kind === 'lobby' && (
          <>
            {/* Receptionist colleague; the desk overlaps her lower half */}
            <g data-testid="tower-npc" transform={`translate(45, ${slabY})`} aria-hidden="true">
              <EmployeeSprite palette={NPC_PALETTE} walking={false} idleOffsetMs={370} />
            </g>
            {/* Reception desk with monitor */}
            <rect x={28} y={slabY - 10} width={24} height={10} fill={WOOD} />
            <rect x={28} y={slabY - 10} width={24} height={2} fill="#a8763e" />
            <rect x={32} y={slabY - 16} width={8} height={6} fill="#1d2129" />
            <rect x={33} y={slabY - 15} width={6} height={4} fill="#7fe0a0" />
            {/* Potted plant */}
            <rect x={55} y={slabY - 4} width={5} height={4} fill={BRICK} />
            <rect x={54} y={slabY - 11} width={7} height={7} fill="#3f9a4e" />
            <rect x={55} y={slabY - 13} width={5} height={3} fill="#57b968" />
            {/* Wall picture */}
            <rect x={38} y={y + 5} width={10} height={7} fill={WOOD} />
            <rect x={39} y={y + 6} width={8} height={5} fill="#4c8fe2" />
            {/* Red carpet runner */}
            <rect x={BLD_X + 4} y={slabY - 2} width={SHAFT_X - BLD_X - 6} height={2} fill="#c0392b" />
          </>
        )}
        {floor.kind === 'channel' && floor.owned && (
          <>
            {/* Console desk with three live monitors */}
            <rect x={25} y={slabY - 6} width={36} height={6} fill={WOOD} />
            <rect x={25} y={slabY - 6} width={36} height={2} fill="#a8763e" />
            {[27, 38, 49].map((mx) => (
              <g key={mx}>
                <rect x={mx} y={slabY - 15} width={10} height={9} fill="#1d2129" />
                <rect
                  x={mx + 1}
                  y={slabY - 14}
                  width={8}
                  height={7}
                  fill={onAir ? screenColourFor(onAir.id) : '#10141c'}
                  className="tower-screen"
                  data-onair={onAir ? 'yes' : 'no'}
                />
              </g>
            ))}
            {/* On-air lamp */}
            <rect x={26} y={y + 4} width={9} height={4} fill={onAir ? '#d84335' : '#5a2a24'} />
            {/* Small desk and chair on the door side */}
            <rect x={86} y={slabY - 7} width={10} height={7} fill={WOOD_DARK} />
            <rect x={108} y={slabY - 9} width={6} height={3} fill="#2b3a55" />
            <rect x={109} y={slabY - 6} width={1} height={6} fill="#2b3a55" />
            <rect x={112} y={slabY - 6} width={1} height={6} fill="#2b3a55" />
          </>
        )}
        {floor.kind === 'channel' && !floor.owned && (
          <>
            {/* Stored crates, sheeted furniture and a "to let" sign */}
            <rect x={27} y={slabY - 12} width={12} height={12} fill={WOOD} />
            <rect x={27} y={slabY - 8} width={12} height={1} fill={WOOD_DARK} />
            <rect x={42} y={slabY - 8} width={8} height={8} fill="#a8763e" />
            <rect x={52} y={slabY - 14} width={10} height={14} fill="#b8bcc4" />
            <rect x={52} y={slabY - 14} width={10} height={2} fill="#9aa0a8" />
            <rect x={102} y={y + 7} width={11} height={13} fill="#f2c94c" />
            <rect
              x={105}
              y={y + 10}
              width={5}
              height={4}
              fill="none"
              stroke="#3a2c22"
              strokeWidth={1}
            />
            <rect x={105} y={y + 14} width={5} height={4} fill="#3a2c22" />
          </>
        )}
        {floor.kind === 'studio' && (
          <>
            {/* Pink cyclorama backdrop */}
            <rect x={25} y={y + 4} width={19} height={slabY - y - 4} fill="#c95f9e" />
            {/* Studio light with beam */}
            <rect x={47} y={y + 3} width={7} height={4} fill="#f2c94c" />
            <polygon
              points={`47,${y + 7} 54,${y + 7} 58,${slabY} 43,${slabY}`}
              fill="#f2c94c"
              opacity={0.25}
            />
            {/* Camera on tripod */}
            <rect x={48} y={slabY - 11} width={9} height={6} fill="#2b303c" />
            <rect x={56} y={slabY - 10} width={3} height={4} fill="#10141c" />
            <rect x={50} y={slabY - 5} width={1} height={5} fill="#2b303c" />
            <rect x={54} y={slabY - 5} width={1} height={5} fill="#2b303c" />
            {/* Director's chair */}
            <rect x={88} y={slabY - 8} width={7} height={3} fill="#d84335" />
            <rect x={88} y={slabY - 5} width={1} height={5} fill="#2b303c" />
            <rect x={94} y={slabY - 5} width={1} height={5} fill="#2b303c" />
            {/* ON AIR sign */}
            <rect x={100} y={y + 5} width={14} height={6} fill="#d84335" />
            <rect x={102} y={y + 7} width={10} height={2} fill="#f7e9e7" />
          </>
        )}
        {floor.walkable && (
          <>
            {/* Lift door (brass, shaft side) and room door */}
            <rect x={SHAFT_X + SHAFT_W} y={y + 6} width={2} height={FLOOR_H - 9} fill={DOOR_FRAME} />
            <rect x={DOOR_X - 5} y={slabY - 20} width={10} height={20} fill={WOOD} />
            <rect x={DOOR_X - 5} y={slabY - 20} width={10} height={2} fill={WOOD_DARK} />
            <rect x={DOOR_X + 2} y={slabY - 11} width={2} height={2} fill={DOOR_FRAME} />
          </>
        )}
        <rect x={BLD_X} y={slabY} width={BLD_W} height={3} fill={SLAB} />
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

  // Mast: red/white striped pole with crossbars and a blinking beacon.
  const mastBaseY = bodyTop - 4;
  const poleTop = 4;
  const stripeCount = Math.max(1, Math.floor((mastBaseY - poleTop) / 6));
  const mastSegments = player.towerLevel;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${viewH}`}
      className="tower-svg"
      data-testid="tower-view"
      aria-label={t('tower.title')}
    >
      {/* Daylight scene */}
      <rect x={0} y={0} width={VIEW_W} height={viewH} fill={SKY} />
      <circle cx={128} cy={11} r={7} fill={SUN} />
      <g fill={CLOUD}>
        <rect x={6} y={14} width={16} height={4} />
        <rect x={10} y={10} width={10} height={4} />
        <rect x={118} y={38} width={14} height={4} />
        <rect x={122} y={34} width={8} height={4} />
      </g>
      {/* City skyline behind the tower */}
      <g>
        <rect x={0} y={groundY - 46} width={12} height={46} fill={SKYLINE} />
        <rect x={4} y={groundY - 62} width={10} height={62} fill={SKYLINE_DARK} />
        <rect x={124} y={groundY - 54} width={10} height={54} fill={SKYLINE_DARK} />
        <rect x={130} y={groundY - 38} width={10} height={38} fill={SKYLINE} />
      </g>

      {/* Mast and roof */}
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
        <rect x={BLD_X} y={0} width={BLD_W} height={roofH} fill="transparent" className="tower-hit" />
        {Array.from({ length: stripeCount }, (_, i) => (
          <rect
            key={i}
            x={68}
            y={poleTop + i * 6}
            width={6}
            height={6}
            fill={i % 2 === 0 ? '#d84335' : '#e8e4da'}
          />
        ))}
        {Array.from({ length: mastSegments }, (_, i) => (
          <rect
            key={i}
            x={59 - i * 3}
            y={poleTop + 5 + i * 8}
            width={24 + i * 6}
            height={2}
            fill="#8a93a8"
          />
        ))}
        <rect x={69} y={1} width={4} height={3} fill="#e2574c" className="tower-beacon" />
        <rect x={BLD_X - 5} y={mastBaseY} width={BLD_W + 10} height={4} fill={BRICK_DARK} />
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

      {/* Facade pillars */}
      <rect x={BLD_X - 4} y={mastBaseY} width={4} height={groundY - mastBaseY} fill={BRICK_DARK} />
      <rect x={BLD_X + BLD_W} y={mastBaseY} width={4} height={groundY - mastBaseY} fill={BRICK_DARK} />

      {model.floors
        .filter((floor) => floor.kind !== 'mast')
        .map(renderFloorContent)}

      {/* Lift shaft and car */}
      <rect
        x={SHAFT_X}
        y={bodyTop}
        width={SHAFT_W}
        height={bodyH}
        fill="#3a3040"
        pointerEvents="none"
      />
      <rect x={SHAFT_X + 2} y={bodyTop} width={1} height={bodyH} fill="#2b2333" pointerEvents="none" />
      <rect
        x={SHAFT_X + SHAFT_W - 3}
        y={bodyTop}
        width={1}
        height={bodyH}
        fill="#2b2333"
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
        <rect x={SHAFT_X + 1} y={0} width={SHAFT_W - 2} height={CAR_H} fill={LIFT_CAR} />
        <rect x={SHAFT_X + 1} y={0} width={SHAFT_W - 2} height={2} fill={LIFT_CAR_TOP} />
        <rect x={LIFT_X - 0.5} y={2} width={1} height={CAR_H - 2} fill={WOOD_DARK} />
      </g>

      {/* Walking employee */}
      <g
        data-testid="tower-char"
        data-phase={phase}
        data-level={char.level}
        className={isWalking ? 'tower-char tower-char-walking' : 'tower-char'}
        style={{
          transform: `translate(${char.x}px, ${charY}px)`,
          transitionDuration: `${moveDuration}ms`,
        }}
        pointerEvents="none"
      >
        <g transform={`scale(${char.facing},1)`}>
          <EmployeeSprite palette={EMPLOYEE_PALETTE} walking={isWalking} />
        </g>
      </g>

      {/* Ground: sidewalk and road */}
      <rect x={0} y={groundY} width={VIEW_W} height={3} fill="#9aa0a8" />
      <rect x={0} y={groundY + 3} width={VIEW_W} height={5} fill="#3a3f4a" />
      <rect x={4} y={groundY + 5} width={8} height={1} fill="#c9ccd2" />
      <rect x={124} y={groundY + 5} width={8} height={1} fill="#c9ccd2" />
    </svg>
  );
}