import { useState } from 'react';
import { carta, DADOS } from '../data';
import { lerDominado } from '../motor/dominado';
import type { Jogo } from '../motor/estado';
import { itensDeCombate, jogador, limiteItens, progresso, type Acao } from '../motor/jogo';
import { insigniaUrl } from '../data/icones';
import { cumprida } from '../motor/progressao';
import { SOM } from './som';
import { HpBar, IconeItem, retratoJogador, Sprite, StatusChip, TipoChip } from './comum';
import type { CartaRef } from './Mapa';

export interface Linha { r: number; txt: string }
const USO_FORA = new Set(['Potion', 'Super Potion', 'Revive', 'Antidote', 'Awakening', 'Paralyze Heal', 'Burn Heal', 'Ice Heal']);
const ITEM = new Map(DADOS.itens.map((i) => [i.nome, i]));

interface Props {
  j: Jogo;
  registro: Linha[];
  faz: (a: Acao) => void;
  verCarta: (c: CartaRef, el: HTMLElement) => void;
  abrirProgresso: (idx: number) => void;
}

export function Painel({ j, registro, faz, verCarta, abrirProgresso }: Props) {
  const [aba, setAba] = useState<'equipe' | 'registro' | 'mochila' | 'jogadores'>('equipe');
  const multi = j.jogadores.length > 1;
  const [usando, setUsando] = useState<string | null>(null);
  return (
    <aside className="painel">
      <div className="abas" role="tablist">
        {(multi ? (['equipe', 'mochila', 'jogadores', 'registro'] as const) : (['equipe', 'registro', 'mochila'] as const)).map((a) => (
          <button key={a} role="tab" aria-selected={aba === a} onClick={() => setAba(a)}>{{ equipe: 'Equipe', registro: 'Registro', mochila: 'Mochila', jogadores: 'Jogadores' }[a]}</button>
        ))}
      </div>
      <div className="conteudo">
        {aba === 'equipe' && j.equipe.map((m, i) => {
          const c = progresso(j, i);
          const pronto = !!c && cumprida(c);
          const frac = c && c.metas.length ? c.metas.reduce((s, x) => s + x.atual / x.alvo, 0) / c.metas.length : pronto ? 1 : 0;
          const proximo = c?.evolucoes.map((id) => carta(id).nome).join(' ou ') || 'Domínio';
          return (
            <div key={m.uid} className="membro" role="button" tabIndex={0} onClick={(e) => verCarta({ t: 'membro', idx: i }, e.currentTarget)}>
              <Sprite id={m.id} size={44} />
              <div>
                <div className="linha"><b>{m.nome}{m.dominado ? ' ✦' : ''}</b><span><StatusChip p={m} /> <small>{m.hp}/{m.hpMax}</small></span></div>
                <HpBar hp={m.hp} max={m.hpMax} />
                {m.dominado
                  ? <div className="missao" style={{ color: '#b9a6ff' }}>Dominado · linha evolutiva encerrada</div>
                  : <div className="missao">→ {proximo}: {c?.metas.map((x) => `${x.rotulo} ${x.atual}/${x.alvo}`).join(' · ') || 'condição pronta'}{c?.pedra ? ' · + Stone' : ''}<span className="bar"><i style={{ width: `${frac * 100}%` }} /></span></div>}
                {pronto && <div className="pronto" onClick={(e) => e.stopPropagation()}><button onClick={() => abrirProgresso(i)}>{c!.evolucoes.length ? 'Evoluir ou Dominar' : 'Dominar'}</button></div>}
              </div>
            </div>
          );
        })}
        {aba === 'equipe' && j.perdido && <p className="vazio">{j.perdido.nome} está perdido: procure na Cidade de Pallet (1 ação).</p>}
        {aba === 'jogadores' && j.jogadores.map((_, k) => {
          const p = jogador(j, k);
          return (
            <div key={k} className={`jogador-l ${k === j.vez ? 'vez' : ''}`}>
              <img src={retratoJogador(p.retrato)} alt="" />
              <div>
                <div className="linha"><b>{p.nome}{k === j.vez ? ' · vez' : ''}</b><small>{p.fase === 'eliminado' ? 'eliminado' : p.fase === 'campeao' ? 'Campeão' : p.fase === 'elite' ? 'na Elite' : `Área ${p.area}`}</small></div>
                <small>₽{p.dinheiro} · ★{p.prestigio} · Rendição {p.rendicao}{p.pess.falencias ? ` · Falência ${p.pess.falencias}` : ''} · {p.insignias.map((n) => <img key={n} src={insigniaUrl(n)} alt={n} className="ins-mini" />)}</small>
                <span className="equipe-mini">{p.equipe.map((m) => <span key={m.uid} title={`${m.nome} ${m.hp}/${m.hpMax}`} style={{ opacity: m.hp > 0 ? 1 : 0.35 }}><Sprite id={m.id} size={30} /></span>)}</span>
              </div>
            </div>
          );
        })}
        {aba === 'registro' && (registro.length ? <ul className="reg">{registro.map((l, i) => <li key={registro.length - i}><em>R{l.r}</em><span>{l.txt}</span></li>)}</ul> : <p className="vazio">As ações da jornada aparecem aqui.</p>)}
        {aba === 'mochila' && (
          <div className="mochila">
            {Object.entries(j.inventario).map(([n, q]) => {
              const cat = ITEM.get(n)?.categoria;
              return (
                <button key={n} className="item" onClick={() => USO_FORA.has(n) && setUsando(n)} title={ITEM.get(n)?.efeito}>
                  <IconeItem nome={n} />{n}<b>{cat === 'Equipamento de Exploração' ? `${q} uso${q > 1 ? 's' : ''}` : `×${q}`}</b>
                </button>
              );
            })}
            {!Object.keys(j.inventario).length && <p className="vazio">Mochila vazia. Compre no Poké Mart.</p>}
            <div className="limite">Itens de combate: {itensDeCombate(j)} de {limiteItens(j)} nesta Área (Balls, Stone e equipamentos não contam). Toque num item de cura para usar (1 ação).</div>
          </div>
        )}
      </div>
      {usando && (
        <div className="janelinha" onClick={(e) => { if (e.target === e.currentTarget) setUsando(null); }}>
          <div>
            <h3>Usar {usando} em quem?</h3><p>{ITEM.get(usando)?.efeito} · gasta 1 ação.</p>
            <div className="lista-troca">
              {j.equipe.map((m, i) => (
                <button key={m.uid} className="acao" onClick={() => { setUsando(null); faz({ t: 'item', item: usando, alvo: i }); }}>
                  <Sprite id={m.id} size={36} /><span><b>{m.nome}</b><small>HP {m.hp}/{m.hpMax} {m.status ? `· ${m.status.tipo}` : ''}</small></span><span className="custo">usar</span>
                </button>
              ))}
            </div>
            <button className="btn" style={{ marginTop: 8, width: '100%' }} onClick={() => setUsando(null)}>Cancelar</button>
          </div>
        </div>
      )}
    </aside>
  );
}

