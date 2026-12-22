// Sons do jogo: sintetizados na hora com Web Audio (nada copiado dos jogos oficiais).
import { gravar, ler } from '../core/storage';

export interface Opcoes { som: boolean; volume: number; rapido: boolean }
let opc: Opcoes = { som: true, volume: 0.6, rapido: false, ...(ler<Opcoes>('opcoes') ?? {}) };
export const opcoes = () => opc;
export function mudarOpcoes(o: Partial<Opcoes>) { opc = { ...opc, ...o }; gravar('opcoes', opc); }
/** Fator de velocidade das animações (Combate rápido = 2×) */
export const vel = () => (opc.rapido ? 2 : 1);

let ac: AudioContext | null = null;
let mestre: GainNode | null = null;
function audio(): AudioContext | null {
  if (!opc.som) return null;
  try {
    if (!ac) {
      const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new C(); mestre = ac.createGain(); mestre.connect(ac.destination);
    }
    if (ac.state === 'suspended') void ac.resume();
    mestre!.gain.value = opc.volume;
    return ac;
  } catch { return null; }
}
function tom(f: number, dur = 0.12, tipo: OscillatorType = 'square', vol = 0.18, quando = 0, f2: number | null = null) {
  const a = audio(); if (!a || !mestre) return;
  const t = a.currentTime + quando;
  const o = a.createOscillator(); const g = a.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(mestre); o.start(t); o.stop(t + dur + 0.02);
}
function ruido(dur = 0.15, vol = 0.25, quando = 0, corte = 1800) {
  const a = audio(); if (!a || !mestre) return;
  const t = a.currentTime + quando;
  const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = a.createBufferSource(); const f = a.createBiquadFilter(); const g = a.createGain();
  f.type = 'lowpass'; f.frequency.value = corte; g.gain.value = vol;
  s.buffer = b; s.connect(f).connect(g).connect(mestre); s.start(t);
}

export const SOM = {
  clique: () => tom(880, 0.05, 'triangle', 0.07),
  golpe: () => { ruido(0.16, 0.35, 0, 2200); tom(180, 0.14, 'square', 0.15, 0, 70); },
  forte: () => { ruido(0.25, 0.45, 0, 3000); tom(220, 0.2, 'sawtooth', 0.15, 0, 60); [523, 659, 784].forEach((f, i) => tom(f, 0.12, 'square', 0.1, 0.12 + i * 0.05)); },
  fraco: () => { ruido(0.1, 0.2, 0, 900); tom(160, 0.12, 'triangle', 0.1, 0, 120); },
  hp: (n: number) => { for (let i = 0; i < Math.min(n, 14); i++) tom(1200 - i * 40, 0.03, 'square', 0.05, i * 0.04); },
  cura: () => [660, 880, 1100, 1320].forEach((f, i) => tom(f, 0.12, 'triangle', 0.1, i * 0.06)),
  dado: () => tom(300 + Math.random() * 300, 0.03, 'square', 0.07),
  trava: () => { tom(520, 0.08, 'square', 0.12); tom(780, 0.14, 'square', 0.1, 0.07); },
  status: () => { tom(700, 0.1, 'sawtooth', 0.08, 0, 350); tom(500, 0.12, 'sawtooth', 0.07, 0.08, 250); },
  ko: () => tom(440, 0.7, 'square', 0.14, 0, 70),
  lanca: () => tom(300, 0.35, 'triangle', 0.12, 0, 900),
  abre: () => { ruido(0.2, 0.25, 0, 5000); tom(1400, 0.25, 'sine', 0.12, 0, 300); },
  balanca: () => { tom(140, 0.07, 'square', 0.16); ruido(0.05, 0.2, 0.01, 900); },
  clic: () => { tom(1800, 0.04, 'square', 0.12); tom(2400, 0.06, 'square', 0.1, 0.05); },
  vitoria: () => [523, 659, 784, 1047].forEach((f, i) => tom(f, i === 3 ? 0.4 : 0.12, 'square', 0.12, 0.1 + i * 0.11)),
  escapa: () => { ruido(0.25, 0.35, 0, 4000); tom(600, 0.3, 'sawtooth', 0.1, 0.05, 200); },
  fuga: () => [700, 560, 450].forEach((f, i) => tom(f, 0.08, 'triangle', 0.09, i * 0.06)),
  derrota: () => [392, 330, 262, 196].forEach((f, i) => tom(f, 0.3, 'triangle', 0.12, i * 0.22)),
  moeda: (q = 0) => { tom(988, 0.06, 'square', 0.08, q); tom(1319, 0.14, 'square', 0.08, q + 0.06); },
  estrela: () => [1047, 1319, 1568, 2093].forEach((f, i) => tom(f, 0.1, 'triangle', 0.1, i * 0.05)),
  fanfarra: () => [[523, 0], [523, 0.12], [523, 0.24], [659, 0.36], [784, 0.6], [659, 0.78], [784, 0.9]].forEach(([f, q], i) => tom(f, i === 6 ? 0.6 : 0.14, 'square', 0.12, q)),
  evo: (i: number) => tom(400 + i * 90, 0.12, 'triangle', 0.1),
  revela: () => { ruido(0.4, 0.3, 0, 6000); [392, 523, 659, 784, 1047].forEach((f, i) => tom(f, 0.5, 'square', 0.08, 0.05 + i * 0.03)); },
  carta: () => { ruido(0.12, 0.15, 0, 3000); tom(600, 0.1, 'triangle', 0.08, 0.05, 900); },
  vez: () => [659, 784, 988].forEach((f, i) => tom(f, 0.1, 'triangle', 0.09, i * 0.08)),
};

/** Clique suave em qualquer botão do jogo */
export function ligarCliques() {
  document.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && !b.disabled) SOM.clique();
  }, { passive: true });
}
