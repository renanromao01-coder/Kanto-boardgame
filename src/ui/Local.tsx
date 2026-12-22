import { ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { carta, DADOS, REGRAS, TIPO_PT, type Tipo } from '../data';
import type { Jogo, LocalG } from '../motor/estado';
import { contaNoLimite, giovanniAqui, prestigioMinGinasio, itensDeCombate, LOCAIS_G, liderDaArea, limiteItens, NOME_LOCAL, proximoArena, type Acao } from '../motor/jogo';
import { metasContrato, podeAtivar } from '../motor/eventos';
import { AREA_ROMANO, arenaTreinador, IconeItem, Retrato, retratoArena, retratoLider, retratoRocket, retratoTreinador, Sprite, treinador } from './comum';
import { Mapa, noCaminho, type CartaRef } from './Mapa';
import { ZONAS, W, H, type ZonaId } from './tabuleiro';

const ITEM = new Map(DADOS.itens.map((i) => [i.nome, i]));
const ZONA_LOCAL: Partial<Record<ZonaId, LocalG>> = { rota1: 'rota1', rota2: 'rota2', cap1: 'captura1', cap2: 'captura2', mart: 'mart', centro: 'centro', arena: 'arena' };
const EQUIP_TIPO: Record<string, Tipo> = {
  'Fishing Rod': 'water', 'Thermal Detector': 'fire', 'Botanical Kit': 'grass', 'Voltage Detector': 'electric', 'Geological Kit': 'rock',
  'Excavation Kit': 'ground', 'Psychic Sensor': 'psychic', 'Silph Scope': 'ghost', 'Bug Net': 'bug', 'Sample Kit': 'poison',
  Binoculars: 'flying', 'Training Belt': 'fighting', 'Thermal Sensor': 'ice', 'Poké Radar': 'normal', 'Dragon Radar': 'dragon',
};

interface Props {
  j: Jogo;
  zona: ZonaId;
  origem: DOMRect | null;
  faz: (a: Acao) => void;
  verCarta: (c: CartaRef, el: HTMLElement) => void;
  fechar: () => void;
}

/** Transformação que põe a janela, sem distorcer, em cima do local no mapa */
const encolhe = (jr: DOMRect, zr: DOMRect) => {
  const e = Math.min(zr.width / jr.width, zr.height / jr.height);
  return `translate(${zr.left + zr.width / 2 - (jr.left + jr.width / 2)}px, ${zr.top + zr.height / 2 - (jr.top + jr.height / 2)}px) scale(${e})`;
};

function Acao_({ ic, titulo, sub, custo, onClick, bloq, ver }: { ic: ReactNode; titulo: string; sub: ReactNode; custo: string; onClick?: () => void; bloq?: boolean; ver?: (el: HTMLElement) => void }) {
  return (
    <button className="acao" aria-disabled={bloq || undefined} onClick={(e) => (bloq ? ver?.(e.currentTarget) : onClick ? onClick() : ver?.(e.currentTarget))}>
      <span>{ic}</span><span><b>{titulo}</b><small>{sub}</small></span><span className="custo">{custo}</span>
    </button>
  );
}
const Bloco = ({ t, children }: { t: string; children: ReactNode }) => <div className="bloco"><h4>{t}</h4>{children}</div>;
function Tabela({ cab, linhas, agora }: { cab: string[]; linhas: ReactNode[][]; agora?: number }) {
  return (
    <div className="tabela"><table><thead><tr>{cab.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{linhas.map((l, i) => <tr key={i} className={i === agora ? 'agora' : ''}>{l.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></div>
  );
}
const Regras = ({ itens }: { itens: ReactNode[] }) => <ul className="regras">{itens.map((x, i) => <li key={i}>{x}</li>)}</ul>;

export function Local({ j, zona, origem, faz, verCarta, fechar }: Props) {
  const janela = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null);
  const [saindo, setSaindo] = useState(false);
  const [compra, setCompra] = useState<number[]>([]);
  const z = ZONAS[zona];
  const g = Math.min(j.area, 3) - 1;
  const [pagando, setPagando] = useState(false);
  const naElite = j.fase === 'elite';

  useLayoutEffect(() => {
    const el = janela.current!;
    const jr = el.getBoundingClientRect();
    setTam({ w: jr.width, h: jr.height });
    if (origem) {
      el.style.transition = 'none';
      el.style.transform = encolhe(jr, origem);
      el.getBoundingClientRect();
      el.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)';
      el.style.transform = 'none';
    }
  }, []);

  const sair = () => {
    const el = janela.current!;
    if (origem) el.style.transform = encolhe(el.getBoundingClientRect(), origem);
    setSaindo(true);
    setTimeout(fechar, 380);
  };
  const usar = (a: Acao, saiAntes = true) => { if (saiAntes) { setSaindo(true); setTimeout(() => { fechar(); faz(a); }, 200); } else faz(a); };

  const esc = tam ? Math.min(tam.w / z.r[2], tam.h / z.r[3]) : 0;
  const proxReforco = j.rodada + ((3 - ((j.rodada - 1) % 3)) % 3 || 3);

  let titulo = z.nome;
  let sub = '';
  let corpo: ReactNode = null;
  let icone: ReactNode = null;

  if (zona === 'rota1' || zona === 'rota2') {
    const k = zona === 'rota1' ? 0 : 1;
    const n = noCaminho(j, k);
    sub = n ? `${n} treinador${n > 1 ? 'es' : ''} na Rota` : 'Rota livre';
    icone = <Retrato src="./treinadores/youngster.png" size={26} />;
    corpo = <>
      <Bloco t="O que fazer aqui">
        {j.rotas[k].vagas.map((id, i) => {
          if (!id) return <Acao_ key={i} ic={<span />} titulo="Vaga vazia" sub={`Um treinador novo chega na rodada ${proxReforco}`} custo="—" bloq />;
          const t = treinador(id); const p = t.pokemon[0]; const r = t.recompensa[g];
          return <Acao_ key={i} ic={<Retrato src={retratoTreinador(t.nome)} />} titulo={`Enfrentar ${t.nome}`}
            sub={`Usa ${t.pokemon.slice(0, j.area).map((x) => x.nome).join(', ')} · vale ₽${r.dinheiro} e +${r.prestigio}★`} custo="1 ação"
            onClick={() => usar({ t: 'rota', rota: k + 1, vaga: i })} />;
        })}
        <small style={{ color: 'var(--mut)' }}>Toque na carta do treinador para ver os Pokémon dele. Fugir no confronto: 4+ no D6.</small>
      </Bloco>
      <Bloco t="Valores por Área"><Tabela cab={['Área', 'Treinador usa', 'Prêmio']} agora={g} linhas={[['I', '1 Pokémon', '₽150–300 e +1–2★'], ['II', '2 Pokémon', '₽250–450 e +2–3★'], ['III', '3 Pokémon', '₽400–600 e +3–4★']]} /></Bloco>
      <Bloco t="Regras"><Regras itens={['Vencer os 3 treinadores libera a área de captura desta Rota.', 'Vagas vazias recebem treinador novo a cada 3 rodadas.', 'O Prestígio é da Área: zera ao avançar.']} /></Bloco>
    </>;
  } else if (zona === 'cap1' || zona === 'cap2') {
    const k = zona === 'cap1' ? 0 : 1;
    const a = j.capturas[k];
    const n = noCaminho(j, k);
    const livre = !n || j.idaLivre[k];
    const motivo = n ? (j.idaLivre[k] ? `1ª ida livre: passa pelos ${n} treinadores sem lutar` : `${n} treinador${n > 1 ? 'es' : ''} no caminho (Rota ${k + 1})`) : 'Caminho livre';
    sub = `${a.reveladas.length} selvage${a.reveladas.length === 1 ? 'm' : 'ns'} à vista · ${motivo}`;
    icone = <IconeItem nome="Poké Ball" size={26} />;
    const equips = Object.keys(j.inventario).filter((x) => ITEM.get(x)?.categoria === 'Equipamento de Exploração');
    corpo = <>
      <Bloco t="O que fazer aqui">
        <Acao_ ic={<IconeItem nome="Poké Ball" size={36} />} titulo="Explorar" sub={a.baralho.length ? 'Revela 1 selvagem e você enfrenta' : 'Não há mais Pokémon nesta área'} custo="1 ação" bloq={!livre || !a.baralho.length} onClick={() => usar({ t: 'explorar', area: k + 1 })} />
        {a.reveladas.map((s, i) => {
          const c = carta(s.id); const ass = c.golpes.find((x) => x.assinatura) ?? c.golpes[0];
          return <Acao_ key={i} ic={<Sprite id={s.id} size={36} />} titulo={`Enfrentar ${c.nome}`} sub={`HP ${s.hp}/${c.hp} · VEL ${c.vel} · ataca com ${ass.nome}`} custo="1 ação" bloq={!livre}
            onClick={() => usar({ t: 'selvagem', area: k + 1, idx: i })} ver={(el) => verCarta({ t: 'sel', area: k + 1, idx: i }, el)} />;
        })}
        {equips.map((e) => <Acao_ key={e} ic={<IconeItem nome={e} size={36} />} titulo={`Usar ${e}`} sub={`Procura um Pokémon ${TIPO_PT[EQUIP_TIPO[e]]} no baralho · ${j.inventario[e]} uso(s)`} custo="1 ação" bloq={!livre} onClick={() => usar({ t: 'equipamento', item: e, area: k + 1 }, false)} />)}
        {!livre && <small style={{ color: 'var(--mut)' }}>Bloqueado: ainda há <b style={{ color: 'var(--amar)' }}>{motivo}</b>. A 1ª ida livre já foi usada.</small>}
      </Bloco>
      <Bloco t="Chance de captura (rolagem mínima no D6)"><Tabela cab={['HP do selvagem', 'Poké', 'Great', 'Ultra']} linhas={[['51–100%', '6', '5+', '4+'], ['21–50%', '5+', '4+', '3+'], ['11–20%', '4+', '3+', '2+'], ['1–10%', '3+', '2+', '2+']]} /></Bloco>
      <Bloco t="Regras"><Regras itens={['Básico: qualquer Ball · 2º estágio: Great ou melhor · 3º estágio: Ultra ou melhor.', 'Sono ou Paralisia: +1 (básicos e 2º estágio). Master Ball captura sempre.', 'Com 0 HP não dá para capturar. Fila de 4: no 5º, o mais antigo foge.']} /></Bloco>
    </>;
  } else if (zona === 'gin') {
    const lider = DADOS.lideres.find((l) => l.nome === liderDaArea(j))!;
    const min = prestigioMinGinasio(j, g); const taxa = REGRAS.areas.ginasioTaxa[g];
    const falta = j.prestigio < min ? `Faltam ${min - j.prestigio}★ de Prestígio` : j.dinheiro < taxa ? `Falta dinheiro para a taxa (₽${taxa})` : '';
    sub = `Líder: ${lider.nome}`;
    icone = <Retrato src={retratoLider(lider.nome)} size={26} />;
    corpo = <>
      <Bloco t="O que fazer aqui">
        <Acao_ ic={<Retrato src={retratoLider(lider.nome)} />} titulo={`Desafiar ${lider.nome}`} sub={falta || `Usa ${lider.equipe.slice(0, j.area).map((p) => p.nome).join(', ')}`} custo={`1 ação + ₽${taxa}`} bloq={!!falta} onClick={() => usar({ t: 'ginasio' })} ver={(el) => verCarta({ t: 'lider' }, el)} />
      </Bloco>
      <Bloco t="Valores por Área"><Tabela cab={['Área', '★ mínimo', 'Taxa', 'Líder usa', 'Pioneiro']} agora={g} linhas={[['I', '₽300', '1 Pokémon', '₽300'], ['II', '₽500', '2 Pokémon', '₽500'], ['III', '₽700', '3 Pokémon', '₽700 + Super Potion']].map((l, i) => [l[0], String(prestigioMinGinasio(j, i)), ...l.slice(1)])} /></Bloco>
      <Bloco t="Regras"><Regras itens={['Não tem fuga: só a Rendição, que é única na partida.', 'A taxa é paga ao entrar, mesmo se perder.', 'Vitória Perfeita (sem nocaute) e Equipe Preparada (3+ de pé) dão prêmios extras.']} /></Bloco>
    </>;
  } else if (zona === 'centro') {
    const desc = j.globais.calmaria ? 100 : 0;
    const p1 = Math.max(0, REGRAS.areas.curaPokemon[g] - desc); const pe = Math.max(0, REGRAS.areas.curaEquipe[g] - desc);
    sub = j.globais.calmaria ? 'Calmaria: curas −₽100 até o próximo Evento' : 'Cura HP, status e nocauteados';
    icone = <IconeItem nome="Revive" size={26} />;
    corpo = <>
      <Bloco t="O que fazer aqui">
        <Acao_ ic={<IconeItem nome="Revive" size={36} />} titulo="Curar a equipe" sub="Todos os Pokémon, inclusive nocauteados" custo={`1 ação · ₽${pe}`} bloq={j.dinheiro < pe} onClick={() => usar({ t: 'centro', alvo: 'equipe' }, false)} />
        {j.dinheiro < p1 && REGRAS.ajustes.curaEmergencia && j.equipe.map((m, i) => (m.hp < Math.ceil(m.hpMax / 2) || m.status) && <Acao_ key={`e${m.uid}`} ic={<Sprite id={m.id} size={36} />} titulo={`Cura de emergência: ${m.nome}`} sub={`Sem dinheiro: cura até ${Math.ceil(m.hpMax / 2)} HP (metade), de graça`} custo="1 ação · grátis" onClick={() => usar({ t: 'centro', alvo: i }, false)} />)}
        {j.equipe.map((m, i) => (m.hp < m.hpMax || m.status) && j.dinheiro >= p1 && <Acao_ key={m.uid} ic={<Sprite id={m.id} size={36} />} titulo={`Curar ${m.nome}`} sub={`HP ${m.hp}/${m.hpMax}${m.status ? ' · com status' : ''}`} custo={`1 ação · ₽${p1}`} bloq={j.dinheiro < p1} onClick={() => usar({ t: 'centro', alvo: i }, false)} />)}
      </Bloco>
      <Bloco t="Valores por Área"><Tabela cab={['Área', '1 Pokémon', 'Equipe']} agora={g} linhas={[['I', '₽100', '₽300'], ['II', '₽150', '₽450'], ['III', '₽200', '₽600']]} /></Bloco>
    </>;
  } else if (zona === 'mart') {
    const total = compra.reduce((s, v) => s + (ITEM.get(j.mart.vagas[v] ?? '')?.preco ?? 0), 0);
    const promo = !!j.globais.promocao && !j.globais.promocao.includes(j.vez);
    sub = promo ? 'Promoção no Mart: sua 1ª compra custa −₽200' : 'Uma visita gasta 1 ação e permite comprar várias';
    icone = <IconeItem nome="Potion" size={26} />;
    corpo = <>
      <Bloco t="À venda agora">
        {j.mart.vagas.map((n, i) => {
          if (!n) return <Acao_ key={i} ic={<span />} titulo="Vaga vazia" sub="Reposta no início da próxima rodada" custo="—" bloq />;
          const it = ITEM.get(n)!; const on = compra.includes(i);
          return <button key={i} className={`acao ${on ? 'selecionado' : ''}`} onClick={() => setCompra(on ? compra.filter((x) => x !== i) : [...compra, i])}>
            <span><IconeItem nome={n} size={36} /></span><span><b>{n}</b><small>{it.efeito}{contaNoLimite(n) ? ' · item de combate' : ''}</small></span><span className="custo">{on ? '✓ ' : ''}₽{it.preco}</span>
          </button>;
        })}
        <button className="btn p" style={{ width: '100%' }} disabled={!compra.length} onClick={() => { usar({ t: 'mart', vagas: compra }, false); setCompra([]); }}>
          {compra.length ? `Comprar ${compra.length} por ₽${promo ? Math.max(0, total - 200) : total} · 1 ação` : 'Toque nos itens para escolher'}
        </button>
      </Bloco>
      <Bloco t="Limite de itens de combate"><Tabela cab={['Área', 'Limite']} agora={g} linhas={[['I', '2'], ['II', '3'], ['III', '4']]} />
        <Regras itens={[`Você tem ${itensDeCombate(j)} de ${limiteItens(j)}. Balls, Evolution Stone e equipamentos não contam.`]} /></Bloco>
      <Bloco t="Tabela de preços"><Tabela cab={['Item', 'Preço', 'Item', 'Preço']} linhas={[['Potion', '₽150', 'Super Potion', '₽300'], ['Antidote', '₽100', 'Awakening', '₽150'], ['Paralyze Heal', '₽150', 'Burn Heal', '₽100'], ['Ice Heal', '₽150', 'Revive', '₽450'], ['Poké Ball', '₽150', 'Great Ball', '₽300'], ['Ultra Ball', '₽500', 'Master Ball', '₽1500'], ['Evolution Stone', '₽500', 'Equipamento', '₽600']]} /></Bloco>
    </>;
  } else if (zona === 'arena') {
    const id = proximoArena(j);
    const t = id ? arenaTreinador(id) : null;
    const falta = !t ? 'Todos os treinadores desta etapa já foram vencidos' : j.prestigio < t.prestigioMin ? `Faltam ${t.prestigioMin - j.prestigio}★ (mínimo ${t.prestigioMin})` : j.dinheiro < t.entrada ? `Falta dinheiro para a entrada (₽${t.entrada})` : '';
    sub = `Etapa ${AREA_ROMANO[g]} · opcional · ${j.arena[g].length} treinador(es) restantes`;
    icone = <Retrato src={t ? retratoArena(t.nome) : './treinadores/blackbelt.png'} size={26} />;
    corpo = <>
      <Bloco t="O que fazer aqui">
        {t && <Acao_ ic={<Retrato src={retratoArena(t.nome)} />} titulo={`Desafiar ${t.nome}`} sub={falta || `Usa ${t.equipe.slice(0, t.etapa === 1 ? 2 : 3).map((p) => p.nome).join(', ')} · vale ₽${t.premio} + carta de recompensa`}
          custo={`1 ação · ₽${t.entrada} · −${t.prestigioGasto}★`} bloq={!!falta} onClick={() => usar({ t: 'arena' })} ver={(el) => verCarta({ t: 'arena', id: t.id }, el)} />}
        {!t && <Acao_ ic={<span />} titulo="Arena vencida nesta etapa" sub="Na próxima Área, a etapa seguinte abre" custo="—" bloq />}
      </Bloco>
      <Bloco t="Valores por etapa"><Tabela cab={['Etapa', '★ mín.', '★ gasto', 'Entrada', 'Pokémon', 'Fuga']} agora={g} linhas={[['I', '2', '1', '₽200', '2', '5+'], ['II', '5', '2', '₽300', '3', '6'], ['III', '8', '3', '₽400', '3', '6']]} /></Bloco>
      <Bloco t="Regras"><Regras itens={['O adversário é tático: escolhe entre os 4 golpes e usa itens.', 'Entrar consome Prestígio: cuidado com o mínimo do Ginásio.', 'Vitória: dinheiro + 1 carta do baralho de recompensa (Potion, Super Potion, Revive, Balls, Stone, equipamento ou Master Ball).', 'Rendição (a única da partida) não dá recompensa. A 1ª fuga não é garantida aqui.']} /></Bloco>
    </>;
  } else {
    titulo = 'Cidade de Pallet'; sub = 'Ponto de partida';
    icone = <Retrato src="./treinadores/oak.png" size={26} />;
    const temRocket = j.contratos.some((c) => c.id === 'T08-04' && c.concluido === null);
    corpo = <>
      <Bloco t="O que fazer aqui">
        {j.contratos.map((c, i) => {
          const info = DADOS.contratos.find((x) => x.id === c.id)!;
          if (c.ativado || c.concluido === null) return null;
          const motivo = podeAtivar(j, i);
          return <Acao_ key={c.id} ic={<IconeItem nome="Master Ball" size={36} />} titulo={`Ativar Contrato: ${info.nome}`} sub={motivo ?? 'Compra 1 Evento Especial: um lendário aparece numa área de captura'} custo="grátis" bloq={!!motivo} onClick={() => usar({ t: 'contrato', idx: i })} />;
        })}
        {j.pess.encontros.map((e, i) => (
          <Acao_ key={`e${i}`} ic={<Sprite id={e.id} size={36} />} titulo={`Encontro especial: ${carta(e.id).nome}`} sub={e.garantida ? 'Recompensa de Ginásio · captura garantida (com a Ball certa)' : 'Recompensa de Ginásio · confronto com um selvagem'} custo="1 ação"
            bloq={naElite && j.pess.eliteIdx > 0} onClick={() => usar({ t: 'encontro', k: i })} />
        ))}
        {j.perdido && <Acao_ ic={<Sprite id={j.perdido.id} size={36} />} titulo={`Procurar ${j.perdido.nome}`} sub="Pokémon Perdido: volta para a equipe" custo="1 ação" onClick={() => usar({ t: 'procurar' }, false)} />}
        {temRocket && !naElite && <Acao_ ic={<Retrato src={retratoRocket('Recruta Veneno')} />} titulo="Investigar a Equipe Rocket" sub="Contrato Investigador Rocket: enfrente um Recruta · vitória ₽300" custo="1 ação" onClick={() => usar({ t: 'investigar' })} />}
        <Acao_ ic={<Retrato src="./treinadores/oak.png" />} titulo="Encerrar o turno" sub={`Você ainda tem ${j.acoes} ação(ões) neste turno`} custo="grátis" onClick={() => usar({ t: 'passar' })} />
      </Bloco>
      <Bloco t="Contratos de Pesquisa">
        {j.contratos.map((c) => {
          const info = DADOS.contratos.find((x) => x.id === c.id)!;
          const metas = metasContrato(j, c.id);
          return <div key={c.id} className="contrato"><b>{info.nome}</b> <small>{c.ativado ? '· ativado' : c.concluido !== null ? '· concluído' : ''}</small>
            <small>{info.objetivo}</small>
            <small>{metas.map((m) => `${m.rotulo} ${m.atual}/${m.alvo}`).join(' · ')}</small></div>;
        })}
      </Bloco>
      <Bloco t="Resumo do turno"><Regras itens={['3 ações por turno: entrar num confronto, curar, comprar ou explorar.', 'Evoluir e Dominar não gastam ação. Contrato concluído: ative no início de um turno futuro, antes da 1ª ação.', `A cada 3 rodadas, Rotas e áreas de captura recebem reforço (próximo: rodada ${proxReforco}).`]} /></Bloco>
    </>;
  }

  // Caminho da Elite: só áreas de captura (antes do 1º confronto), Liga e Pallet
  if (naElite && (zona === 'rota1' || zona === 'rota2' || zona === 'centro' || zona === 'mart' || zona === 'arena')) {
    sub = 'Indisponível no caminho da Elite';
    corpo = <Bloco t="Caminho da Elite"><Regras itens={['Depois da 3ª Insígnia não há Rotas, Centro, Mart nem Arena.', 'Antes do 1º confronto da Elite, ainda dá para usar as áreas de captura (lendários, encontros) e desafiar Mewtwo na Liga.', 'A Cura da Liga recupera toda a equipe ao entrar na Elite.']} /></Bloco>;
  }
  if (naElite && zona === 'gin') {
    titulo = 'Liga Pokémon'; sub = `Elite: ${j.pess.eliteIdx}/3 Líderes vencidos`;
    icone = <Retrato src={retratoLider(j.lideres[Math.min(j.pess.eliteIdx, 2)])} size={26} />;
    const prox = j.lideres[j.pess.eliteIdx];
    corpo = <>
      <Bloco t="O que fazer aqui">
        {prox && <Acao_ ic={<Retrato src={retratoLider(prox)} />} titulo={`Elite ${j.pess.eliteIdx + 1}/3: enfrentar ${prox}`} sub={j.pess.eliteIdx === 0 ? 'Cura da Liga ao entrar · equipe completa do Líder, 3 Pokémon' : 'HP, nocautes e itens continuam de um confronto para o outro'} custo="1 ação" onClick={() => usar({ t: 'elite' })} />}
        {j.pess.eliteIdx === 0 && <Acao_ ic={<Sprite id={150} size={36} />} titulo="Desafio opcional: Mewtwo" sub={j.pess.mewtwo ? 'Você já desafiou Mewtwo' : 'Uma tentativa · tático · Ultra Ball ou melhor para capturar'} custo="1 ação" bloq={!!j.pess.mewtwo} onClick={() => usar({ t: 'mewtwo' })} />}
      </Bloco>
      <Bloco t="Ordem da Elite"><Tabela cab={['#', 'Líder', 'Situação']} agora={j.pess.eliteIdx} linhas={j.lideres.map((l, i) => [String(i + 1), l, i < j.pess.eliteIdx ? 'vencido' : i === j.pess.eliteIdx ? 'próximo' : '—'])} /></Bloco>
      <Bloco t="Regras"><Regras itens={['Os 3 Líderes, na mesma ordem dos Ginásios, com a configuração completa.', 'Sem Centro, Mart, fuga ou Rendição. Limite de 5 itens de combate.', 'Vencer os 3 torna você Campeão. Se mais de um jogador completar, há duelo final.']} /></Bloco>
    </>;
  }

  // Giovanni ocupa este local
  const lg = ZONA_LOCAL[zona];
  if (lg && giovanniAqui(j, lg)) {
    const custo = REGRAS.giovanni.custoEvitar;
    corpo = <>
      <Bloco t="Giovanni está aqui!">
        <Acao_ ic={<Retrato src={retratoRocket('Giovanni')} />} titulo="Enfrentar Giovanni" sub={`Tático, sem fuga · vitória ₽700 + Ultra Ball e Giovanni sai do mapa`} custo="1 ação" onClick={() => usar({ t: 'giovanni' })} />
        <Acao_ ic={<span style={{ fontWeight: 800 }}>₽</span>} titulo={`Pagar ₽${custo} para evitá-lo`} sub={j.dinheiro < custo ? 'Dinheiro insuficiente: é preciso lutar' : 'Você escolhe para onde ele vai e usa este local normalmente'} custo="grátis" bloq={j.dinheiro < custo} onClick={() => setPagando(true)} />
        {pagando && <div className="lista-troca">{LOCAIS_G.filter((l) => l !== lg).map((l) => (
          <button key={l} className="acao" onClick={() => { setPagando(false); usar({ t: 'giovanni', pagar: l }, false); }}><span /><span><b>Mandar para {NOME_LOCAL[l]}</b></span><span className="custo">₽{custo}</span></button>
        ))}</div>}
      </Bloco>
      <div style={{ opacity: 0.45, pointerEvents: 'none' }}>{corpo}</div>
    </>;
  }

  return (
    <section className={`local ${saindo ? '' : 'on'}`} aria-label={titulo} style={saindo ? { visibility: 'visible' } : undefined}>
      <div className="topo"><button className="voltar" onClick={sair}>← Mapa</button><h2>{icone}{titulo}</h2><small>{sub}</small></div>
      <div className="corpo">
        <div className="janela" ref={janela}>
          {tam && <Mapa j={j} modo="janela" onCarta={verCarta} style={{ position: 'absolute', width: W * esc, height: H * esc, left: tam.w / 2 - (z.r[0] + z.r[2] / 2) * esc, top: tam.h / 2 - (z.r[1] + z.r[3] / 2) * esc }} />}
        </div>
        <div className="info">{corpo}</div>
      </div>
    </section>
  );
}
