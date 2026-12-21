// Eventos (§13), recompensas especiais de Ginásio, Contratos de Pesquisa e Eventos Especiais (lendários).
import { carta, DADOS } from '../data';
import { lerEfeito } from './efeitos';
import type { Jogo, LocalG, Opcao, Pendente } from './estado';
import {
  colocarRevelado, combateRocket, erro, ganhar, ITEM, itensDeCombate, limiteItens, LOCAIS_G, log, NOME_LOCAL, revelar, revelarEm,
  tiposDistintos, todosMapas,
} from './jogo';
import { embaralhar } from './sorte';

const CURAS = ['Antidote', 'Paralyze Heal', 'Burn Heal', 'Awakening', 'Ice Heal'];
const CURA_DE: Record<string, string> = { veneno: 'Antidote', paralisia: 'Paralyze Heal', queimadura: 'Burn Heal', sono: 'Awakening', congelamento: 'Ice Heal' };
const NOME_POR_ESPECIE = new Map(DADOS.pokemon.map((p) => [p.nome.toLowerCase(), p.id]));

const ok = (rotulo = 'Continuar'): Opcao[] => [{ rotulo, dado: null }];
const cartaEvento = (id: string) => DADOS.eventos.find((e) => e.id === id)!;

/** Cura de status mais útil contra o próximo Líder (o status que a equipe dele mais aplica) */
export function statusUtil(j: Jogo): string {
  const lider = DADOS.lideres.find((l) => l.nome === j.lideres[Math.min(j.area, 3) - 1]);
  const conta: Record<string, number> = {};
  for (const p of lider?.equipe ?? []) for (const g of p.golpes) { const st = lerEfeito(g.efeito).status?.tipo; if (st) conta[st] = (conta[st] ?? 0) + 1; }
  const melhor = Object.entries(conta).sort((a, b) => b[1] - a[1])[0]?.[0];
  return CURA_DE[melhor ?? 'paralisia'];
}

/** Tira um item do baralho do Mart (quando a carta diz "disponível") */
function doMart(j: Jogo, filtro: (n: string) => boolean): string | null {
  const k = j.mart.baralho.findIndex(filtro);
  return k < 0 ? null : j.mart.baralho.splice(k, 1)[0];
}

/** Recompensas de Ginásio em texto: "₽700 + Super Potion", "Encontro Lapras; próxima captura garantida", "Premonição"… */
export function premioGinasio(j: Jogo, texto: string) {
  for (const bruto of texto.split(' + ')) {
    const parte = bruto.trim();
    const din = parte.match(/^₽(\d+)$/);
    if (din) { j.dinheiro += Number(din[1]); log(j, `+₽${din[1]}.`); continue; }
    const enc = parte.match(/^Encontro (\S+)/);
    if (enc) {
      const id = NOME_POR_ESPECIE.get(enc[1].toLowerCase().replace(/;$/, ''));
      if (id) { j.pess.encontros.push({ id, garantida: /garantida/.test(parte) }); log(j, `Encontro especial guardado: ${carta(id).nome}${/garantida/.test(parte) ? ' (captura garantida)' : ''}. Use na Cidade de Pallet.`); }
      continue;
    }
    if (/^Premonição/.test(parte)) { pendentePremonicao(j); continue; }
    if (/cura de status/.test(parte)) { ganhar(j, statusUtil(j)); continue; }
    const nome = parte === 'Stone' ? 'Evolution Stone' : parte === 'Detector' ? 'Voltage Detector' : parte;
    if (ITEM.has(nome)) ganhar(j, nome);
    else log(j, `Recompensa: ${parte}.`);
  }
}

/** Opções "colocar no topo / entrar na fila" com os 3 primeiros de cada área de captura */
function opcoesTop3(j: Jogo): Opcao[] {
  const op: Opcao[] = [];
  j.capturas.forEach((a, k) => a.baralho.slice(0, 3).forEach((id) => op.push({ rotulo: carta(id).nome, sub: `Área de Captura ${k + 1}`, dado: { area: k + 1, id } })));
  return op.length ? op : ok('Nenhum Pokémon nos baralhos');
}

function pendentePremonicao(j: Jogo) {
  j.pendentes.push({
    t: 'premonicao', titulo: 'Premonição', texto: 'Veja os 3 primeiros Pokémon de cada baralho de encontros e escolha qual fica no topo (será o próximo a aparecer).', opcoes: opcoesTop3(j),
  });
}

// ---------------------------------------------------------------- Eventos

