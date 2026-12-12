import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ROOM_ART,
  ROOM_GIMMICKS,
  TOWER_ART,
  TOWER_ART_LAYOUT,
  floorBand,
  floorBaselinePct,
  roomArtForFloor,
  roomArtLabel,
  roomArtPath,
  roofBand,
} from '../src/ui/tower/roomArt';
import type { RoomArtKey } from '../src/ui/tower/roomArt';
import { buildTowerModel } from '../src/ui/tower/towerModel';
import type { TowerFloor } from '../src/ui/tower/towerModel';
import { MAX_CHANNELS } from '../src/engine/config';
import { createEmptySchedule } from '../src/engine/schedule';
import type { Station } from '../src/engine/types';
import type { Translate } from '../src/ui/i18n';

const stubTranslate: Translate = (key) => key;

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

function floor(kind: TowerFloor['kind'], overrides: Partial<TowerFloor> = {}): TowerFloor {
  return {
    id: `${kind}-id`,
    kind,
    level: 0,
    walkable: kind !== 'mast',
    owned: kind !== 'channel',
    channelIndex: null,
    ...overrides,
  };
}

const ROOM_KEYS: RoomArtKey[] = ['player-office', 'boss-office', 'archive', 'schedule'];

describe('roomArtForFloor', () => {
  it('maps lobby and studio to the player office', () => {
    expect(roomArtForFloor(floor('lobby'))).toBe('player-office');
    expect(roomArtForFloor(floor('studio'))).toBe('player-office');
  });

  it('maps owned channels to schedule, archive and boss office in order', () => {
    expect(roomArtForFloor(floor('channel', { channelIndex: 0, owned: true }))).toBe('schedule');
    expect(roomArtForFloor(floor('channel', { channelIndex: 1, owned: true }))).toBe('archive');
    for (let index = 2; index < MAX_CHANNELS; index += 1) {
      expect(roomArtForFloor(floor('channel', { channelIndex: index, owned: true }))).toBe(
        'boss-office',
      );
    }
  });

  it('has no room for locked channels, the mast or unwalkable floors', () => {
    expect(roomArtForFloor(floor('channel', { channelIndex: 0, owned: false }))).toBeNull();
    expect(roomArtForFloor(floor('mast', { walkable: false }))).toBeNull();
    expect(roomArtForFloor(floor('lobby', { walkable: false }))).toBeNull();
  });

  it('matches the tower model for every floor of a full station', () => {
    const model = buildTowerModel(makeStation(MAX_CHANNELS));
    for (const towerFloor of model.floors) {
      const art = roomArtForFloor(towerFloor);
      if (towerFloor.kind === 'mast' || (towerFloor.kind === 'channel' && !towerFloor.owned)) {
        expect(art).toBeNull();
      } else {
        expect(ROOM_KEYS).toContain(art);
      }
    }
  });
});

describe('art paths and manifest', () => {
  interface ManifestEntry {
    file: string;
    dimensions: [number, number];
  }
  const manifest = JSON.parse(
    readFileSync(fileURLToPath(new URL('../public/assets/generated/manifest.json', import.meta.url)), 'utf8'),
  ) as Record<string, ManifestEntry>;

  it('points roomArtPath at the supplied generated files', () => {
    const scenes = ['tower', ...ROOM_KEYS] as const;
    for (const scene of scenes) {
      expect(roomArtPath(scene)).toBe(`/assets/generated/${scene}.webp`);
      expect(manifest[scene]?.file).toBe(`${scene}.webp`);
    }
  });

  it('keeps the coded artwork dimensions in sync with the manifest', () => {
    expect(manifest['tower']?.dimensions).toEqual([TOWER_ART.width, TOWER_ART.height]);
    for (const key of ROOM_KEYS) {
      expect(manifest[key]?.dimensions).toEqual([ROOM_ART.width, ROOM_ART.height]);
    }
  });

  it('ships every referenced artwork file', () => {
    const dir = fileURLToPath(new URL('../public/assets/generated/', import.meta.url));
    const scenes = ['tower', ...ROOM_KEYS];
    for (const scene of scenes) {
      expect(() => readFileSync(`${dir}${scene}.webp`)).not.toThrow();
    }
  });
});

