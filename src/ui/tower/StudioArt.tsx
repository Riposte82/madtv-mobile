import { useGame } from '../../app/GameProvider';
import { playerStation } from '../../app/gameStore';
import { cellToMinutes } from '../../engine/clock';
import type { Station } from '../../engine/types';
import { ROOM_GIMMICKS, type RoomArtKey } from './roomArt';
import { Coast, Signal, palette } from './TowerArt';

const { ink, plum, wood, red, poppy, peach, gold, cream, teal, mint, ice, blue, steel, fog, iris, pink } = palette;

// Each portrait sits behind its own desk. All faces and costumes use the same dot grid.
function Portrait({ job, x, y }: { job: RoomArtKey; x: number; y: number }) {
  const boss = job === 'boss-office', host = job === 'studio', archivist = job === 'archive';
  const skin = boss || job === 'schedule' ? '#cb774f' : peach;
  const hair = job === 'sales' ? gold : boss ? ice : host ? red : job === 'schedule' ? gold : plum;
  const coat = job === 'sales' ? pink : boss ? teal : host ? iris : archivist ? mint : poppy;
  return <g transform={`translate(${x} ${y})`}>
    <path fill={ink} d="M-19 0v-9h3v-4h7v-4h-4v-15h2v-5h5v-2H8v3h4v5h2v13h-3v3H6v2h9v3h3V0z"/>
    <path fill={coat} d="M-17 0v-8h3v-3h27v3h3v8z"/>
    <path fill={cream} d="M-8-12H7v3H4v3H2v4h-4v-4h-3v-3h-3z"/>
    <path fill={skin} d="M-8-31H9v2h2v9H9v3H5v2H2v4h-5v-4h-3v-3h-4v-2h-3v-5h5z"/>
    {boss ? <>
      <path fill={hair} d="M-12-24v-10h-4v-6h5v-3H0v3h9v4h4v8h-3v-3H7v-3H4v3H0v2h-8v5z"/>
      <path fill={fog} d="M-14-36h7v2h-3v4h-2v-4h-2z"/>
      <path fill={gold} d="M-12-21h3v4h-3zM-2-9h5v4h-5z"/>
    </> : host ? <>
      <path fill={hair} d="M-11-18h-6v-8h2v-9h5v-4H3v2h7v3h3v6H6v-2H0v-2h-3v4h-4v4h-4z"/>
      <path fill={gold} d="M-13-34h5v-2h6v2h-5v3h-6zM-1-11h4v11h-4z"/>
    </> : <>
      <path fill={hair} d="M-12-26v-8h3v-3h4v-3h4v3h4v-5h4v5h4v4h2v4H3v-2h-6v3h-4v4h-3v-2z"/>
      {archivist ? <path fill={gold} d="M-16-30h3v-3h2v-3h2v-3h2v6h-3v3h-3v3h-3z"/> :
        <path fill={teal} d="M-15-19v-12h2v-5h3v-3h13v2H-9v3h-2v8h4v8h-8z"/>}
    </>}
    {(boss || archivist) && <>
      <path fill={ink} d="M-9-27h22v5h-2v2H5v-2H3v-3H2v4H0v2h-6v-2h-2v-4h-1z"/>
      <path fill={ice} d="M-6-25h6v4h-6zM5-25h6v3H5z"/>
    </>}
    <path className="tower-emp-eye" fill={ink} d="M-3-25h2v3h-2zM6-25h2v3H6z"/>
    <path fill={ink} d="M-1-19h2v1h3v-1h2v2H4v1H1v-1h-2z"/>
    <path fill={skin} d="M-14 0v-3h3v-2h6v2h1v3zM7 0v-4h6v1h2v3z"/>
  </g>;
}

function Crt({ x, y }: { x: number; y: number }) {
  return <g transform={`translate(${x} ${y})`}>
    <path fill={ink} d="M0 0h36v25H0zM5 25h25v2H5z"/>
    <path fill={fog} d="M1 1h34v22H1z"/>
    <path fill={ink} d="M3 3h26v18H3zM31 4h2v8h-2z"/>
    {[cream, gold, mint, blue, iris, poppy].map((c, i) =>
      <rect key={c} x={4+i*4} y="5" fill={c} width="4" height="11"/>)}
    <path fill={mint} className="beacon" d="M31 17h2v3h-2z"/>
  </g>;
}

