// Motor do jogo: solo e multijogador local. Preparação, turnos de 3 ações, mapas das Áreas, Centro, Mart,
// captura, Ginásio, Arena, Equipe Rocket, Giovanni, Eventos, Contratos, lendários, Elite e duelo final.
// Funções puras: cada ação recebe o jogo e devolve uma cópia nova (o original não muda).
import { carta, DADOS, REGRAS, type Golpe, type Pokemon4, type PokemonAuto } from '../data';
import {
  anotaAdversario, anotaEstado, ativo, destravarGolpes, verificaImpasse, golpeBloqueado, golpesAtuais, inimigoAge, podeTrocarVoluntario, rodadaComGolpe, trocarAtivo, verificaKO, volatilNovo, aoEntrar,
} from './combate';
import { lerEfeito } from './efeitos';
import { lerDominado } from './dominado';
import { afinidadesEevee, condicao, cumprida, type Condicao } from './progressao';
import { PESSOAIS, type AreaCaptura, type Modo, type Combate, type GolpeVivo, type Jogador, type Jogo, type LocalG, type Lutador, type Membro, type Selvagem, type Stats, type TipoCombate } from './estado';
import { aplicarPendente, comprarEvento, premioGinasio, verificarContratos, ativarContrato } from './eventos';
import { d6, embaralhar } from './sorte';

export class ErroRegra extends Error {}
export const erro = (msg: string): never => { throw new ErroRegra(msg); };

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
  | { t: 'arena' }
  | { t: 'giovanni'; pagar?: LocalG }
  | { t: 'investigar' }
  | { t: 'procurar' }
  | { t: 'encontro'; k: number }
  | { t: 'mewtwo' }
  | { t: 'elite' }
  | { t: 'contrato'; idx: number }
  | { t: 'escolher'; k: number }
  | { t: 'encerrar' }
  | { t: 'passar' }
  | { t: 'liberar'; idx: number }
  // Progressão (§8): não gastam ação; fora do confronto
  | { t: 'evoluir'; idx: number; para: number }
  | { t: 'dominar'; idx: number }
  // dentro do confronto (não gastam ações do turno)
  // rival: no duelo final, a escolha do outro jogador (índice do golpe ou nome do item)
  | { t: 'golpe'; i: number; rival?: number | string }
  | { t: 'trocar'; idx: number; rival?: number | string }
  | { t: 'usarItem'; item: string; alvo: number; rival?: number | string }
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

export const deCarta = (id: number, hp?: number): Lutador => {
  const c = carta(id);
  return { id, nome: c.nome, hp: hp ?? c.hp, hpMax: c.hp, vel: c.vel, tipos: [...c.tipos], golpes: c.golpes.map(golpeVivo), status: null };
};
export const deAuto = (p: PokemonAuto): Lutador => ({
  id: p.id, nome: p.nome, hp: p.hp, hpMax: p.hp, vel: p.vel, tipos: [...p.tipos], golpes: [{ ...golpeVivo(p.golpe), assinatura: true }], status: null,
});
export const de4 = (p: Pokemon4): Lutador => ({
  id: p.id, nome: p.nome, hp: p.hp, hpMax: p.hp, vel: p.vel, tipos: [...p.tipos], golpes: p.golpes.map(golpeVivo), status: null,
});

// ---------------------------------------------------------------- preparação

export interface JogadorNovo { nome: string; inicial: number; retrato?: string }
export interface Opcoes { semente: number; inicial?: number; nome?: string; lideres?: string[]; jogadores?: JogadorNovo[]; modo?: Modo; limite?: number }

const ACEL = () => REGRAS.modos.acelerada;
/** Prestígio mínimo do Ginásio (Jornada acelerada pede menos) */
export const prestigioMinGinasio = (j: Pick<Jogo, 'modo'>, g: number) => (j.modo === 'acelerada' ? ACEL().ginasioPrestigioMin : REGRAS.areas.ginasioPrestigioMin)[Math.min(g, 2)];

const clonar = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
export const log = (j: Jogo, s: string) => j.log.push(s);
export const liderDaArea = (j: Jogo) => j.lideres[Math.min(j.area, 3) - 1];
const RETRATOS = ['red', 'leaf', 'blue', 'acetrainer'];

/** Baralho do Mart: cada item na quantidade do banco; Master Ball tem 1 cópia no Mart (a outra é da Arena); equipamentos, 1 cópia. */
function baralhoMart(): string[] {
  const b: string[] = [];
  for (const i of DADOS.itens) {
    const n = i.nome === 'Master Ball' ? 1 : i.categoria === 'Item' ? i.quantidade : 1;
    for (let k = 0; k < n; k++) b.push(i.nome);
  }
  return b;
}

export const statsNovos = (): Stats => ({
  vitorias: 0, vitoriasRota: 0, vitoriasArena: 0, vitoriasRocket: 0, compras: 0, itensUsados: 0, capturas: 0, capturasBoas: 0,
  evolucoes: 0, dominios: 0, vitoriasTipo: {}, tiposPorVitoria: [],
});

/** Cria o mapa da Área do jogador da vez (Rotas e áreas de captura do Líder daquela Área) */
function criarMapa(j: Jogo) {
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
}

/** Guarda o mapa da Área atual (os mapas são compartilhados entre os jogadores da mesma Área) */
function guardarMapa(j: Jogo) {
  if (j.rotas.length) j.mapas[j.area] = { rotas: j.rotas, capturas: j.capturas };
  j.rotas = []; j.capturas = [];
}
function abrirMapa(j: Jogo) {
  const m = j.mapas[j.area];
  if (m) { j.rotas = m.rotas; j.capturas = m.capturas; delete j.mapas[j.area]; }
  else criarMapa(j);
}

/** O jogador da vez chega numa Área (no começo e depois de cada Insígnia) */
function entrarArea(j: Jogo) {
  abrirMapa(j);
  j.prestigio = 0;
  j.idaLivre = [true, true];
  log(j, `Área ${j.area}: Ginásio de ${liderDaArea(j)}.`);
}

