import { memo } from 'react';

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

export const TowerArt = memo(function TowerArt({ night, channels }: { night: boolean; channels: number }) {
  return <svg className="tower-art-bg" viewBox="0 0 180 180" preserveAspectRatio="none" aria-hidden="true" shapeRendering="crispEdges">
    <Coast night={night}/>
    {/* Asymmetric radio gantry and backlit enamel marquee */}
    <path fill={ink} d="M6 32h6v-9h9V13h5v-2h3V4h3v7h4v2h4v10h6V9h3V6h83v3h3v18h27v5h12v140H6z"/>
    <path fill={cream} d="M23 15h15v3H23zM25 19h11v4H25z"/>
    <path fill={red} d="M22 13h17v2H22zM24 19h13v2H24z"/>
    <path className="beacon" fill={poppy} d="M28 2h5v5h-5z"/>
    <path fill={cream} d="M22 3h2v5h-2zM17 1h2v9h-2zM37 3h2v5h-2zM42 1h2v9h-2z"/>
    <path fill={steel} d="M14 25h30v6H14zM48 9h85v19H48z"/>
    <path fill={ink} d="M49 10h83v17H49z"/>
    <Signal x={53} y={12}/>
    <g fontFamily="'Press Start 2P',monospace" fontSize="6" textAnchor="middle">
      <text fill={cream} x="99" y="17">BROADCAST</text>
      <text fill={gold} x="99" y="25" letterSpacing="2">MADNESS</text>
    </g>
    <path fill={fog} d="M6 31h168v2H6zM6 172h168v3H6z"/>
    <path fill={steel} d="M2 175h176v5H2zM8 34h9v138H8zM167 34h5v138h-5z"/>
    <path fill={plum} d="M19 33h23v139H19z"/>
    <path fill={ink} d="M23 33h2v139h-2zM36 33h2v139h-2z"/>
    <path fill={fog} d="M29 33h1v139h-1zM32 33h1v139h-1z"/>
    {[mint, gold, pink, ice, poppy].map((c, level) => {
      const locked = level > channels && level < 4;
      return <g key={level} transform={`translate(0 ${144-level*28})`}>
        <path fill={locked ? steel : '#d09a85'} d="M43 1h123v25H43z"/>
        <path fill={locked ? fog : '#ffd19c'} d="M44 4h121v15H44z"/>
        <path fill={locked ? plum : wood} d="M43 20h123v5H43z"/>
        <path fill={ink} d="M43 0h123v2H43zM49 5h31v13H49zM89 3h22v23H89zM114 5h49v15h-49z"/>
        <path fill={night ? steel : blue} d="M50 6h29v10H50z"/>
        <path fill={night ? iris : ice} d="M50 6h29v5H50z"/>
        <path fill={steel} d="M50 14h7v-4h4v3h7v-2h5v3h6v2H50z"/>
        <path fill={cream} d="M64 6h1v10h-1zM48 17h33v1H48zM56 2h17v1H56z"/>
        <path fill={c} d="M9 4h7v4H9zM9 10h7v2H9zM90 4h20v2H90zM115 6h2v13h-2z"/>
        <path fill={ink} d="M43 26h124v2H43zM83 11h4v6h-4zM44 13h3v4h-3z"/>
        <path fill={locked ? poppy : mint} d="M84 12h2v2h-2z"/>
        <path fill={fog} d="M43 25h123v1H43zM9 25h8v1H9z"/>
        {level % 2 === 0 ? <>
          <path fill={teal} d="M52 24v-7h-5v-3h4v2h2v-6h3v7h2v-3h4v4h-6v6z"/>
          <path fill={poppy} d="M50 20h8v5h-8z"/>
          <path fill={cream} d="M49 19h10v2H49z"/>
        </> : <>
          <path fill={ink} d="M50 17h9v8h-9z"/>
          <path fill={blue} d="M51 12h7v6h-7z"/>
          <path fill={ice} d="M52 12h4v2h-4zM51 18h7v6h-7z"/>
          <path fill={red} d="M53 19h2v2h-2z"/>
        </>}
      </g>;
    })}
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
