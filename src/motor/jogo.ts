// Motor do modo solo: preparação, turnos de 3 ações, mapa da Área, Centro, Mart, captura e Ginásio.
// Funções puras: cada ação recebe o jogo e devolve uma cópia nova (o original não muda).
import { carta, DADOS, REGRAS, type Golpe, type Pokemon4, type PokemonAuto } from '../data';
import {
  anotaAdversario, anotaEstado, ativo, destravarGolpes, verificaImpasse, golpeBloqueado, golpesAtuais, inimigoAge, podeTrocarVoluntario, rodadaComGolpe, trocarAtivo, verificaKO, volatilNovo, aoEntrar,
} from './combate';
import { lerEfeito } from './efeitos';
import { lerDominado } from './dominado';
import { afinidadesEevee, condicao, cumprida, type Condicao } from './progressao';
import type { Combate, GolpeVivo, Jogo, Lutador, Membro, Selvagem, TipoCombate } from './estado';
import { d6, embaralhar } from './sorte';

export class ErroRegra extends Error {}
const erro = (msg: string): never => { throw new ErroRegra(msg); };

export type Acao =
  // fora do confronto (cada uma gasta 1 das 3 ações, menos passar)
  | { t: 'rota'; rota: number; vaga: number }
  | { t: 'explorar'; area: number }
  | { t: 'selvagem'; area: number; idx: number }
  | { t: 'centro'; alvo: 'equipe' | number }
  | { t: 'mart'; vagas: number[] }
  | { t: 'item'; item: string; alvo: number }
  | { t: 'equipamento'; item: string; area: number }
  | { t: 'ginasio' }
  | { t: 'passar' }
  | { t: 'liberar'; idx: number }
  // Progressão (§8): não gastam ação; fora do confronto
  | { t: 'evoluir'; idx: number; para: number }
  | { t: 'dominar'; idx: number }
  // dentro do confronto (não gastam ações do turno)
  | { t: 'golpe'; i: number }
  | { t: 'trocar'; idx: number }
  | { t: 'usarItem'; item: string; alvo: number }
  | { t: 'fugir' }
  | { t: 'capturar'; ball: string }
  | { t: 'render' };

// ---------------------------------------------------------------- montagem de Pokémon

const golpeVivo = (g: Golpe): GolpeVivo => ({ nome: g.nome, tipo: g.tipo, texto: g.efeito, efeito: lerEfeito(g.efeito), assinatura: g.assinatura });

export function membroNovo(j: Jogo, id: number, hp?: number): Membro {
  const c = carta(id);
  return {
    uid: j.proximoUid++, id, nome: c.nome, hp: hp ?? c.hp, hpMax: c.hp, vel: c.vel, tipos: [...c.tipos],
    golpes: c.golpes.map(golpeVivo), status: null, dominado: false, cont: {}, hist: [],
  };
}

const deCarta = (id: number, hp?: number): Lutador => {
  const c = carta(id);
  return { id, nome: c.nome, hp: hp ?? c.hp, hpMax: c.hp, vel: c.vel, tipos: [...c.tipos], golpes: c.golpes.map(golpeVivo), status: null };
};
const deAuto = (p: PokemonAuto): Lutador => ({
  id: p.id, nome: p.nome, hp: p.hp, hpMax: p.hp, vel: p.vel, tipos: [...p.tipos], golpes: [{ ...golpeVivo(p.golpe), assinatura: true }], status: null,
});
const de4 = (p: Pokemon4): Lutador => ({
  id: p.id, nome: p.nome, hp: p.hp, hpMax: p.hp, vel: p.vel, tipos: [...p.tipos], golpes: p.golpes.map(golpeVivo), status: null,
});

// ---------------------------------------------------------------- preparação

export interface Opcoes { semente: number; inicial: number; nome?: string; lideres?: string[] }

const clonar = (j: Jogo): Jogo => JSON.parse(JSON.stringify(j));
const log = (j: Jogo, s: string) => j.log.push(s);
export const liderDaArea = (j: Jogo) => j.lideres[j.area - 1];

