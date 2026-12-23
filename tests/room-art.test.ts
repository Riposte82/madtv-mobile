import { describe, expect, it } from 'vitest';
import {
  ROOM_GIMMICKS,
  WORK_OBJECTS,
  facadeSize, floorY, landing, HEIGHT, ROOF, STOREY,
  floorBaselinePct,
  roomArtForFloor,
  roomArtLabel,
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

const ROOM_KEYS: RoomArtKey[] = ['player-office', 'boss-office', 'archive', 'schedule', 'studio', 'sales'];

describe('roomArtForFloor', () => {
  it('uses distinct lobby and production rooms', () => {
    expect(roomArtForFloor(floor('lobby'))).toBe('player-office');
    expect(roomArtForFloor(floor('studio'))).toBe('studio');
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

describe('tower artwork layout', () => {
  it('extends the corridors and keeps the aspect of the doors and actors', () => {
    for (const [width, height] of [[320, 454], [390, 728], [844, 316], [1280, 638]] as const) {
      const facade = facadeSize(width, height);
      expect(facade.w).toBeLessThanOrEqual(width);
      expect(facade.h).toBeLessThanOrEqual(height);
      expect(facade.w / facade.units).toBeCloseTo(facade.h / HEIGHT);
      expect(facade.h).toBeGreaterThan(height * .9);
      expect(facade.w).toBeGreaterThan(width * .78);
    }
  });

  it('stacks all walkable floors below the roof', () => {
    const model = buildTowerModel(makeStation(MAX_CHANNELS));
    expect(floorY(model.maxLevel)).toBe(ROOF);
    for (let level = 1; level <= model.maxLevel; level++) {
      expect(floorY(level) + STOREY).toBe(floorY(level - 1));
      expect(floorBaselinePct(level)).toBeGreaterThan(floorBaselinePct(level - 1));
    }
  });

  it('keeps waiting actors on the door side of the lift in both wings', () => {
    for (const width of [112, 150, 280, 480]) {
      for (let level = 0; level < 6; level++) {
        const { wait, door, facing } = landing(width, level);
        expect(wait + 13 * facing).toBe(door);
        expect((wait - width/2) * facing).toBeGreaterThan(11);
        expect(Math.abs(door - width/2)).toBeGreaterThan(21);
      }
    }
  });

  it('provides every essential office tool before expansion', () => {
    const model = buildTowerModel(makeStation(2));
    const routes = new Set(model.floors.flatMap(f => {
      const key = roomArtForFloor(f);
      return key ? WORK_OBJECTS[key].map(([route]) => route) : [];
    }));
    expect([...routes].sort()).toEqual(['ads', 'finance', 'market', 'production', 'rivals', 'schedule', 'stats']);
    expect(model.floors.find(f => f.kind === 'mast')?.owned).toBe(true);
    expect(model.floors.find(f => f.kind === 'sales')?.owned).toBe(true);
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
        expect(g.cx - g.w / 2).toBeGreaterThanOrEqual(0);
        expect(g.cy - g.h / 2).toBeGreaterThanOrEqual(0);
        expect(g.cx + g.w / 2).toBeLessThanOrEqual(100);
        expect(g.cy + g.h / 2).toBeLessThanOrEqual(100);
        expect(g.w).toBeGreaterThan(0);
        expect(g.h).toBeGreaterThan(0);
      }
    }
  });

  it('centres the hit areas on the painted pixels and keeps them disjoint at 320px', () => {
    for (const key of ROOM_KEYS) {
      const boxes = ROOM_GIMMICKS[key].map(g => {
        expect(g.cx * 1.6).toBeCloseTo(g.x);
        expect(g.cy * .96).toBeCloseTo(g.y);
        return { x: g.cx * 3, y: g.cy * 1.8, w: Math.max(g.w * 3, 44), h: Math.max(g.h * 1.8, 44) };
      });
      for (const [, x, y, w, h] of WORK_OBJECTS[key]) {
        const scale = 300 / 160;
        boxes.push({ x: x * scale, y: y * scale, w: Math.max(w * scale, 44), h: Math.max(h * scale, 44) });
      }
      boxes.forEach((box, i) => {
        expect(box.x - box.w / 2).toBeGreaterThanOrEqual(0);
        expect(box.y - box.h / 2).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w / 2).toBeLessThanOrEqual(300);
        expect(box.y + box.h / 2).toBeLessThanOrEqual(180);
        for (const other of boxes.slice(0, i)) {
          expect(Math.abs(other.x - box.x) >= (box.w + other.w) / 2 ||
            Math.abs(other.y - box.y) >= (box.h + other.h) / 2, `${key} box ${i} overlaps ${boxes.indexOf(other)}`).toBe(true);
        }
      });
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