/** Todos os mapas abertos (o da vez no topo e os guardados) */
export const todosMapas = (j: Jogo) => [{ rotas: j.rotas, capturas: j.capturas }, ...Object.values(j.mapas)].filter((m) => m.rotas.length);

/** Dados do jogador k (o da vez está no topo do Jogo) */
export const jogador = (j: Jogo, k: number): Jogador => (k === j.vez ? j : j.jogadores[k]);
const salvar = (j: Jogo) => {
  const o: Record<string, unknown> = {};
  for (const k of PESSOAIS) o[k] = (j as unknown as Record<string, unknown>)[k];
  j.jogadores[j.vez] = clonar(o) as unknown as Jogador;
};
function trocarPara(j: Jogo, k: number) {
  guardarMapa(j);
  salvar(j);
  Object.assign(j, clonar(j.jogadores[k]));
  j.vez = k;
  abrirMapa(j);
}

function jogadorNovo(j: Jogo, p: JogadorNovo, k: number) {
  if (!REGRAS.iniciais.includes(p.inicial)) erro('Escolha Bulbasaur, Charmander ou Squirtle.');
  Object.assign(j, {
    nome: p.nome, fase: 'jogando', area: 1, acoes: REGRAS.acoesPorTurno, dinheiro: j.modo === 'acelerada' ? ACEL().dinheiroInicial : REGRAS.dinheiroInicial, prestigio: 0, insignias: [],
    rendicao: REGRAS.rendicoes, equipe: [], inventario: {}, liberar: false, idaLivre: [true, true], stats: statsNovos(),
    pess: { turnos: 1, encontros: [], eliteIdx: 0 }, perdido: null, retrato: p.retrato ?? RETRATOS[k % RETRATOS.length],
    contratos: j.contratosBaralho.splice(0, 2).map((id) => ({ id, concluido: null, ativado: false })),
  });
  j.equipe.push(membroNovo(j, p.inicial));
  for (const [n, q] of Object.entries(REGRAS.ajustes.inventarioInicial)) j.inventario[n] = q;
  j.vez = k;
  salvar(j);
}

export function novoJogo(o: Opcoes): Jogo {
  const lista = o.jogadores ?? [{ nome: o.nome || 'Treinador', inicial: o.inicial ?? 0 }];
  if (lista.length < 1 || lista.length > 4) erro('De 1 a 4 jogadores.');
  const j = {
    v: 1, sorte: o.semente >>> 0, rodada: 1, lideres: [], rotas: [], capturas: [], mart: { baralho: [], vagas: [] }, combate: null,
    proximoUid: 1, confrontos: 0, log: [], jogadores: [], vez: 0, mapas: {}, eventos: [], especiais: [], contratosBaralho: [],
    modo: o.modo ?? 'normal', limite: o.modo === 'rodadas' ? o.limite ?? 20 : null, arena: [[], [], []], recompensasArena: [], giovanni: null, globais: {}, conquistas: {}, pendentes: [], fim: null, maisApto: null, finalistas: [],
  } as unknown as Jogo;
  j.lideres = o.lideres ?? embaralhar(j, DADOS.lideres.map((l) => l.nome)).slice(0, 3);
  j.mart.baralho = embaralhar(j, baralhoMart());
  j.mart.vagas = Array.from({ length: REGRAS.mercado.slots }, () => j.mart.baralho.shift() ?? null);
  j.eventos = embaralhar(j, DADOS.eventos.map((e) => e.id));
  j.especiais = embaralhar(j, DADOS.eventosEspeciais.map((e) => e.id));
  j.contratosBaralho = embaralhar(j, DADOS.contratos.map((c) => c.id));
  j.arena = [1, 2, 3].map((e) => embaralhar(j, DADOS.arena.filter((t) => t.etapa === e).map((t) => t.id)));
  j.recompensasArena = embaralhar(j, Object.entries(REGRAS.baralhoRecompensaArena).flatMap(([n, q]) => Array(q).fill(n)));
  lista.forEach((p, k) => jogadorNovo(j, p, k));
  Object.assign(j, clonar(j.jogadores[0]));
  j.vez = 0;
  for (const p of lista) log(j, `${lista.length > 1 ? `${p.nome}: ` : ''}a jornada começa com ${carta(p.inicial).nome}!`);
  entrarArea(j);
  return j;
}

// ---------------------------------------------------------------- cópias (§34)

/** Cópias da espécie ainda livres: total menos as que estão na equipe e nos baralhos/áreas de captura. */
export function copiasLivres(j: Jogo, id: number): number {
  let uso = 0;
  const pessoas = j.jogadores?.length ? j.jogadores.map((_, k) => jogador(j, k)) : [j];
  for (const p of pessoas) uso += (p.equipe ?? []).filter((m) => m.id === id).length + (p.perdido?.id === id ? 1 : 0);
  for (const m of todosMapas(j)) for (const a of m.capturas) uso += a.baralho.filter((x) => x === id).length + a.reveladas.filter((x) => x.id === id).length;
  return carta(id).copias - uso;
}

// ---------------------------------------------------------------- inventário

export const ITEM = new Map(DADOS.itens.map((i) => [i.nome, i]));
const BALLS = ['Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball'];
/** Balls, Evolution Stone e equipamentos não contam no limite de itens de combate */
export const contaNoLimite = (nome: string) => ITEM.get(nome)?.categoria === 'Item' && !BALLS.includes(nome) && nome !== 'Evolution Stone';
export const itensDeCombate = (j: Jogo) => Object.entries(j.inventario).reduce((s, [n, q]) => s + (contaNoLimite(n) ? q : 0), 0);
export const limiteItens = (j: Jogo) => (j.fase === 'elite' || j.fase === 'campeao' ? REGRAS.areas.limiteItensElite : REGRAS.areas.limiteItens[j.area - 1]);

export function guardar(j: Jogo, nome: string) {
  const i = ITEM.get(nome);
  j.inventario[nome] = (j.inventario[nome] ?? 0) + (i?.categoria === 'Equipamento de Exploração' ? i.quantidade : 1);
}
export function gastar(j: Jogo, nome: string) {
  if (!j.inventario[nome]) erro(`Você não tem ${nome}.`);
  if (--j.inventario[nome] <= 0) delete j.inventario[nome];
}