/** Baralho do Mart: cada item na quantidade do banco; Master Ball tem 1 cópia no Mart (a outra é da Arena); equipamentos, 1 cópia. */
function baralhoMart(): string[] {
  const b: string[] = [];
  for (const i of DADOS.itens) {
    const n = i.nome === 'Master Ball' ? 1 : i.categoria === 'Item' ? i.quantidade : 1;
    for (let k = 0; k < n; k++) b.push(i.nome);
  }
  return b;
}

function prepararArea(j: Jogo) {
  const lider = liderDaArea(j);
  const eco = REGRAS.ecossistemas[lider];
  const treinadores = embaralhar(j, DADOS.rotas[lider].map((t) => t.id));
  j.rotas = [0, 1].map(() => ({ baralho: [] as string[], vagas: [null, null, null] as (string | null)[] }));
  // os 18 treinadores do pacote do Líder são divididos entre as 2 Rotas
  treinadores.forEach((t, k) => j.rotas[k % 2].baralho.push(t));
  j.rotas.forEach((r) => { r.vagas = r.vagas.map(() => r.baralho.shift() ?? null); });
  j.capturas = [];
  for (const ids of [eco.rota1, eco.rota2]) {
    // 1 carta por espécie, se ainda houver cópia livre (§34)
    j.capturas.push({ baralho: embaralhar(j, ids.filter((id) => copiasLivres(j, id) > 0)), reveladas: [] });
  }
  j.prestigio = 0;
  j.idaLivre = [true, true];
  log(j, `Área ${j.area}: Ginásio de ${lider}.`);
}

export function novoJogo(o: Opcoes): Jogo {
  if (!REGRAS.iniciais.includes(o.inicial)) erro('Escolha Bulbasaur, Charmander ou Squirtle.');
  const j: Jogo = {
    v: 1, sorte: o.semente >>> 0, fase: 'jogando', nome: o.nome ?? '', area: 1, lideres: [], rodada: 1,
    acoes: REGRAS.acoesPorTurno, dinheiro: REGRAS.dinheiroInicial, prestigio: 0, insignias: [], rendicao: REGRAS.rendicoes,
    equipe: [], inventario: {}, rotas: [], capturas: [], mart: { baralho: [], vagas: [] }, combate: null, liberar: false, idaLivre: [true, true],
    proximoUid: 1, confrontos: 0, log: [],
  };
  j.lideres = o.lideres ?? embaralhar(j, DADOS.lideres.map((l) => l.nome)).slice(0, 3);
  j.equipe.push(membroNovo(j, o.inicial));
  j.mart.baralho = embaralhar(j, baralhoMart());
  for (const [n, q] of Object.entries(REGRAS.ajustes.inventarioInicial)) j.inventario[n] = q;
  j.mart.vagas = Array.from({ length: REGRAS.mercado.slots }, () => j.mart.baralho.shift() ?? null);
  log(j, `A jornada começa com ${carta(o.inicial).nome}!`);
  prepararArea(j);
  return j;
}

// ---------------------------------------------------------------- cópias (§34)

/** Cópias da espécie ainda livres: total menos as que estão na equipe e nos baralhos/áreas de captura. */
export function copiasLivres(j: Jogo, id: number): number {
  let uso = j.equipe.filter((p) => p.id === id).length;
  for (const a of j.capturas ?? []) uso += a.baralho.filter((x) => x === id).length + a.reveladas.filter((x) => x.id === id).length;
  return carta(id).copias - uso;
}

// ---------------------------------------------------------------- inventário

const ITEM = new Map(DADOS.itens.map((i) => [i.nome, i]));
const BALLS = ['Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball'];
/** Balls, Evolution Stone e equipamentos não contam no limite de itens de combate */
export const contaNoLimite = (nome: string) => ITEM.get(nome)?.categoria === 'Item' && !BALLS.includes(nome) && nome !== 'Evolution Stone';
export const itensDeCombate = (j: Jogo) => Object.entries(j.inventario).reduce((s, [n, q]) => s + (contaNoLimite(n) ? q : 0), 0);
export const limiteItens = (j: Jogo) => REGRAS.areas.limiteItens[j.area - 1];

