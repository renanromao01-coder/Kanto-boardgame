// Habilidades passivas das cartas Dominadas (texto do banco v37, escrito à mão como regra).
// Valem só para os Pokémon Dominados do jogador da vez. "1º"/"1×" = uma vez por confronto.
import { carta } from '../data';
import type { GolpeVivo, Jogo, Lutador, Membro } from './estado';

export interface EstadoPassiva {
  usado: Record<string, true>;
  /** bônus guardado para o próximo golpe com dano (com filtro opcional) */
  prox: { n: number; tipo?: string; golpe?: string } | null;
  /** redução guardada para o próximo dano recebido */
  reduzProx: number;
  /** golpes usados em sequência e tipos usados neste confronto */
  seq: string[];
  tipos: string[];
  distintos: string[];
  ultimaBase: number;
  causouSE: boolean;
  acertou: boolean;
  /** tipo ganho com Conversion (Porygon) */
  tipoNovo: string | null;
}

export interface CtxAtaque {
  g: GolpeVivo; tipo: string; mult: number; alvo: Lutador; maisRapido: boolean; copiado: boolean; recebeuDano: boolean; alvoPreso: boolean;
}
export interface CtxDefesa { mult: number; dano: number }

type Ev = 'agility' | 'hypnosis' | 'acordou' | 'ko' | 'recuo' | 'velReduzida' | 'reduziu5' | 'se' | 'cair50' | 'hp10' | 'hp5';
interface Passiva {
  ataque?: (x: CtxAtaque, s: EstadoPassiva) => number;
  defesa?: (x: CtxDefesa, s: EstadoPassiva) => number;
  /** evento → bônus no próximo golpe (com filtro) ou cura */
  ev?: Partial<Record<Ev, (s: EstadoPassiva) => void>>;
  /** ao aplicar status: cura do usuário ou dano imediato no alvo */
  status?: { cura?: number; dano?: number; so?: string };
  venenoForte?: number;
  aposGolpe?: (g: GolpeVivo, s: EstadoPassiva, f: Ferramentas) => void;
  prioridade?: string;
}
interface Ferramentas { curar: (n: number) => void; danoAlvo: (n: number) => void; curarOutro: (n: number) => void; dinheiro: (n: number) => void; velAlvo: (n: number) => void }

const uma = (s: EstadoPassiva, k: string) => (s.usado[k] ? false : (s.usado[k] = true));
const se = (x: CtxAtaque) => x.mult > 1;
const st = (x: CtxAtaque, ...t: string[]) => !!x.alvo.status && (!t.length || t.includes(x.alvo.status.tipo));
/** "1º <condição> +n": a primeira vez no confronto */
const p1 = (cond: (x: CtxAtaque) => boolean, n: number) => (x: CtxAtaque, s: EstadoPassiva) => (cond(x) && uma(s, 'p1') ? n : 0);
const prox = (n: number, f: { tipo?: string; golpe?: string } = {}, k = 'prox') => (s: EstadoPassiva) => { if (uma(s, k)) s.prox = { n, ...f }; };
const cura1 = (n: number, k = 'cura') => (s: EstadoPassiva) => { if (uma(s, k)) (s as EstadoPassiva & { curaPend?: number }).curaPend = n; };
const tresDistintos = (s: EstadoPassiva) => s.seq.length >= 3 && new Set(s.seq.slice(-3)).size === 3;

