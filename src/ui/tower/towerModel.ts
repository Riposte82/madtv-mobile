// Pure, UI-side derivation of the Senderhaus floor layout and the character
// journey plan. No DOM and no timers here so the layout logic stays testable;
// TowerView.tsx owns rendering and animation. The engine and save format are
// untouched.
import { MAX_CHANNELS } from '../../engine/config';
import { blockAt } from '../../engine/schedule';
import type { GameState, Programme, Station } from '../../engine/types';
import type { Translate } from '../i18n';

export type FloorKind = 'lobby' | 'channel' | 'studio' | 'sales' | 'mast';

export interface TowerFloor {
  id: string;
  kind: FloorKind;
  // Height above ground; 0 is the lobby. The mast sits above the top floor.
  level: number;
  // 0-based channel index for channel floors, null otherwise.
  channelIndex: number | null;
  owned: boolean;
  // The mast is selectable but the character does not ride up there.
  walkable: boolean;
}

export interface TowerModel {
  // Bottom to top: lobby, channel floors, studio, sales, mast.
  floors: TowerFloor[];
  maxLevel: number;
}

export const MAST_FLOOR_ID = 'mast';
export const LOBBY_FLOOR_ID = 'lobby';

export function buildTowerModel(station: Station): TowerModel {
  const floors: TowerFloor[] = [
    { id: LOBBY_FLOOR_ID, kind: 'lobby', level: 0, channelIndex: null, owned: true, walkable: true },
  ];
  for (let index = 0; index < MAX_CHANNELS; index += 1) {
    floors.push({
      id: `channel-${index}`,
      kind: 'channel',
      level: index + 1,
      channelIndex: index,
      owned: index < station.channels,
      walkable: true,
    });
  }
  const studioLevel = MAX_CHANNELS + 1;
  floors.push({
    id: 'studio',
    kind: 'studio',
    level: studioLevel,
    channelIndex: null,
    owned: true,
    walkable: true,
  });
  floors.push({
    id: 'sales', kind: 'sales', level: studioLevel + 1,
    channelIndex: null, owned: true, walkable: true,
  });
  floors.push({
    id: MAST_FLOOR_ID,
    kind: 'mast',
    level: studioLevel + 2,
    channelIndex: null,
    owned: true,
    walkable: false,
  });
  return { floors, maxLevel: studioLevel + 1 };
}

export function floorById(model: TowerModel, id: string): TowerFloor | null {
  return model.floors.find((floor) => floor.id === id) ?? null;
}

export function defaultFloorId(model: TowerModel): string {
  return LOBBY_FLOOR_ID;
}

export function floorLabel(t: Translate, floor: TowerFloor): string {
  if (floor.kind === 'lobby') return t('tower.lobby');
  if (floor.kind === 'studio') return t('tower.studio');
  if (floor.kind === 'sales') return t('room.sales');
  if (floor.kind === 'mast') return t('tower.mast');
  const name = t('tower.channelFloor', { n: (floor.channelIndex ?? 0) + 1 });
  return floor.owned ? name : `${name} · ${t('tower.locked')}`;
}

// On-air programme for a channel at the current cell, or null when dark.
export function onAirProgramme(
  state: GameState,
  station: Station,
  channelIndex: number,
): Programme | null {
  const block = blockAt(station.schedule, channelIndex, state.cell);
  if (!block || block.programmeId < 0) return null;
  return state.catalogue[block.programmeId] ?? null;
}

// Room entry happens only after the character walks to the door on the target
// floor and crosses it; the room opens when the crossing completes.
export type JourneyPhase = 'walkIn' | 'ride' | 'walkToDoor' | 'crossDoor';

export interface JourneyStep {
  phase: JourneyPhase;
  durationMs: number;
}

export const WALK_STEP_MS = 760;
export const RIDE_STEP_MS_PER_FLOOR = 220;
export const MIN_RIDE_STEP_MS = 260;
export const WALK_TO_DOOR_MS = 720;
export const CROSS_DOOR_MS = 800;

export interface JourneyOrigin {
  level: number;
  // Whether the character currently stands at the door on `level`.
  atDoor: boolean;
}

// Plans walk → lift → walk-to-door → door-cross for the target floor. Returns
// null when there is nothing to do (same floor without a room to enter) and an
// empty plan for reduced motion (the view then jumps straight to the target
// floor and opens it).
export function planRoomEntry(
  from: JourneyOrigin,
  toLevel: number,
  enterable: boolean,
  reducedMotion: boolean,
): JourneyStep[] | null {
  const moving = from.level !== toLevel;
  if (!moving) {
    if (!enterable) return null;
    if (from.atDoor) return reducedMotion ? [] : [{ phase: 'crossDoor', durationMs: CROSS_DOOR_MS }];
    return reducedMotion
      ? []
      : [
          { phase: 'walkToDoor', durationMs: WALK_TO_DOOR_MS },
          { phase: 'crossDoor', durationMs: CROSS_DOOR_MS },
        ];
  }
  if (reducedMotion) return [];
  const steps: JourneyStep[] = [
    { phase: 'walkIn', durationMs: WALK_STEP_MS },
    {
      phase: 'ride',
      durationMs: Math.max(
        MIN_RIDE_STEP_MS,
        Math.abs(toLevel - from.level) * RIDE_STEP_MS_PER_FLOOR,
      ),
    },
  ];
  if (enterable) {
    steps.push({ phase: 'walkToDoor', durationMs: WALK_TO_DOOR_MS });
    steps.push({ phase: 'crossDoor', durationMs: CROSS_DOOR_MS });
  }
  return steps;
}