function Office() {
  return <>
    <path fill={plum} d="M0 0h100v61H0zM100 0h60v6h-60zM150 0h10v64h-10zM100 46h60v20h-60z"/>
    <path fill={wood} d="M5 6h86v38H5z"/>
    <path fill={peach} d="M7 8h82v33H7z"/>
    <path fill={cream} d="M12 12h26v21H12zM62 15h21v21H62zM100 46h50v2h-50z"/>
    <path fill={red} d="M23 10h4v4h-4zM69 13h4v4h-4z"/>
    <Signal x={18} y={17}/>
    <path fill={blue} d="M65 20h15v2H65zM65 24h9v2h-9zM65 28h12v2H65z"/>
    <path fill={gold} d="M37 24h11v12H37zM80 29h10v11H80z"/>
    <path fill={steel} d="M99 6h51v3H99zM99 11h51v2H99zM99 15h51v2H99z"/>
    <path fill={ink} d="M0 61h160v35H0z"/>
    <path fill={wood} d="M0 62h160v12H0zM5 77h105v19H5zM119 77h36v19h-36z"/>
    <path fill={peach} d="M0 62h160v4H0zM0 72h160v2H0zM131 82h11v3h-11z"/>
    <path fill={gold} d="M119 77h36v2h-36zM10 80h4v10h-4z"/>
    <Portrait job="player-office" x={53} y={65}/>
    <Crt x={80} y={39}/>
    <path fill={cream} d="M49 66h27v5H49zM70 67h12v4H70z"/>
    <path fill={steel} d="M52 67h19v1H52zM54 69h15v1H54z"/>
  </>;
}

function Sales() {
  return <>
    <path fill={plum} d="M0 0h160v96H0z"/>
    <path fill={iris} d="M0 5h160v2H0zM0 56h160v2H0z"/>
    <path fill={ink} d="M9 10h39v42H9zM66 10h83v53H66z"/>
    <path fill={pink} d="M12 13h33v34H12z"/>
    <path fill={red} d="M19 22h7v-3h6v-3h5v20h-5v-3h-6v-3h-1v9h-5v-9h-3v-8z"/>
    <path fill={peach} d="M69 13h77v47H69z"/>
    <path fill={wood} d="M83 18h42v40H83z"/>
    <path fill={cream} d="M86 20h36v34H86z"/>
    <path fill={steel} d="M96 16h16v6H96zM91 27h26v3H91zM91 33h18v2H91zM91 38h15v2H91z"/>
    <path fill={red} d="M110 46h3v2h2v-3h2v-3h2v5h-2v3h-5v-2h-2z"/>
    <path fill={gold} d="M129 37h13v13h-13zM73 25h8v8h-8z"/>
    <path fill={wood} d="M0 66h160v30H0z"/>
    <path fill={peach} d="M0 66h160v15H0z"/>
    <path fill={ink} d="M0 82h160v3H0zM6 88h50v8H6zM104 88h50v8h-50z"/>
    <Portrait job="sales" x={58} y={68}/>
    <path fill={cream} d="M79 69h36v8H79z"/><path fill={blue} d="M81 71h23v2H81z"/>
  </>;
}

function Executive() {
  return <>
    <path fill={wood} d="M0 0h56v69H0zM112 0h48v69h-48zM56 0h56v5H56z"/>
    <path fill={plum} d="M5 6h42v55H5zM117 6h38v55h-38z"/>
    <path fill={gold} d="M3 3h154v2H3zM51 5h2v54h-2zM112 5h2v54h-2zM5 43h42v2H5z"/>
    <path fill={ink} d="M60 58V16h4v-5h34v5h4v42z"/>
    <path fill={red} d="M63 57V18h4v-4h28v4h4v39z"/>
    <path fill={poppy} d="M64 20h2v30h-2zM96 20h2v30h-2z"/>
    <path fill={ink} d="M0 58h160v38H0z"/>
    <path fill={wood} d="M0 60h160v6H0zM6 69h148v27H6z"/>
    <path fill={gold} d="M0 64h160v2H0zM8 71h144v2H8zM53 73h2v23h-2zM105 73h2v23h-2z"/>
    <path fill={plum} d="M57 75h46v21H57zM21 79h18v3H21zM121 79h18v3h-18z"/>
    <Signal x={74} y={79}/>
    <Portrait job="boss-office" x={81} y={60}/>
    <path fill={cream} d="M67 60h29v3H67zM105 56h18v6h-18z"/>
    <path fill={gold} d="M38 60v-2h5V44h3v14h5v2z"/>
    <path fill={teal} d="M33 44v-6h3v-3h15v3h3v6z"/>
    <path fill={mint} d="M35 41v-3h16v3z"/>
  </>;
}

