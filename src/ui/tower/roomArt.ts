import type { Translate } from '../i18n';
import type { TowerFloor } from './towerModel';

export type RoomArtKey = 'player-office' | 'boss-office' | 'archive' | 'schedule' | 'studio';
/** Which room artwork a floor opens after the door crossing. null = no room. */
export function roomArtForFloor(floor: TowerFloor): RoomArtKey | null {
  if (!floor.walkable) return null;
  if (floor.kind === 'studio') return 'studio';
  if (floor.kind === 'lobby') return 'player-office';
  if (floor.kind !== 'channel' || !floor.owned) return null;
  if (floor.channelIndex === 0) return 'schedule';
  if (floor.channelIndex === 1) return 'archive';
  return 'boss-office';
}

// Match TowerArt’s five bays on the 180-unit grid.
export const TOWER_ART_LAYOUT = {
  groundPct: 172 / 1.8,
  bandHeightPct: 28 / 1.8,
  facade: { x: 6 / 1.8, w: 168 / 1.8 },
  shaft: { x: 19 / 1.8, w: 23 / 1.8 },
  door: { x: 92 / 1.8, w: 16 / 1.8, h: 19 / 1.8 },
  liftCar: { w: 21 / 1.8, h: 24 / 1.8 },
  liftX: 30.5 / 1.8,
  doorX: 100 / 1.8,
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
  return 100 - (band.y + band.h) + 3 / 1.8;
}

// Painted work objects, centred in the same 160 × 96 grid as the props.
// [route, x, y, width, height]. The label sits on the object's lower edge.
type WorkObject = readonly [
  Exclude<import('../App').ScreenId, 'building' | 'transmission'>, number, number, number, number,
];
export const WORK_OBJECTS: Record<RoomArtKey, WorkObject[]> = {
  'player-office': [
    ['stats', 24, 22, 40, 32], ['rivals', 73, 24, 40, 32],
    ['finance', 59, 74, 40, 32], ['ads', 101, 58, 40, 34],
  ],
  schedule: [['schedule', 80, 30, 76, 44], ['ads', 131, 72, 42, 38]],
  archive: [['market', 31, 23, 50, 36], ['schedule', 110, 28, 60, 40]],
  'boss-office': [['finance', 116, 67, 42, 30], ['stats', 72, 79, 40, 32]],
  studio: [['production', 66, 66, 44, 36], ['stats', 105, 76, 32, 32], ['market', 140, 74, 37, 36]],
};

export type GimmickFx = 'wobble' | 'pop' | 'shake' | 'spin';

export interface RoomGimmick {
  id: string;
  fx: GimmickFx;
  x: number;
  y: number;
  /** Centre position in percent of the room artwork. */
  cx: number;
  cy: number;
  w: number;
  h: number;
  labelKey: string;
}

// The SVG and each touch target share a single centre in 160 × 96 pixels.
function prop(id: string, fx: GimmickFx, x: number, y: number): RoomGimmick {
  return { id, fx, x, y, cx: x / 1.6, cy: y / 0.96, w: 26 / 1.6, h: 26 / 0.96,
    labelKey: 'room.gimmick.' + id };
}

export const ROOM_GIMMICKS: Record<RoomArtKey, RoomGimmick[]> = {
  'player-office': [prop('mug', 'wobble', 19, 56), prop('plant', 'pop', 137, 54)],
  schedule: [prop('calendar', 'shake', 16, 24), prop('clock', 'pop', 144, 24)],
  studio: [prop('camera', 'wobble', 30, 52), prop('light', 'pop', 63, 16)],
  archive: [prop('drawer', 'shake', 29, 60), prop('stamp', 'pop', 112, 62)],
  'boss-office': [prop('safe', 'spin', 136, 37), prop('trophy', 'wobble', 23, 32)],
};

const ROOM_LABEL_KEY: Record<RoomArtKey, string> = {
  'player-office': 'room.playerOffice',
  'boss-office': 'room.bossOffice',
  archive: 'room.archive',
  studio: 'tower.studio',
  schedule: 'room.schedule',
};

export function roomArtLabel(t: Translate, key: RoomArtKey): string {
  return t(ROOM_LABEL_KEY[key]);
}
