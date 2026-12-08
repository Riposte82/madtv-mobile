import type { Genre } from '../engine/types';

// Original palette, tuned for the dark schedule grid.
export const genreColors: Record<Genre, string> = {
  serie: '#5b8def',
  comedy: '#f2b134',
  action: '#e05656',
  drama: '#9a6fd0',
  thriller: '#c2447e',
  scifi: '#38bdf8',
  horror: '#a04a5a',
  documentary: '#7ba05b',
  news: '#94a3b8',
  sports: '#34d399',
  kids: '#fb923c',
  cartoon: '#f472b6',
  music: '#a78bfa',
  talk: '#8fa3bf',
  game: '#22d3ee',
  soap: '#d4a373',
  show: '#d9c85a',
};

export function genreColor(genre: Genre): string {
  return genreColors[genre] ?? '#64748b';
}