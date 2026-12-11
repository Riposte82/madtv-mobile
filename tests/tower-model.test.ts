import { describe, expect, it } from 'vitest';
import {
  LOBBY_FLOOR_ID,
  MAST_FLOOR_ID,
  MIN_RIDE_STEP_MS,
  RIDE_STEP_MS_PER_FLOOR,
  WALK_STEP_MS,
  buildTowerModel,
  defaultFloorId,
  floorById,
  floorLabel,
  onAirProgramme,
  planJourney,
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
  it('builds lobby, channel floors, studio and mast in stable order', () => {
    const model = buildTowerModel(makeStation(1));
    expect(model.floors.map((floor) => floor.kind)).toEqual([
      'lobby',
      'channel',
      'channel',
      'channel',
      'studio',
      'mast',
    ]);
    expect(model.floors.map((floor) => floor.level)).toEqual([0, 1, 2, 3, 4, 5]);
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

describe('planJourney', () => {
  it('returns null when already on the target floor', () => {
    expect(planJourney(2, 2, false)).toBeNull();
  });

  it('plans walk-in, ride and walk-out with duration scaling', () => {
    const steps = planJourney(0, 3, false);
    expect(steps?.map((step) => step.phase)).toEqual(['walkIn', 'ride', 'walkOut']);
    expect(steps?.[0]?.durationMs).toBe(WALK_STEP_MS);
    expect(steps?.[1]?.durationMs).toBe(3 * RIDE_STEP_MS_PER_FLOOR);
    expect(steps?.[2]?.durationMs).toBe(WALK_STEP_MS);
  });

  it('applies a minimum ride duration for adjacent floors', () => {
    const steps = planJourney(1, 2, false);
    expect(steps?.[1]?.durationMs).toBe(MIN_RIDE_STEP_MS);
  });

  it('plans a full journey for downward moves too', () => {
    const steps = planJourney(4, 0, false);
    expect(steps?.map((step) => step.phase)).toEqual(['walkIn', 'ride', 'walkOut']);
    expect(steps?.[1]?.durationMs).toBe(4 * RIDE_STEP_MS_PER_FLOOR);
  });

  it('returns an empty plan for reduced motion', () => {
    expect(planJourney(0, 3, true)).toEqual([]);
  });
});