import { useEffect, useState } from 'react';
import { carta, DADOS, REGRAS } from './data';
import { insigniaUrl } from './data/icones';
import { gravar, ler } from './core/storage';
import type { Jogo } from './motor/estado';
import { acao, ErroRegra, liderDaArea, novoJogo, type Acao } from './motor/jogo';
import { Carta } from './ui/Carta';
import { Combate } from './ui/Combate';
import { Sprite } from './ui/comum';
import { Local } from './ui/Local';
import { Mapa, type CartaRef } from './ui/Mapa';
import { Painel, Progressao, type Linha } from './ui/Painel';
import type { ZonaId } from './ui/tabuleiro';

/** Mensagens que valem guardar no registro da jornada (o detalhe dos golpes fica só no combate) */
const IMPORTA = /₽|★|Prestígio|capturad|evoluiu|Dominado|Insígnia|Rodada|curad|Comprou|desafiou|fugiu|liberado|Área|apareceu|empatado|jornada|encontrou|Reabastecid|reabastecid|foi derrotado|Vitória|rendeu/;

export function App() {
  const [j, setJ] = useState<Jogo | null>(() => ler<Jogo>('jogo'));
  const [registro, setRegistro] = useState<Linha[]>(() => ler<Linha[]>('registro') ?? []);
  const [inicio, setInicio] = useState(true);
  const [local, setLocal] = useState<{ z: ZonaId; origem: DOMRect | null } | null>(null);
  const [voce, setVoce] = useState<ZonaId>('pallet');
  const [cartaAberta, setCartaAberta] = useState<{ c: CartaRef; el: HTMLElement | null } | null>(null);
  const [verCombate, setVerCombate] = useState(false);
  const [fila, setFila] = useState<string[]>([]);
  const [prog, setProg] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => { gravar('jogo', j); }, [j]);
  useEffect(() => { gravar('registro', registro.slice(0, 200)); }, [registro]);
  useEffect(() => { if (j?.combate) setVerCombate(true); }, []);
  useEffect(() => { if (!erro) return; const t = setTimeout(() => setErro(null), 3200); return () => clearTimeout(t); }, [erro]);

  const faz = (a: Acao) => {
    if (!j) return;
    try {
      const n = acao(j, a);
      const novas = n.log.filter((l) => IMPORTA.test(l)).map((txt) => ({ r: n.rodada, txt }));
      if (novas.length) setRegistro((r) => [...novas.reverse(), ...r]);
      if (n.combate || n.ultimo) { setVerCombate(true); setFila(n.log); }
      setJ(n);
    } catch (e) {
      if (e instanceof ErroRegra) setErro(e.message); else throw e;
    }
  };

  const nova = (inicial: number) => {
    const n = novoJogo({ semente: Date.now() % 2147483647, inicial });
    setRegistro(n.log.map((txt) => ({ r: 1, txt })).reverse());
    setJ(n); setInicio(false); setVoce('pallet');
  };

  if (!j || inicio) return <Inicio temJogo={!!j && j.fase === 'jogando'} continuar={() => setInicio(false)} nova={nova} />;

  const g = j.area - 1;
  const min = REGRAS.areas.ginasioPrestigioMin[g];
  const lider = liderDaArea(j);
  const acaoCarta = (c: CartaRef) => {
    if (c.t === 'tre') return { rotulo: 'Enfrentar · 1 ação', fn: () => { setCartaAberta(null); setLocal(null); faz({ t: 'rota', rota: c.rota, vaga: c.vaga }); } };
    if (c.t === 'item') return { rotulo: `Comprar · 1 ação`, fn: () => { setCartaAberta(null); faz({ t: 'mart', vagas: [c.vaga] }); } };
    if (c.t === 'sel') return { rotulo: 'Enfrentar · 1 ação', fn: () => { setCartaAberta(null); setLocal(null); faz({ t: 'selvagem', area: c.area, idx: c.idx }); } };
    return null;
  };

  return (
    <div className="app">
      <header className="hud">
        <button className="eu" onClick={() => setInicio(true)} title="Menu"><img src="./treinadores/red.png" alt="" /><div><b>Treinador</b><small>Área {j.area} · Ginásio de {lider}</small></div></button>
        <span className="chip">₽ {j.dinheiro}</span>
        <span className="chip"><span className="estrela">★</span> {j.prestigio}/{min}</span>
        <span className="chip ins" title="Insígnias">{[0, 1, 2].map((i) => <span key={i}>{j.insignias[i] ? <img src={insigniaUrl(j.insignias[i])} alt={j.insignias[i]} style={{ filter: 'none' }} /> : <img src={insigniaUrl(DADOS.lideres.find((l) => l.nome === j.lideres[i])!.insignia)} alt="" />}</span>)}</span>
        <span className="chip">Rodada {j.rodada} <span className="acoes">{[0, 1, 2].map((i) => <span key={i} className={i < REGRAS.acoesPorTurno - j.acoes ? 'gasta' : ''} />)}</span></span>
        <span className="chip">Rendição <i>{j.rendicao}</i></span>
        <button className="fim" onClick={() => faz({ t: 'passar' })}>Encerrar turno</button>
      </header>
      <main className="mesa">
        <MapaBox j={j} voce={voce} onZona={(z, el) => { setVoce(z); setLocal({ z, origem: el.getBoundingClientRect() }); }} />
        <Painel j={j} registro={registro} faz={faz} verCarta={(c, el) => setCartaAberta({ c, el })} abrirProgresso={setProg} />
      </main>

      {local && <Local j={j} zona={local.z} origem={local.origem} faz={faz} verCarta={(c, el) => setCartaAberta({ c, el })} fechar={() => setLocal(null)} />}
      {cartaAberta && <Carta j={j} c={cartaAberta.c} origem={cartaAberta.el} fechar={() => setCartaAberta(null)} acao={acaoCarta(cartaAberta.c)} />}
      {verCombate && (j.combate || j.ultimo) && <Combate key={(j.combate ?? j.ultimo)!.numero} j={j} fila={fila} faz={faz} fechar={() => { setVerCombate(false); setFila([]); }} />}
      {prog !== null && <Progressao j={j} idx={prog} faz={faz} fechar={() => setProg(null)} />}
      {j.liberar && !verCombate && (
        <div className="janelinha"><div>
          <h3>Equipe cheia: libere 1 Pokémon</h3><p>A equipe tem no máximo 4. Quem você vai liberar? Ele não volta para o baralho agora.</p>
          <div className="lista-troca">{j.equipe.map((m, i) => (
            <button key={m.uid} className="acao" onClick={() => faz({ t: 'liberar', idx: i })}><Sprite id={m.id} size={36} /><span><b>{m.nome}</b><small>HP {m.hp}/{m.hpMax}</small></span><span className="custo">liberar</span></button>
          ))}</div>
        </div></div>
      )}
      {j.fase !== 'jogando' && !verCombate && (
        <div className="fimjogo"><div>
          <h2>{j.fase === 'elite' ? 'Três Insígnias!' : 'Fim da jornada'}</h2>
          <p style={{ color: 'var(--mut)' }}>{j.fase === 'elite' ? 'A Elite chega na Etapa 4 do desenvolvimento.' : 'Todos os seus Pokémon foram nocauteados.'}</p>
          <p>Rodada {j.rodada} · Área {j.area} · {j.insignias.length} Insígnia(s) · {j.equipe.map((m) => m.nome).join(', ')}</p>
          <button className="btn a" onClick={() => { setJ(null); setInicio(true); }}>Nova jornada</button>
        </div></div>
      )}
      {erro && <div className="aviso-erro" role="alert">{erro}</div>}
    </div>
  );
}