/** Escolha entre Evoluir e Dominar */
export function Progressao({ j, idx, faz, fechar }: { j: Jogo; idx: number; faz: (a: Acao) => void; fechar: () => void }) {
  const m = j.equipe[idx];
  const c = progresso(j, idx)!;
  const [brilho, setBrilho] = useState<number | null>(null);
  const d = lerDominado(m.id);
  const semPedra = c.pedra && !j.inventario['Evolution Stone'];
  const escolhe = (a: Acao, k: number) => {
    setBrilho(k);
    for (let i = 0; i < 8; i++) setTimeout(() => SOM.evo(i), i * 150);
    setTimeout(() => SOM.revela(), 1300);
    setTimeout(() => { faz(a); fechar(); }, 1500);
  };
  return (
    <section className="evo on" aria-label="Progressão">
      <div>
        <h2>{m.nome} cumpriu a condição!</h2>
        <p style={{ textAlign: 'center', color: 'var(--mut)', margin: 0, fontSize: 13 }}>
          Evoluir continua a linha; Dominar vira a carta e encerra a linha. O HP enche nos dois casos.{c.pedra ? ' Gasta 1 Evolution Stone.' : ''}
        </p>
        {semPedra && <p style={{ textAlign: 'center', color: '#ff8a7a', fontWeight: 700 }}>Você precisa de uma Evolution Stone (Poké Mart, ₽500).</p>}
        <div className="escolha" style={{ gridTemplateColumns: `repeat(${c.evolucoes.length + 1}, minmax(0,1fr))` }}>
          {c.evolucoes.map((id, k) => {
            const e = carta(id);
            return (
              <div key={id} className={`op ${brilho === k ? 'brilho' : ''}`}>
                <Sprite id={brilho === k ? id : m.id} size={96} />
                <b>Evoluir para {e.nome}</b><small>HP {e.hp} · VEL {e.vel}</small>
                <div className="tipos">{e.tipos.map((t) => <TipoChip key={t} t={t} />)}</div>
                <ul>{e.golpes.map((g, i) => <li key={i}>{g.nome} {g.efeito.match(/^\d+/)?.[0] ?? ''}</li>)}</ul>
                <button disabled={semPedra || brilho !== null} onClick={() => escolhe({ t: 'evoluir', idx, para: id }, k)}>Evoluir</button>
              </div>
            );
          })}
          <div className={`op dom ${brilho === 99 ? 'brilho' : ''}`}>
            <Sprite id={m.id} size={96} />
            <b>{m.nome} Dominado</b><small>HP {d.hp} · VEL {d.vel}</small>
            <ul><li>Novos valores nos golpes</li>{d.passiva && <li>Habilidade: {d.passiva}</li>}<li>Não evolui mais</li></ul>
            <button disabled={semPedra || brilho !== null} onClick={() => escolhe({ t: 'dominar', idx }, 99)}>Dominar</button>
          </div>
        </div>
        <p style={{ textAlign: 'center', marginTop: 10 }}><button style={{ color: 'var(--mut)', textDecoration: 'underline' }} onClick={fechar}>Decidir depois</button></p>
      </div>
    </section>
  );
}
