import { memo } from 'react';
import { useGame } from '../../app/GameProvider';
import type { RoomArtKey } from './roomArt';

// The small canvas is a north-coast broadcast studio overlooking a harbour.
// All coordinates are local to the SVG, including the console and signal lamps.
const colours = ['#6cddce', '#ffbc62', '#fa7974', '#a8abff', '#85d895'];

function Harbour({ night }: { night: boolean }) {
  return <>
    <path fill={night ? '#324266' : '#dc7264'} d="M0 0h180v60H0z" />
    <path fill={night ? '#625281' : '#ffae69'} d="M0 16h180v36H0z" />
    <circle cx="128" cy="21" r="10" fill={night ? '#bce6ed' : '#ffe997'} />
    <path stroke="#ffdbad" strokeWidth="2" d="M12 14h22m-8-3h14m55 13h15m23-6h21" />
    <path fill="#343450" d="M0 29h15v-6h8v8h14v-5h10v7h44v-6h15v6h6v-3h6v5h24v-8h8v6h15V21h9v8h6v11H0z" />
    <path fill="#21566c" d="M0 39h180v20H0z" />
    <path stroke="#89c5c6" d="M0 43h38m-20 3h7m87-4h23m-20 3h14m-7 3h6m17-5h32" />
    <path fill="#feeed1" d="M151 37l2-20h4l2 20z" />
    <path fill="#bf4546" d="M152 25h6v5h-6zm-1-8h8v4h-8zm1-6h6v3h-6z" />
    <path fill="#ffe576" d="M153 14h4v3h-4z" />
    <path stroke="#392836" strokeWidth="3" d="M0 5h180M0 49h180M16 0v50m88-50v50m67-50v50" />
  </>;
}

function Monitor({ x, y, bars }: { x: number; y: number; bars: boolean }) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill="#13182a" d="M0 0h38v27H0z" />
    <path fill="#6f7588" d="M1 1h36v23H1z" />
    <path fill="#1e303b" d="M3 3h28v18H3z" />
    {colours.map((c, i) => <rect key={c} fill={c} x={5 + i * 5} width="5"
      y={bars ? 5 : 6 + (i * 3) % 9} height={bars ? 13 : 3} />)}
    <path fill="#ffcf4f" d="M33 16h2v2h-2z" />
    <path fill="#2c293a" d="M33 5h2v6h-2z" />
  </g>;
}

export const StudioArt = memo(function StudioArt({ room, night }: { room: RoomArtKey; night: boolean }) {
  const accent = { archive: '#dc9755', schedule: '#3eafb7', 'boss-office': '#9671aa',
    'player-office': '#84b761', studio: '#e76069' }[room];
  return <svg className="room-art-bg" viewBox="0 0 180 90" aria-hidden="true" shapeRendering="crispEdges">
    <Harbour night={night} />
    <path fill="#432e42" d="M0 50h180v40H0z" />
    <path fill={accent} d="M0 50h180v4H0zM0 0h9v50H0zM175 0h5v50h-5z" />
    {room === 'archive' ? [0,1,2].map((row) =>
      <g key={row} transform={`translate(12 ${row*16+5})`}>
        <rect width="90" height="16" fill="#362034" />
        {Array.from({ length: 14 }, (_, i) =>
          <rect key={i} x={3+6*i} y="2" width="5" height="12" fill={colours[(i+2*row)%5]} />)}
        <path stroke="#714045" strokeWidth="3" d="M0 8h90" />
      </g>) : room === 'studio' ? <>
        <path fill="#9c3549" d="M10 6h90v45H10z" />
        <path fill="#ffe27a" d="M30 7h3v7h-3zm41 0h3v7h-3z" />
        <path fill="#ff9782" d="M30 14h3l24 36H12zm41 0h3l20 36H49z" />
        <path fill="#232536" d="M43 24h24v15H43zm24 3 12-4v17l-12-5zM52 39h5v16h-5z" />
        <circle cx="48" cy="29" r="2" fill="#ff5252" />
      </> : room === 'player-office' ? <>
        <path fill="#775049" d="M25 14h39v34H25z" />
        <path stroke="#e0a669" strokeWidth="2" d="M27 21h34M27 30h34M27 39h34" />
        <path fill="#e0a669" d="M41 24h7v3h-7zm0 9h7v3h-7zm0 9h7v3h-7z" />
        <path fill="#449973" d="M76 37V24H65v-8h8v4h5V9h5v19h5v-6h8v9H82v6z" />
        <path fill="#ec8965" d="M72 36h16v13H72z" />
      </> : <>
        <Monitor x={22} y={23} bars={room !== 'boss-office'} />
        <Monitor x={62} y={23} bars={false} />
        {room === 'boss-office' && <path fill="#f3cc5b" d="M19 11h81v8H19z" />}
      </>}
    <path fill="#261d2e" d="M0 62h180v24H0z" />
    <path fill="#9f5d44" d="M0 58h180v6H0zM0 84h180v6H0z" />
    <path fill="#633f40" d="M4 64h19v18H4zM94 64h19v18H94zM120 64h54v18h-54z" />
    {Array.from({ length: 10 }, (_, i) =>
      <g key={i} transform={`translate(${28+6*i} 65)`}>
        <path stroke="#767385" strokeWidth="2" d="M2 0v16" />
        <rect width="5" height="4" y={i*7%12} fill={colours[i%5]} />
      </g>)}
    <path fill="#262438" d="M119 59v-7h4V36h4v-4h14v5h3v13h-6v9z" />
    <path fill="#f7ad79" d="M126 39h11v4h3v3h-3v4h-11z" />
    <path fill="#14162b" d="M134 41h2v3h-2z" />
    <path fill={accent} d="M120 58v-7h19v4h4v4zM123 36h17v3h-17z" />
    <path stroke="#161c2d" strokeWidth="2" fill="none" d="M122 44v-9h3v-4h15v4h3v10h-3v3h-8" />
    <path fill="#f7cf71" d="M139 40h5v6h-5zM134 47h2v2h-2z" />
  </svg>;
});