/** Ganha um item de recompensa; item de combate acima do limite fica para trás */
export function ganhar(j: Jogo, nome: string) {
  if (contaNoLimite(nome) && itensDeCombate(j) >= limiteItens(j)) { log(j, `Mochila cheia: ${nome} ficou para trás.`); return; }
  guardar(j, nome);
  log(j, `Recebeu ${nome}.`);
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
  j.stats.itensUsados++;
}

// ---------------------------------------------------------------- turno e rodada

function gastarAcao(j: Jogo) {
  j.acoes--;
}

const vivo = (p: Jogador) => p.fase === 'jogando' || p.fase === 'elite';

/** Fim do turno do jogador da vez: passa a vez; ao voltar ao primeiro jogador, começa nova rodada. */
export function talvezNovaRodada(j: Jogo) {
  if (j.combate || j.liberar || j.pendentes.length || j.fim) return;
  if (vivo(j) && j.acoes > 0) return;
  salvar(j);
  verificarFim(j);
  if (j.fim || j.combate) return;
  const n = j.jogadores.length;
  let k = j.vez;
  let voltou = false;
  do { k = (k + 1) % n; if (k === 0) voltou = true; } while (!vivo(j.jogadores[k]) && k !== j.vez);
  if (!vivo(j.jogadores[k])) return;
  if (k !== j.vez) trocarPara(j, k);
  if (voltou) novaRodada(j);
  j.acoes = REGRAS.acoesPorTurno;
  j.pess.turnos++;
  if (n > 1) log(j, `Vez de ${j.nome}.`);
}

/** Nova rodada: Mart repõe vagas vazias; a cada 3 rodadas, Rotas e áreas de captura de todos os mapas recebem reforço. */
function novaRodada(j: Jogo) {
  if (j.limite && j.rodada >= j.limite) { fimPorLimite(j); return; }
  j.rodada++;
  j.mart.vagas = j.mart.vagas.map((v) => v ?? j.mart.baralho.shift() ?? null);
  if ((j.rodada - 1) % REGRAS.reabastecerACadaRodadas === 0) {
    for (const m of todosMapas(j)) {
      m.rotas.forEach((r) => { r.vagas = r.vagas.map((v) => v ?? r.baralho.shift() ?? null); });
      m.capturas.forEach((a) => revelarEm(j, a));
    }
    log(j, 'As Rotas foram reabastecidas e novos Pokémon selvagens apareceram.');
  }
  log(j, `Rodada ${j.rodada}.`);
}

/** Pontuação no Limite de rodadas: Campeão > etapa da Elite > Insígnias > Prestígio > dinheiro; eliminados por último */
export function placar(p: Jogador): number[] {
  return [p.fase === 'eliminado' ? 0 : 1, p.fase === 'campeao' ? 1 : 0, p.pess.eliteIdx, p.insignias.length, p.prestigio, p.dinheiro];
}
const comparaPlacar = (a: number[], b: number[]) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i]; return 0; };
export const classificacao = (j: Jogo) => j.jogadores.map((_, k) => k).sort((a, b) => comparaPlacar(placar(jogador(j, a)), placar(jogador(j, b))));

function fimPorLimite(j: Jogo) {
  salvar(j);
  const ordem = classificacao(j);
  const top = jogador(j, ordem[0]);
  const solo = j.jogadores.length === 1;
  // no solo, só vence quem virou Campeão dentro do limite
  const vencedor = solo ? (top.fase === 'campeao' ? 0 : null) : top.fase === 'eliminado' ? null : ordem[0];
  log(j, `Fim da rodada ${j.limite}: acabou o tempo!`);
  j.fim = { tipo: 'limite', vencedor };
}

/** Fim da partida, Treinador Mais Apto e duelo final */
function verificarFim(j: Jogo) {
  const n = j.jogadores.length;
  const vivos = j.jogadores.map((p, k) => (vivo(p) ? k : -1)).filter((k) => k >= 0);
  const campeoes = j.jogadores.map((p, k) => (p.fase === 'campeao' ? k : -1)).filter((k) => k >= 0);
  if (n > 1 && j.maisApto === null && vivos.length + campeoes.length === 1) {
    j.maisApto = [...vivos, ...campeoes][0];
    log(j, `${j.jogadores[j.maisApto].nome} é o Treinador Mais Apto!`);
  }
  if (vivos.length) return;
  if (campeoes.length === 1) j.fim = { tipo: 'campeao', vencedor: campeoes[0] };
  else if (campeoes.length > 1) { j.finalistas = campeoes; iniciarDuelo(j); }
  else j.fim = { tipo: n > 1 && j.maisApto !== null ? 'maisApto' : 'eliminados', vencedor: j.maisApto };
}

/** Duelo final (§15): até 4 Pokémon, 5 itens de combate; equipes curadas antes */
function iniciarDuelo(j: Jogo) {
  const [a, b] = j.finalistas;
  if (j.vez !== a) trocarPara(j, a);
  const rival = j.jogadores[b];
  for (const m of j.equipe) { m.hp = m.hpMax; m.status = null; }
  const inimigos: Lutador[] = rival.equipe.slice(0, 4).map((m) => ({ ...clonar(m), hp: m.hpMax, status: null }));
  const itens = Object.entries(rival.inventario).flatMap(([nome, q]) => (contaNoLimite(nome) ? Array(q).fill(nome) : [])).slice(0, REGRAS.areas.limiteItensElite);
  log(j, `Duelo final: ${j.nome} contra ${rival.nome}!`);
  iniciarCombate(j, 'duelo', inimigos, { origem: rival.nome, automatico: false, itensInimigo: itens, duelo: { rival: b, escolha: null }, fugaMin: null });
}