function MapaBox({ j, voce, onZona }: { j: Jogo; voce: ZonaId; onZona: (z: ZonaId, el: HTMLElement) => void }) {
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null);
  const [box, setBox] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!box) return;
    const ajusta = () => { const r = box.getBoundingClientRect(); const w = Math.min(r.width, r.height * (2072 / 1780)); setTam({ w, h: w * (1780 / 2072) }); };
    ajusta();
    const ro = new ResizeObserver(ajusta); ro.observe(box);
    return () => ro.disconnect();
  }, [box]);
  return (
    <section className="mapaBox" ref={setBox}>
      {tam && <Mapa j={j} modo="mapa" voce={voce} style={{ width: tam.w, height: tam.h }} onZona={(z) => onZona(z, document.querySelector(`[data-z="${z}"]`) as HTMLElement)} />}
      <div className="dica">Toque num local para entrar</div>
    </section>
  );
}

function Inicio({ temJogo, continuar, nova }: { temJogo: boolean; continuar: () => void; nova: (id: number) => void }) {
  const [esc, setEsc] = useState(4);
  return (
    <main className="inicio"><div>
      <h1>Poke Jornada</h1>
      <p>Jogo de tabuleiro de Kanto · modo solo</p>
      {temJogo && <p><button className="btn p" onClick={continuar}>Continuar jornada</button></p>}
      <p style={{ marginBottom: 8 }}>{temJogo ? 'Ou comece uma nova jornada:' : 'Escolha seu Pokémon inicial:'}</p>
      <div className="iniciais">
        {REGRAS.iniciais.map((id) => {
          const c = carta(id);
          return <button key={id} aria-pressed={esc === id} onClick={() => setEsc(id)}><Sprite id={id} size={96} /><b>{c.nome}</b><small style={{ color: 'var(--mut)' }}>HP {c.hp} · VEL {c.vel}</small></button>;
        })}
      </div>
      <button className="btn a" onClick={() => nova(esc)}>Começar com {carta(esc).nome}</button>
      <p style={{ fontSize: 12, marginTop: 18 }}>Projeto de fã, sem fins lucrativos · Versão {__APP_VERSION__}</p>
    </div></main>
  );
}