function Archive() {
  return <>
    <path fill={plum} d="M0 0h160v96H0z"/>
    <path fill={ink} d="M4 5h56v57H4zM65 6h91v47H65z"/>
    {[0, 1, 2].map(row => <g key={row} transform={`translate(7 ${8 + row*18})`}>
      {Array.from({ length: 10 }, (_, n) =>
        <g key={n} transform={`translate(${n*5} 0)`}>
          <path fill={[teal, wood, iris, steel][(n+row)%4]} d="M0 0h4v14H0z"/>
          <path fill={cream} d="M1 2h2v5H1z"/>
        </g>)}
      <path fill={fog} d="M-2 14h54v2H-2z"/>
    </g>)}
    <path fill={steel} d="M68 8h85v43H68z"/>
    <path fill={ice} d="M75 10h71v39H75z"/>
    <path fill={blue} d="M75 35h71v14H75z"/>
    <path fill={cream} d="M124 15h8v2h2v7h-2v2h-8v-2h-2v-7h2zM95 32h12V15h-2v4h-3v4h-3v5h-4z"/>
    <path fill={teal} d="M111 19v13h9v-4h-3v-4h-3v-5z"/>
    <path fill={ink} d="M108 14h2v20h14v2h-3v3h-4v2H99v-2h-4v-3h-3v-2h16z"/>
    <path fill={red} d="M110 13h8v3h-8z"/>
    {[0, 1, 2, 3, 4].map(i => <path key={i} fill={cream} transform={`translate(0 ${i*8})`} d="M69 12h4v4h-4zM148 12h4v4h-4z"/>)}
    <path fill={ink} d="M0 67h160v29H0z"/>
    <path fill={wood} d="M0 70h160v9H0zM6 82h148v14H6z"/>
    <path fill={peach} d="M0 77h160v2H0zM7 84h56v2H7z"/>
    <Portrait job="archive" x={79} y={71}/>
    <path fill={cream} d="M64 72h29v4H64zM107 71h20v5h-20z"/>
    <g transform="translate(128 52)">
      <path fill={fog} d="M5 0h13v3h4v4h2v11h-3v4h-4v2H6v-2H2v-5H0V7h2V3h3z"/>
      <path fill={steel} d="M9 3h6v5H9zM3 9h5v6H3zM16 9h5v6h-5zM9 16h6v5H9zM11 11h2v2h-2z"/>
    </g>
  </>;
}

function Planner({ station, cell }: { station: Station; cell: number }) {
  // A miniature of the selected station's actual 48-slot lineup.
  return <>
    <path fill={teal} d="M0 0h160v96H0z"/>
    <path fill={mint} d="M0 3h160v2H0zM0 46h160v3H0z"/>
    <path fill={ink} d="M31 7h98v45H31z"/>
    <path fill={fog} d="M32 8h96v3H32zM32 49h96v2H32z"/>
    <Signal x={38} y={12}/>
    {[gold, poppy, mint, pink].map((c, i) => <rect key={c} fill={c} x={57+i*16} y="14" width="13" height="4"/>)}
    {station.schedule.map((slots, row) => <g key={row} transform={`translate(0 ${24+row*8})`}>
      <path fill={steel} d="M37 0h84v6H37z"/>
      {slots.map((id, i) => id < 0 ? null : <rect key={i} x={37+i*1.75} width="1.75" height="6"
        fill={[poppy, ice, gold, mint, pink][id%5]}/>)}
    </g>)}
    <rect x={37+cell*1.75} y="21" width="1" height="26" fill={cream}/>
    <path fill={ink} d="M0 77h160v19H0z"/>
    <path fill={peach} d="M0 79h160v10H0z"/>
    <path fill={wood} d="M0 89h160v5H0z"/>
    <Portrait job="schedule" x={37} y={80}/>
    <path fill={gold} d="M50 77v-4h4v-6h4v-5h4v-5h4v-5h4v-6h3v7h-3v6h-4v5h-4v5h-4v6h-4v3z"/>
    <path fill={cream} d="M7 79h18v6H7zM63 77h23v10H63zM88 81h10v5H88z"/>
    <path fill={blue} d="M65 79h17v2H65zM65 83h11v2H65z"/>
    <Crt x={113} y={56}/>
  </>;
}

