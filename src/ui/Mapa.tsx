import { CSSProperties, ReactNode } from 'react';
import { carta, DADOS, REGRAS } from '../data';
import type { Jogo } from '../motor/estado';
import { liderDaArea } from '../motor/jogo';
import { HpBar, IconeItem, retratoLider, retratoTreinador, Sprite, treinador } from './comum';
import { pct, ROTULO_VAGA, TEXTOS, VAGAS, ZONAS, type Ret, type ZonaId, W, H } from './tabuleiro';

export type CartaRef =
  | { t: 'tre'; id: string; rota: number; vaga: number }
  | { t: 'sel'; area: number; idx: number }
  | { t: 'lider' }
  | { t: 'ginpk'; i: number }
  | { t: 'item'; nome: string; vaga: number }
  | { t: 'membro'; idx: number };

/** Quantos treinadores ainda estão na Rota k (0 ou 1) */
export const noCaminho = (j: Jogo, k: number) => j.rotas[k].vagas.filter(Boolean).length;

/** Etiqueta de situação de cada local no mapa */
export function etiqueta(j: Jogo, z: ZonaId): { txt: string; cls: string } | null {
  if (z === 'cap1' || z === 'cap2') {
    const k = z === 'cap1' ? 0 : 1;
    const n = noCaminho(j, k);
    if (!n) return { txt: 'caminho livre', cls: 'livre' };
    const tr = `${n} treinador${n > 1 ? 'es' : ''} no caminho`;
    return j.idaLivre[k] ? { txt: `1ª ida livre<br>${tr}`, cls: 'livre' } : { txt: tr, cls: 'trava' };
  }
  if (z === 'gin') {
    const min = REGRAS.areas.ginasioPrestigioMin[j.area - 1];
    return j.prestigio >= min ? { txt: 'pronto para o Ginásio!', cls: 'ok' } : { txt: `★ ${j.prestigio}/${min}`, cls: 'trava' };
  }
  return null;
}

interface Props {
  j: Jogo;
  modo: 'mapa' | 'janela';
  voce?: ZonaId;
  onZona?: (z: ZonaId) => void;
  onCarta?: (c: CartaRef, el: HTMLElement) => void;
  style?: CSSProperties;
}

export function Mapa({ j, modo, voce, onZona, onCarta, style }: Props) {
  const clicavel = modo === 'janela';
  const vaga = (key: string, r: Ret, conteudo: ReactNode, ref: CartaRef | null, cls = '') => {
    const st = pct(r);
    if (!ref || !clicavel) return <div key={key} className={`slot ${cls}`} style={st}>{conteudo}</div>;
    return <button key={key} className={`slot ${cls}`} style={st} onClick={(e) => onCarta?.(ref, e.currentTarget)}>{conteudo}</button>;
  };
  const vazia = (key: string, r: Ret, html: string, cls = 'rot') => (
    <div key={key} className={`txt ${cls}`} style={pct(r)} dangerouslySetInnerHTML={{ __html: html }} />
  );
  const cartas: ReactNode[] = [];
  // Rotas
  j.rotas.forEach((rota, k) => rota.vagas.forEach((id, i) => {
    const r = VAGAS.rota[k][i];
    if (!id) { cartas.push(vazia(`r${k}${i}`, r, ROTULO_VAGA.rota(i))); return; }
    const t = treinador(id);
    cartas.push(vaga(`r${k}${i}`, r, (
      <div className="cTre">
        <img src={retratoTreinador(t.nome)} alt="" />
        <div className="cPks">{t.pokemon.map((p, n) => <Sprite key={n} id={p.id} size="100%" style={{ aspectRatio: '1', height: 'auto', filter: n < j.area ? undefined : 'grayscale(1) opacity(.45)' }} />)}</div>
      </div>
    ), { t: 'tre', id, rota: k + 1, vaga: i }, 'tre'));
  }));
  // Áreas de captura
  j.capturas.forEach((a, k) => VAGAS.captura[k].forEach((r, i) => {
    const s = a.reveladas[i];
    if (!s) { cartas.push(vazia(`c${k}${i}`, r, ROTULO_VAGA.captura(i), 'num')); return; }
    cartas.push(vaga(`c${k}${i}`, r, <><Sprite id={s.id} size="96%" /><HpBar hp={s.hp} max={carta(s.id).hp} style={{ position: 'absolute', left: '8%', right: '8%', bottom: '4%', height: '7%', margin: 0 }} /></>, { t: 'sel', area: k + 1, idx: i }, 'sel'));
  }));
  // Ginásio
  const lider = DADOS.lideres.find((l) => l.nome === liderDaArea(j))!;
  cartas.push(vaga('lider', VAGAS.lider, <div className="cTre" style={{ gridTemplateRows: '100%' }}><img src={retratoLider(lider.nome)} alt="" /></div>, { t: 'lider' }, 'tre'));
  lider.equipe.forEach((p, i) => cartas.push(vaga(`g${i}`, VAGAS.ginasio[i], <Sprite id={p.id} size="96%" style={i < j.area ? undefined : { filter: 'grayscale(1) opacity(.4)' }} />, { t: 'ginpk', i })));
  // Mart
  j.mart.vagas.forEach((n, i) => {
    if (!n) { cartas.push(vazia(`m${i}`, VAGAS.mart[i], ROTULO_VAGA.mart(i))); return; }
    cartas.push(vaga(`m${i}`, VAGAS.mart[i], <IconeItem nome={n} size="70%" />, { t: 'item', nome: n, vaga: i }));
  });

  return (
    <div className="mapa" style={style}>
      <div className="quadro" style={{ backgroundImage: 'url(./tabuleiro/area.webp)' }} />
      {TEXTOS.map((t, i) => <div key={i} className={`txt ${t.cls}`} style={pct(t.r)} dangerouslySetInnerHTML={{ __html: t.html }} />)}
      {cartas}
      {modo === 'mapa' && (Object.keys(ZONAS) as ZonaId[]).map((z) => {
        const e = etiqueta(j, z);
        const r = ZONAS[z].r;
        return (
          <span key={z}>
            <button className="alvo" data-z={z} aria-label={ZONAS[z].nome} style={pct(r)} onClick={() => onZona?.(z)} />
            {e && <span className={`etq ${e.cls}`} style={{ left: `${((r[0] + r[2] / 2) / W) * 100}%`, top: `${(ZONAS[z].etqY / H) * 100}%` }} dangerouslySetInnerHTML={{ __html: e.txt }} />}
          </span>
        );
      })}
      {modo === 'mapa' && voce && (
        <img className="voce" src="./treinadores/red.png" alt="Você" style={{ left: `${((ZONAS[voce].r[0] + ZONAS[voce].r[2] * 0.9) / W) * 100}%`, top: `${((ZONAS[voce].r[1] + ZONAS[voce].r[3] * 0.95) / H) * 100}%` }} />
      )}
    </div>
  );
}
