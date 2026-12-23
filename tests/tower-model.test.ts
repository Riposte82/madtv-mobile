import { describe, expect, it } from 'vitest';
import {
  LOBBY_FLOOR_ID,
  MAST_FLOOR_ID,
  MIN_RIDE_STEP_MS,
  RIDE_STEP_MS_PER_FLOOR,
  WALK_STEP_MS,
  WALK_TO_DOOR_MS,
  CROSS_DOOR_MS,
  buildTowerModel,
  defaultFloorId,
  floorById,
  floorLabel,
  onAirProgramme,
  planRoomEntry,
} from '../src/ui/tower/towerModel';
import { MAX_CHANNELS } from '../src/engine/config';
import { createEmptySchedule, placeProgramme } from '../src/engine/schedule';
import type { GameState, Station } from '../src/engine/types';
import type { Translate } from '../src/ui/i18n';

function makeStation(channels: number): Station {
  return {
    id: 0,
    name: 'Test',
    isPlayer: true,
    style: null,
    channels,
    towerLevel: 2,
    satellite: false,
    coverage: 0.2,
    schedule: createEmptySchedule(Math.max(channels, 1)),
    cash: 0,
    reputation: 50,
    negativeDays: 0,
    alive: true,
  };
}

const stubTranslate: Translate = (key, params) => {
  let text = key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
};

describe('tower model', () => {
  it('builds lobby, channel floors, studio, advertising and mast in stable order', () => {
    const model = buildTowerModel(makeStation(1));
    expect(model.floors.map((floor) => floor.kind)).toEqual([
      'lobby',
      'channel',
      'channel',
      'channel',
      'studio',
      'sales',
      'mast',
    ]);
    expect(model.floors.map((floor) => floor.level)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(model.floors.filter((floor) => floor.kind === 'channel' && floor.owned)).toHaveLength(
      1,
    );
  });

  it('marks only owned channel floors and non-mast floors as walkable', () => {
    const model = buildTowerModel(makeStation(2));
    for (const floor of model.floors) {
      if (floor.kind === 'channel') {
        expect(floor.walkable).toBe(true);
        expect(floor.owned).toBe(floor.channelIndex! < 2);
      } else if (floor.kind === 'mast') {
        expect(floor.walkable).toBe(false);
      } else {
        expect(floor.walkable).toBe(true);
        expect(floor.owned).toBe(true);
      }
    }
    expect(MAX_CHANNELS).toBe(3);
  });

  it('keeps floor positions stable regardless of purchased channels', () => {
    const one = buildTowerModel(makeStation(1));
    const all = buildTowerModel(makeStation(MAX_CHANNELS));
    expect(one.floors.map((floor) => floor.id)).toEqual(all.floors.map((floor) => floor.id));
    expect(one.floors.map((floor) => floor.level)).toEqual(all.floors.map((floor) => floor.level));
  });

  it('looks floors up by id and defaults to the lobby', () => {
    const model = buildTowerModel(makeStation(0));
    expect(defaultFloorId(model)).toBe(LOBBY_FLOOR_ID);
    expect(floorById(model, MAST_FLOOR_ID)?.kind).toBe('mast');
    expect(floorById(model, 'nope')).toBeNull();
  });

  it('labels floors for owned, locked, studio and mast kinds', () => {
    const model = buildTowerModel(makeStation(1));
    const lobby = floorById(model, LOBBY_FLOOR_ID)!;
    const owned = model.floors[1]!;
    const locked = model.floors[2]!;
    const studio = floorById(model, 'studio')!;
    const mast = floorById(model, MAST_FLOOR_ID)!;
    expect(floorLabel(stubTranslate, lobby)).toBe('tower.lobby');
    expect(floorLabel(stubTranslate, owned)).toBe('tower.channelFloor');
    expect(floorLabel(stubTranslate, locked)).toContain('tower.locked');
    expect(floorLabel(stubTranslate, studio)).toBe('tower.studio');
    expect(floorLabel(stubTranslate, mast)).toBe('tower.mast');
  });

  it('reports the on-air programme per channel or nothing when dark', () => {
    const station = makeStation(2);
    placeProgramme(station.schedule, 0, 2, 0, 30);
    const catalogue = [{ id: 0, title: 'Show', heldBy: station.id, inHouse: true }];
    const state = {
      day: 1,
      cell: 2,
      catalogue: catalogue as unknown as GameState['catalogue'],
    } as unknown as GameState;
    expect(onAirProgramme(state, station, 0)?.title).toBe('Show');
    expect(onAirProgramme(state, station, 1)).toBeNull();
  });
});

describe('planRoomEntry', () => {
  it('returns null on the same non-enterable floor', () => {
    expect(planRoomEntry({ level: 2, atDoor: false }, 2, false, false)).toBeNull();
    expect(planRoomEntry({ level: 0, atDoor: true }, 0, false, false)).toBeNull();
  });

  it('crosses only when already at the door on an enterable floor', () => {
    expect(planRoomEntry({ level: 1, atDoor: true }, 1, true, false)).toEqual([
      { phase: 'crossDoor', durationMs: CROSS_DOOR_MS },
    ]);
  });

  it('walks to the door first when not at it on an enterable floor', () => {
    expect(planRoomEntry({ level: 1, atDoor: false }, 1, true, false)).toEqual([
      { phase: 'walkToDoor', durationMs: WALK_TO_DOOR_MS },
      { phase: 'crossDoor', durationMs: CROSS_DOOR_MS },
    ]);
  });

  it('plans walk-in, ride, walk-to-door and crossing for enterable floors', () => {
    const steps = planRoomEntry({ level: 0, atDoor: true }, 3, true, false);
    expect(steps?.map((step) => step.phase)).toEqual([
      'walkIn',
      'ride',
      'walkToDoor',
      'crossDoor',
    ]);
    expect(steps?.[0]?.durationMs).toBe(WALK_STEP_MS);
    expect(steps?.[1]?.durationMs).toBe(3 * RIDE_STEP_MS_PER_FLOOR);
    expect(steps?.[2]?.durationMs).toBe(WALK_TO_DOOR_MS);
    expect(steps?.[3]?.durationMs).toBe(CROSS_DOOR_MS);
  });

  it('stops at the lift on non-enterable floors without door steps', () => {
    const steps = planRoomEntry({ level: 0, atDoor: true }, 2, false, false);
    expect(steps?.map((step) => step.phase)).toEqual(['walkIn', 'ride']);
  });

  it('applies a minimum ride duration for adjacent floors', () => {
    const steps = planRoomEntry({ level: 1, atDoor: false }, 2, false, false);
    expect(steps?.[1]?.durationMs).toBe(MIN_RIDE_STEP_MS);
  });

  it('plans a full journey for downward moves too', () => {
    const steps = planRoomEntry({ level: 4, atDoor: true }, 0, true, false);
    expect(steps?.map((step) => step.phase)).toEqual([
      'walkIn',
      'ride',
      'walkToDoor',
      'crossDoor',
    ]);
    expect(steps?.[1]?.durationMs).toBe(4 * RIDE_STEP_MS_PER_FLOOR);
  });

  it('returns an empty plan for reduced motion', () => {
    expect(planRoomEntry({ level: 0, atDoor: true }, 3, true, true)).toEqual([]);
    expect(planRoomEntry({ level: 1, atDoor: false }, 1, true, true)).toEqual([]);
  });
});