function Studio() {
  return <>
    <path fill={ink} d="M0 0h160v8H0zM0 8h47v57H0zM137 8h23v57h-23zM0 54h160v42H0z"/>
    <path fill={red} d="M0 7h41v50H0zM141 7h19v50h-19z"/>
    <path fill={wood} d="M7 7h7v50H7zM26 7h8v50h-8zM150 7h5v50h-5z"/>
    <path fill={gold} d="M0 6h160v2H0zM38 8h2v48h-2zM142 8h2v48h-2z"/>
    <path fill={steel} d="M0 67h160v29H0z"/>
    <path fill={iris} d="M18 72h129v13H18zM11 76h141v5H11z"/>
    <path fill={ink} d="M61 58h79v15H61zM68 73h65v6H68z"/>
    <path fill={teal} d="M65 61h71v9H65zM71 69h59v6H71z"/>
    <path fill={mint} d="M65 61h71v2H65z"/>
    <Signal x={94} y={63}/>
    {/* A slate for production and a tape case beside the live stats display. */}
    <path fill={ink} d="M56 54h20v16H56zM128 62h23v14h-23z"/>
    <path fill={cream} d="M57 55h4v3h-4zM64 55h4v3h-4zM71 55h4v3h-4zM58 62h15v1H58zM58 65h9v1h-9z"/>
    <path fill={fog} d="M130 64h19v10h-19z"/>
    <path fill={ink} d="M132 66h4v4h-4zM143 66h4v4h-4z"/>
    <Portrait job="studio" x={100} y={60}/>
    <path fill={cream} d="M88 60h23v2H88z"/>
    <path fill={ink} d="M27 60h6v24h-6zM23 70h4v8h-4zM18 78h5v7h-5zM33 70h5v8h-5zM38 78h5v7h-5z"/>
  </>;
}

