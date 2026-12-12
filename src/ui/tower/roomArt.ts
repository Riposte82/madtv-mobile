// Mapping from tower floors to the supplied generated artwork (INTEGRATION.md):
// tower.webp shows closed doors only; entering a floor opens the matching
// room interior. Overlay coordinates below are PROVISIONAL: vision tooling is
// unavailable in this environment, so all percentage boxes are estimates from
// the design brief and must be re-checked against the rendered images during
// visual review. Image dimensions are synced with
// public/assets/generated/manifest.json and asserted in tests/room-art.test.ts.
import type { Translate } from '../i18n';
import type { TowerFloor } from './towerModel';

export type RoomArtKey = 'player-office' | 'boss-office' | 'archive' | 'schedule';
export type SceneArtKey = RoomArtKey | 'tower';

export const TOWER_ART = { width: 1448, height: 922 };
export const ROOM_ART = { width: 1448, height: 907 };

export function roomArtPath(key: SceneArtKey): string {
  return `/assets/generated/${key}.webp`;
}

/** Which room artwork a floor opens after the door crossing. null = no room. */
export function roomArtForFloor(floor: TowerFloor): RoomArtKey | null {
  if (!floor.walkable) return null;
  if (floor.kind === 'lobby' || floor.kind === 'studio') return 'player-office';
  if (floor.kind !== 'channel' || !floor.owned) return null;
  if (floor.channelIndex === 0) return 'schedule';
  if (floor.channelIndex === 1) return 'archive';
  return 'boss-office';
}

// Provisional tower.webp layout in percent (top-left origin).
export const TOWER_ART_LAYOUT = {
  groundPct: 96,
  bandHeightPct: 15.2,
  facade: { x: 30, w: 40 },
  shaft: { x: 47.5, w: 5 },
  door: { x: 57, w: 9 },
  liftCar: { w: 6, h: 10 },
  liftX: 50,
  doorX: 61.5,
} as const;

export interface TowerArtBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function floorBand(level: number): TowerArtBox {
  return {
    x: TOWER_ART_LAYOUT.facade.x,
    y: TOWER_ART_LAYOUT.groundPct - (level + 1) * TOWER_ART_LAYOUT.bandHeightPct,
    w: TOWER_ART_LAYOUT.facade.w,
    h: TOWER_ART_LAYOUT.bandHeightPct,
  };
}

/** Band above the top floor (transmitter mast / roof). */
export function roofBand(studioLevel: number): TowerArtBox {
  return {
    x: TOWER_ART_LAYOUT.facade.x,
    y: 0,
    w: TOWER_ART_LAYOUT.facade.w,
    h: floorBand(studioLevel).y,
  };
}

/** Percent from the bottom where a floor's walking line sits. */
export function floorBaselinePct(level: number): number {
  const band = floorBand(level);
  return 100 - (band.y + band.h);
}

export type GimmickFx = 'wobble' | 'pop' | 'shake' | 'spin';

export interface RoomGimmick {
  id: string;
  fx: GimmickFx;
  /** Centre position in percent of the room artwork. */
  cx: number;
  cy: number;
  w: number;
  h: number;
  labelKey: string;
}

// Provisional hitboxes over the room artwork (see header note). Each room has
// at least two quirky gimmicks as required by the design.
export const ROOM_GIMMICKS: Record<RoomArtKey, RoomGimmick[]> = {
  'player-office': [
    { id: 'mug', fx: 'wobble', cx: 22, cy: 60, w: 7, h: 12, labelKey: 'room.gimmick.mug' },
    { id: 'plant', fx: 'pop', cx: 76, cy: 55, w: 9, h: 16, labelKey: 'room.gimmick.plant' },
  ],
  schedule: [
    { id: 'calendar', fx: 'shake', cx: 18, cy: 26, w: 9, h: 14, labelKey: 'room.gimmick.calendar' },
    { id: 'clock', fx: 'spin', cx: 82, cy: 16, w: 7, h: 12, labelKey: 'room.gimmick.clock' },
  ],
  archive: [
    { id: 'drawer', fx: 'shake', cx: 28, cy: 48, w: 10, h: 12, labelKey: 'room.gimmick.drawer' },
    // cy kept clear of the room-exit button at 320 px width.
    { id: 'stamp', fx: 'pop', cx: 64, cy: 58, w: 6, h: 10, labelKey: 'room.gimmick.stamp' },
  ],
  'boss-office': [
    { id: 'safe', fx: 'spin', cx: 78, cy: 55, w: 10, h: 14, labelKey: 'room.gimmick.safe' },
    { id: 'trophy', fx: 'wobble', cx: 20, cy: 34, w: 7, h: 12, labelKey: 'room.gimmick.trophy' },
  ],
};

const ROOM_LABEL_KEY: Record<RoomArtKey, string> = {
  'player-office': 'room.playerOffice',
  'boss-office': 'room.bossOffice',
  archive: 'room.archive',
  schedule: 'room.schedule',
};

export function roomArtLabel(t: Translate, key: RoomArtKey): string {
  return t(ROOM_LABEL_KEY[key]);
}