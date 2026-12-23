import { memo } from 'react';
import { HEIGHT, floorY, landing } from './roomArt';

// Signal House. Integer coordinates, stepped silhouettes and a shared ink.
export const palette = {
  ink: '#201d39', plum: '#463453', wood: '#884556', red: '#d34a50',
  poppy: '#ff7857', peach: '#ffb17a', gold: '#ffcf58', cream: '#fff1c0',
  teal: '#19717a', mint: '#5ad5b2', ice: '#b7eee2', blue: '#397eaa',
  steel: '#475a81', fog: '#91b0c6', iris: '#8170ae', pink: '#ff97ab',
};
const { ink, plum, wood, red, poppy, peach, gold, cream, teal, mint, ice, blue, steel, fog, iris, pink } = palette;

export function Coast({ night }: { night: boolean }) {
  return <>
    <path fill={night ? '#34345d' : '#66bad5'} d="M0 0h180v180H0z"/>
    <path fill={night ? iris : '#ffcf90'} d="M0 17h180v163H0z"/>
    <path fill={cream} d="M151 4h8v2h2v8h-2v2h-8v-2h-2V6h2z"/>
    <path fill={night ? ice : cream} d={night
      ? 'M9 10h1v1H9zM48 4h2v1h-2zM95 6h1v1h-1zM142 10h2v2h-2zM172 3h1v2h-1z'
      : 'M3 13h8v-3h10v2h6v3H3zM124 11h7V8h12v2h12v3h-31zM163 18h6v-2h11v4h-17z'}/>
    <path fill={steel} d="M0 34h6v-6h9v4h3v-4h14v5h43v-7h12v4h22v-6h9v7h7v-4h9v8h29v-8h8v-5h5v12h4v146H0z"/>
    <path fill={gold} d="M1 38h3v2H1zM172 27h2v3h-2zM177 38h2v2h-2zM126 30h2v2h-2z"/>
    <path fill={teal} d="M0 44h180v136H0z"/>
    <path fill={mint} d="M1 47h38v1H1zM112 48h30v1h-30zM144 45h32v1h-32zM137 52h18v1h-18zM167 63h13v1h-13zM0 70h12v1H0z"/>
    <path fill={cream} d="M145 42h10V22h-10zM135 37h6v-9h-1v3h-2v3h-3z"/>
    <path fill={red} d="M144 19h12v4h-12zM145 28h10v5h-10zM133 38h10v2h-10z"/>
    <path fill={ink} d="M140 41h20v3h-20zM144 23h12v4h-12z"/>
    <path fill={gold} className="beacon" d="M147 23h6v3h-6z"/>
  </>;
}

