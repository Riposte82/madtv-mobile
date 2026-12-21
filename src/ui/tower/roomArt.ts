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
  facade: { x: 2, w: 96 },
  shaft: { x: 47.5, w: 5 },
  door: { x: 59, w: 10 },
  liftCar: { w: 6, h: 10 },
  liftX: 50,
  doorX: 63.5,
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


export const ROOM_GIMMICKS: Record<RoomArtKey, RoomGimmick[]> = {
  'player-office': [
    { id: 'mug', fx: 'wobble', cx: 22, cy: 60, w: 7, h: 12, labelKey: 'room.gimmick.mug' },
    { id: 'plant', fx: 'pop', cx: 76, cy: 55, w: 9, h: 16, labelKey: 'room.gimmick.plant' },
  ],
  schedule: [
    { id: 'calendar', fx: 'shake', cx: 18, cy: 26, w: 9, h: 14, labelKey: 'room.gimmick.calendar' },
    { id: 'clock', fx: 'spin', cx: 82, cy: 16, w: 7, h: 12, labelKey: 'room.gimmick.clock' },
  ],
  studio: [
    { id: 'camera', fx: 'wobble', cx: 28, cy: 60, w: 10, h: 12, labelKey: 'room.gimmick.camera' },
    { id: 'light', fx: 'pop', cx: 65, cy: 22, w: 9, h: 14, labelKey: 'room.gimmick.light' },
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
  studio: 'tower.studio',
  schedule: 'room.schedule',
};

export function roomArtLabel(t: Translate, key: RoomArtKey): string {
  return t(ROOM_LABEL_KEY[key]);
}