/** Revela o próximo selvagem da área; com 5 na fila, o mais antigo foge e volta ao baralho. */
export function revelarEm(j: Jogo, a: AreaCaptura): number | null {
  const id = a.baralho.shift();
  if (id === undefined) return null;
  return colocarRevelado(j, a, { id, hp: carta(id).hp, status: null });
}
export function colocarRevelado(j: Jogo, a: AreaCaptura, s: Selvagem): number {
  a.reveladas.push(s);
  if (a.reveladas.length > REGRAS.selvagensVisiveis) {
    const fugiu = a.reveladas.shift()!;
    a.baralho = embaralhar(j, [...a.baralho, fugiu.id]);
    log(j, `${carta(fugiu.id).nome} fugiu da área de captura.`);
  }
  return a.reveladas.length - 1;
}
export const revelar = (j: Jogo, k: number) => revelarEm(j, j.capturas[k]);

// ---------------------------------------------------------------- confronto

export function iniciarCombate(j: Jogo, tipo: TipoCombate, inimigos: Lutador[], extra: Partial<Combate>) {
  const idx = j.equipe.findIndex((p) => p.hp > 0);
  if (idx < 0) erro('Todos os seus Pokémon estão nocauteados. Vá ao Poké Center.');
  j.combate = {
    tipo, local: null, origem: null, vaga: null, selvagem: null, inimigos, automatico: tipo === 'rota' || tipo === 'selvagem', itensInimigo: [],
    fugaMin: tipo === 'rota' || tipo === 'selvagem' ? REGRAS.fuga.selvagem : null,
    ai: 0, j: idx, vj: volatilNovo(), vi: volatilNovo(), aguardandoTroca: false, rodada: 1, fim: null,
    participantes: [j.equipe[idx].uid], kosSofridos: 0, numero: ++j.confrontos, reg: {}, ordem: null, acoesInimigo: 0, adormecidos: [], ...extra,
  };
  aoEntrar(j, 'j');
  aoEntrar(j, 'i');
  anotaAdversario(j);
  anotaEstado(j);
  verificaImpasse(j);
}

const escala = (j: Jogo) => Math.min(j.area, 3) - 1;

/** Kuhn: maior número de tipos distintos escolhendo 1 tipo por Pokémon em cada vitória (Treinador Versátil) */
export function tiposDistintos(vitorias: string[][][]): number {
  const slots = vitorias.flat();
  const dono: Record<string, number> = {};
  const tenta = (s: number, visto: Set<string>): boolean => {
    for (const t of slots[s]) {
      if (visto.has(t)) continue;
      visto.add(t);
      if (dono[t] === undefined || tenta(dono[t], visto)) { dono[t] = s; return true; }
    }
    return false;
  };
  let n = 0;
  for (let s = 0; s < slots.length; s++) if (tenta(s, new Set())) n++;
  return n;
}

function terminarCombate(j: Jogo) {
  const c = j.combate!;
  const fim = c.fim!;
  if (c.tipo === 'duelo') { fimDuelo(j, c); return; }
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
  if (fim === 'vitoria') {
    const part = c.participantes.map((u) => j.equipe.find((p) => p.uid === u)).filter(Boolean) as Membro[];
    j.stats.vitorias++;
    for (const t of new Set(part.flatMap((p) => p.tipos))) j.stats.vitoriasTipo[t] = (j.stats.vitoriasTipo[t] ?? 0) + 1;
    j.stats.tiposPorVitoria.push(part.map((p) => [...p.tipos]));
    // Oportunidade de Treino: +1 participação para a progressão de 1 Pokémon
    if (j.pess.treino !== undefined) {
      const m = j.equipe.find((p) => p.uid === j.pess.treino);
      const r = c.reg[j.pess.treino] ?? c.reg[c.participantes[0]];
      if (m && r) { m.hist.push({ ...clonar(r), especie: m.id, venceu: true }); log(j, `Oportunidade de Treino: ${m.nome} ganhou +1 participação.`); }
      delete j.pess.treino;
    }
  }
  if (c.tipo === 'selvagem') {
    if (c.especial === 'mewtwo') {
      j.pess.mewtwo = true;
      if (fim !== 'captura') log(j, 'Mewtwo desapareceu na caverna.');
    } else if (c.local !== null) {
      const a = j.capturas[c.local - 1];
      const s = a.reveladas[c.selvagem!];
      const ini = c.inimigos[0];
      if (fim === 'captura') a.reveladas.splice(c.selvagem!, 1);
      else if (fim === 'vitoria' || s.lendario) {
        a.reveladas.splice(c.selvagem!, 1);
        a.baralho = embaralhar(j, [...a.baralho, s.id]);
        log(j, s.lendario ? `${ini.nome} escapou e voltou a se esconder na área.` : `${ini.nome} foi derrotado e voltou para a natureza.`);
      } else { s.hp = ini.hp; s.status = ini.status; }
    }
  }
  if (c.tipo === 'rota' && fim === 'vitoria') {
    const t = DADOS.rotas[liderDaArea(j)].find((x) => x.id === c.origem)!;
    const r = { ...t.recompensa[escala(j)] };
    if (j.modo === 'acelerada') r.prestigio += ACEL().prestigioExtraRota;
    j.dinheiro += r.dinheiro;
    j.prestigio += r.prestigio;
    j.stats.vitoriasRota++;
    for (const m of j.equipe) m.cont.prestigio = (m.cont.prestigio ?? 0) + r.prestigio;
    j.rotas[c.local! - 1].vagas[c.vaga!] = null;
    log(j, `Vitória sobre ${t.nome}! +₽${r.dinheiro} e +${r.prestigio} de Prestígio.`);
  }
  if (c.tipo === 'arena') {
    if (fim === 'vitoria') {
      const t = DADOS.arena.find((x) => x.id === c.origem)!;
      j.arena[c.etapa! - 1] = j.arena[c.etapa! - 1].filter((id) => id !== t.id);
      j.dinheiro += t.premio;
      j.stats.vitoriasArena++;
      log(j, `Vitória na Arena sobre ${t.nome}! +₽${t.premio}.`);
      cartaRecompensaArena(j);
    } else if (fim === 'rendicao') log(j, 'Rendição na Arena: sem recompensa.');
  }
  if (c.tipo === 'rocket' && fim === 'vitoria') {
    j.stats.vitoriasRocket++;
    if (c.giovanni) { j.giovanni = null; log(j, 'Giovanni foi derrotado e saiu do mapa!'); }
    j.dinheiro += c.premio?.dinheiro ?? 0;
    log(j, `A Equipe Rocket foi vencida! +₽${c.premio?.dinheiro ?? 0}.`);
    for (const i of c.premio?.itens ?? []) ganhar(j, i);
  }
  if (c.tipo === 'ginasio') fimGinasio(j, c);
  if (c.tipo === 'elite' && fim === 'vitoria') {
    j.pess.eliteIdx++;
    log(j, `Elite: ${c.origem} foi vencido (${j.pess.eliteIdx}/3).`);
    if (j.pess.eliteIdx >= 3) { j.fase = 'campeao'; log(j, `${j.jogadores.length > 1 ? j.nome : 'Você'} completou a Elite e é Campeão de Kanto!`); }
  }
  if (fim === 'derrota') {
    j.fase = 'eliminado';
    log(j, j.jogadores.length > 1 ? `Todos os Pokémon de ${j.nome} foram nocauteados. A jornada dele(a) terminou.` : 'Todos os seus Pokémon foram nocauteados. A jornada terminou.');
  }
  j.ultimo = clonar(c);
  j.ultimo.quem = clonar({ equipe: j.equipe, nome: j.nome, retrato: j.retrato, inventario: j.inventario, rendicao: j.rendicao });
  j.combate = null;
  if (j.equipe.length > REGRAS.equipeMax) j.liberar = true;
  talvezNovaRodada(j);
}

