// Cenário desenhado do combate (usado enquanto não houver arte HD em public/combate/).
// Formas grandes e suaves, poucas cores, no espírito dos fundos por terreno da Ger. III.
import type { TipoCombate } from '../motor/estado';

const morros = 'M0 300 C 180 230 320 250 470 285 C 620 320 760 220 930 240 C 1100 260 1220 300 1380 260 C 1480 235 1550 250 1600 265 L1600 360 L0 360 Z';
const longe = 'M0 270 C 200 190 360 200 520 240 C 700 285 840 170 1040 190 C 1240 210 1380 250 1600 205 L1600 330 L0 330 Z';
// fileira de copas arredondadas no horizonte
const copas = (() => {
  let d = 'M0 352 ';
  for (let x = 0; x <= 1600; x += 64) d += `Q ${x + 16} ${318 + ((x / 64) % 3) * 6} ${x + 32} 330 Q ${x + 48} ${314 + ((x / 64 + 1) % 3) * 7} ${x + 64} 352 `;
  return `${d}L1600 380 L0 380 Z`;
})();
const tufos = (y: number, dx: number) => Array.from({ length: 34 }, (_, i) => {
  const x = i * 50 + dx; const h = 46 + ((i * 37) % 28);
  return `M${x} ${y} q 6 -${h} 14 -${h + 8} q -2 ${h * 0.6} 4 ${h + 8} q 8 -${h * 0.9} 16 -${h} q -4 ${h * 0.7} 2 ${h} Z`;
}).join(' ');

export function Cenario({ tipo }: { tipo: TipoCombate }) {
  if (tipo === 'ginasio') {
    return (
      <svg className="cenario" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="cgParede" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5b6178" /><stop offset="1" stopColor="#8a90a8" /></linearGradient>
          <linearGradient id="cgPiso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9c497" /><stop offset="1" stopColor="#b59a66" /></linearGradient>
          <radialGradient id="cgLuz" cx="50%" cy="0%" r="70%"><stop offset="0" stopColor="#fff6d8" stopOpacity=".55" /><stop offset="1" stopColor="#fff6d8" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="1600" height="360" fill="url(#cgParede)" />
        {[200, 600, 1000, 1400].map((x) => <rect key={x} x={x - 70} y="70" width="140" height="210" rx="10" fill="#ffffff10" stroke="#ffffff22" strokeWidth="4" />)}
        <rect y="330" width="1600" height="370" fill="url(#cgPiso)" />
        <rect y="326" width="1600" height="10" fill="#4a4f63" />
        <ellipse cx="800" cy="520" rx="620" ry="150" fill="none" stroke="#ffffff70" strokeWidth="6" />
        <line x1="800" y1="370" x2="800" y2="700" stroke="#ffffff55" strokeWidth="6" />
        <rect width="1600" height="700" fill="url(#cgLuz)" />
      </svg>
    );
  }
  const mato = tipo === 'selvagem';
  return (
    <svg className="cenario" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="ccCeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6cc3f5" /><stop offset="1" stopColor="#d6f0ff" /></linearGradient>
        <linearGradient id="ccChao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mato ? '#8fcf68' : '#a9dc7e'} /><stop offset="1" stopColor={mato ? '#5ea845' : '#7bc257'} /></linearGradient>
        <radialGradient id="ccBrilho" cx="50%" cy="35%" r="60%"><stop offset="0" stopColor="#ffffff" stopOpacity=".35" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1600" height="700" fill="url(#ccCeu)" />
      <g className="nuvens" fill="#fff" opacity=".9">
        <path d="M180 120 a40 40 0 0 1 70 -22 a50 50 0 0 1 90 18 a32 32 0 0 1 4 62 h-160 a30 30 0 0 1 -4 -58 z" />
        <path d="M1050 80 a34 34 0 0 1 60 -18 a44 44 0 0 1 78 16 a28 28 0 0 1 2 52 h-136 a26 26 0 0 1 -4 -50 z" opacity=".8" />
        <path d="M620 170 a26 26 0 0 1 46 -14 a34 34 0 0 1 60 12 a22 22 0 0 1 0 40 h-104 a20 20 0 0 1 -2 -38 z" opacity=".7" />
      </g>
      <path d={longe} fill="#9fd3c0" />
      <path d={morros} fill="#86c98a" />
      <path d={copas} fill={mato ? '#3f8f45' : '#4f9f55'} />
      <rect y="352" width="1600" height="348" fill="url(#ccChao)" />
      <ellipse cx="800" cy="520" rx="760" ry="200" fill="url(#ccBrilho)" />
      {mato && <path d={tufos(700, -10)} fill="#3d8a34" />}
      {mato && <path d={tufos(700, 15)} fill="#2f7428" opacity=".9" transform="translate(0 14)" />}
    </svg>
  );
}