export const PASSIVAS: Record<number, Passiva> = {
  3: { status: { cura: 3 } },
  6: { ataque: p1(se, 2) },
  9: { defesa: (x, s) => (x.mult > 1 && uma(s, 'd') ? 3 : 0) },
  12: { ataque: p1((x) => st(x, 'sono'), 2) },
  15: { ataque: p1((x) => x.tipo === 'bug' && se(x), 2) },
  18: { ev: { agility: prox(2, { tipo: 'flying' }) } },
  20: { ataque: p1((x) => /Fang/.test(x.g.nome), 2) },
  22: { ataque: p1((x) => x.tipo === 'flying' && x.maisRapido, 2) },
  24: { ataque: p1((x) => st(x), 2) },
  26: { ataque: p1((x) => st(x, 'paralisia'), 2) },
  28: { ataque: p1((x) => x.tipo === 'ground' && se(x), 2) },
  31: { ev: { cair50: prox(2) } },
  34: { aposGolpe: (_g, s) => { if (s.tipos.length >= 3 && uma(s, 'tipos')) s.prox = { n: 3 }; } },
  36: { aposGolpe: (g, s, f) => { if (g.nome === 'Metronome' && s.ultimaBase >= 11) f.curar(3); } },
  38: { status: { dano: 2, so: 'queimadura' } },
  40: { ev: { acordou: prox(2) } },
  42: { ataque: p1((x) => x.g.nome === 'Leech Life', 2) },
  45: { status: { cura: 2 } },
  47: { ataque: p1((x) => st(x, 'sono'), 2) },
  49: { ataque: p1((x) => st(x), 2) },
  51: { ataque: p1((x) => x.maisRapido, 2) },
  53: { aposGolpe: (g, s, f) => { if (g.nome === 'Pay Day' && s.acertou && uma(s, 'pd')) f.dinheiro(50); } },
  55: { ev: { cair50: prox(3) } },
  57: { ev: { cair50: prox(3, { tipo: 'fighting' }) } },
  59: { ataque: p1((x) => x.tipo === 'fire', 2) },
  62: { ataque: p1((x) => x.tipo === 'fighting' && st(x, 'sono'), 2) },
  65: { aposGolpe: (_g, s) => { if (s.distintos.length >= 3 && uma(s, 'd3')) s.prox = { n: 2, tipo: 'psychic' }; } },
  68: { ataque: p1((x) => x.tipo === 'fighting', 2) },
  71: { ataque: p1((x) => x.g.nome === 'Razor Leaf' && st(x), 2) },
  73: { venenoForte: 4 },
  76: { defesa: (x, s) => (x.mult > 1 && uma(s, 'd') ? 3 : 0) },
  78: { ev: { agility: prox(2) } },
  80: { ev: { hp10: (s) => { if (uma(s, 'hp10')) s.reduzProx = 3; } } },
  82: { ataque: p1((x) => x.tipo === 'electric' && st(x, 'paralisia'), 2) },
  85: { aposGolpe: (_g, s, f) => { if (tresDistintos(s) && uma(s, 'seq')) f.danoAlvo(3); } },
  87: { ataque: p1((x) => st(x, 'congelamento'), 2) },
  89: { venenoForte: 4 },
  91: { defesa: (x, s) => (x.dano >= 10 && uma(s, 'd') ? 3 : 0) },
  94: { status: { dano: 2, so: 'sono' } },
  95: { defesa: (x, s) => (x.mult > 1 && uma(s, 'd') ? 3 : 0) },
  97: { ev: { hypnosis: prox(2, { golpe: 'Dream Eater' }) } },
  101: { prioridade: 'Swift' },
  103: { status: { cura: 3, so: 'sono' } },
  105: { ataque: p1((x) => x.recebeuDano, 2) },
  106: { ataque: (_x, s) => (s.seq.length >= 2 && new Set([...s.seq.slice(-2), _x.g.nome]).size === 3 ? 2 : 0) },
  107: { ataque: p1((x) => /Punch/.test(x.g.nome) && se(x), 2) },
  108: { ataque: (x) => (x.g.nome === 'Wrap' && st(x, 'paralisia') ? 2 : 0) },
  110: { status: { dano: 2, so: 'veneno' } },
  112: { defesa: (x, s) => (x.mult > 1 && uma(s, 'd') ? 3 : 0) },
  113: { aposGolpe: (_g, s, f) => { if (uma(s, 'outro')) f.curarOutro(10); } },
  114: { aposGolpe: (g, s, f) => { if (g.nome === 'Bind' && s.acertou && uma(s, 'bind')) f.velAlvo(2); } },
  115: { ev: { cair50: prox(3) } },
  117: { ev: { velReduzida: prox(2, { tipo: 'water' }) } },
  121: { aposGolpe: (_g, s) => { if (s.distintos.length >= 3 && uma(s, 'd3')) s.prox = { n: 2 }; } },
  122: { ev: { reduziu5: prox(2, { tipo: 'psychic' }) } },
  123: { ev: { ko: prox(2) } },
  124: { ataque: p1((x) => st(x, 'sono', 'congelamento'), 2) },
  125: { ataque: p1((x) => st(x, 'paralisia'), 2) },
  126: { status: { dano: 2, so: 'queimadura' } },
  127: { ataque: (x) => (x.g.nome === 'Vice Grip' && x.alvoPreso ? 2 : 0) },
  128: { ev: { recuo: prox(2) } },
  129: { ev: { hp5: prox(3, { golpe: 'Flail' }) } },
  130: { ev: { ko: cura1(4) } },
  131: { status: { cura: 4 } },
  132: { ataque: p1((x) => x.copiado, 2) },
  133: { ev: { se: prox(3) } },
  134: { aposGolpe: (g, s, f) => { if (g.nome === 'Acid Armor' && uma(s, 'aa')) f.curar(3); } },
  135: { ataque: p1((x) => /Quick/.test(x.g.nome), 2) },
  136: { ev: { cair50: prox(3, { tipo: 'fire' }) } },
  137: { ataque: (x, s) => (s.tipoNovo && x.tipo === s.tipoNovo && uma(s, 'p1') ? 2 : 0) },
  139: { defesa: (x, s) => (x.mult > 1 && uma(s, 'd') ? 3 : 0) },
  141: { ev: { ko: prox(2, { golpe: 'Slash' }) } },
  142: { ataque: p1((x) => x.maisRapido, 2) },
  143: { ev: { acordou: prox(3) } },
  144: { ataque: p1((x) => st(x, 'congelamento'), 3) },
  145: { ataque: p1((x) => st(x, 'paralisia'), 3) },
  146: { status: { dano: 3, so: 'queimadura' } },
  149: { aposGolpe: (_g, s, f) => { if (s.distintos.length >= 3 && uma(s, 'd3')) f.curar(4); } },
  150: {
    ataque: (x, s) => (x.tipo === 'psychic' && uma(s, 'mt') ? 3 : 0),
    aposGolpe: (g, s, f) => { if (g.nome === 'Recover' && uma(s, 'mt')) f.curar(3); },
  },
  151: { ataque: p1((x) => x.copiado, 2) },
};