function guardar(j: Jogo, nome: string) {
  const i = ITEM.get(nome);
  j.inventario[nome] = (j.inventario[nome] ?? 0) + (i?.categoria === 'Equipamento de Exploração' ? i.quantidade : 1);
}
function gastar(j: Jogo, nome: string) {
  if (!j.inventario[nome]) erro(`Você não tem ${nome}.`);
  if (--j.inventario[nome] <= 0) delete j.inventario[nome];
}

/** Efeito de Potion, Revive e curas de status num Pokémon da equipe */
function usarItemEm(j: Jogo, nome: string, m: Membro) {
  const cura = (n: number) => { const a = m.hp; m.hp = Math.min(m.hpMax, m.hp + n); return m.hp - a; };
  const STATUS_ITEM: Record<string, string> = { Antidote: 'veneno', Awakening: 'sono', 'Paralyze Heal': 'paralisia', 'Burn Heal': 'queimadura', 'Ice Heal': 'congelamento' };
  if (nome === 'Revive') {
    if (m.hp > 0) erro(`${m.nome} não está nocauteado.`);
    m.hp = Math.floor(m.hpMax / 2); m.status = null;
    log(j, `${m.nome} voltou com ${m.hp} HP.`);
  } else if (nome === 'Potion' || nome === 'Super Potion') {
    if (m.hp <= 0) erro(`${m.nome} está nocauteado: use Revive.`);
    if (m.hp >= m.hpMax) erro(`${m.nome} já está com o HP cheio.`);
    log(j, `${m.nome} recuperou ${cura(nome === 'Potion' ? 10 : 20)} HP.`);
  } else if (STATUS_ITEM[nome]) {
    if (m.status?.tipo !== STATUS_ITEM[nome]) erro(`${nome} não tem efeito em ${m.nome} agora.`);
    m.status = null;
    log(j, `${m.nome} está curado.`);
  } else erro(`${nome} não é usado assim.`);
  gastar(j, nome);
}

// ---------------------------------------------------------------- turno e rodada

function gastarAcao(j: Jogo) {
  j.acoes--;
}

/** Fim do turno: nova rodada, Mart repõe vagas vazias; a cada 3 rodadas, Rotas e áreas de captura recebem reforço. */
function talvezNovaRodada(j: Jogo) {
  if (j.acoes > 0 || j.combate || j.liberar || j.fase !== 'jogando') return;
  j.rodada++;
  j.acoes = REGRAS.acoesPorTurno;
  j.mart.vagas = j.mart.vagas.map((v) => v ?? j.mart.baralho.shift() ?? null);
  if ((j.rodada - 1) % REGRAS.reabastecerACadaRodadas === 0) {
    j.rotas.forEach((r) => { r.vagas = r.vagas.map((v) => v ?? r.baralho.shift() ?? null); });
    j.capturas.forEach((_, k) => revelar(j, k));
    log(j, 'As Rotas foram reabastecidas e novos Pokémon selvagens apareceram.');
  }
  log(j, `Rodada ${j.rodada}.`);
}

/** Revela o próximo selvagem da área; com 5 na fila, o mais antigo foge e volta ao baralho. */
function revelar(j: Jogo, k: number): number | null {
  const a = j.capturas[k];
  const id = a.baralho.shift();
  if (id === undefined) return null;
  a.reveladas.push({ id, hp: carta(id).hp, status: null });
  if (a.reveladas.length > REGRAS.selvagensVisiveis) {
    const fugiu = a.reveladas.shift()!;
    a.baralho = embaralhar(j, [...a.baralho, fugiu.id]);
    log(j, `${carta(fugiu.id).nome} fugiu da área de captura.`);
  }
  return a.reveladas.length - 1;
}

// ---------------------------------------------------------------- confronto

function iniciarCombate(j: Jogo, tipo: TipoCombate, inimigos: Lutador[], extra: Partial<Combate>) {
  const idx = j.equipe.findIndex((p) => p.hp > 0);
  if (idx < 0) erro('Todos os seus Pokémon estão nocauteados. Vá ao Poké Center.');
  j.combate = {
    tipo, local: null, origem: null, vaga: null, selvagem: null, inimigos, automatico: tipo !== 'ginasio', itensInimigo: [],
    ai: 0, j: idx, vj: volatilNovo(), vi: volatilNovo(), aguardandoTroca: false, rodada: 1, fim: null,
    participantes: [j.equipe[idx].uid], kosSofridos: 0, numero: ++j.confrontos, reg: {}, ordem: null, acoesInimigo: 0, adormecidos: [], ...extra,
  };
  aoEntrar(j, 'j');
  aoEntrar(j, 'i');
  anotaAdversario(j);
  anotaEstado(j);
  verificaImpasse(j);
}