function fimDuelo(j: Jogo, c: Combate) {
  const a = j.vez;
  const b = c.duelo!.rival;
  const total = (l: Lutador[]) => l.reduce((s, p) => s + Math.max(0, p.hp), 0);
  const venceA = c.fim === 'vitoria' || (c.fim === 'empate' && total(j.equipe) >= total(c.inimigos));
  const vencedor = venceA ? a : b;
  const perdedor = venceA ? b : a;
  log(j, `${jogador(j, vencedor).nome} venceu o duelo contra ${jogador(j, perdedor).nome}!`);
  j.ultimo = clonar(c);
  j.ultimo.quem = clonar({ equipe: j.equipe, nome: j.nome, retrato: j.retrato, inventario: j.inventario, rendicao: j.rendicao });
  j.combate = null;
  j.finalistas = [vencedor, ...j.finalistas.filter((k) => k !== a && k !== b)];
  if (j.finalistas.length === 1) { salvar(j); j.fim = { tipo: 'campeao', vencedor }; return; }
  iniciarDuelo(j);
}

/** Carta do baralho de recompensa da Arena */
function cartaRecompensaArena(j: Jogo) {
  if (!j.recompensasArena.length) j.recompensasArena = embaralhar(j, Object.entries(REGRAS.baralhoRecompensaArena).flatMap(([n, q]) => Array(q).fill(n)));
  const n = j.recompensasArena.shift()!;
  log(j, `Carta de Recompensa da Arena: ${n}.`);
  if (n === 'Equipamento de Exploração') {
    const k = j.mart.baralho.findIndex((x) => ITEM.get(x)?.categoria === 'Equipamento de Exploração');
    if (k < 0) { j.dinheiro += 300; log(j, 'Nenhum equipamento disponível: +₽300.'); return; }
    ganhar(j, j.mart.baralho.splice(k, 1)[0]);
  } else ganhar(j, n);
}

/** Conquista de Ginásio: só o primeiro jogador a cumprir recebe (§12.1) */
function conquista(j: Jogo, lider: string, nome: string): boolean {
  const l = (j.conquistas[lider] ??= []);
  if (l.includes(nome)) return false;
  l.push(nome);
  return true;
}

function fimGinasio(j: Jogo, c: Combate) {
  const lider = liderDaArea(j);
  const g = escala(j);
  const rg = REGRAS.recompensasGinasio as Record<string, unknown>;
  if (c.fim === 'rendicao') {
    log(j, `Você se rendeu a ${lider}.`);
    if (conquista(j, lider, 'Segunda Chance')) { const t = (rg['Segunda Chance'] as string[])[g]; log(j, `Segunda Chance: ${t}.`); premioGinasio(j, t); }
    return;
  }
  if (c.fim === 'empate') { log(j, `Empate com ${lider}: sem Insígnia, e a taxa não volta.`); return; }
  if (c.fim !== 'vitoria') return;
  const info = DADOS.insignias.find((i) => i.lider === lider)!;
  j.insignias.push(info.nome);
  log(j, `Você venceu ${lider} e conquistou a Insígnia ${info.nome}!`);
  // a partir daqui vale a próxima Área (limite de itens e "cura útil ao próximo Ginásio")
  const premios: string[] = [];
  if (conquista(j, lider, 'Pioneiro')) premios.push(`Pioneiro: ${(rg.Pioneiro as string[])[g]}`);
  if (c.kosSofridos === 0 && conquista(j, lider, 'Vitória Perfeita')) premios.push(`Vitória Perfeita: ${(rg['Vitória Perfeita'] as Record<string, string[]>)[lider][g]}`);
  if (j.equipe.filter((p) => p.hp > 0).length >= 3 && conquista(j, lider, 'Equipe Preparada')) premios.push(`Equipe Preparada: ${(rg['Equipe Preparada'] as string[])[g]}`);
  if (j.area >= 3) {
    j.fase = 'elite';
    log(j, 'Três Insígnias! Antes da Elite, ainda dá para usar as áreas de captura desta Área. A Cura da Liga vem ao entrar na Elite.');
  } else {
    guardarMapa(j);
    j.area++;
    entrarArea(j);
  }
  for (const p of premios) { log(j, p); premioGinasio(j, p.slice(p.indexOf(': ') + 2)); }
  comprarEvento(j);
}

// ---------------------------------------------------------------- ações

const exigeForaDeCombate = (j: Jogo) => {
  if (j.fase !== 'jogando' && j.fase !== 'elite') erro('A jornada deste treinador terminou.');
  if (j.pendentes.length) erro('Resolva a carta pendente primeiro.');
  if (j.combate) erro('Termine o confronto primeiro.');
  if (j.liberar) erro('Escolha um Pokémon para liberar primeiro.');
  if (j.acoes <= 0) erro('Sem ações neste turno.');
};