/** Depois de cada Insígnia: compra 1 Evento e resolve (§13). Efeitos globais anteriores acabam aqui. */
export function comprarEvento(j: Jogo) {
  if (!j.eventos.length) j.eventos = embaralhar(j, DADOS.eventos.map((e) => e.id));
  const id = j.eventos.shift()!;
  if (j.globais.promocao || j.globais.calmaria || j.globais.perigosas) log(j, 'Os efeitos do Evento anterior terminaram.');
  j.globais = {};
  const e = cartaEvento(id);
  log(j, `Evento: ${e.nome}.`);
  const p: Pendente = { t: 'evento', carta: id, titulo: e.nome, texto: `${e.tipo === 'global' ? 'Global' : 'Pessoal'} · ${e.efeito}`, opcoes: ok() };
  const n = Math.min(j.area, 3);
  switch (id) {
    case 'T09-01': p.opcoes = ok('Enfrentar o Recruta'); break;
    case 'T09-02': p.opcoes = [
      { rotulo: 'Pagar ₽200', dado: 'pagar', bloq: j.dinheiro < 200 ? 'Você não tem ₽200.' : undefined },
      { rotulo: 'Lutar com o Recruta', sub: 'vitória ₽350', dado: 'lutar' },
    ]; break;
    case 'T09-03': p.opcoes = ok(n === 1 ? 'Enfrentar o Recruta' : 'Enfrentar o Executivo'); break;
    case 'T09-04': p.opcoes = LOCAIS_G.map((l) => ({ rotulo: NOME_LOCAL[l], sub: `Área ${j.area}`, dado: l })); break;
    case 'T09-06': p.opcoes = CURAS.map((c) => ({ rotulo: c, dado: c })); break;
    case 'T09-08': p.opcoes = opcoesTop3(j); break;
    case 'T09-15': p.opcoes = [1, 2].map((k) => ({ rotulo: `Área de Captura ${k}`, sub: `${j.capturas[k - 1].baralho.length} no baralho`, dado: k })); break;
    case 'T09-16': p.opcoes = [
      ...['Poké Ball', 'Great Ball', 'Ultra Ball'].map((b) => { const preco = Math.max(0, ITEM.get(b)!.preco - 100); return { rotulo: `${b} por ₽${preco}`, dado: b, bloq: j.dinheiro < preco ? `Você não tem ₽${preco}.` : undefined }; }),
      { rotulo: 'Não comprar', dado: null },
    ]; break;
    case 'T09-18': p.opcoes = j.equipe.map((m) => ({ rotulo: m.nome, sub: 'ganha +1 participação na próxima vitória', dado: m.uid })); break;
  }
  j.pendentes.push(p);
}