const escala = (j: Jogo) => j.area - 1;

function terminarCombate(j: Jogo) {
  const c = j.combate!;
  const fim = c.fim!;
  // efeitos temporários somem; status e HP ficam
  for (const uid of c.participantes) {
    const m = j.equipe.find((p) => p.uid === uid);
    const r = c.reg[uid];
    if (!m || !r) continue;
    r.venceu = fim === 'vitoria' && m.hp > 0;
    r.sobreviveu = m.hp > 0;
    r.hpFinalPct = Math.round((m.hp / m.hpMax) * 100);
    if (m.hp <= 0) m.cont.recebidoSemKO = 0;
    else m.cont.recebidoSemKO = (m.cont.recebidoSemKO ?? 0) + r.danoRecebido;
    m.hist.push(r);
    if (m.id === 133 && !m.dominado) m.afinidades = afinidadesEevee(m.hist);
  }
  if (c.tipo === 'selvagem') {
    const a = j.capturas[c.local! - 1];
    const s = a.reveladas[c.selvagem!];
    const ini = c.inimigos[0];
    if (fim === 'vitoria') {
      a.reveladas.splice(c.selvagem!, 1);
      a.baralho = embaralhar(j, [...a.baralho, s.id]);
      log(j, `${ini.nome} foi derrotado e voltou para a natureza.`);
    } else if (fim === 'captura') {
      a.reveladas.splice(c.selvagem!, 1);
    } else {
      s.hp = ini.hp; s.status = ini.status;
    }
  }
  if (c.tipo === 'rota' && fim === 'vitoria') {
    const t = DADOS.rotas[liderDaArea(j)].find((x) => x.id === c.origem)!;
    const r = t.recompensa[escala(j)];
    j.dinheiro += r.dinheiro;
    j.prestigio += r.prestigio;
    for (const m of j.equipe) m.cont.prestigio = (m.cont.prestigio ?? 0) + r.prestigio;
    j.rotas[c.local! - 1].vagas[c.vaga!] = null;
    log(j, `Vitória sobre ${t.nome}! +₽${r.dinheiro} e +${r.prestigio} de Prestígio.`);
  }
  if (c.tipo === 'ginasio') fimGinasio(j, c);
  if (fim === 'derrota') {
    j.fase = 'eliminado';
    log(j, 'Todos os seus Pokémon foram nocauteados. A jornada terminou.');
  }
  j.ultimo = JSON.parse(JSON.stringify(c));
  j.combate = null;
  if (j.equipe.length > REGRAS.equipeMax) j.liberar = true;
  talvezNovaRodada(j);
}

function fimGinasio(j: Jogo, c: Combate) {
  const lider = liderDaArea(j);
  if (c.fim === 'rendicao') { log(j, `Você se rendeu a ${lider}.`); return; }
  if (c.fim === 'empate') { log(j, `Empate com ${lider}: sem Insígnia, e a taxa não volta.`); return; }
  if (c.fim !== 'vitoria') return;
  const info = DADOS.insignias.find((i) => i.lider === lider)!;
  j.insignias.push(info.nome);
  log(j, `Você venceu ${lider} e conquistou a Insígnia ${info.nome}!`);
  // Conquistas (no solo, você é sempre o primeiro): Pioneiro; Vitória Perfeita; Equipe Preparada
  const g = escala(j);
  const rg = REGRAS.recompensasGinasio as Record<string, unknown>;
  const premio = (texto: string) => {
    for (const parte of texto.split(' + ')) {
      const din = parte.match(/₽(\d+)/);
      if (din) { j.dinheiro += Number(din[1]); continue; }
      const nome = parte === 'Stone' ? 'Evolution Stone' : parte.trim();
      if (ITEM.has(nome)) guardar(j, nome);
      else log(j, `Recompensa especial pendente (Etapa 4): ${parte}.`);
    }
  };
  premio((rg.Pioneiro as string[])[g]);
  log(j, `Pioneiro: ${(rg.Pioneiro as string[])[g]}.`);
  if (c.kosSofridos === 0) {
    const t = (rg['Vitória Perfeita'] as Record<string, string[]>)[lider][g];
    premio(t); log(j, `Vitória Perfeita: ${t}.`);
  }
  if (j.equipe.filter((p) => p.hp > 0).length >= 3) {
    const t = (rg['Equipe Preparada'] as string[])[g];
    premio(t); log(j, `Equipe Preparada: ${t}.`);
  }
  // Evento da Insígnia: Etapa 4
  if (j.area >= 3) {
    j.fase = 'elite';
    log(j, 'Três Insígnias! A Elite espera por você (Etapa 4).');
    return;
  }
  j.area++;
  prepararArea(j);
}