export function acao(original: Jogo, a: Acao): Jogo {
  const j = clonar(original);
  j.log = [];
  j.ultimo = null;
  if (j.fim) erro('A partida terminou.');
  if (j.combate) acaoDeCombate(j, a);
  else acaoDeMapa(j, a);
  if (!j.fim) verificarContratos(j);
  if (!j.fim && original.dinheiro > 0 && jogador(j, original.vez).dinheiro <= 0) verificarFalencia(j, original.vez);
  return j;
}

/** Decisão do autor: chegar a ₽0 conta 1 falência; na 2ª, o treinador é eliminado. */
function verificarFalencia(j: Jogo, k: number) {
  const p = jogador(j, k);
  if (p.fase !== 'jogando' && p.fase !== 'elite') return;
  p.pess.falencias = (p.pess.falencias ?? 0) + 1;
  const max = REGRAS.ajustes.falenciasParaPerder;
  const quem = j.jogadores.length > 1 ? p.nome : 'Você';
  if (p.pess.falencias < max) { log(j, `${quem}: dinheiro zerado (falência ${p.pess.falencias}/${max}). Se zerar de novo, a jornada termina.`); return; }
  p.fase = 'eliminado';
  log(j, `${quem} zerou o dinheiro pela ${max}ª vez: falência! A jornada terminou.`);
  if (k === j.vez) {
    if (j.combate) { j.ultimo = clonar(j.combate); j.combate = null; }
    talvezNovaRodada(j);
  }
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
    j.stats.evolucoes++;
    log(j, `${antes} evoluiu para ${nova.nome}!`);
  } else {
    if (c.pedra) gastar(j, 'Evolution Stone');
    const d = lerDominado(m.id);
    trocaHp(m, d.hp);
    m.vel = d.vel;
    m.golpes = m.golpes.map((g, i) => (d.golpes[i] ? { ...g, efeito: d.golpes[i]! } : g));
    m.dominado = true;
    m.passiva = d.passiva;
    j.stats.dominios++;
    log(j, `${m.nome} foi Dominado! A linha evolutiva termina aqui.`);
  }
}

/** Local do mapa usado por uma ação (para Giovanni) */
function localDaAcao(a: Acao): LocalG | null {
  switch (a.t) {
    case 'rota': return `rota${a.rota}` as LocalG;
    case 'explorar': case 'selvagem': case 'equipamento': return `captura${a.area}` as LocalG;
    case 'centro': return 'centro';
    case 'mart': return 'mart';
    case 'arena': return 'arena';
    default: return null;
  }
}
export const LOCAIS_G: LocalG[] = ['rota1', 'rota2', 'captura1', 'captura2', 'mart', 'centro', 'arena'];
export const NOME_LOCAL: Record<LocalG, string> = { rota1: 'Rota 1', rota2: 'Rota 2', captura1: 'Área de Captura 1', captura2: 'Área de Captura 2', mart: 'Poké Mart', centro: 'Poké Center', arena: 'Arena' };
export const giovanniAqui = (j: Jogo, l: LocalG | null) => !!l && !!j.giovanni && j.giovanni.area === j.area && j.giovanni.local === l;

/** Equipe de Recruta (automático) ou Executivo/Giovanni (tático), na força da Área */
export function combateRocket(j: Jogo, quem: 'recruta' | 'executivo' | 'giovanni', premio: { dinheiro: number; itens: string[] }) {
  const n = Math.min(j.area, 3);
  if (quem === 'recruta') {
    const r = DADOS.recrutas[Math.floor((d6(j) - 1) / 1.5) % DADOS.recrutas.length];
    log(j, `${r.nome} da Equipe Rocket atacou!`);
    iniciarCombate(j, 'rocket', r.pokemon.slice(0, n).map(deAuto), { origem: r.nome, automatico: true, fugaMin: REGRAS.fuga.rota, premio });
  } else {
    const lista = DADOS.chefesRocket.filter((x) => (quem === 'giovanni' ? x.nome === 'Giovanni' : x.nome !== 'Giovanni'));
    const r = lista[(d6(j) - 1) % lista.length];
    log(j, `${r.nome} da Equipe Rocket desafiou você!`);
    iniciarCombate(j, 'rocket', r.equipe.slice(0, quem === 'giovanni' ? Math.max(2, n) : n).map(de4), {
      origem: r.nome, automatico: false, itensInimigo: [...r.itens], fugaMin: null, premio, giovanni: quem === 'giovanni',
    });
  }
}

const SO_ANTES_DA_ELITE = new Set(['explorar', 'selvagem', 'equipamento', 'encontro', 'mewtwo', 'contrato']);
const PERMITIDAS_NA_ELITE = new Set(['elite', 'item', 'passar', 'procurar', ...SO_ANTES_DA_ELITE]);

