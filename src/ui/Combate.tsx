import { useEffect, useRef, useState } from 'react';
import { DADOS, TIPO_COR, TIPO_PT, type Tipo } from '../data';
import { golpeBloqueado, golpesAtuais, podeTrocarVoluntario, tiposAtuais, velocidade } from '../motor/combate';
import type { Combate as C, Jogo, Lutador, Volatil } from '../motor/estado';
import { chanceCaptura, type Acao } from '../motor/jogo';
import { HpBar, IconeItem, retratoLider, retratoTreinador, Sprite, StatusChip, TipoChip, treinador } from './comum';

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

function Ficha({ p, v, meu }: { p: Lutador; v: Volatil; meu?: boolean }) {
  return (
    <div className="ficha">
      <div className="linha"><b>{p.nome}</b><span><StatusChip p={p} /> <small>{meu ? 'seu' : 'adversário'}</small></span></div>
      <div className="tipos">{tiposAtuais(p, v).map((t) => <TipoChip key={t} t={t} />)}</div>
      <HpBar hp={p.hp} max={p.hpMax} />
      {meu && <div className="num">{p.hp}/{p.hpMax}</div>}
    </div>
  );
}

export function Combate({ j, fila, faz, fechar }: Props) {
  const c = (j.combate ?? j.ultimo) as C;
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [painel, setPainel] = useState<null | 'troca' | 'item' | 'ball'>(null);
  const [itemSel, setItemSel] = useState<string | null>(null);
  const [aberto, setAberto] = useState(false);
  const [dado, setDado] = useState<number | null>(null);
  const [premio, setPremio] = useState<string | null>(null);
  const spI = useRef<HTMLDivElement>(null);
  const spJ = useRef<HTMLDivElement>(null);
  const arena = useRef<HTMLDivElement>(null);

  useEffect(() => { requestAnimationFrame(() => setAberto(true)); }, []);

  // toca as mensagens da última ação, uma a uma, com animações
  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!fila.length) { setTexto(c.aguardandoTroca ? 'Escolha quem entra.' : `O que ${eu.nome} vai fazer?`); return; }
      setOcupado(true);
      for (const l of fila) {
        if (!vivo) return;
        const rol = l.match(/^Rolou (\d)/) ?? l.match(/rolou (\d) no D6/);
        if (rol) { setDado(Number(rol[1])); await espera(650); setDado(null); }
        const dano = l.match(/causou (\d+) de dano em (.+?)\.$/);
        if (dano) {
          const noInimigo = dano[2].endsWith('adversário');
          const [alvo, atacante] = noInimigo ? [spI.current, spJ.current] : [spJ.current, spI.current];
          if (atacante) { atacante.classList.remove('ataca'); void atacante.offsetWidth; atacante.classList.add('ataca'); }
          await espera(180);
          if (alvo) { alvo.classList.remove('golpeado'); void alvo.offsetWidth; alvo.classList.add('golpeado'); numero(alvo, dano[1]); }
        }
        setTexto(l);
        await espera(dano ? 900 : 750);
      }
      if (!vivo) return;
      if (!j.combate) {
        const fim = j.ultimo?.fim;
        setPremio({ vitoria: 'Vitória!', captura: 'Capturado!', fuga: 'Você fugiu', derrota: 'Derrota', rendicao: 'Rendição', empate: 'Empate' }[fim ?? 'fuga'] ?? '');
        await espera(1800);
        setAberto(false);
        await espera(550);
        fechar();
        return;
      }
      setTexto(j.combate.aguardandoTroca ? 'Seu Pokémon foi nocauteado. Escolha quem entra.' : `O que ${eu.nome} vai fazer?`);
      if (j.combate.aguardandoTroca) setPainel('troca');
      setOcupado(false);
    })();
    return () => { vivo = false; };
  }, [fila]);

  function numero(el: HTMLElement, n: string) {
    const a = arena.current!.getBoundingClientRect(); const r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'flutua'; f.textContent = `-${n}`;
    f.style.left = `${r.left - a.left + r.width / 2 - 20}px`; f.style.top = `${r.top - a.top + 10}px`;
    arena.current!.appendChild(f); setTimeout(() => f.remove(), 1000);
  }

  const eu = j.equipe[c.j] ?? j.equipe[0];
  const ini = c.inimigos[c.ai];
  const veu = velocidade(eu, c.vj); const vini = velocidade(ini, c.vi);
  const origem = c.tipo === 'rota' && c.origem ? treinador(c.origem) : null;
  const titulo = c.tipo === 'ginasio' ? `Líder ${c.origem}` : origem ? origem.nome : `${ini.nome} selvagem`;
  const ativo = !!j.combate && !ocupado;
  const golpes = golpesAtuais(eu, c.vj);
  const fazer = (a: Acao) => { setPainel(null); setItemSel(null); faz(a); };

  return (
    <section className={`combate ${aberto ? 'on' : ''}`} aria-label="Confronto">
      <div className="arena" ref={arena}>
        <div className="ordem">{titulo} · {veu === vini ? `VEL ${veu} × ${vini}: empate decidido no D6` : veu > vini ? `Você age primeiro · VEL ${veu} × ${vini}` : `Adversário age primeiro · VEL ${vini} × ${veu}`}</div>
        <div className="base" style={{ right: '4%', top: '24%', width: '34%', height: '16%' }} />
        <div className="base" style={{ left: '1%', bottom: '2%', width: '42%', height: '18%' }} />
        {(origem || c.tipo === 'ginasio') && <img src={c.tipo === 'ginasio' ? retratoLider(c.origem!) : retratoTreinador(origem!.nome)} alt="" style={{ position: 'absolute', right: '1%', top: '2%', width: 'clamp(40px,12vh,80px)', imageRendering: 'pixelated', opacity: 0.9 }} />}
        <div className="lado ini"><div className="anim" ref={spI}><Sprite id={ini.id} size="clamp(90px,26vh,150px)" style={{ transition: 'transform .5s, opacity .5s', transform: ini.hp <= 0 ? 'translateY(40px)' : undefined, opacity: ini.hp <= 0 ? 0 : 1 }} /></div><Ficha p={ini} v={c.vi} /></div>
        <div className="lado meu"><div className="anim" ref={spJ}><Sprite id={eu.id} size="clamp(110px,32vh,190px)" style={{ transform: 'scaleX(-1)', opacity: eu.hp <= 0 ? 0.3 : 1 }} /></div><Ficha p={eu} v={c.vj} meu /></div>
        {c.inimigos.length > 1 && <div style={{ position: 'absolute', right: '6%', top: '40%', display: 'flex', gap: 4 }}>{c.inimigos.map((p, i) => <span key={i} style={{ width: 12, height: 12, borderRadius: '50%', background: p.hp > 0 ? '#e3350d' : '#0003', border: '2px solid #fff' }} />)}</div>}
        {dado && <div className="dado">{dado}</div>}
        {premio && <div className="premio"><div><b>{premio}</b>{j.log.filter((l) => /₽|Prestígio|Insígnia|capturado/.test(l)).slice(-2).join(' · ')}</div></div>}
      </div>
      <div className="comandos">
        <div className="texto">{texto}</div>
        <div className="golpes">
          {golpes.map((g, i) => {
            const motivo = golpeBloqueado(j.combate ? j : { ...j, combate: c }, 'j', g);
            const usos = c.vj.usos[g.nome] ?? 0;
            const t = (g.tipo === 'variável' ? 'normal' : g.tipo) as Tipo;
            return (
              <button key={i} className="golpe" style={{ background: TIPO_COR[t] }} disabled={!ativo || !!motivo || c.aguardandoTroca} title={motivo ?? g.texto} onClick={() => fazer({ t: 'golpe', i })}>
                <span className="usos">{[0, 1, 2].map((k) => <i key={k} className={k < usos ? 'u' : ''} />)}</span>
                <b>{g.nome}</b><small>{TIPO_PT[t]} · {motivo ?? (g.efeito.dano ? `${g.efeito.dano} de dano` : g.efeito.tabela ? 'dano pelo D6' : 'sem dano')}{usos === 2 ? ' · 3º uso: -3' : ''}</small>
              </button>
            );
          })}
        </div>
        <div className="outros">
          <button disabled={!ativo} onClick={() => setPainel('troca')}>Trocar</button>
          <button disabled={!ativo || c.aguardandoTroca} onClick={() => setPainel('item')}>Item</button>
          {c.tipo === 'ginasio'
            ? <button disabled={!ativo || j.rendicao <= 0} onClick={() => fazer({ t: 'render' })}>Render-se</button>
            : <button disabled={!ativo || c.aguardandoTroca} onClick={() => fazer({ t: 'fugir' })}>Fugir · 4+</button>}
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
            {!c.aguardandoTroca && <button className="btn" style={{ marginTop: 8, width: '100%' }} onClick={() => { setPainel(null); setItemSel(null); }}>Voltar</button>}
          </div>
        </div>
      )}
    </section>
  );
}