// ---------------------------------------------------------------- ações

const exigeForaDeCombate = (j: Jogo) => {
  if (j.fase !== 'jogando') erro('A jornada não está em andamento.');
  if (j.combate) erro('Termine o confronto primeiro.');
  if (j.liberar) erro('Escolha um Pokémon para liberar primeiro.');
  if (j.acoes <= 0) erro('Sem ações neste turno.');
};

export function acao(original: Jogo, a: Acao): Jogo {
  const j = clonar(original);
  j.log = [];
  j.ultimo = null;
  if (j.combate) acaoDeCombate(j, a);
  else acaoDeMapa(j, a);
  return j;
}

/** Condição de Progressão/Domínio do Pokémon da equipe, com progresso (para a interface) */
export function progresso(j: Jogo, idx: number): Condicao | null {
  const m = j.equipe[idx];
  if (!m || m.dominado) return null;
  return condicao(m, carta(m.id).progressao.condicao);
}

/** Decisão do autor (21/12/2026): ao Evoluir ou Dominar, o HP enche no máximo da carta nova */
function trocaHp(m: Membro, novoMax: number) {
  m.hpMax = novoMax;
  m.hp = novoMax;
}

function progredir(j: Jogo, a: Extract<Acao, { t: 'evoluir' | 'dominar' }>) {
  const m = j.equipe[a.idx] ?? erro('Pokémon inválido.');
  if (m.dominado) erro(`${m.nome} já está Dominado.`);
  const c = progresso(j, a.idx)!;
  if (!cumprida(c)) erro(`${m.nome} ainda não cumpriu a condição.`);
  if (c.pedra && !j.inventario['Evolution Stone']) erro('É preciso uma Evolution Stone.');
  if (a.t === 'evoluir') {
    if (!c.evolucoes.includes(a.para)) erro(`${m.nome} não pode evoluir para essa espécie.`);
    if (copiasLivres(j, a.para) <= 0) erro(`Não há carta de ${carta(a.para).nome} disponível.`);
    if (c.pedra) gastar(j, 'Evolution Stone');
    const antes = m.nome;
    const nova = carta(a.para);
    trocaHp(m, nova.hp);
    Object.assign(m, { id: a.para, nome: nova.nome, vel: nova.vel, tipos: [...nova.tipos], golpes: nova.golpes.map(golpeVivo), hist: [], cont: {}, afinidades: undefined });
    log(j, `${antes} evoluiu para ${nova.nome}!`);
  } else {
    if (c.pedra) gastar(j, 'Evolution Stone');
    const d = lerDominado(m.id);
    trocaHp(m, d.hp);
    m.vel = d.vel;
    m.golpes = m.golpes.map((g, i) => (d.golpes[i] ? { ...g, efeito: d.golpes[i]! } : g));
    m.dominado = true;
    m.passiva = d.passiva;
    log(j, `${m.nome} foi Dominado! A linha evolutiva termina aqui.`);
  }
}