function acaoDeMapa(j: Jogo, a: Acao) {
  if (a.t === 'encerrar') {
    if (j.maisApto === null) erro('Só depois de definido o Treinador Mais Apto.');
    salvar(j);
    j.fim = { tipo: 'maisApto', vencedor: j.maisApto };
    return;
  }
  if (a.t === 'escolher') {
    if (j.liberar) erro('Escolha um Pokémon para liberar primeiro.');
    const p = j.pendentes[0] ?? erro('Não há nada para escolher.');
    const op = p.opcoes[a.k] ?? erro('Opção inválida.');
    if (op.bloq) erro(op.bloq);
    j.pendentes.shift();
    aplicarPendente(j, p, op.dado);
    if (j.combate?.fim) terminarCombate(j);
    talvezNovaRodada(j);
    return;
  }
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
  if (a.t === 'passar' && !vivo(j)) { talvezNovaRodada(j); return; }
  exigeForaDeCombate(j);
  if (j.fase === 'elite') {
    if (!PERMITIDAS_NA_ELITE.has(a.t)) erro('No caminho da Elite não há Rotas, Centro, Mart, Arena nem Ginásio.');
    if (SO_ANTES_DA_ELITE.has(a.t) && j.pess.eliteIdx > 0) erro('A Elite já começou: agora é seguir até o fim.');
  } else if (a.t === 'elite') erro('A Elite exige as 3 Insígnias.');
  const lugar = localDaAcao(a);
  if (giovanniAqui(j, lugar)) erro(`Giovanni está em ${NOME_LOCAL[lugar!]}: enfrente-o ou pague ₽${REGRAS.giovanni.custoEvitar} para tirá-lo daí.`);
  switch (a.t) {
    case 'passar': {
      j.acoes = 0;
      log(j, 'Turno encerrado.');
      break;
    }
    case 'contrato': {
      ativarContrato(j, a.idx);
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
      iniciarCombate(j, 'selvagem', [ini], { local: a.area as 1 | 2, selvagem: idx, automatico: !s.lendario });
      break;
    }
    case 'encontro': {
      const e = j.pess.encontros[a.k] ?? erro('Encontro inválido.');
      if (copiasLivres(j, e.id) <= 0) erro(`Não há carta de ${carta(e.id).nome} disponível agora.`);
      j.pess.encontros.splice(a.k, 1);
      gastarAcao(j);
      log(j, `Encontro especial: um ${carta(e.id).nome} apareceu!`);
      iniciarCombate(j, 'selvagem', [deCarta(e.id)], { especial: 'encontro', garantida: e.garantida });
      break;
    }
    case 'mewtwo': {
      if (j.fase !== 'elite') erro('Mewtwo só aparece depois da 3ª Insígnia, antes da Elite.');
      if (j.pess.mewtwo) erro('Você já desafiou Mewtwo.');
      if (copiasLivres(j, 150) <= 0) erro('Mewtwo já foi capturado.');
      gastarAcao(j);
      log(j, 'Mewtwo surgiu no fundo da caverna!');
      iniciarCombate(j, 'selvagem', [deCarta(150)], { especial: 'mewtwo', automatico: false });
      break;
    }
    case 'centro': {
      let preco = a.alvo === 'equipe' ? REGRAS.areas.curaEquipe[escala(j)] : REGRAS.areas.curaPokemon[escala(j)];
      if (j.globais.calmaria) preco = Math.max(0, preco - 100);
      if (j.dinheiro < preco && a.alvo !== 'equipe' && REGRAS.ajustes.curaEmergencia && j.dinheiro < Math.max(0, REGRAS.areas.curaPokemon[escala(j)] - (j.globais.calmaria ? 100 : 0))) {
        const m = j.equipe[a.alvo] ?? erro('Pokémon inválido.');
        const meta = Math.ceil(m.hpMax / 2);
        if (m.hp >= meta && !m.status) erro(`${m.nome} já tem metade do HP ou mais.`);
        m.hp = Math.max(m.hp, meta); m.status = null;
        gastarAcao(j);
        log(j, `Cura de emergência: ${m.nome} foi curado até ${m.hp} HP, de graça.`);
        break;
      }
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
      let total = nomes.reduce((s, n) => s + ITEM.get(n)!.preco, 0);
      const promo = !!j.globais.promocao && !j.globais.promocao.includes(j.vez);
      if (promo) total = Math.max(0, total - 200);
      if (j.dinheiro < total) erro(`Total de ₽${total}: dinheiro insuficiente.`);
      const novos = nomes.filter(contaNoLimite).length;
      if (itensDeCombate(j) + novos > limiteItens(j)) erro(`Limite de ${limiteItens(j)} itens de combate nesta Área.`);
      if (promo) j.globais.promocao!.push(j.vez);
      for (const v of a.vagas) j.mart.vagas[v] = null;
      nomes.forEach((n) => guardar(j, n));
      j.dinheiro -= total;
      j.stats.compras++;
      gastarAcao(j);
      log(j, `Comprou ${nomes.join(', ')} por ₽${total}${promo ? ' (Promoção no Mart: −₽200)' : ''}.`);
      break;
    }
    case 'item': {
      usarItemEm(j, a.item, j.equipe[a.alvo] ?? erro('Pokémon inválido.'));
      gastarAcao(j);
      break;
    }
    case 'procurar': {
      const m = j.perdido ?? erro('Nenhum Pokémon está perdido.');
      j.equipe.push(m);
      j.perdido = null;
      gastarAcao(j);
      log(j, `Você encontrou ${m.nome}!`);
      if (j.equipe.length > REGRAS.equipeMax) j.liberar = true;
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
      const min = prestigioMinGinasio(j, g);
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
    case 'arena': {
      const t = DADOS.arena.find((x) => x.id === proximoArena(j)) ?? erro('Todos os treinadores desta etapa da Arena já foram vencidos.');
      if (j.prestigio < t.prestigioMin) erro(`A Arena ${'I'.repeat(t.etapa)} exige ${t.prestigioMin} de Prestígio (você tem ${j.prestigio}).`);
      if (j.dinheiro < t.entrada) erro(`A entrada da Arena é ₽${t.entrada}.`);
      j.dinheiro -= t.entrada;
      j.prestigio -= t.prestigioGasto;
      gastarAcao(j);
      log(j, `Arena ${'I'.repeat(t.etapa)}: ${t.nome} aceitou o desafio! (−₽${t.entrada}, −${t.prestigioGasto}★)`);
      iniciarCombate(j, 'arena', t.equipe.slice(0, t.etapa === 1 ? 2 : 3).map(de4), {
        origem: t.id, etapa: t.etapa, automatico: false, itensInimigo: [...t.itens], fugaMin: REGRAS.fuga.arena[t.etapa - 1],
      });
      break;
    }
    case 'giovanni': {
      const gv = j.giovanni;
      if (!gv || gv.area !== j.area) erro('Giovanni não está nesta Área.');
      if (a.pagar) {
        const custo = REGRAS.giovanni.custoEvitar;
        if (j.dinheiro < custo) erro(`Você não tem ₽${custo}: precisa enfrentar Giovanni.`);
        if (a.pagar === gv!.local || !LOCAIS_G.includes(a.pagar)) erro('Escolha outro local para Giovanni.');
        j.dinheiro -= custo;
        j.giovanni = { area: gv!.area, local: a.pagar, saiu: gv!.local };
        log(j, `Você pagou ₽${custo}: Giovanni foi para ${NOME_LOCAL[a.pagar]}.`);
      } else {
        gastarAcao(j);
        combateRocket(j, 'giovanni', { dinheiro: 700, itens: ['Ultra Ball'] });
      }
      break;
    }
    case 'investigar': {
      if (j.fase !== 'jogando') erro('Agora não.');
      if (!j.contratos.some((c) => c.id === 'T08-04' && c.concluido === null)) erro('Só com o Contrato Investigador Rocket em andamento.');
      gastarAcao(j);
      log(j, 'Investigando a Equipe Rocket…');
      combateRocket(j, 'recruta', { dinheiro: 300, itens: [] });
      break;
    }
    case 'elite': {
      const idx = j.pess.eliteIdx;
      if (idx === 0) {
        for (const m of j.equipe) { m.hp = m.hpMax; m.status = null; }
        log(j, 'Cura da Liga: todos os Pokémon voltaram ao HP máximo.');
      }
      const lider = DADOS.lideres.find((l) => l.nome === j.lideres[idx])!;
      gastarAcao(j);
      log(j, `Elite ${idx + 1}/3: ${lider.nome} espera por você!`);
      iniciarCombate(j, 'elite', lider.equipe.map(de4), { origem: lider.nome, automatico: false, itensInimigo: [...lider.itens[2]], fugaMin: null });
      break;
    }
    default:
      erro('Essa ação só existe dentro de um confronto.');
  }
  if (j.combate?.fim) terminarCombate(j);
  talvezNovaRodada(j);
}

/** Próximo treinador da Arena na etapa da Área do jogador */
export const proximoArena = (j: Jogo): string | undefined => j.arena[Math.min(j.area, 3) - 1]?.[0];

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
  const lendario = (REGRAS.lendarios as Record<string, string>)[String(alvo.id)];
  const minimo = lendario ? 2 : ordem.indexOf(['Poké Ball', 'Great Ball', 'Ultra Ball'][est - 1]);
  if (ordem.indexOf(ball) < minimo) return { min: 7, motivo: `${alvo.nome} precisa de ${ordem[minimo]} ou melhor.` };
  const pct = (alvo.hp / alvo.hpMax) * 100;
  const faixa = REGRAS.captura.faixas.findIndex(([a, b]) => pct >= a - 0.5 && pct <= b + 0.5);
  const col = ball === 'Poké Ball' ? REGRAS.captura.poke : ball === 'Great Ball' ? REGRAS.captura.great : REGRAS.captura.ultra;
  let min = col[faixa < 0 ? col.length - 1 : faixa];
  if ((alvo.status?.tipo === 'sono' || alvo.status?.tipo === 'paralisia') && est <= 2) min -= REGRAS.captura.bonusSonoParalisia;
  return { min: Math.max(2, min) };
}