/** Ids com habilidade escrita (para o teste de cobertura) */
export const COM_PASSIVA = Object.keys(PASSIVAS).map(Number);

// ---------------------------------------------------------------- ganchos chamados pelo combate

/** Passiva do Pokémon ativo do jogador, se ele for Dominado */
function ativa(j: Jogo): { m: Membro; p: Passiva; s: EstadoPassiva } | null {
  const c = j.combate;
  const m = c ? (j.equipe[c.j] as Membro | undefined) : undefined;
  if (!c || !m || !m.dominado) return null;
  const p = PASSIVAS[m.id];
  if (!p) return null;
  c.pas ??= {};
  const s = (c.pas[m.uid] ??= { usado: {}, prox: null, reduzProx: 0, seq: [], tipos: [], distintos: [], ultimaBase: 0, causouSE: false, acertou: false, tipoNovo: null });
  return { m, p, s };
}
const log = (j: Jogo, t: string) => j.log.push(t);
const curaEm = (j: Jogo, p: Lutador, n: number) => { const a = p.hp; p.hp = Math.min(p.hpMax, p.hp + n); const d = p.hp - a; if (d) log(j, `${p.nome} recuperou ${d} HP (habilidade).`); };

function ferramentas(j: Jogo, m: Membro): Ferramentas {
  const c = j.combate!;
  const alvo = c.inimigos[c.ai];
  return {
    curar: (n) => curaEm(j, m, n),
    danoAlvo: (n) => { if (alvo.hp <= 0) return; const d = Math.min(n, alvo.hp); alvo.hp -= d; log(j, `${alvo.nome} perdeu ${d} HP pela habilidade de ${m.nome}.`); },
    curarOutro: (n) => {
      const outro = j.equipe.filter((x) => x.uid !== m.uid && x.hp > 0 && x.hp < x.hpMax).sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0];
      if (outro) curaEm(j, outro, n);
    },
    dinheiro: (n) => { j.dinheiro += n; log(j, `Pay Day: +₽${n} extra (habilidade).`); },
    velAlvo: (n) => { c.vi.velMod -= n; log(j, `A VEL de ${alvo.nome} caiu ${n} (habilidade).`); },
  };
}

/** Bônus de dano quando o Pokémon Dominado do jogador ataca */
export function bonusAtaque(j: Jogo, x: CtxAtaque, base: number): number {
  const a = ativa(j);
  if (!a) return 0;
  const { p, s } = a;
  s.ultimaBase = base;
  let n = p.ataque?.(x, s) ?? 0;
  if (s.prox && (!s.prox.tipo || s.prox.tipo === x.tipo) && (!s.prox.golpe || s.prox.golpe === x.g.nome)) { n += s.prox.n; s.prox = null; }
  if (x.mult > 1) { s.causouSE = true; p.ev?.se?.(s); }
  if (n) log(j, `Habilidade de ${a.m.nome}: +${n} de dano.`);
  return n;
}

