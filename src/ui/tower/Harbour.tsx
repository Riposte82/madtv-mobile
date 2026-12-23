import { memo } from 'react';

// The skyline and harbour frame the tower at both daylight and night.
export const Harbour = memo(function Harbour({ night }: { night: boolean }) {
  const sky = night ? ['#181b46', '#303474', '#654b93', '#b55a87', '#f69180']
    : ['#408dca', '#59b8dc', '#86d9e3', '#fdd18d', '#fff0b0'];
  const water = night ? '#252754' : '#257fa5';
  const near = night ? '#191935' : '#2c4b73';
  const light = night ? '#ffc579' : '#9ad9ef';
  return <svg className="harbour" aria-hidden="true" viewBox="0 0 480 216"
    preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges">
    {sky.map((color, i) => <rect key={color} fill={color} width="480" height="216" y={[0, 40, 78, 105, 121][i]}/>)}
    {night && Array.from({ length: 68 }, (_, i) =>
      <path key={i} fill={i%4 ? '#bbbbe3' : '#fff3ca'} transform={`translate(${(i*179)%480} ${(i*71)%85})`}
        d={i%11 ? 'M0 0h1v1H0z' : 'M1 0h1v1h1v1H2v1H1V2H0V1h1z'}/>)}
    <path fill="#fff1bc" d="M37 18h14v2h4v4h3v4h2v13h-2v4h-3v3h-5v2H37v-2h-4v-3h-3v-4h-2V28h2v-4h3v-4h4z"/>
    <path fill={night ? '#fbb48a' : '#fffbd6'} d="M32 36h12v2H32zM27 41h35v2H27zM34 46h24v2H34z"/>
    <g fill={night ? '#595398' : '#e5f5ee'}>
      <path d="M0 48h18v-4h8v-3h12v4h7v3h29v3H0zM3 54h35v2H3zM368 32h32v-4h9v-3h8v-4h18v6h12v4h16v3h-95zM417 37h45v2h-45z"/>
      <path d="M414 74h19v-4h18v-6h10v-4h19v20h-66zM10 73h25v-3h9v-5h22v4h22v5H10z"/>
    </g>
    {[0, 1].map(layer => <g key={layer}>
      {Array.from({ length: 32 }, (_, i) => {
        const height = 15 + (i*37 + layer*23)%49;
        const x = i*16 - layer*6;
        return <g key={i} transform={`translate(${x} ${135+layer*18-height})`}>
          <path fill={layer ? near : night ? '#39356b' : '#507fa5'}
            d={`M0 0h3v-4h2v-8h1v8h7v4h5v${height+10}H0z`}/>
          {Array.from({ length: 6 }, (_, j) => <path key={j} fill={(i+j)%3 ? light : '#807abd'}
            d={`M3 ${4+j*6}h${j%3 ? 2 : 8}v2H3zM12 ${4+j*6}h2v2h-2z`}/>)}
        </g>;
      })}
    </g>)}
    <path fill={water} d="M0 152h480v64H0z"/>
    {Array.from({ length: 86 }, (_, i) => <rect key={i} fill={i%4 ? '#5382ac' : light}
      x={(i*137)%480} y={153+(i*29)%61} width={4+i%10} height="1"/>)}
    {[0, 1].map(side => <g key={side} transform={side ? 'translate(480 0) scale(-1 1)' : undefined}>
      <path fill={near} d="M0 191h15v-7h14v5h23v5h12v-8h22v30H0zM11 193v-39h2v39zM4 159v-3h3v-3h5v2H9v2H7v2z"/>
      <path fill={light} d="M3 159h5v2H3zM31 193h19v1H31z"/>
      <path fill="#11152d" d="M0 207h46v-4h14v3h23v10H0z"/>
    </g>)}
  </svg>;
});
