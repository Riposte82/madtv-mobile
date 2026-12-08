import type { DaypartId, Genre, LicenceScope, LicenceType, SegmentId } from '../engine/types';
import type { Translate } from './i18n';

export const genreLabel = (t: Translate, genre: Genre): string => t(`genre.${genre}`);

export const licenceLabel = (t: Translate, type: LicenceType): string => t(`licence.${type}`);

export const scopeLabel = (t: Translate, scope: LicenceScope): string => t(`scope.${scope}`);

export const segmentLabel = (t: Translate, segment: SegmentId): string => t(`segment.${segment}`);

export const daypartLabel = (t: Translate, daypart: DaypartId): string => t(`daypart.${daypart}`);