function acaoDeMapa(j: Jogo, a: Acao) {
  if (a.t === 'evoluir' || a.t === 'dominar') {
    if (j.combate) erro('Termine o confronto primeiro.');
    progredir(j, a);
    return;
  }
  if (a.t === 'liberar') {
    if (!j.liberar) erro('Não há Pokémon para liberar agora.');
    const m = j.equipe[a.idx] ?? erro('Pokémon inválido.');
    j.equipe.splice(a.idx, 1);
    j.liberar = false;
    log(j, `${m.nome} foi liberado.`);
    talvezNovaRodada(j);
    return;
  }
  exigeForaDeCombate(j);
  switch (a.t) {
    case 'passar': {
      j.acoes = 0;
      log(j, 'Turno encerrado.');
      break;
    }
    case 'rota': {
      const r = j.rotas[a.rota - 1] ?? erro('Rota inválida.');
      const id = r.vagas[a.vaga] ?? erro('Não há treinador nessa vaga.');
      const t = DADOS.rotas[liderDaArea(j)].find((x) => x.id === id)!;
      gastarAcao(j);
      log(j, `${t.nome} desafiou você!`);
      iniciarCombate(j, 'rota', t.pokemon.slice(0, j.area).map(deAuto).map((p) => {
        // ajuste do autor: treinadores de Rota mais fracos no começo (HP × fator da Área)
        const f = REGRAS.ajustes.hpTreinadorRota[j.area - 1] ?? 1;
        p.hp = p.hpMax = Math.max(1, Math.round(p.hp * f));
        return p;
      }), { local: a.rota as 1 | 2, origem: id, vaga: a.vaga });
      break;
    }
    case 'explorar':
    case 'selvagem': {
      if (!j.capturas[a.area - 1]) erro('Área de captura inválida.');
      if (j.rotas[a.area - 1].vagas.some(Boolean)) {
        if (!j.idaLivre[a.area - 1]) erro(`Derrote os 3 treinadores da Rota ${a.area} para chegar à área de captura.`);
        j.idaLivre[a.area - 1] = false;
        log(j, `Primeira ida à área de captura ${a.area}: você passou pela Rota sem enfrentar ninguém.`);
      }
      let idx: number;
      if (a.t === 'explorar') {
        const n = revelar(j, a.area - 1);
        if (n === null) erro('Não há mais Pokémon nessa área.');
        idx = n!;
        log(j, `Um ${carta(j.capturas[a.area - 1].reveladas[idx].id).nome} selvagem apareceu!`);
      } else {
        idx = a.idx;
        if (!j.capturas[a.area - 1].reveladas[idx]) erro('Esse Pokémon não está na área.');
      }
      const s: Selvagem = j.capturas[a.area - 1].reveladas[idx];
      gastarAcao(j);
      const ini = deCarta(s.id, s.hp);
      ini.status = s.status;
      if (ini.hp <= 0) erro('Esse Pokémon está sem HP.');
      iniciarCombate(j, 'selvagem', [ini], { local: a.area as 1 | 2, selvagem: idx });
      break;
    }
    case 'centro': {
      const preco = a.alvo === 'equipe' ? REGRAS.areas.curaEquipe[escala(j)] : REGRAS.areas.curaPokemon[escala(j)];
      if (j.dinheiro < preco) erro(`A cura custa ₽${preco}.`);
      const alvos = a.alvo === 'equipe' ? j.equipe : [j.equipe[a.alvo] ?? erro('Pokémon inválido.')];
      j.dinheiro -= preco;
      for (const m of alvos) { m.hp = m.hpMax; m.status = null; }
      gastarAcao(j);
      log(j, a.alvo === 'equipe' ? `Equipe curada por ₽${preco}.` : `${alvos[0].nome} curado por ₽${preco}.`);
      break;
    }
    case 'mart': {
      if (!a.vagas.length) erro('Escolha pelo menos 1 item.');
      const nomes = a.vagas.map((v) => j.mart.vagas[v] ?? erro('Essa vaga está vazia.'));
      const total = nomes.reduce((s, n) => s + ITEM.get(n)!.preco, 0);
      if (j.dinheiro < total) erro(`Total de ₽${total}: dinheiro insuficiente.`);
      const novos = nomes.filter(contaNoLimite).length;
      if (itensDeCombate(j) + novos > limiteItens(j)) erro(`Limite de ${limiteItens(j)} itens de combate nesta Área.`);
      for (const v of a.vagas) j.mart.vagas[v] = null;
      nomes.forEach((n) => guardar(j, n));
      j.dinheiro -= total;
      gastarAcao(j);
      log(j, `Comprou ${nomes.join(', ')} por ₽${total}.`);
      break;
    }
    case 'item': {
      usarItemEm(j, a.item, j.equipe[a.alvo] ?? erro('Pokémon inválido.'));
      gastarAcao(j);
      break;
    }
    case 'equipamento': {
      const item = ITEM.get(a.item);
      if (item?.categoria !== 'Equipamento de Exploração') erro(`${a.item} não é um Equipamento de Exploração.`);
      if (j.rotas[a.area - 1]?.vagas.some(Boolean)) erro(`A Rota ${a.area} ainda tem treinadores.`);
      const tipo = TIPO_EQUIPAMENTO[a.item];
      const area = j.capturas[a.area - 1];
      const k = area.baralho.findIndex((id) => carta(id).tipos.includes(tipo));
      gastar(j, a.item);
      gastarAcao(j);
      if (k < 0) { log(j, `${a.item} não encontrou nada.`); break; }
      const [achado] = area.baralho.splice(k, 1);
      area.baralho = embaralhar(j, area.baralho);
      area.baralho.unshift(achado);
      revelar(j, a.area - 1);
      log(j, `${a.item} encontrou ${carta(achado).nome}!`);
      if (!j.inventario[a.item]) j.mart.baralho.push(a.item); // depois do 2º uso, volta ao Mercado
      break;
    }
    case 'ginasio': {
      const g = escala(j);
      const min = REGRAS.areas.ginasioPrestigioMin[g];
      const taxa = REGRAS.areas.ginasioTaxa[g];
      if (j.prestigio < min) erro(`O Ginásio exige ${min} de Prestígio (você tem ${j.prestigio}).`);
      if (j.dinheiro < taxa) erro(`A taxa do Ginásio é ₽${taxa}.`);
      const lider = DADOS.lideres.find((l) => l.nome === liderDaArea(j))!;
      j.dinheiro -= taxa;
      gastarAcao(j);
      log(j, `${lider.nome} aceitou o desafio!`);
      iniciarCombate(j, 'ginasio', lider.equipe.slice(0, j.area).map(de4), { origem: lider.nome, itensInimigo: [...lider.itens[g]] });
      break;
    }
    default:
      erro('Essa ação só existe dentro de um confronto.');
  }
  if (j.combate?.fim) terminarCombate(j);
  talvezNovaRodada(j);
}