function aplicarEvento(j: Jogo, id: string, dado: unknown) {
  const n = Math.min(j.area, 3);
  switch (id) {
    case 'T09-01': combateRocket(j, 'recruta', { dinheiro: 300, itens: [] }); break;
    case 'T09-02':
      if (dado === 'pagar') { j.dinheiro -= 200; log(j, 'Você pagou ₽200 à Equipe Rocket.'); }
      else combateRocket(j, 'recruta', { dinheiro: 350, itens: [] });
      break;
    case 'T09-03': combateRocket(j, n === 1 ? 'recruta' : 'executivo', { dinheiro: 500, itens: ['Great Ball'] }); break;
    case 'T09-04': j.giovanni = { area: j.area, local: dado as LocalG }; log(j, `Giovanni ocupou ${NOME_LOCAL[dado as LocalG]} na Área ${j.area}.`); break;
    case 'T09-05': {
      const pot = itensDeCombate(j) < limiteItens(j) ? doMart(j, (x) => x === 'Potion') : null;
      if (pot) ganhar(j, pot); else { j.dinheiro += 100; log(j, 'Sem Potion disponível: +₽100.'); }
      break;
    }
    case 'T09-06': doMart(j, (x) => x === dado); ganhar(j, dado as string); break;
    case 'T09-07': {
      const eq = doMart(j, (x) => ITEM.get(x)?.categoria === 'Equipamento de Exploração');
      if (eq) ganhar(j, eq); else { j.dinheiro += 300; log(j, 'Nenhum equipamento disponível: +₽300.'); }
      break;
    }
    case 'T09-08': escolherDoTopo(j, dado, true); break;
    case 'T09-09': j.globais.promocao = []; log(j, 'Promoção no Mart: a primeira compra de cada treinador custa −₽200 até o próximo Evento.'); break;
    case 'T09-10':
      for (const m of todosMapas(j)) for (const a of m.capturas) {
        const velho = a.reveladas.shift();
        if (velho) a.baralho = embaralhar(j, [...a.baralho, velho.id]);
        revelarEm(j, a);
      }
      log(j, 'Migração: os selvagens mais antigos partiram e novos chegaram.');
      break;
    case 'T09-11': j.pess.sortudo = true; log(j, 'Encontro Sortudo: a próxima tentativa de captura contra um selvagem revelado é garantida (respeitando a Ball mínima).'); break;
    case 'T09-12': {
      if (j.equipe.length < 2) { log(j, 'Pokémon Perdido: sem efeito, você só tem 1 Pokémon.'); break; }
      const k = embaralhar(j, j.equipe.map((_, i) => i))[0];
      j.perdido = j.equipe.splice(k, 1)[0];
      log(j, `Pokémon Perdido: ${j.perdido.nome} sumiu! Gaste 1 ação na Cidade de Pallet para procurá-lo.`);
      break;
    }
    case 'T09-13':
      for (const m of todosMapas(j)) m.rotas.forEach((r) => { r.vagas = r.vagas.map((v) => v ?? r.baralho.shift() ?? null); });
      log(j, 'Surto de Treinadores: todas as vagas vazias das Rotas foram preenchidas.');
      break;
    case 'T09-14': j.globais.calmaria = true; log(j, 'Calmaria: curas no Poké Center custam −₽100 até o próximo Evento.'); break;
    case 'T09-15': { const k = (dado as number) - 1; revelar(j, k); revelar(j, k); log(j, `Pesquisa de Campo: 2 novos selvagens na Área de Captura ${k + 1}.`); break; }
    case 'T09-16':
      if (dado) { const preco = Math.max(0, ITEM.get(dado as string)!.preco - 100); j.dinheiro -= preco; ganhar(j, dado as string); }
      break;
    case 'T09-17': j.globais.perigosas = []; log(j, 'Rotas Perigosas: a primeira Fuga de cada treinador tem −1 no D6 até o próximo Evento.'); break;
    case 'T09-18': j.pess.treino = dado as number; break;
  }
}

/** Professor Oak / Premonição: a espécie escolhida vai para o topo do baralho (Oak: e entra na fila) */
function escolherDoTopo(j: Jogo, dado: unknown, entra: boolean) {
  if (!dado) return;
  const { area, id } = dado as { area: number; id: number };
  const a = j.capturas[area - 1];
  const resto = a.baralho.filter((x, i) => !(x === id && i === a.baralho.indexOf(id)));
  if (entra) {
    const top3 = resto.slice(0, 2);
    a.baralho = [id, ...embaralhar(j, [...top3, ...resto.slice(2)])];
    revelar(j, area - 1);
    log(j, `Professor Oak: ${carta(id).nome} entrou na Área de Captura ${area}.`);
  } else {
    a.baralho = [id, ...resto];
    log(j, `Premonição: ${carta(id).nome} será o próximo a aparecer na Área de Captura ${area}.`);
  }
}

export function aplicarPendente(j: Jogo, p: Pendente, dado: unknown) {
  if (p.t === 'evento') aplicarEvento(j, p.carta!, dado);
  else if (p.t === 'premonicao') escolherDoTopo(j, dado, false);
  else if (p.t === 'lendario') {
    const { area, id } = dado as { area: number; id: number };
    colocarRevelado(j, j.capturas[area - 1], { id, hp: carta(id).hp, status: null, lendario: true });
    log(j, `${carta(id).nome} apareceu na Área de Captura ${area}! Ele é público: qualquer treinador pode tentar. Ultra Ball no mínimo.`);
  }
}

// ---------------------------------------------------------------- Contratos de Pesquisa e Eventos Especiais

