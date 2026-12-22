import { useEffect, useState } from 'react';
import { carta, DADOS, REGRAS } from './data';
import { insigniaUrl } from './data/icones';
import { gravar, ler } from './core/storage';
import type { Jogo } from './motor/estado';
import { acao, classificacao, ErroRegra, jogador, liderDaArea, novoJogo, prestigioMinGinasio, type Acao, type JogadorNovo } from './motor/jogo';
import type { Modo } from './motor/estado';
import { retratoJogador } from './ui/comum';
import { Tutorial, type Ctx } from './ui/Tutorial';
import { mudarOpcoes, opcoes, SOM } from './ui/som';
import { Carta } from './ui/Carta';
import { Combate } from './ui/Combate';
import { Sprite } from './ui/comum';
import { Local } from './ui/Local';
import { Mapa, type CartaRef } from './ui/Mapa';
import { Painel, Progressao, type Linha } from './ui/Painel';
import type { ZonaId } from './ui/tabuleiro';

/** Mensagens que valem guardar no registro da jornada (o detalhe dos golpes fica só no combate) */
const IMPORTA = /falência|₽|★|Prestígio|capturad|evoluiu|Dominado|Insígnia|Rodada|curad|Comprou|desafiou|fugiu|liberado|Área|apareceu|empatado|jornada|encontrou|Reabastecid|reabastecid|foi derrotado|Vitória|rendeu|Evento|Contrato|Giovanni|Arena|Elite|Campeão|Vez de|Mais Apto|duelo|Recebeu|Rocket|Encontro|Pokémon Perdido|Migração|Surto|Promoção|Calmaria|Professor|Premonição|Mochila/;