export function DeskScene() {
  const { state } = useGame();
  return <div className="desk-scene"><StudioArt room="schedule" night={state.cell < 14 || state.cell >= 40} /></div>;
}

export function TowerArt({ night }: { night: boolean }) {
  return <svg className="tower-art-bg" viewBox="0 0 180 180" preserveAspectRatio="none" aria-hidden="true" shapeRendering="crispEdges">
    <Harbour night={night} />
    <path fill="#1c243a" d="M0 54h180v126H0zM87 36l4-34 5 34z" />
    <path stroke="#f8a958" strokeWidth="2" d="M85 22h12M87 16h9M89 9h5" />
    <circle cx="91" cy="4" r="3" fill="#ff6669" />
    {colours.map((c, i) => <g key={c} transform={`translate(3 ${32+i*28})`}>
      <path fill="#332734" d="M0 0h174v28H0z" />
      <path fill={c} d="M0 1h174v2H0zM2 5h2v20H2zM80 5h14v21H80zM104 6h16v20h-16z" />
      <path fill="#191c2e" d="M81 6h12v20H81zM106 8h12v18h-12zM126 6h42v16h-42z" />
      <path fill="#696079" d="M107 9h10v16h-10zM125 22h44v2h-44z" />
      <path fill="#ffe584" d="M108 16h2v3h-2zM64 5h10v2H64z" />
      {Array.from({ length: 6 }, (_, j) =>
        <rect key={j} x={129+j*6} y={10+(i*j)%5} width="4" height={10-(i*j)%5} fill={colours[(j+i)%5]} />)}
    </g>)}
  </svg>;
}

const paths: Record<string, string> = {
  mug: 'M3 6h13v13H3zm13 2h4v7h-4zM6 1h2v3H6zm5 0h2v3h-2z',
  plant: 'M5 14h12v7H5zm4-1V9H4V3h5v4h2V1h4v5h4v5h-6v2z',
  calendar: 'M3 4h16v16H3zM6 1h2v5H6zm8 0h2v5h-2zM5 9v8h12V9z',
  clock: 'M3 3h16v16H3zM5 5v12h12V5zm5 1h2v5h4v2h-6z',
  drawer: 'M2 3h18v7H2zm0 9h18v7H2zM9 5v2h4V5zm0 9v2h4v-2z',
  stamp: 'M8 3h6v6h-1v3h5v4H4v-4h5V9H8zM3 18h16v2H3z',
  safe: 'M2 2h18v18H2zM5 5v12h12V5zm4 4h4v4H9z',
  trophy: 'M5 2h12v9h-3v2h-2v4h5v3H5v-3h5v-4H8v-2H5z',
  camera: 'M2 6h12v11H2zm13 3 5-3v11l-5-3z',
  light: 'M6 2h10v10h-3v4H9v-4H6zm3 16h4v2H9z',
};

export function Prop({ id }: { id: string }) {
  return <svg viewBox="0 0 22 22" aria-hidden="true" fill="currentColor">
    <path d={paths[id]} fillRule="evenodd" />
  </svg>;
}
