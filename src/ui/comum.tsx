import { CSSProperties } from 'react';
import { DADOS, TIPO_COR, TIPO_PT, type Tipo } from '../data';
import { iconeItemUrl, ehPixel } from '../data/icones';
import { classeDe, RETRATO_ARENA, RETRATO_CLASSE, RETRATO_LIDER, RETRATO_ROCKET, retratoUrl } from '../data/retratos';
import type { Lutador } from '../motor/estado';

export { Sprite } from '../core/Sprite';

export const TipoChip = ({ t }: { t: string }) =>
  t in TIPO_COR ? <span className="tp" style={{ background: TIPO_COR[t as Tipo] }}>{TIPO_PT[t as Tipo]}</span> : null;

export const corHp = (pct: number) => (pct > 50 ? 'var(--hp)' : pct > 20 ? 'var(--hpm)' : 'var(--hpb)');

export function HpBar({ hp, max, style }: { hp: number; max: number; style?: CSSProperties }) {
  const p = Math.max(0, Math.round((hp / max) * 100));
  return <div className="hpbar" style={style}><i style={{ width: `${p}%`, background: corHp(p) }} /></div>;
}

export const NOME_STATUS: Record<string, string> = { veneno: 'ENV', queimadura: 'QUE', paralisia: 'PAR', sono: 'DOR', congelamento: 'CON' };
export const StatusChip = ({ p }: { p: Pick<Lutador, 'status' | 'hp'> }) =>
  p.hp <= 0 ? <span className="st ko">KO</span> : p.status ? <span className={`st ${p.status.tipo}`}>{NOME_STATUS[p.status.tipo]}</span> : null;

export function IconeItem({ nome, size = 28 }: { nome: string; size?: number | string }) {
  return <img src={iconeItemUrl(nome)} alt="" style={{ width: size, height: size, objectFit: 'contain', imageRendering: ehPixel(nome) ? 'pixelated' : 'auto' }} />;
}

/** Treinador de Rota pelo id (procura em todos os pacotes) */
export function treinador(id: string) {
  for (const lista of Object.values(DADOS.rotas)) { const t = lista.find((x) => x.id === id); if (t) return t; }
  throw new Error(`Treinador ${id} não existe`);
}
export const retratoTreinador = (nome: string) => retratoUrl(RETRATO_CLASSE[classeDe(nome)] ?? 'youngster');
export const retratoLider = (nome: string) => retratoUrl(RETRATO_LIDER[nome] ?? 'brock');
export const Retrato = ({ src, size = 36 }: { src: string; size?: number | string }) =>
  <img src={src} alt="" style={{ width: size, height: size, objectFit: 'contain', imageRendering: 'pixelated' }} />;

export const AREA_ROMANO = ['I', 'II', 'III'];
export const retratoArena = (nome: string) => retratoUrl(RETRATO_ARENA[nome] ?? 'acetrainer');
export const retratoRocket = (nome: string) => retratoUrl(RETRATO_ROCKET[nome] ?? 'rocketgrunt');
export const retratoJogador = (r: string) => retratoUrl(r || 'red');
export const arenaTreinador = (id: string) => DADOS.arena.find((t) => t.id === id)!;