describe('tower artwork layout', () => {
  it('keeps floor bands inside the artwork', () => {
    const model = buildTowerModel(makeStation(MAX_CHANNELS));
    for (const towerFloor of model.floors) {
      const band = floorBand(towerFloor.level);
      expect(band.x).toBeGreaterThanOrEqual(0);
      expect(band.y).toBeGreaterThanOrEqual(0);
      expect(band.x + band.w).toBeLessThanOrEqual(100);
      expect(band.y + band.h).toBeLessThanOrEqual(100);
      expect(floorBaselinePct(towerFloor.level)).toBeGreaterThan(0);
      expect(floorBaselinePct(towerFloor.level)).toBeLessThan(100);
    }
  });

  it('stacks bands from the ground upwards without overlap', () => {
    for (let level = 1; level < 5; level += 1) {
      const below = floorBand(level - 1);
      const above = floorBand(level);
      // Tolerance covers float rounding (e.g. 96 - 2*15.2 + 15.2).
      expect(above.y + above.h).toBeLessThanOrEqual(below.y + 1e-9);
      expect(floorBaselinePct(level)).toBeGreaterThan(floorBaselinePct(level - 1));
    }
  });

  it('puts the roof band above the top floor', () => {
    const top = floorBand(4);
    const roof = roofBand(4);
    expect(roof.y).toBe(0);
    expect(roof.y + roof.h).toBe(top.y);
  });

  it('places the lift shaft between facade edges and the door', () => {
    const { facade, shaft, door, liftX, doorX } = TOWER_ART_LAYOUT;
    expect(shaft.x).toBeGreaterThanOrEqual(facade.x);
    expect(shaft.x + shaft.w).toBeLessThanOrEqual(facade.x + facade.w);
    expect(door.x).toBeGreaterThanOrEqual(shaft.x + shaft.w);
    expect(door.x + door.w).toBeLessThanOrEqual(facade.x + facade.w);
    expect(liftX).toBeGreaterThanOrEqual(shaft.x);
    expect(doorX).toBeGreaterThanOrEqual(door.x);
    expect(doorX).toBeLessThanOrEqual(door.x + door.w);
  });
});

describe('room gimmicks', () => {
  it('gives every room at least two gimmicks with unique ids', () => {
    for (const key of ROOM_KEYS) {
      const gimmicks = ROOM_GIMMICKS[key];
      expect(gimmicks.length).toBeGreaterThanOrEqual(2);
      const ids = gimmicks.map((g) => g.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('keeps gimmick boxes inside the artwork with known effects', () => {
    const fx = new Set(['wobble', 'pop', 'shake', 'spin']);
    for (const key of ROOM_KEYS) {
      for (const g of ROOM_GIMMICKS[key]) {
        expect(fx).toContain(g.fx);
        expect(g.cx).toBeGreaterThanOrEqual(0);
        expect(g.cy).toBeGreaterThanOrEqual(0);
        expect(g.cx + g.w).toBeLessThanOrEqual(100);
        expect(g.cy + g.h).toBeLessThanOrEqual(100);
        expect(g.w).toBeGreaterThan(0);
        expect(g.h).toBeGreaterThan(0);
      }
    }
  });

  it('labels gimmicks and rooms through the translation table', () => {
    expect(roomArtLabel(stubTranslate, 'player-office')).toBe('room.playerOffice');
    expect(roomArtLabel(stubTranslate, 'boss-office')).toBe('room.bossOffice');
    expect(roomArtLabel(stubTranslate, 'archive')).toBe('room.archive');
    expect(roomArtLabel(stubTranslate, 'schedule')).toBe('room.schedule');
    for (const key of ROOM_KEYS) {
      for (const g of ROOM_GIMMICKS[key]) {
        expect(g.labelKey.startsWith('room.gimmick.')).toBe(true);
      }
    }
  });
});