const TIPO_EQUIPAMENTO: Record<string, Lutador['tipos'][number]> = {
  'Fishing Rod': 'water', 'Thermal Detector': 'fire', 'Botanical Kit': 'grass', 'Voltage Detector': 'electric',
  'Geological Kit': 'rock', 'Excavation Kit': 'ground', 'Psychic Sensor': 'psychic', 'Silph Scope': 'ghost', 'Bug Net': 'bug',
  'Sample Kit': 'poison', Binoculars: 'flying', 'Training Belt': 'fighting', 'Thermal Sensor': 'ice', 'Poké Radar': 'normal', 'Dragon Radar': 'dragon',
};

/** Tabela de captura (§7): rolagem mínima pela faixa de HP e pela Ball */
export function chanceCaptura(alvo: Lutador, ball: string): { min: number; motivo?: string } {
  if (ball === 'Master Ball') return { min: 1 };
  const est = carta(alvo.id).estagio;
  const ordem = ['Poké Ball', 'Great Ball', 'Ultra Ball'];
  const minimo = ordem.indexOf(['Poké Ball', 'Great Ball', 'Ultra Ball'][est - 1]);
  if (ordem.indexOf(ball) < minimo) return { min: 7, motivo: `${alvo.nome} precisa de ${ordem[minimo]} ou melhor.` };
  const pct = (alvo.hp / alvo.hpMax) * 100;
  const faixa = REGRAS.captura.faixas.findIndex(([a, b]) => pct >= a - 0.5 && pct <= b + 0.5);
  const col = ball === 'Poké Ball' ? REGRAS.captura.poke : ball === 'Great Ball' ? REGRAS.captura.great : REGRAS.captura.ultra;
  let min = col[faixa < 0 ? col.length - 1 : faixa];
  if ((alvo.status?.tipo === 'sono' || alvo.status?.tipo === 'paralisia') && est <= 2) min -= REGRAS.captura.bonusSonoParalisia;
  return { min: Math.max(2, min) };
}