export function App() {
  const [j, setJ] = useState<Jogo | null>(() => { const x = ler<Jogo>('jogo'); return x && Array.isArray(x.jogadores) && x.pendentes ? x : null; });
  const [registro, setRegistro] = useState<Linha[]>(() => ler<Linha[]>('registro') ?? []);
  const [inicio, setInicio] = useState(true);
  const [local, setLocal] = useState<{ z: ZonaId; origem: DOMRect | null } | null>(null);
  const [voce, setVoce] = useState<ZonaId>('pallet');
  const [cartaAberta, setCartaAberta] = useState<{ c: CartaRef; el: HTMLElement | null } | null>(null);
  const [verCombate, setVerCombate] = useState(false);
  const [fila, setFila] = useState<string[]>([]);
  const [prog, setProg] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tutorial, setTutorial] = useState<null | { ctx: Ctx; resumo?: boolean }>(null);
  const [vistoTurno, setVistoTurno] = useState<string>(() => ler<string>('turno') ?? '');
  const [aptoVisto, setAptoVisto] = useState(false);
  useEffect(() => { gravar('turno', vistoTurno); }, [vistoTurno]);

  useEffect(() => { gravar('jogo', j); }, [j]);
  useEffect(() => { gravar('registro', registro.slice(0, 200)); }, [registro]);
  useEffect(() => { if (j?.combate) setVerCombate(true); }, []);
  useEffect(() => { if (!erro) return; const t = setTimeout(() => setErro(null), 3200); return () => clearTimeout(t); }, [erro]);

  const faz = (a: Acao) => {
    if (!j) return;
    try {
      const n = acao(j, a);
      const multi = j.jogadores.length > 1;
      const novas = n.log.filter((l) => IMPORTA.test(l)).map((txt) => ({ r: n.rodada, txt: multi && !/^Vez de|^Rodada/.test(txt) && !txt.startsWith(j.nome) ? `${j.nome}: ${txt}` : txt }));
      if (novas.length) setRegistro((r) => [...novas.reverse(), ...r]);
      if (n.combate || n.ultimo) { setVerCombate(true); setFila(n.log); }
      else {
        // sons das ações do mapa
        if (n.log.some((l) => /^Comprou|\+₽|Pay Day/.test(l))) [0, 0.08, 0.16].forEach((q) => SOM.moeda(q));
        if (n.log.some((l) => /curad|Cura de emergência|recuperou/.test(l))) SOM.cura();
        if (n.log.some((l) => /falência/.test(l))) SOM.derrota();
      }
      if (n.pendentes.length > j.pendentes.length || (n.pendentes[0] && n.pendentes[0] !== j.pendentes[0] && !j.pendentes.length)) setTimeout(() => SOM.carta(), 300);
      setJ(n);
    } catch (e) {
      if (e instanceof ErroRegra) setErro(e.message); else throw e;
    }
  };

  const nova = (jogadores: JogadorNovo[], modo: Modo, limite: number) => {
    const n = novoJogo({ semente: Date.now() % 2147483647, jogadores, modo, limite });
    setRegistro(n.log.map((txt) => ({ r: 1, txt })).reverse());
    setJ(n); setInicio(false); setVoce('pallet'); setVistoTurno(''); setAptoVisto(false);
    setTutorial({ ctx: { modo, multi: jogadores.length > 1, limite: n.limite }, resumo: true });
  };

  if (!j || inicio) return <>
    <Inicio temJogo={!!j && !j.fim} continuar={() => setInicio(false)} nova={nova} tutorial={(ctx) => setTutorial({ ctx })} />
    {tutorial && <Tutorial {...tutorial} fechar={() => setTutorial(null)} />}
  </>;

  const multi = j.jogadores.length > 1;
  const chaveTurno = `${j.vez}:${j.pess.turnos}:${j.rodada}`;
  const passe = multi && !j.fim && !j.combate && !verCombate && vistoTurno !== chaveTurno;
  const g = Math.min(j.area, 3) - 1;
  const min = prestigioMinGinasio(j, g);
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
        <button className="eu" onClick={() => setInicio(true)} title="Menu"><img src={retratoJogador(j.retrato)} alt="" /><div><b>{multi ? `Vez de ${j.nome}` : j.nome || 'Treinador'}</b><small>{j.fase === 'elite' ? `Liga Pokémon · Elite ${j.pess.eliteIdx}/3` : `Área ${j.area} · Ginásio de ${lider}`}</small></div></button>
        <span className="chip">₽ {j.dinheiro}</span>
        <span className="chip"><span className="estrela">★</span> {j.prestigio}/{min}</span>
        <span className="chip ins" title="Insígnias">{[0, 1, 2].map((i) => <span key={i}>{j.insignias[i] ? <img src={insigniaUrl(j.insignias[i])} alt={j.insignias[i]} style={{ filter: 'none' }} /> : <img src={insigniaUrl(DADOS.lideres.find((l) => l.nome === j.lideres[i])!.insignia)} alt="" />}</span>)}</span>
        <span className={`chip ${j.limite && j.limite - j.rodada <= 2 ? 'falencia' : ''}`}>Rodada {j.rodada}{j.limite ? `/${j.limite}` : ''} <span className="acoes">{[0, 1, 2].map((i) => <span key={i} className={i < REGRAS.acoesPorTurno - j.acoes ? 'gasta' : ''} />)}</span></span>
        <span className="chip" title="Rendição"><span className="longo">Rendição</span><span className="curto">Rend.</span> <i>{j.rendicao}</i></span>
        {!!j.pess.falencias && <span className="chip falencia" title="Zerar o dinheiro de novo elimina">Falência {j.pess.falencias}/{REGRAS.ajustes.falenciasParaPerder}</span>}
        <button className="chip ajuda-chip" onClick={() => setTutorial({ ctx: { modo: j.modo ?? 'normal', multi, limite: j.limite ?? null } })} aria-label="Como jogar">?</button>
        <button className="fim" onClick={() => faz({ t: 'passar' })}>Encerrar<span className="longo"> turno</span></button>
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
      {j.pendentes[0] && !j.combate && !verCombate && !passe && !j.liberar && <PendenteCarta j={j} faz={faz} />}
      {passe && (
        <div className="passe"><div>
          <img src={retratoJogador(j.retrato)} alt="" />
          <h2>Passe o celular para {j.nome}</h2>
          <p>Rodada {j.rodada} · Área {j.area} · {j.insignias.length} Insígnia(s) · ₽{j.dinheiro}</p>
          <button className="btn a" onClick={() => { SOM.vez(); setVistoTurno(chaveTurno); }}>Sou {j.nome}: começar o turno</button>
        </div></div>
      )}
      {multi && j.maisApto !== null && !aptoVisto && !j.fim && !verCombate && (
        <div className="fimjogo"><div>
          <img src={retratoJogador(jogador(j, j.maisApto).retrato)} alt="" style={{ width: 72, imageRendering: 'pixelated' }} />
          <h2>{jogador(j, j.maisApto).nome} é o Treinador Mais Apto!</h2>
          <p style={{ color: 'var(--mut)' }}>Só resta um treinador com a jornada em andamento. A partida competitiva termina aqui; continuar até a Elite é opcional.</p>
          <div className="botoes-linha">
            <button className="btn" onClick={() => setAptoVisto(true)}>Continuar até a Elite</button>
            <button className="btn a" onClick={() => faz({ t: 'encerrar' })}>Encerrar a partida</button>
          </div>
        </div></div>
      )}
      {j.fim && !verCombate && <FimDeJogo j={j} nova={() => { setJ(null); setInicio(true); }} />}
      {tutorial && !passe && <Tutorial {...tutorial} fechar={() => setTutorial(null)} />}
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

