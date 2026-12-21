import { ReactNode, useLayoutEffect, useRef } from 'react';
import { carta, DADOS, TIPO_PT, type Tipo } from '../data';
import type { Jogo } from '../motor/estado';
import { liderDaArea, progresso } from '../motor/jogo';
import { AREA_ROMANO, arenaTreinador, HpBar, IconeItem, retratoArena, retratoLider, retratoTreinador, Sprite, StatusChip, TipoChip, treinador } from './comum';
import type { CartaRef } from './Mapa';

const ITEM = new Map(DADOS.itens.map((i) => [i.nome, i]));
const ESTAGIO = ['', 'Básico: captura com qualquer Ball', '2º estágio: Great Ball ou melhor', '3º estágio: Ultra Ball ou melhor'];

interface Props { j: Jogo; c: CartaRef; origem: HTMLElement | null; fechar: () => void; acao?: { rotulo: string; fn: () => void } | null }

export function Carta({ j, c, origem, fechar, acao }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (!origem) return;
    const o = origem.getBoundingClientRect(); const f = el.getBoundingClientRect();
    el.style.transition = 'none';
    el.style.transform = `translate(${o.left + o.width / 2 - (f.left + f.width / 2)}px, ${o.top + o.height / 2 - (f.top + f.height / 2)}px) scale(${Math.max(0.15, o.width / f.width)})`;
    el.getBoundingClientRect();
    el.style.transition = '';
    el.style.transform = 'none';
  }, []);

  let foto: ReactNode = null;
  let dados: ReactNode = null;
  const golpes = (lista: { nome: string; tipo: string; efeito: string; assinatura?: boolean }[], marcar = true) =>
    lista.map((g, i) => <div key={i} className="golpe2"><b>{marcar && g.assinatura ? '☆ ' : ''}{g.nome}</b> <TipoChip t={g.tipo} /><br />{g.efeito}</div>);

  if (c.t === 'tre') {
    const t = treinador(c.id);
    foto = <img src={retratoTreinador(t.nome)} alt="" />;
    dados = <>
      <div><h3>{t.nome}</h3><div className="classe">{t.classe} da Rota {c.rota} · golpe automático ☆</div></div>
      {t.pokemon.map((p, i) => (
        <div key={i} className={`pkl ${i < j.area ? '' : 'off'}`}><Sprite id={p.id} size={44} /><div>
          <b>{p.nome}</b> <span className="tags" style={{ display: 'inline-flex' }}>{p.tipos.map((x) => <TipoChip key={x} t={x} />)}</span>
          <small>HP {p.hp} · VEL {p.vel} · ☆ {p.golpe.nome} ({TIPO_PT[p.golpe.tipo as Tipo]}): {p.golpe.efeito}</small>
          <small>{i === 0 ? 'Entra nas Áreas I, II e III' : `Entra a partir da Área ${AREA_ROMANO[i]}`}</small>
        </div></div>
      ))}
      <div className="mini2"><table><tbody><tr><th>Área</th><th>Pokémon</th><th>Prêmio</th></tr>{t.recompensa.map((r, i) => <tr key={i} className={i === j.area - 1 ? 'agora' : ''}><td>{AREA_ROMANO[i]}</td><td>{i + 1}</td><td>₽{r.dinheiro} e +{r.prestigio}★</td></tr>)}</tbody></table></div>
    </>;
  } else if (c.t === 'sel' || c.t === 'ginpk') {
    const lider = DADOS.lideres.find((l) => l.nome === liderDaArea(j))!;
    const s = c.t === 'sel' ? j.capturas[c.area - 1].reveladas[c.idx] : null;
    const pk = c.t === 'sel' ? carta(s!.id) : lider.equipe[c.i];
    const hpMax = pk.hp;
    foto = <Sprite id={pk.id} size={150} />;
    dados = <>
      <div><h3>{pk.nome}</h3><div className="tags">{pk.tipos.map((x) => <TipoChip key={x} t={x} />)}</div></div>
      <HpBar hp={s?.hp ?? hpMax} max={hpMax} style={{ background: '#0002', height: 9 }} />
      <div className="mini2"><b>HP {s?.hp ?? hpMax}/{hpMax}</b> · VEL {pk.vel} {s && <StatusChip p={s} />} · {c.t === 'sel' ? ESTAGIO[carta(pk.id).estagio] : `Pokémon do Líder ${lider.nome}: não pode ser capturado`}</div>
      {golpes(c.t === 'sel' ? carta(pk.id).golpes : lider.equipe[c.i].golpes)}
      <div className="mini2">{c.t === 'sel'
        ? <>Selvagem: ataca sempre com <b>☆ {(carta(pk.id).golpes.find((g) => g.assinatura) ?? carta(pk.id).golpes[0]).nome}</b>. Se capturar, você usa os 4 golpes.</>
        : <>{lider.nome} escolhe o melhor golpe a cada vez. {c.i < j.area ? 'Luta nesta Área.' : `Entra a partir da Área ${AREA_ROMANO[c.i]}.`}</>}</div>
      {c.t === 'sel' && <div className="mini2">Evolução: {carta(pk.id).progressao.condicao}</div>}
    </>;
  } else if (c.t === 'lider') {
    const lider = DADOS.lideres.find((l) => l.nome === liderDaArea(j))!;
    foto = <img src={retratoLider(lider.nome)} alt="" />;
    dados = <>
      <div><h3>{lider.nome}</h3><div className="classe">Líder do Ginásio · {lider.identidade.map((t) => TIPO_PT[t]).join('/')} · Insígnia {lider.insignia}</div></div>
      {lider.equipe.map((p, i) => <div key={i} className={`pkl ${i < j.area ? '' : 'off'}`}><Sprite id={p.id} size={44} /><div><b>{p.nome}</b><small>HP {p.hp} · VEL {p.vel} · {i < j.area ? 'luta nesta Área' : `entra a partir da Área ${AREA_ROMANO[i]}`}</small></div></div>)}
      <div className="mini2">Itens nesta Área: {lider.itens[j.area - 1].join(', ') || 'nenhum'} · sem fuga, só a Rendição.</div>
    </>;
  } else if (c.t === 'arena') {
    const t = arenaTreinador(c.id);
    const n = t.etapa === 1 ? 2 : 3;
    foto = <img src={retratoArena(t.nome)} alt="" />;
    dados = <>
      <div><h3>{t.nome}</h3><div className="classe">Arena {'I'.repeat(t.etapa)} · tático (4 golpes) · usa {t.itens.join(', ')}</div></div>
      {t.equipe.slice(0, n).map((p, i) => (
        <div key={i} className="pkl"><Sprite id={p.id} size={44} /><div>
          <b>{p.nome}</b> <span className="tags" style={{ display: 'inline-flex' }}>{p.tipos.map((x) => <TipoChip key={x} t={x} />)}</span>
          <small>HP {p.hp} · VEL {p.vel} · {p.golpes.map((g) => g.nome).join(', ')}</small>
        </div></div>
      ))}
      <div className="mini2">Entrada ₽{t.entrada} · Prestígio mínimo {t.prestigioMin}, consome {t.prestigioGasto}★ · vitória ₽{t.premio} + 1 carta de recompensa.</div>
    </>;
  } else if (c.t === 'item') {
    const it = ITEM.get(c.nome)!;
    foto = <IconeItem nome={c.nome} size={110} />;
    dados = <>
      <div><h3>{it.nome}</h3><div className="classe">Poké Mart · ₽{it.preco}</div></div>
      <div className="golpe2">{it.efeito}</div>
      <div className="mini2">{it.quando}</div>
    </>;
  } else {
    const m = j.equipe[c.idx];
    const cond = progresso(j, c.idx);
    foto = <Sprite id={m.id} size={150} />;
    dados = <>
      <div><h3>{m.nome}{m.dominado ? ' (Dominado)' : ''}</h3><div className="tags">{m.tipos.map((x) => <TipoChip key={x} t={x} />)}</div></div>
      <HpBar hp={m.hp} max={m.hpMax} style={{ background: '#0002', height: 9 }} />
      <div className="mini2"><b>HP {m.hp}/{m.hpMax}</b> · VEL {m.vel} <StatusChip p={m} /></div>
      {golpes(m.golpes.map((g) => ({ nome: g.nome, tipo: g.tipo, efeito: g.texto })), false)}
      <div className="mini2">{m.dominado ? `Dominado: a linha evolutiva terminou.${m.passiva ? ` Habilidade: ${m.passiva}` : ''}` : <>Condição: {carta(m.id).progressao.condicao}{cond && <> · {cond.metas.map((x) => `${x.rotulo} ${x.atual}/${x.alvo}`).join(' · ')}{cond.pedra ? ' · exige Evolution Stone' : ''}</>}</>}</div>
    </>;
  }

  return (
    <div className="destaque on" role="dialog" aria-modal="true" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <div className="cartao" ref={ref}>
        <div className="foto">{foto}</div>
        <div className="dados">
          {dados}
          <div className="botoes"><button className="s" onClick={fechar}>Fechar</button>{acao && <button className="p" onClick={acao.fn}>{acao.rotulo}</button>}</div>
        </div>
      </div>
    </div>
  );
}