export const podeRender = (c: Combate) => c.tipo === 'ginasio' || c.tipo === 'arena' || (c.tipo === 'rocket' && c.fugaMin === null);

function acaoDeCombate(j: Jogo, a: Acao) {
  const c = j.combate!;
  if (c.aguardandoTroca && a.t !== 'trocar' && a.t !== 'render') erro('Escolha quem entra no lugar do Pokémon nocauteado.');
  if (c.duelo) c.duelo.escolha = 'rival' in a && a.rival !== undefined ? a.rival : null;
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
      if (c.fugaMin === null || c.fugaMin === undefined) erro(c.tipo === 'ginasio' ? 'Não é possível fugir de um Ginásio; só se render.' : 'Não é possível fugir deste confronto.');
      let r = d6(j);
      const garantida = REGRAS.ajustes.primeiraFugaGarantida && !c.tentouFugir && c.fugaMin! <= REGRAS.fuga.selvagem;
      c.tentouFugir = true;
      if (garantida) { log(j, 'Primeira tentativa de fuga do confronto: você fugiu!'); c.fim = 'fuga'; break; }
      if (j.globais.perigosas && !j.globais.perigosas.includes(j.vez)) { j.globais.perigosas.push(j.vez); r = Math.max(1, r - 1); log(j, 'Rotas Perigosas: −1 no dado desta fuga.'); }
      if (r >= c.fugaMin!) { log(j, `Rolou ${r}: você fugiu!`); c.fim = 'fuga'; }
      else { log(j, `Rolou ${r} (precisava ${c.fugaMin}+): não conseguiu fugir.`); inimigoAge(j); }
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
      const sortudo = !!j.pess.sortudo && c.selvagem !== null;
      if (sortudo) delete j.pess.sortudo;
      const certa = a.ball === 'Master Ball' || c.garantida || sortudo;
      const r = certa ? 6 : d6(j);
      if (r >= ch.min) {
        log(j, certa ? `${a.ball === 'Master Ball' ? 'Master Ball' : sortudo ? 'Encontro Sortudo' : 'Captura garantida'}: ${alvo.nome} capturado!` : `Rolou ${r} (precisava ${ch.min}+): ${alvo.nome} capturado!`);
        const m = membroNovo(j, alvo.id, alvo.hp);
        m.status = alvo.status;
        j.equipe.push(m);
        j.stats.capturas++;
        if (a.ball === 'Great Ball' || a.ball === 'Ultra Ball') j.stats.capturasBoas++;
        (ativo(j, 'j') as Membro).cont.capturasAjudadas = ((ativo(j, 'j') as Membro).cont.capturasAjudadas ?? 0) + 1;
        c.fim = 'captura';
      } else {
        log(j, `Rolou ${r} (precisava ${ch.min}+): ${alvo.nome} escapou!`);
        inimigoAge(j);
      }
      break;
    }
    case 'render': {
      if (!podeRender(c)) erro(c.tipo === 'elite' ? 'A Elite não permite Rendição.' : 'A Rendição só vale em Ginásio, Arena e contra chefes da Rocket.');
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
