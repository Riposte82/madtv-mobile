import type { Translate } from '../i18n';
import type { TowerFloor } from './towerModel';

export type RoomArtKey = 'player-office' | 'boss-office' | 'archive' | 'schedule' | 'studio' | 'sales';
/** Which room artwork a floor opens after the door crossing. null = no room. */
export function roomArtForFloor(floor: TowerFloor): RoomArtKey | null {
  if (!floor.walkable) return null;
  if (floor.kind === 'studio' || floor.kind === 'sales') return floor.kind;
  if (floor.kind === 'lobby') return 'player-office';
  if (floor.kind !== 'channel' || !floor.owned) return null;
  if (floor.channelIndex === 0) return 'schedule';
  if (floor.channelIndex === 1) return 'archive';
  return 'boss-office';
}

// All vertical distances are pixels in the same grid as the building art.
// Only the corridor length varies with the viewport. Doors and actors stay square-pixel.
export const HEIGHT = 216;
export const STOREY = 30;
export const GROUND = 212;
export const ROOF = GROUND - 6 * STOREY;

export function facadeSize(width: number, height: number) {
  const availableWidth = width * (width <= height ? .985 : .83);
  const h = Math.min(height, availableWidth * HEIGHT / 112);
  const units = 2 * Math.round(Math.min(availableWidth * HEIGHT / h, 480) / 2);
  return { units, w: units * h / HEIGHT, h };
}

export const floorY = (level: number) => GROUND - (level + 1) * STOREY;
export const floorBaselinePct = (level: number) => 100 - (floorY(level) + 27) * 100 / HEIGHT;
export function landing(width: number, level: number) {
  const facing = level % 2 === 0 ? 1 : -1;
  const door = Math.round(width * (level % 2 === 0 ? .755 : .245));
  return { door, facing, wait: door - facing * 13, windowX: width - door };
}

// Painted work objects, centred in the same 160 × 96 grid as the props.
// [route, x, y, width, height]. The label sits on the object's lower edge.
type WorkObject = readonly [
  Exclude<import('../App').ScreenId, 'building' | 'transmission'>, number, number, number, number,
];
export const WORK_OBJECTS: Record<RoomArtKey, WorkObject[]> = {
  sales: [['ads', 103, 37, 61, 48]],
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
  sales: [prop('phone', 'shake', 34, 69), prop('sample', 'wobble', 141, 77)],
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
  sales: 'room.sales',
  schedule: 'room.schedule',
};

export function roomArtLabel(t: Translate, key: RoomArtKey): string {
  return t(ROOM_LABEL_KEY[key]);
}