function Inicio({ temJogo, continuar, nova, tutorial }: { temJogo: boolean; continuar: () => void; nova: (p: JogadorNovo[], m: Modo, limite: number) => void; tutorial: (c: Ctx) => void }) {
  const [modo, setModo] = useState<'solo' | 'multi'>('solo');
  const [tipo, setTipo] = useState<Modo>('normal');
  const [limite, setLimite] = useState(20);
  const [qtd, setQtd] = useState(2);
  const [jog, setJog] = useState<JogadorNovo[]>([
    { nome: 'Jogador 1', inicial: 4 }, { nome: 'Jogador 2', inicial: 7 }, { nome: 'Jogador 3', inicial: 1 }, { nome: 'Jogador 4', inicial: 4 },
  ]);
  const lista = modo === 'solo' ? [{ ...jog[0], nome: jog[0].nome === 'Jogador 1' ? 'Treinador' : jog[0].nome }] : jog.slice(0, qtd);
  const muda = (k: number, p: Partial<JogadorNovo>) => setJog(jog.map((x, i) => (i === k ? { ...x, ...p } : x)));
  return (
    <main className="inicio"><div>
      <h1>Poke Jornada</h1>
      <p>Jogo de tabuleiro de Kanto</p>
      {temJogo && <p><button className="btn p" onClick={continuar}>Continuar partida</button></p>}
      <div className="modos" role="tablist">
        <button role="tab" aria-selected={modo === 'solo'} onClick={() => setModo('solo')}>Solo</button>
        <button role="tab" aria-selected={modo === 'multi'} onClick={() => setModo('multi')}>Multijogador local</button>
        <button onClick={() => tutorial({ modo: tipo, multi: modo === 'multi', limite: tipo === 'rodadas' ? limite : null })}>Como jogar</button>
      </div>
      <div className="tipos-jogo" role="radiogroup" aria-label="Modo de jogo">
        {([['normal', 'Jornada completa', 'As regras do tabuleiro'], ['acelerada', 'Jornada acelerada', 'Ginásios com 3/5/7★, ₽800, Rotas +1★'], ['rodadas', 'Limite de rodadas', 'Acaba na rodada escolhida']] as const).map(([v, t, d]) => (
          <button key={v} role="radio" aria-checked={tipo === v} onClick={() => setTipo(v)}><b>{t}</b><small>{d}</small></button>
        ))}
      </div>
      {tipo === 'rodadas' && <div className="qtd">Rodadas: {REGRAS.modos.limites.map((n) => <button key={n} aria-pressed={limite === n} onClick={() => setLimite(n)}>{n}</button>)}<small>{modo === 'solo' ? 'vire Campeão antes do fim' : 'no fim, vence quem tiver mais Insígnias (depois Prestígio e dinheiro)'}</small></div>}
      {modo === 'multi' && <div className="qtd">Jogadores: {[2, 3, 4].map((n) => <button key={n} aria-pressed={qtd === n} onClick={() => setQtd(n)}>{n}</button>)}<small>no mesmo celular, passando a vez</small></div>}
      <div className="jogadores-ini">
        {lista.map((p, k) => (
          <div key={k} className="jog-ini">
            <img src={retratoJogador(['red', 'leaf', 'blue', 'acetrainer'][k])} alt="" />
            {modo === 'multi' && <input aria-label={`Nome do jogador ${k + 1}`} value={p.nome} maxLength={14} onChange={(e) => muda(k, { nome: e.target.value })} />}
            <div className="iniciais">
              {REGRAS.iniciais.map((id) => (
                <button key={id} aria-pressed={p.inicial === id} onClick={() => muda(k, { inicial: id })} aria-label={carta(id).nome}><Sprite id={id} size={modo === 'solo' ? 96 : 56} />{modo === 'solo' && <><b>{carta(id).nome}</b><small style={{ color: 'var(--mut)' }}>HP {carta(id).hp} · VEL {carta(id).vel}</small></>}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button className="btn a" onClick={() => nova(lista.map((p, k) => ({ ...p, nome: p.nome.trim() || `Jogador ${k + 1}` })), tipo, limite)}>
        {modo === 'solo' ? `Começar com ${carta(lista[0].inicial).nome}` : `Começar partida com ${qtd} jogadores`}
      </button>
      <Opcoes />
      <p style={{ fontSize: 12, marginTop: 18 }}>Projeto de fã, sem fins lucrativos · Versão {__APP_VERSION__}</p>
    </div></main>
  );
}

function PendenteCarta({ j, faz }: { j: Jogo; faz: (a: Acao) => void }) {
  const p = j.pendentes[0];
  const ev = p.carta ? DADOS.eventos.find((e) => e.id === p.carta) : null;
  return (
    <div className="janelinha pendente"><div>
      <small className="sobre">{p.t === 'evento' ? `Evento ${ev?.tipo === 'global' ? 'Global' : 'Pessoal'}` : p.t === 'lendario' ? 'Evento Especial' : 'Recompensa'}{j.jogadores.length > 1 ? ` · ${j.nome}` : ''}</small>
      <h3>{p.titulo}</h3>
      <p>{p.texto}</p>
      <div className="lista-troca">
        {p.opcoes.map((o, k) => (
          <button key={k} className="acao" aria-disabled={!!o.bloq || undefined} onClick={() => faz({ t: 'escolher', k })}>
            <span /><span><b>{o.rotulo}</b>{(o.sub || o.bloq) && <small>{o.bloq ?? o.sub}</small>}</span><span className="custo">escolher</span>
          </button>
        ))}
      </div>
    </div></div>
  );
}

function FimDeJogo({ j, nova }: { j: Jogo; nova: () => void }) {
  const f = j.fim!;
  const multi = j.jogadores.length > 1;
  const v = f.vencedor !== null ? jogador(j, f.vencedor) : null;
  const titulo = f.tipo === 'limite' ? (v ? (multi ? `${v.nome} venceu no tempo!` : 'Você é Campeão de Kanto!') : multi ? 'Tempo esgotado' : 'Tempo esgotado: sem título desta vez') : f.tipo === 'campeao' ? (multi ? `${v!.nome} é Campeão de Kanto!` : 'Você é Campeão de Kanto!') : f.tipo === 'maisApto' ? `${v!.nome}: Treinador Mais Apto!` : multi ? 'Todos foram eliminados' : 'Fim da jornada';
  return (
    <div className="fimjogo"><div>
      {v && <img src={retratoJogador(v.retrato)} alt="" style={{ width: 72, imageRendering: 'pixelated' }} />}
      <h2>{titulo}</h2>
      <p style={{ color: 'var(--mut)' }}>{f.tipo === 'limite' ? `Acabou a rodada ${j.limite}. Placar: Campeão, etapa da Elite, Insígnias, Prestígio e dinheiro.` : f.tipo === 'eliminados' ? 'Todos os Pokémon foram nocauteados.' : f.tipo === 'campeao' ? 'A Elite foi vencida.' : 'Só restou um treinador de pé.'} Rodada {j.rodada}.</p>
      <div className="placar">
        {(f.tipo === 'limite' ? classificacao(j) : j.jogadores.map((_, k) => k)).map((k, pos) => {
          const p = jogador(j, k);
          return <div key={k} className={k === f.vencedor ? 'venc' : ''}><img src={retratoJogador(p.retrato)} alt="" /><b>{f.tipo === 'limite' && multi ? `${pos + 1}º ` : ''}{p.nome}</b><small>{p.fase === 'campeao' ? 'Campeão' : p.fase === 'eliminado' ? 'eliminado' : p.fase === 'elite' ? 'na Elite' : `Área ${p.area}`} · {p.insignias.length} Insígnia(s)</small><span>{p.equipe.map((m) => <Sprite key={m.uid} id={m.id} size={32} />)}</span></div>;
        })}
      </div>
      <button className="btn a" onClick={nova}>Nova partida</button>
    </div></div>
  );
}

function Opcoes() {
  const [o, setO] = useState(opcoes());
  const muda = (x: Partial<typeof o>) => { mudarOpcoes(x); setO(opcoes()); if (x.som || x.volume !== undefined) SOM.moeda(); };
  return (
    <div className="opcoes">
      <label><input type="checkbox" checked={o.som} onChange={(e) => muda({ som: e.target.checked })} /> Som</label>
      <label>Volume <input type="range" min="0" max="1" step="0.05" value={o.volume} onChange={(e) => muda({ volume: Number(e.target.value) })} /></label>
      <label><input type="checkbox" checked={o.rapido} onChange={(e) => muda({ rapido: e.target.checked })} /> Combate rápido (2×)</label>
    </div>
  );
}