/** Redução quando o Pokémon Dominado do jogador recebe dano */
export function reducaoDefesa(j: Jogo, x: CtxDefesa): number {
  const a = ativa(j);
  if (!a) return 0;
  let n = a.p.defesa?.(x, a.s) ?? 0;
  if (a.s.reduzProx) { n += a.s.reduzProx; a.s.reduzProx = 0; }
  if (n) log(j, `Habilidade de ${a.m.nome}: −${n} de dano recebido.`);
  return n;
}

/** Depois de receber dano: quedas de HP */
export function aposDanoRecebido(j: Jogo, hpAntes: number) {
  const a = ativa(j);
  if (!a) return;
  const { m, p, s } = a;
  if (hpAntes * 2 > m.hpMax && m.hp * 2 <= m.hpMax && m.hp > 0) p.ev?.cair50?.(s);
  if (hpAntes > 10 && m.hp <= 10 && m.hp > 0) p.ev?.hp10?.(s);
  if (m.hp > 0 && m.hp <= 5) p.ev?.hp5?.(s);
}

/** Barreira que reduziu dano (Mr. Mime) */
export function aoReduzir(j: Jogo, n: number) {
  const a = ativa(j);
  if (a && n >= 5) a.p.ev?.reduziu5?.(a.s);
}

/** Depois de usar um golpe (sequências, curas, Pay Day, Bind…) */
export function aposGolpe(j: Jogo, g: GolpeVivo, acertou: boolean) {
  const a = ativa(j);
  if (!a) return;
  const { m, p, s } = a;
  const t = g.tipo === 'variável' ? 'normal' : g.tipo;
  s.acertou = acertou;
  s.seq.push(g.nome);
  if (!s.tipos.includes(t)) s.tipos.push(t);
  if (!s.distintos.includes(g.nome)) s.distintos.push(g.nome);
  if (g.nome === 'Agility') p.ev?.agility?.(s);
  if (g.nome === 'Hypnosis') p.ev?.hypnosis?.(s);
  if (g.efeito.recuo && acertou) p.ev?.recuo?.(s);
  if (g.efeito.velAlvo && acertou) p.ev?.velReduzida?.(s);
  if (g.efeito.especial === 'conversao') s.tipoNovo = j.combate!.vj.tipos?.[0] ?? null;
  p.aposGolpe?.(g, s, ferramentas(j, m));
  const pend = (s as EstadoPassiva & { curaPend?: number }).curaPend;
  if (pend) { curaEm(j, m, pend); delete (s as EstadoPassiva & { curaPend?: number }).curaPend; }
}

/** O Dominado do jogador aplicou um status */
export function aoAplicarStatus(j: Jogo, tipo: string) {
  const a = ativa(j);
  if (!a?.p.status) return;
  const { m, p, s } = a;
  const r = p.status!;
  if (r.so && r.so !== tipo) return;
  if (!uma(s, 'status')) return;
  if (r.cura) curaEm(j, m, r.cura);
  if (r.dano) ferramentas(j, m).danoAlvo(r.dano);
}

/** O Dominado do jogador nocauteou o adversário */
export function aoNocautear(j: Jogo) {
  const a = ativa(j);
  if (!a) return;
  a.p.ev?.ko?.(a.s);
  const pend = (a.s as EstadoPassiva & { curaPend?: number }).curaPend;
  if (pend) { curaEm(j, a.m, pend); delete (a.s as EstadoPassiva & { curaPend?: number }).curaPend; }
}

/** O Dominado do jogador acordou */
export function aoAcordar(j: Jogo) {
  const a = ativa(j);
  if (a) a.p.ev?.acordou?.(a.s);
}

/** Veneno mais forte enquanto este Dominado está em campo (Tentacruel, Muk) */
export const venenoDoAdversario = (j: Jogo) => ativa(j)?.p.venenoForte ?? 3;

/** Swift com Prioridade 1×/confronto (Electrode) */
export function temPrioridade(j: Jogo, g: GolpeVivo): boolean {
  const a = ativa(j);
  if (!a || a.p.prioridade !== g.nome) return false;
  return uma(a.s, 'prio');
}

export const temPassiva = (id: number) => !!PASSIVAS[id] && !!carta(id);