export function Signal({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>
    {[poppy, gold, mint].map((c, i) =>
      <rect key={c} fill={c} x={i*5} y={8-4*i} width="3" height={4+i*4}/>)}
  </g>;
}

// The opposite wing is a window into the department on each landing.
function Workshop({ level, locked, width }: { level: number; locked: boolean; width: number }) {
  const color = trims[level]!;
  return <g>
    <rect x={-width/2} y="3" width={width} height="21" fill={ink}/>
    <rect x={-width/2+1} y="4" width={width-2} height="17" fill={plum}/>
    <rect x={-width/2} y="22" width={width} height="1" fill={color}/>
    {locked ? <>
      {[-14, 0, 14].map(x => <g key={x} transform={`translate(${x} 0)`}>
        <path fill={wood} d="M-6 10H6v11H-6z"/><path fill={peach} d="M-6 10H6v2H-6zM-1 12h2v9h-2z"/>
      </g>)}
      <rect x={-width/2} y="16" width={width} height="3" fill="url(#hazard)"/>
    </> : level === 5 ? <>
      <path fill={red} d="M-17 8h4V6h6v2h4v11h-14z"/>
      <path fill={cream} d="M-16 12h12v3h-12zM0 10h4V8h5V6h4v12h-3v-2H7v-2H4v4H2v-4H0zM15 10h2v3h-2z"/>
      <path fill={gold} d="M-15 9h3v2h-3zM-8 16h3v2h-3zM15 6h2v2h-2z"/>
    </> : level === 4 ? <>
      <path fill={red} d="M-18 4h7v10h-3v7h-4zM11 4h7v17h-4v-7h-3z"/>
      <path fill={ice} d="M-8 7H4v9H-8zM4 10h2V8h3v7H6v-2H4z"/>
      <path fill={steel} d="M-6 9h7v4h-7zM-4 16h3v5h-3zM0 16h2v3h2v2H0z"/>
      <path fill={poppy} className="beacon" d="M-6 5h4v2h-4z"/>
    </> : level === 3 ? <>
      <path fill={wood} d="M-17 17h34v4h-34z"/>
      <path fill={gold} d="M-9 6H9v2H7v4H5v2H2v3h4v1H-6v-1h4v-3h-3v-2h-2V8h-2z"/>
      <path fill={cream} d="M-4 7h3v5h-3z"/>
    </> : level === 2 ? <>
      {[-16,-12,-8,-4,0,4,8,12].map((x,i) => <g key={x}>
        <rect x={x} y="6" width="3" height="14" fill={[teal,iris,wood,blue][i%4]}/>
        <rect x={x} y={7+(i%2)} width="2" height="5" fill={cream}/>
      </g>)}
      <path fill={fog} d="M1 15h2v-3h3v-2h6v2h3v3h2v6H1z"/>
      <path fill={ink} d="M7 12h4v3H7zM4 16h3v3H4zM11 16h3v3h-3z"/>
    </> : level === 1 ? <>
      <path fill={steel} d="M-17 5h34v15h-34z"/>
      {[gold,ice,pink].map((c,i)=><path key={c} transform={`translate(-15 ${7+i*4})`} fill={c}
        d={i===1 ? 'M0 0h8v3H0zM10 0h20v3H10z' : 'M0 0h13v3H0zM15 0h8v3h-8zM25 0h5v3h-5z'}/>)}
    </> : <>
      <path fill={wood} d="M-16 7h31v13h-31z"/>
      <path fill={peach} d="M-15 8h29v11h-29z"/>
      <path fill={cream} d="M-12 9h9v8h-9zM0 11h7v6H0z"/>
      <path fill={red} d="M-10 9h3v2h-3zM2 10h3v2H2z"/>
      <path fill={mint} d="M8 16h3v-6h2v4h4v3h-3v3H9z"/>
    </>}
    {width > 68 && [-1,1].map(side => <g key={side} transform={`translate(${side*(width/2-9)} 0)`}>
      <path fill={steel} d="M-5 6H5v15H-5z"/>
      <path fill={color} d="M-4 8h8v1h-8zM-4 11h8v1h-8zM-4 14h5v1h-5z"/>
    </g>)}
  </g>;
}

export const trims = [mint, gold, ice, pink, poppy, '#d7aeff'];
const walls = ['#538189','#606b99','#7d5571','#4d5574','#934e61','#725294'];

function Bay({ width, level, locked, night }: {
  width: number; level: number; locked: boolean; night: boolean;
}) {
  const centre = width/2;
  const { door, windowX } = landing(width, level);
  const c = locked ? fog : trims[level]!;
  const wing = centre - 20;
  const monitor = Math.max(40, Math.min(87, wing));
  const ledge = Math.min(8, Math.floor((width - 112)/24)) * (level === 5 ? 2 : level > 2 ? 1 : 0);
  return <g transform={`translate(0 ${floorY(level)})`}>
    <rect x={ledge} width={width-2*ledge} height="30" fill={ink}/>
    <rect x={ledge+3} y="1" width={width-2*ledge-6} height="26" fill={locked ? steel : walls[level]}/>
    <rect x={ledge+3} y="3" width={width-2*ledge-6} height="16" fill={locked ? steel : c} opacity=".35"/>
    <rect x={ledge+2} y="23" width={width-2*ledge-4} height="4" fill={locked ? plum : '#714961'}/>
    <rect x={ledge+1} y="27" width={width-2*ledge-2} height="1" fill={c}/>
    {[ledge+1,width-ledge-3].map(x => <path key={x} transform={`translate(${x} 0)`}
      fill={steel} d="M0 1h2v26H0z"/>)}
    {/* Side windows grow into a glazed promenade on wide displays. */}
    {[0,1].map(side => <g key={side} transform={side ? `translate(${width} 0) scale(-1 1)` : undefined}>
      {[ledge+6, centre-17-Math.floor(width*.085)].map((x,i) => {
        const w = Math.floor(width*.085);
        if (w < 13 || (i===0 && x+w > width*.245-16)) return null;
        return <g key={x} transform={`translate(${x} 5)`}>
          <rect width={w} height="15" fill={ink}/>
          <rect x="1" y="1" width={w-2} height="12" fill={night ? '#424880' : ice}/>
          <path fill={night ? iris : blue} d={`M1 10h3V6h3v2h3v2h${w-11}v3H1z`}/>
          <path fill={fog} d={`M${Math.floor(w/2)} 1h1v12h-1zM0 15h${w}v1H0z`}/>
          <path fill={gold} d="M5 8h1v1H5zM7 11h1v1H7z"/>
        </g>;
      })}
    </g>)}
    <g transform={`translate(${windowX} 0)`}><Workshop width={monitor} level={level} locked={locked}/></g>
    <g transform={`translate(${door} 0)`}>
      <path fill={ink} d="M-11 7h22v20h-22zM-15 12h3v6h-3z"/>
      <path fill={c} d="M-10 8h20v1h-20zM-10 9h1v18h-1zM9 9h1v18H9z"/>
      <path fill={locked ? poppy : mint} d="M-14 13h1v3h-1z"/>
      {width >= 186 && <g transform="translate(15 0)">
        <path fill={teal} d="M0 20h-4v-4h3v-5h3v7h2v-4h3v5H4v3H0z"/>
        <path fill={peach} d="M-2 21h7v5h-7z"/><path fill={cream} d="M-3 21h9v2h-9z"/>
      </g>}
    </g>
    <g transform={`translate(${centre} 0)`}>
      <path fill={ink} d="M-14 0h28v30h-28z"/>
      <path fill={steel} d="M-13 0h2v30h-2zM11 0h2v30h-2zM-8 0h1v30h-1zM7 0h1v30H7z"/>
      <path fill={fog} d="M-2 0h1v30h-1zM1 0h1v30H1z"/>
      <path fill={c} d="M-13 23h2v4h-2zM11 23h2v4h-2z"/>
    </g>
  </g>;
}

export const TowerArt = memo(function TowerArt({ night, channels, width }: {
  night: boolean; channels: number; width: number;
}) {
  const centre = width/2;
  const signWidth = Math.min(1.15, width/150);
  return <svg className="tower-art-bg" viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true" shapeRendering="crispEdges">
    <defs>
      <pattern id="hazard" width="8" height="3" patternUnits="userSpaceOnUse">
        <path fill={gold} d="M0 0h8v3H0z"/><path fill={ink} d="M3 0h4L4 3H0z"/>
      </pattern>
    </defs>
    {/* Pylon, rooftop lightbox and aerial. */}
    <g transform={`translate(${centre} 32) scale(${signWidth})`}>
      <path fill={ink} d="M-51 0v-22h3v-4h96v4h3V0z"/>
      <path fill={steel} d="M-48-23h96v21h-96z"/>
      <path fill={ink} d="M-47-22h94v19h-94z"/>
      <path fill={mint} d="M-39-26h78v1h-78zM-48-3h96v1h-96z"/>
      <Signal x={-42} y={-19}/>
      <g fontFamily="'Press Start 2P',monospace" fontSize="7" textAnchor="middle">
        <text fill={cream} x="8" y="-14">BROADCAST</text>
        <text fill={gold} x="9" y="-5" letterSpacing="2.5">MADNESS</text>
      </g>
    </g>
    <g transform={`translate(${Math.round(width*.892)} 0)`}>
      <path fill={ink} d="M-8 32v-8h3V14h3V3h4v11h3v10h3v8z"/>
      <path fill={fog} d="M-6 31V21h2v10zM4 31V21h2v10zM-8 29H8v2H-8z"/>
      <path fill={cream} d="M-1 5h2v17h-2zM-4 15h8v3h-8zM-5 21H5v3H-5z"/>
      <path fill={red} d="M-3 18h6v3h-6z"/>
      <path fill={poppy} className="beacon" d="M-2 2h4v4h-4z"/>
      <path fill={ice} d="M-7 5h2v5h-2zM-10 3h1v9h-1zM5 5h2v5H5zM9 3h1v9H9z"/>
    </g>
    {width > 200 && <g transform={`translate(${Math.round(width*.14)} 0)`}>
      <path fill={ink} d="M-18 32V21h26v11zM-9 21V10h1v11zM-15 10H0v2h-15zM-13 14h10v1h-10z"/>
      <path fill={steel} d="M-17 22H7v8h-24z"/>
      <path fill={fog} d="M-15 24h18v1h-18zM-15 27h18v1h-18z"/>
    </g>}
    <path fill={fog} d={`M0 31h${width}v2H0zM0 212h${width}v2H0z`}/>
    {trims.map((c, level) => <Bay key={c} width={width} level={level} night={night}
      locked={level > channels && level < 4}/>)}
    <rect y="214" width={width} height="2" fill={steel}/>
  </svg>;
});

export function Door({ locked }: { locked: boolean }) {
  return <svg viewBox="0 0 16 19" preserveAspectRatio="none" shapeRendering="crispEdges">
    <g className="door-leaf">
      <path fill={locked ? steel : red} d="M0 0h16v19H0z"/>
      <path fill={locked ? fog : poppy} d="M1 1h13v16H1z"/>
      <path fill={ink} d="M3 2h10v7H3zM11 11h4v3h-4z"/>
      <path fill={ice} d="M4 3h8v5H4z"/>
      <path fill={gold} d="M12 11h3v2h-3z"/>
      {locked && <path fill={ink} d="M4 8h8v7H4zM5 8V5h1V4h4v1h1v3h-1V6H6v2z"/>}
      {locked && <path fill={gold} d="M7 10h2v3H7z"/>}
    </g>
  </svg>;
}

export function Car() {
  return <svg viewBox="0 0 21 24" preserveAspectRatio="none" shapeRendering="crispEdges">
    <path fill={ink} d="M0 0h21v24H0z"/>
    <path fill={gold} d="M1 1h19v22H1z"/>
    <path fill={teal} d="M3 4h15v17H3z"/>
    <path fill={mint} d="M4 5h13v12H4z"/>
    <path fill={cream} d="M4 2h13v1H4zM5 6h2v9H5z"/>
    <path fill={ink} d="M2 20h17v1H2z"/>
  </svg>;
}

// The operator wears a headset. Couriers use separate silhouettes, props and timings.
export function Employee({ role }: { role: 'operator' | 'runner' | 'editor' | 'sound' }) {
  const lead = role === 'operator', sound = role === 'sound', editor = role === 'editor';
  const skin = sound || editor ? '#cb774f' : peach;
  const jacket = lead ? poppy : sound ? mint : editor ? pink : gold;
  return <svg viewBox="-8 -20 16 20" className="tower-char-svg" shapeRendering="crispEdges">
    <g className="tower-emp-leg-l">
      <path fill={ink} d="M-4-6h4v6h-4zM-1-2h3v2h-3z"/>
      <path fill={steel} d="M-3-6h2v4h-2z"/>
    </g>
    <g className="tower-emp-leg-r">
      <path fill={ink} d="M0-6h4v4h2v2H0z"/>
      <path fill={blue} d="M1-6h2v4H1z"/>
    </g>
    <g className="tower-char-bob">
      <path fill={ink} d="M-5-6v-5h2v-2h-2v-5h2v-2h7v2h2v4h1v2H4v2h1v5H-5z"/>
      <path fill={jacket} d="M-4-10h7v1h1v3h-8z"/>
      <path fill={cream} d="M0-10h2v3H0z"/>
      <path fill={skin} d="M-2-16h7v3h1v1H4v1h-6z"/>
      <path fill={ink} className="tower-emp-eye" d="M3-15h1v2H3z"/>
      {lead ? <>
        <path fill={red} d="M-3-18h7v1h-7z"/>
        <path fill={gold} d="M-4-15h3v4h-3zM-3-17h1v3h-1zM-1-12h3v1h-3z"/>
      </> : editor ? <>
        <path fill={plum} d="M-7-19h5v5h-5zM-4-18h9v2h-9z"/>
        <path fill={pink} d="M-4-17h1v4h-1z"/>
        <path fill={ice} d="M1-15h4v1H1z"/>
      </> : sound ? <path fill={fog} d="M-5-18h10v2h-7v2h-3zM-3-20h6v2h-6z"/>
        : <path fill={teal} d="M-5-18h9v1h3v2H-5zM-3-20h6v2h-6z"/>}
      <g className="tower-emp-arm">
        <path fill={ink} d="M-5-10h3v6h-3z"/>
        <path fill={jacket} d="M-5-10h2v4h-2z"/>
        <path fill={skin} d="M-5-6h3v2h-3z"/>
      </g>
      {!lead && <path fill={sound ? plum : cream} d="M3-10h4v5H3z"/>}
    </g>
  </svg>;
}