// Props are painted at the anchors used by the transparent HTML controls.
function Prop({ id, on, minutes }: { id: string; on: boolean; minutes: number }) {
  switch (id) {
    case 'phone': return <>
      <path fill={ink} d="M-12-9h24v7H8v5h3v7h-22V3h3v-5h-4z"/>
      <path fill={on ? mint : poppy} d="M-11-8h22v5H7v-2H-7v2h-4zM-7-2H7v6h3v5h-20V4h3z"/>
      <path fill={cream} d="M-5 0H5v6H-5z"/><path fill={red} d="M-2 2h4v2h-4z"/>
    </>;
    case 'sample': return <>
      <path fill={ink} d="M-7-9H7v19H-7z"/>
      <path fill={on ? mint : red} d="M-6-8H6V9H-6z"/>
      <path fill={ice} d="M-5-10H5v2H-5zM-6-2H6v5H-6z"/>
      <path fill={gold} d="M-2-3h5v7h-5z"/>
    </>;
    case 'mug': return <>
      <path fill={cream} d="M-9-5H5v2h5v9H5v3H-9z"/>
      <path fill={wood} d="M-7-4H3v2H-7zM5-1h3v5H5z"/>
      <path fill={red} d="M-5 1h2v2h2V1h2v4h-2v2h-2V5h-2z"/>
      {on && <path fill={ice} d="M-6-8v-4h2v4zM-1-6v-4h2v4z"/>}
    </>;
    case 'plant': return <>
      <path fill={teal} d="M-2 4v-7h-5v-2h-4v-6h6v3h4v-6h5v9h3v-4h5v7H8v2H2v4z"/>
      <path fill={mint} d="M-10-10h4v3h-4zM0-13h3v5H0zM6-5h5v2H6z"/>
      <path fill={poppy} d="M-8 3H8v3H6v6H-6V6h-2z"/>
      <path fill={cream} d="M-8 3H8v2H-8z"/>
      {on && <path fill={pink} d="M-4-16h3v-3h4v3h3v4H3v2h-4v-2h-3z"/>}
    </>;
    case 'calendar': return <>
      <path fill={cream} d="M-10-8h20v18h-20z"/>
      <path fill={red} d="M-10-9h20v5h-20z"/>
      <path fill={ink} d="M-7-11h2v5h-2zM5-11h2v5H5z"/>
      <path fill={on ? red : teal} d="M-7-1h3v3h-3zM-1-1h3v3h-3zM5-1h3v3H5zM-7 4h3v3h-3zM-1 4h3v3h-3z"/>
    </>;
    case 'clock': return <>
      <path fill={ink} d="M-6-11H6v2h3v3h2V6H9v3H6v2H-6V9h-3V6h-2V-6h2v-3h3z"/>
      <path fill={on ? gold : cream} d="M-5-9H5v2h2v2h2V5H7v2H5v2H-5V7h-2V5h-2V-5h2v-2h2z"/>
      <path fill={ink} transform={`rotate(${minutes/2})`} d="M-1-5h2v6h-2z"/>
      <path fill={red} transform={`rotate(${minutes*6})`} d="M-1-8h2v9h-2z"/>
    </>;
    case 'safe': return <>
      <path fill={steel} d="M-12-12h24v24h-24z"/>
      <path fill={ink} d="M-10-10h20v20h-20z"/>
      <path fill={on ? gold : fog} d="M-8-8H8V8H-8z"/>
      <path fill={ink} d="M-5-5H5V5H-5z"/>
      <path fill={cream} d="M-1-5h2V0h-2z"/>
    </>;
    case 'trophy': return <>
      <path fill={gold} d="M-11-8h22v7H8v2H4v2H1v5H7v3H-7V8h6V3h-3V1h-4v-2h-3z"/>
      <path fill={plum} d="M-9-6h3v4h-3zM6-6h3v4H6z"/>
      <path fill={cream} d="M-7-10H7v2H-7zM-4-7h2v6h-2z"/>
    </>;
    case 'drawer': return <>
      <path fill={ink} d="M-13-11h26v23h-26z"/>
      <path fill={steel} d="M-11-9h22v8h-22zM-11 1h22v9h-22z"/>
      <path fill={on ? mint : cream} d="M-5-7H5v4H-5zM-5 3H5v4H-5z"/>
      {on && <path fill={gold} d="M-11-11v-4h6v-2h7v2h8v4z"/>}
    </>;
    case 'stamp': return <>
      <path fill={red} d="M-5-9H5v6H2v6h6v4H-8V3h6v-6h-3z"/>
      <path fill={ink} d="M-9 7H9v3H-9z"/>
      <path fill={pink} d="M-4-8H1v2h-5z"/>
      {on && <path fill={red} d="M3 11h10v2H3z"/>}
    </>;
    case 'camera': return <>
      <path fill={ink} d="M-13-7H5v3h4v-2h4V7H9V5H5v4h-18z"/>
      <path fill={steel} d="M-11-5H3V7h-14z"/>
      <path fill={ice} d="M-10-3h8v5h-8zM10-3h2v7h-2z"/>
      <path fill={on ? mint : poppy} d="M-7-10h5v3h-5z"/>
    </>;
    case 'light': return <>
      <path fill={ink} d="M-2-12h4v4h5v9h3v4h-20V1h3v-9h5z"/>
      <path fill={gold} d="M-8 4H8v2H-8z"/>
      <path fill={on ? cream : peach} d="M-5 6H5v3H-5z"/>
    </>;
  }
}

export function StudioArt({ room, station, active }: {
  room: RoomArtKey; station?: Station; active?: Record<string, boolean>;
}) {
  const { state } = useGame();
  const night = state.cell < 14 || state.cell >= 40;
  return <svg className="room-art-bg" viewBox="0 0 160 96" aria-hidden="true" shapeRendering="crispEdges">
    <g transform={room === 'studio' ? 'translate(-26 0)' : 'translate(-8 0)'}>
      <Coast night={night}/>
    </g>
    {room === 'player-office' && <Office/>}
    {room === 'boss-office' && <Executive/>}
    {room === 'sales' && <Sales/>}
    {room === 'archive' && <Archive/>}
    {room === 'schedule' && <Planner station={station ?? playerStation(state)} cell={state.cell}/>}
    {room === 'studio' && <Studio/>}
    {active?.light && <path fill={cream} opacity=".25" d="M58 25h10l22 41H38z"/>}
    {ROOM_GIMMICKS[room].map(g => (
      <g key={g.id} data-prop={g.id} transform={`translate(${g.x} ${g.y})`}>
        <g className={active?.[g.id] ? 'prop-active fx-' + g.fx : undefined}>
          <Prop id={g.id} on={!!active?.[g.id]} minutes={cellToMinutes(state.cell) + state.minuteInCell}/>
        </g>
      </g>
    ))}
  </svg>;
}

export function DeskScene({ station }: { station: Station }) {
  return <div className="desk-scene"><StudioArt room="schedule" station={station}/></div>;
}