type Meta = { rotulo: string; atual: number; alvo: number };
/** Progresso de cada Contrato a partir dos contadores do jogador */
export function metasContrato(j: Jogo, id: string): Meta[] {
  const s = j.stats;
  const M = (rotulo: string, atual: number, alvo: number): Meta => ({ rotulo, atual: Math.min(atual, alvo), alvo });
  switch (id) {
    case 'T08-01': return [M('vitórias em Rotas', s.vitoriasRota, 5), M('vitórias na Arena', s.vitoriasArena, 2)];
    case 'T08-02': return [M('compras no Mart', s.compras, 2), M('itens consumidos', s.itensUsados, 4)];
    case 'T08-03': {
      let melhor = { t: '', eq: 0, v: 0 };
      const tipos = new Set(j.equipe.flatMap((m) => m.tipos));
      for (const t of tipos) {
        const eq = j.equipe.filter((m) => m.tipos.includes(t)).length;
        const v = s.vitoriasTipo[t] ?? 0;
        if (Math.min(eq, 3) + Math.min(v, 3) > Math.min(melhor.eq, 3) + Math.min(melhor.v, 3)) melhor = { t, eq, v };
      }
      const nome = melhor.t ? ` (${melhor.t})` : '';
      return [M(`Pokémon do mesmo tipo na equipe${nome}`, melhor.eq, 3), M(`vitórias com esse tipo${nome}`, melhor.v, 3)];
    }
    case 'T08-04': {
      const v = s.vitoriasRocket;
      return v >= 2 || (v >= 1 && j.insignias.length >= 2) ? [M('vitórias contra a Rocket', 2, 2)] : [M('vitórias contra a Rocket', v, 2), M('ou 1 vitória + Insígnias', Math.min(v, 1) + Math.min(j.insignias.length, 2), 3)];
    }
    case 'T08-05': return [M('Prestígio', j.prestigio, 10), M('Insígnias', j.insignias.length, 2)];
    case 'T08-06': return [M('capturas', s.capturas, 4), M('com Great ou Ultra Ball', s.capturasBoas, 1)];
    case 'T08-07': return [M('vitórias', s.vitorias, 5), M('tipos diferentes nelas', tiposDistintos(s.tiposPorVitoria), 3)];
    case 'T08-08': return [M('Evolução', s.evolucoes, 1), M('Domínio', s.dominios, 1)];
  }
  return [];
}
export const contratoCumprido = (j: Jogo, id: string) => {
  const m = metasContrato(j, id);
  if (id === 'T08-04') return m.length === 1;
  return m.length > 0 && m.every((x) => x.atual >= x.alvo);
};

export function verificarContratos(j: Jogo) {
  if (!j.contratos) return;
  for (const c of j.contratos) {
    if (c.concluido !== null || !contratoCumprido(j, c.id)) continue;
    c.concluido = j.pess.turnos;
    log(j, `Contrato concluído: ${DADOS.contratos.find((x) => x.id === c.id)!.nome}! Ative no início de um turno futuro.`);
  }
}

/** Evento Especial que pode sair agora: aves a partir da 2ª Insígnia, Mew a partir da 3ª (§24), com a carta livre */
const elegivel = (j: Jogo, id: string) => {
  const e = DADOS.eventosEspeciais.find((x) => x.id === id)!;
  return j.insignias.length >= (e.pokemon === 151 ? 3 : 2);
};

export function podeAtivar(j: Jogo, idx: number): string | null {
  const c = j.contratos[idx];
  if (!c) return 'Contrato inválido.';
  if (c.ativado) return 'Este Contrato já foi ativado.';
  if (c.concluido === null) return 'O Contrato ainda não foi concluído.';
  if (c.concluido >= j.pess.turnos) return 'Só pode ser ativado no início de um turno futuro.';
  if (j.acoes < 3) return 'Só no início do turno, antes da primeira ação.';
  if (j.fase === 'elite' && j.pess.eliteIdx > 0) return 'A Elite já começou.';
  if (!j.especiais.some((id) => elegivel(j, id))) return j.especiais.length ? 'Nenhum Evento Especial disponível ainda: Articuno, Zapdos e Moltres a partir da 2ª Insígnia; Mew a partir da 3ª.' : 'Os Eventos Especiais acabaram.';
  return null;
}

export function ativarContrato(j: Jogo, idx: number) {
  const motivo = podeAtivar(j, idx);
  if (motivo) erro(motivo);
  const c = j.contratos[idx];
  c.ativado = true;
  const k = j.especiais.findIndex((id) => elegivel(j, id));
  const [id] = j.especiais.splice(k, 1);
  const e = DADOS.eventosEspeciais.find((x) => x.id === id)!;
  log(j, `Contrato ativado: Evento Especial ${e.nome}!`);
  j.pendentes.push({
    t: 'lendario', carta: id, titulo: `Evento Especial: ${e.nome}`, texto: `${e.aparicao} ${e.encontro}`,
    opcoes: [1, 2].map((a) => ({ rotulo: `Área de Captura ${a}`, sub: `Área ${j.area}`, dado: { area: a, id: e.pokemon } })),
  });
}

