import { useEffect, useRef, useState } from 'react';
import { DADOS, multiplicador, TIPO_COR, TIPO_PT, type Tipo } from '../data';
import { golpeBloqueado, golpesAtuais, podeTrocarVoluntario, tiposAtuais, velocidade } from '../motor/combate';
import type { Combate as C, Jogo, Lutador, Volatil } from '../motor/estado';
import { chanceCaptura, jogador, podeRender, type Acao } from '../motor/jogo';
import { Cenario } from './Cenario';
import { arenaTreinador, corHp, IconeItem, retratoArena, retratoJogador, retratoLider, retratoRocket, retratoTreinador, Sprite, StatusChip, TipoChip, treinador } from './comum';

const ITEM = new Map(DADOS.itens.map((i) => [i.nome, i]));
const CURAS = ['Potion', 'Super Potion', 'Revive', 'Antidote', 'Awakening', 'Paralyze Heal', 'Burn Heal', 'Ice Heal'];
const BALLS = ['Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball'];
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Props {
  j: Jogo;
  /** mensagens da última ação, para tocar em sequência */
  fila: string[];
  faz: (a: Acao) => void;
  fechar: () => void;
}

/** Número que conta até o valor novo (HP descendo ou subindo) */
function Conta({ v }: { v: number }) {
  const [n, setN] = useState(v);
  const atual = useRef(v);
  useEffect(() => {
    const de = atual.current; const t0 = performance.now(); let raf = 0;
    const passo = (t: number) => {
      const k = Math.min(1, (t - t0) / 650);
      const x = Math.round(de + (v - de) * k);
      atual.current = x; setN(x);
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [v]);
  return <>{n}</>;
}

/** Barra de HP com rastro: a cor cai rápido e o rastro claro acompanha devagar */
function BarraHp({ hp, max }: { hp: number; max: number }) {
  const p = Math.max(0, Math.min(100, (hp / max) * 100));
  return <div className="hpb"><s style={{ width: `${p}%` }} /><i style={{ width: `${p}%`, background: corHp(p) }} /></div>;
}

function Ficha({ p, hp, v, meu }: { p: Lutador; hp: number; v: Volatil; meu?: boolean }) {
  return (
    <div className={`ficha ${meu ? 'minha' : ''}`}>
      <div className="linha"><b>{p.nome}</b><span><StatusChip p={{ ...p, hp }} /></span></div>
      <div className="tipos">{tiposAtuais(p, v).map((t) => <TipoChip key={t} t={t} />)}</div>
      <div className="hpl"><em>HP</em><BarraHp hp={hp} max={p.hpMax} /></div>
      {meu && <div className="num"><Conta v={hp} />/{p.hpMax}</div>}
    </div>
  );
}

/** Aviso grande no meio da arena */
const AVISOS: [RegExp, string, string][] = [
  [/^Super efetivo/, 'É super efetivo!', 'se'],
  [/^Pouco efetivo/, 'Não é muito efetivo…', 'pe'],
  [/é imune a/, 'Não teve efeito!', 'im'],
  [/^3º uso de/, 'Golpe repetido: −3 de dano', 'pe'],
  [/ficou envenenado/, 'Envenenado!', 'st'], [/ficou queimado/, 'Queimado!', 'st'], [/ficou paralisado/, 'Paralisado!', 'st'],
  [/ficou dormindo/, 'Dormiu!', 'st'], [/ficou congelado/, 'Congelado!', 'st'], [/vai perder a próxima ação/, 'Vai perder a vez!', 'st'],
  [/^Habilidade de .+: \+/, 'Habilidade: mais dano!', 'se'], [/^Habilidade de .+: −/, 'Habilidade: menos dano!', 'st'], [/\(habilidade\)\.$/, 'Habilidade!', 'st'],
  [/foi nocauteado/, 'Nocaute!', 'ko'], [/capturado!/, 'Capturado!', 'se'], [/você fugiu/, 'Fugiu!', 'st'],
  [/acordou|descongelou/, 'Acordou!', 'st'], [/precisa recarregar|perdeu a ação|continua dormindo|continua congelado|está paralisado e não age/, 'Perdeu a vez', 'pe'],
];

export function Combate({ j: j0, fila, faz, fechar }: Props) {
  const c = (j0.combate ?? j0.ultimo) as C;
  // confronto que acabou: mostra a equipe e o nome de quem lutou (a vez pode já ter passado)
  const j = !j0.combate && c.quem ? { ...j0, ...c.quem } : j0;
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [painel, setPainel] = useState<null | 'troca' | 'item' | 'ball' | 'ajuda'>(null);
  const [itemSel, setItemSel] = useState<string | null>(null);
  const [duelo, setDuelo] = useState<{ pedido: Acao; etapa: 'passa' | 'escolhe' | 'volta' } | null>(null);
  const [aberto, setAberto] = useState(false);
  const [dado, setDado] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ t: string; cls: string; k: number } | null>(null);
  const [premio, setPremio] = useState<string | null>(null);
  // o que aparece na tela durante a animação: quem está em campo e o HP mostrado
  const [aiV, setAiV] = useState(c.ai);
  const [jV, setJV] = useState(c.j);
  const [hpI, setHpI] = useState<number[]>(() => c.inimigos.map((p) => p.hp));
  const [hpJ, setHpJ] = useState<Record<number, number>>(() => Object.fromEntries(j.equipe.map((m) => [m.uid, m.hp])));
  const spI = useRef<HTMLDivElement>(null);
  const spJ = useRef<HTMLDivElement>(null);
  const arena = useRef<HTMLDivElement>(null);

  useEffect(() => { requestAnimationFrame(() => setAberto(true)); }, []);
  // arte de fundo em HD (public/combate/*.webp), se existir; senão fica o cenário desenhado
  const [arte, setArte] = useState<string | null>(null);
  useEffect(() => {
    const src = `./combate/${({ rota: 'campo', selvagem: 'mato', ginasio: 'ginasio', arena: 'ginasio', elite: 'ginasio', duelo: 'ginasio', rocket: 'campo' } as Record<string, string>)[c.tipo]}.webp`;
    const img = new Image(); img.onload = () => setArte(src); img.src = src;
  }, []);

  // toca as mensagens da última ação, uma a uma, com animações
  useEffect(() => {
    let vivo = true;
    let ai = aiV; let jj = jV;
    const nomeI = () => c.inimigos[ai]?.nome; const uidJ = () => j.equipe[jj]?.uid;
    const mudaHp = (inimigo: boolean, d: number) => {
      if (inimigo) setHpI((h) => h.map((x, i) => (i === ai ? Math.max(0, x + d) : x)));
      else { const u = uidJ(); setHpJ((h) => ({ ...h, [u]: Math.max(0, (h[u] ?? 0) + d) })); }
    };
    const ehInimigo = (nome: string, adv: boolean) => adv || (nome === nomeI() && nome !== j.equipe[jj]?.nome);
    (async () => {
      if (!fila.length) { setTexto(c.aguardandoTroca ? 'Escolha quem entra.' : `O que ${j.equipe[c.j]?.nome} vai fazer?`); return; }
      setOcupado(true);
      for (const l of fila) {
        if (!vivo) return;
        const rol = l.match(/^Rolou (\d)/) ?? l.match(/rolou (\d) no D6/);
        if (rol) { setDado(Number(rol[1])); await espera(600); setDado(null); }
        if (/^O adversário enviou/.test(l)) { ai = c.ai; setAiV(ai); }
        if (/^Vai, /.test(l)) { jj = c.j; setJV(jj); }
        const dano = l.match(/causou (\d+) de dano em (.+?)( adversário)?\.$/);
        if (dano) {
          const noInimigo = !!dano[3];
          const [alvo, atacante] = noInimigo ? [spI.current, spJ.current] : [spJ.current, spI.current];
          if (atacante) { atacante.classList.remove('ataca'); void atacante.offsetWidth; atacante.classList.add('ataca'); }
          await espera(200);
          if (alvo) { alvo.classList.remove('golpeado'); void alvo.offsetWidth; alvo.classList.add('golpeado'); numero(alvo, `-${dano[1]}`, 'dano'); }
          mudaHp(noInimigo, -Number(dano[1]));
        }
        const cura = l.match(/^(.+?)( adversário)? recuperou (\d+) HP/) ?? l.match(/^O adversário usou .+?: (.+?)()? recuperou (\d+) HP/);
        if (cura) { const ini = ehInimigo(cura[1], !!cura[2] || /^O adversário usou/.test(l)); mudaHp(ini, Number(cura[3])); const el = ini ? spI.current : spJ.current; if (el) numero(el, `+${cura[3]}`, 'cura'); }
        const perde = l.match(/^(.+?) perdeu (\d+) HP/) ?? l.match(/drenou (\d+) HP de (.+?)\./);
        if (perde) {
          const [nome, n] = /drenou/.test(l) ? [perde[2], perde[1]] : [perde[1], perde[2]];
          const ini = ehInimigo(nome, false); mudaHp(ini, -Number(n)); const el = ini ? spI.current : spJ.current; if (el) numero(el, `-${n}`, 'dano');
        }
        const recuo = l.match(/^(.+?) sofreu (\d+) de/);
        if (recuo) { const ini = ehInimigo(recuo[1], false); mudaHp(ini, -Number(recuo[2])); }
        const av = AVISOS.find(([re]) => re.test(l));
        if (av) setAviso({ t: av[1], cls: av[2], k: Math.random() });
        setTexto(l);
        await espera(dano ? 950 : av ? 850 : 700);
      }
      if (!vivo) return;
      // no fim, a tela fica igual ao estado real
      setAiV(c.ai); setJV(c.j);
      setHpI(c.inimigos.map((p) => p.hp));
      setHpJ(Object.fromEntries(j.equipe.map((m) => [m.uid, m.hp])));
      if (!j.combate) {
        const fim = j.ultimo?.fim;
        setPremio({ vitoria: 'Vitória!', captura: 'Capturado!', fuga: 'Você fugiu', derrota: 'Derrota', rendicao: 'Rendição', empate: 'Empate' }[fim ?? 'fuga'] ?? '');
        await espera(1900);
        setAberto(false);
        await espera(550);
        fechar();
        return;
      }
      setTexto(j.combate.aguardandoTroca ? 'Seu Pokémon foi nocauteado. Escolha quem entra.' : `O que ${j.equipe[j.combate.j].nome} vai fazer?`);
      if (j.combate.aguardandoTroca) setPainel('troca');
      setOcupado(false);
    })();
    return () => { vivo = false; };
  }, [fila]);

  function numero(el: HTMLElement, n: string, cls: string) {
    const a = arena.current!.getBoundingClientRect(); const r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = `flutua ${cls}`; f.textContent = n;
    f.style.left = `${r.left - a.left + r.width / 2 - 24}px`; f.style.top = `${r.top - a.top + r.height * 0.2}px`;
    arena.current!.appendChild(f); setTimeout(() => f.remove(), 1100);
  }

  const eu = j.equipe[jV] ?? j.equipe[0];
  const ini = c.inimigos[aiV] ?? c.inimigos[c.ai];
  const hpEu = hpJ[eu.uid] ?? eu.hp; const hpIni = hpI[aiV] ?? ini.hp;
  const veu = velocidade(eu, c.vj); const vini = velocidade(ini, c.vi);
  const origem = c.tipo === 'rota' && c.origem ? treinador(c.origem) : null;
  const arenaT = c.tipo === 'arena' && c.origem ? arenaTreinador(c.origem) : null;
  const rivalNome = c.duelo ? jogador(j, c.duelo.rival).nome : '';
  const titulo = c.tipo === 'ginasio' ? `Líder ${c.origem}` : c.tipo === 'elite' ? `Elite · ${c.origem}` : arenaT ? `Arena ${'I'.repeat(arenaT.etapa)} · ${arenaT.nome}`
    : c.tipo === 'rocket' ? `Equipe Rocket · ${c.origem}` : c.tipo === 'duelo' ? `Duelo final · ${rivalNome}` : origem ? origem.nome : `${ini.nome} selvagem`;
  const retratoIni = c.tipo === 'ginasio' || c.tipo === 'elite' ? retratoLider(c.origem!) : arenaT ? retratoArena(arenaT.nome) : c.tipo === 'rocket' ? retratoRocket(c.origem!)
    : c.tipo === 'duelo' ? retratoJogador(jogador(j, c.duelo!.rival).retrato) : origem ? retratoTreinador(origem.nome) : null;
  const ativo = !!j.combate && !ocupado && !duelo;
  const golpes = golpesAtuais(eu, c.vj);
  const fazer = (a: Acao) => {
    setPainel(null); setItemSel(null);
    // duelo final: guarda a escolha e passa o celular para o rival escolher a dele
    if (c.duelo && !c.aguardandoTroca && (a.t === 'golpe' || a.t === 'trocar' || a.t === 'usarItem')) { setDuelo({ pedido: a, etapa: 'passa' }); return; }
    faz(a);
  };

  return (
    <section className={`combate ${aberto ? 'on' : ''}`} aria-label="Confronto">
      <div className={`arena cena-${c.tipo}`} ref={arena}>
        <div className={`cena ${arte ? 'arte' : ''}`} aria-hidden="true" style={arte ? { backgroundImage: `url(${arte})` } : undefined}>{!arte && <Cenario tipo={c.tipo} />}</div>
        <div className="ordem">{titulo} · {veu === vini ? `VEL ${veu} × ${vini}: empate no D6` : veu > vini ? `Você age primeiro · VEL ${veu} × ${vini}` : `Adversário age primeiro · VEL ${vini} × ${veu}`}</div>
        <button className="ajuda" onClick={() => setPainel('ajuda')} aria-label="Como funciona o combate">?</button>
        <div className="plataforma pi" /><div className="plataforma pj" />
        {retratoIni && <img className="treinadorIni" src={retratoIni} alt="" />}
        <div className="lado ini"><div className="anim" ref={spI}><Sprite id={ini.id} size="clamp(90px,26vh,150px)" style={{ transition: 'transform .5s, opacity .5s', transform: hpIni <= 0 ? 'translateY(40px)' : undefined, opacity: hpIni <= 0 ? 0 : 1 }} /></div><Ficha p={ini} hp={hpIni} v={c.vi} /></div>
        <div className="lado meu"><div className="anim" ref={spJ}><Sprite id={eu.id} size="clamp(110px,32vh,190px)" style={{ transform: 'scaleX(-1)', opacity: hpEu <= 0 ? 0.3 : 1 }} /></div><Ficha p={eu} hp={hpEu} v={c.vj} meu /></div>
        {c.inimigos.length > 1 && <div className="restantes">{c.inimigos.map((p, i) => <span key={i} className={(hpI[i] ?? p.hp) > 0 ? 'vivo' : ''} />)}</div>}
        {dado && <div className="dado">{dado}</div>}
        {aviso && <div key={aviso.k} className={`aviso-ef ${aviso.cls}`}>{aviso.t}</div>}
        {premio && <div className="premio"><div><b>{premio}</b>{j.log.filter((l) => /₽|Prestígio|Insígnia|capturado/.test(l)).slice(-2).join(' · ')}</div></div>}
      </div>
      <div className="comandos">
        <div className="texto">{texto}</div>
        <div className="golpes">
          {golpes.map((g, i) => {
            const motivo = golpeBloqueado(j.combate ? j : { ...j, combate: c }, 'j', g);
            const usos = c.vj.usos[g.nome] ?? 0;
            const t = (g.tipo === 'variável' ? 'normal' : g.tipo) as Tipo;
            const ofensivo = g.efeito.dano > 0 || !!g.efeito.tabela;
            const m = ofensivo ? multiplicador(t, tiposAtuais(ini, c.vi)) : 1;
            const ef = !ofensivo ? null : m === 0 ? ['Sem efeito', 'im'] : g.efeito.fixo ? null : m > 1 ? ['Super efetivo', 'se'] : m < 1 ? ['Pouco efetivo', 'pe'] : null;
            return (
              <button key={i} className="golpe" style={{ background: TIPO_COR[t] }} disabled={!ativo || !!motivo || c.aguardandoTroca} title={motivo ?? g.texto} onClick={() => fazer({ t: 'golpe', i })}>
                <span className="usos">{[0, 1, 2].map((k) => <i key={k} className={k < usos ? 'u' : ''} />)}</span>
                {ef && <span className={`efic ${ef[1]}`}>{ef[0]}</span>}
                <b>{g.nome}</b><small>{TIPO_PT[t]} · {motivo ?? (g.efeito.dano ? `${g.efeito.dano} de dano` : g.efeito.tabela ? 'dano pelo D6' : 'sem dano')}{usos === 2 ? ' · 3º uso: −3' : ''}</small>
              </button>
            );
          })}
        </div>
        <div className="outros">
          <button disabled={!ativo} onClick={() => setPainel('troca')}>Trocar</button>
          <button disabled={!ativo || c.aguardandoTroca} onClick={() => setPainel('item')}>Item</button>
          {c.fugaMin != null
            ? <button disabled={!ativo || c.aguardandoTroca} onClick={() => fazer({ t: 'fugir' })}>Fugir · {c.fugaMin}+</button>
            : podeRender(c) ? <button disabled={!ativo || j.rendicao <= 0} onClick={() => fazer({ t: 'render' })}>Render-se{j.rendicao <= 0 ? ' (usada)' : ''}</button>
            : <button disabled>Sem fuga</button>}
          <button disabled={!ativo || c.tipo !== 'selvagem' || c.aguardandoTroca} onClick={() => setPainel('ball')}>Ball</button>
        </div>
      </div>

      {painel && (
        <div className="janelinha" onClick={(e) => { if (e.target === e.currentTarget && !c.aguardandoTroca) setPainel(null); }}>
          <div>
            {painel === 'troca' && <>
              <h3>{c.aguardandoTroca ? 'Quem entra no lugar?' : 'Trocar de Pokémon'}</h3>
              <p>{c.aguardandoTroca ? 'A troca depois de um nocaute é grátis.' : podeTrocarVoluntario(j) ? 'Trocar gasta a sua vez: o adversário age em seguida.' : `${eu.nome} está preso e não pode trocar agora.`}</p>
              <div className="lista-troca">
                {j.equipe.map((m, i) => (
                  <button key={m.uid} className="acao" disabled={m.hp <= 0 || (i === c.j && !c.aguardandoTroca) || (!c.aguardandoTroca && !podeTrocarVoluntario(j))} onClick={() => fazer({ t: 'trocar', idx: i })}>
                    <Sprite id={m.id} size={36} /><span><b>{m.nome}</b><small>HP {m.hp}/{m.hpMax} · VEL {m.vel}</small></span><span className="custo">{i === c.j ? 'em campo' : m.hp <= 0 ? 'KO' : 'entrar'}</span>
                  </button>
                ))}
              </div>
            </>}
            {painel === 'item' && <>
              <h3>{itemSel ? `Usar ${itemSel} em quem?` : 'Usar item'}</h3>
              <p>Usar um item gasta a sua vez: o adversário age em seguida.</p>
              <div className="lista-troca">
                {!itemSel && CURAS.filter((n) => j.inventario[n]).map((n) => (
                  <button key={n} className="acao" onClick={() => setItemSel(n)}><IconeItem nome={n} size={36} /><span><b>{n} ×{j.inventario[n]}</b><small>{ITEM.get(n)?.efeito}</small></span><span className="custo">escolher</span></button>
                ))}
                {!itemSel && !CURAS.some((n) => j.inventario[n]) && <p className="vazio">Nenhum item de cura na mochila.</p>}
                {itemSel && j.equipe.map((m, i) => (
                  <button key={m.uid} className="acao" onClick={() => fazer({ t: 'usarItem', item: itemSel, alvo: i })}><Sprite id={m.id} size={36} /><span><b>{m.nome}</b><small>HP {m.hp}/{m.hpMax} {m.status ? `· ${m.status.tipo}` : ''}</small></span><span className="custo">usar</span></button>
                ))}
              </div>
            </>}
            {painel === 'ball' && <>
              <h3>Capturar {ini.nome}</h3>
              <p>Role 1D6: precisa tirar o número da tabela. Se falhar, o selvagem age. A Ball é gasta mesmo assim.</p>
              <div className="lista-troca">
                {BALLS.filter((b) => j.inventario[b]).map((b) => {
                  const ch = chanceCaptura(ini, b);
                  return <button key={b} className="acao" disabled={!!ch.motivo} onClick={() => fazer({ t: 'capturar', ball: b })}><IconeItem nome={b} size={36} /><span><b>{b} ×{j.inventario[b]}</b><small>{ch.motivo ?? (b === 'Master Ball' ? 'Captura garantida' : `Precisa de ${ch.min}+ no D6 (${Math.round(((7 - ch.min) / 6) * 100)}%)`)}</small></span><span className="custo">lançar</span></button>;
                })}
                {!BALLS.some((b) => j.inventario[b]) && <p className="vazio">Você não tem Balls. Compre no Poké Mart.</p>}
              </div>
            </>}
            {painel === 'ajuda' && <>
              <h3>Como funciona o combate</h3>
              <ul className="regras ajuda-lista">
                <li><b>Quem age primeiro:</b> o golpe com Prioridade sai antes; senão, a maior VEL. Empate: os dois rolam 1D6.</li>
                <li><b>Dano:</b> o valor do golpe. Tipo vantajoso (super efetivo) soma 1D6; tipo resistido (pouco efetivo) tira 1D6, com mínimo de 1; imunidade causa 0.</li>
                <li><b>Golpe repetido:</b> contra o mesmo adversário, o 3º uso causa −3 de dano e perde o efeito extra; depois, o golpe fica bloqueado até alguém trocar. As bolinhas no botão mostram os usos.</li>
                <li><b>Status (um por vez, até 3 rodadas):</b> Veneno −3 HP e Queimadura −2 HP no fim da própria ação (Queimadura também tira 1 de dano); Paralisia −3 VEL e perde a vez com 1–2 no D6; Sono acorda com 4–6; Congelamento sai com 5–6.</li>
                <li><b>Trocar, usar item, fugir ou lançar Ball</b> gastam a sua vez: o adversário age depois. Depois de um nocaute, a troca é grátis.</li>
                <li><b>Fuga:</b> 4+ no D6 contra selvagens, treinadores de Rota e Recrutas (a 1ª tentativa de cada confronto é garantida). Arena: 5+ na etapa I e 6 nas etapas II e III. Ginásio, Executivos e Giovanni: só a Rendição (uma por partida). Elite e duelo final: nem fuga nem Rendição.</li>
                <li><b>Habilidades:</b> Pokémon Dominados (✦) têm uma habilidade extra, escrita na carta (ex.: "1º super efetivo +2"). Ela age sozinha e aparece na tela quando acontece. "1º" e "1×" valem uma vez por confronto.</li>
                <li><b>Adversários:</b> selvagens, Rotas e Recrutas usam só o golpe ☆. Arena, Ginásio, Executivos, Giovanni, Mewtwo e Elite escolhem entre os 4 golpes e usam itens.</li>
                <li><b>Captura:</b> só de selvagens, com a Ball certa para o estágio (lendários e Mewtwo: Ultra Ball ou melhor). Quanto menos HP, mais fácil. Sono ou Paralisia ajudam +1. Os Pokémon da Rocket, da Arena e dos Líderes não podem ser capturados.</li>
                <li><b>Fim:</b> se todos os seus Pokémon caírem, a jornada termina. Se ninguém consegue causar dano, o confronto acaba empatado.</li>
              </ul>
            </>}
            {!c.aguardandoTroca && <button className="btn" style={{ marginTop: 8, width: '100%' }} onClick={() => { setPainel(null); setItemSel(null); }}>Voltar</button>}
          </div>
        </div>
      )}
      {duelo && (
        <div className="passe">
          {duelo.etapa === 'passa' && <div>
            <img src={retratoJogador(jogador(j, c.duelo!.rival).retrato)} alt="" />
            <h2>Passe o celular para {rivalNome}</h2>
            <p>{j.nome} já escolheu. Agora {rivalNome} escolhe sem ver a jogada do outro.</p>
            <button className="btn a" onClick={() => setDuelo({ ...duelo, etapa: 'escolhe' })}>Sou {rivalNome}: escolher</button>
          </div>}
          {duelo.etapa === 'escolhe' && <div>
            <h2>{rivalNome}: o que {ini.nome} vai fazer?</h2>
            <div className="lista-troca">
              {golpesAtuais(ini, c.vi).map((g, i) => {
                const motivo = golpeBloqueado(j, 'i', g);
                return <button key={i} className="acao" disabled={!!motivo} onClick={() => { setDuelo({ ...duelo, etapa: 'volta' }); faz({ ...duelo.pedido, rival: i } as Acao); }}>
                  <span className="tp" style={{ background: TIPO_COR[(g.tipo === 'variável' ? 'normal' : g.tipo) as Tipo] }}>{TIPO_PT[(g.tipo === 'variável' ? 'normal' : g.tipo) as Tipo]}</span>
                  <span><b>{g.nome}</b><small>{motivo ?? g.texto}</small></span><span className="custo">golpe</span></button>;
              })}
              {[...new Set(c.itensInimigo.filter((n) => n === 'Potion' || n === 'Super Potion'))].map((n) => (
                <button key={n} className="acao" onClick={() => { setDuelo({ ...duelo, etapa: 'volta' }); faz({ ...duelo.pedido, rival: n } as Acao); }}>
                  <IconeItem nome={n} size={30} /><span><b>{n}</b><small>Cura {ini.nome} · HP {ini.hp}/{ini.hpMax}</small></span><span className="custo">item</span></button>
              ))}
            </div>
          </div>}
          {duelo.etapa === 'volta' && <div>
            <img src={retratoJogador(j.retrato)} alt="" />
            <h2>Devolva o celular para {j.nome}</h2>
            <button className="btn a" onClick={() => setDuelo(null)}>Ver o resultado</button>
          </div>}
        </div>
      )}
    </section>
  );
}