function acaoDeCombate(j: Jogo, a: Acao) {
  const c = j.combate!;
  if (c.aguardandoTroca && a.t !== 'trocar' && a.t !== 'render') erro('Escolha quem entra no lugar do Pokémon nocauteado.');
  switch (a.t) {
    case 'golpe': {
      destravarGolpes(j, 'j');
      const g = golpesAtuais(ativo(j, 'j'), c.vj)[a.i] ?? erro('Golpe inválido.');
      const motivo = golpeBloqueado(j, 'j', g);
      if (motivo) erro(`${g.nome} ${motivo}.`);
      rodadaComGolpe(j, a.i);
      break;
    }
    case 'trocar': {
      const m = j.equipe[a.idx] ?? erro('Pokémon inválido.');
      if (a.idx === c.j && !c.aguardandoTroca) erro(`${m.nome} já está no confronto.`);
      if (m.hp <= 0) erro(`${m.nome} está nocauteado.`);
      const livre = c.aguardandoTroca;
      if (!livre && !podeTrocarVoluntario(j)) erro(`${ativo(j, 'j').nome} está preso e não pode trocar.`);
      trocarAtivo(j, a.idx);
      if (!livre) inimigoAge(j);
      break;
    }
    case 'usarItem': {
      usarItemEm(j, a.item, j.equipe[a.alvo] ?? erro('Pokémon inválido.'));
      inimigoAge(j);
      break;
    }
    case 'fugir': {
      if (c.tipo === 'ginasio') erro('Não é possível fugir de um Ginásio; só se render.');
      const r = d6(j);
      const garantida = REGRAS.ajustes.primeiraFugaGarantida && !c.tentouFugir;
      c.tentouFugir = true;
      if (garantida) { log(j, 'Primeira tentativa de fuga do confronto: você fugiu!'); c.fim = 'fuga'; break; }
      if (r >= REGRAS.fuga.selvagem) { log(j, `Rolou ${r}: você fugiu!`); c.fim = 'fuga'; }
      else { log(j, `Rolou ${r}: não conseguiu fugir.`); inimigoAge(j); }
      break;
    }
    case 'capturar': {
      if (c.tipo !== 'selvagem') erro('Só Pokémon selvagens podem ser capturados.');
      if (!BALLS.includes(a.ball)) erro('Escolha uma Ball.');
      if (!j.inventario[a.ball]) erro(`Você não tem ${a.ball}.`);
      const alvo = ativo(j, 'i');
      const ch = chanceCaptura(alvo, a.ball);
      if (ch.motivo) erro(ch.motivo);
      gastar(j, a.ball);
      const r = a.ball === 'Master Ball' ? 6 : d6(j);
      if (r >= ch.min) {
        log(j, a.ball === 'Master Ball' ? `Master Ball: ${alvo.nome} capturado!` : `Rolou ${r} (precisava ${ch.min}+): ${alvo.nome} capturado!`);
        const m = membroNovo(j, alvo.id, alvo.hp);
        m.status = alvo.status;
        j.equipe.push(m);
        (ativo(j, 'j') as Membro).cont.capturasAjudadas = ((ativo(j, 'j') as Membro).cont.capturasAjudadas ?? 0) + 1;
        c.fim = 'captura';
      } else {
        log(j, `Rolou ${r} (precisava ${ch.min}+): ${alvo.nome} escapou!`);
        inimigoAge(j);
      }
      break;
    }
    case 'render': {
      if (c.tipo !== 'ginasio') erro('A Rendição só vale em Ginásio e Arena.');
      if (j.rendicao <= 0) erro('Você já usou sua única Rendição.');
      j.rendicao--;
      c.fim = 'rendicao';
      break;
    }
    default:
      erro('Termine o confronto primeiro.');
  }
  verificaKO(j);
  if (c.fim) terminarCombate(j);
}
