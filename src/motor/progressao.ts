// Condições de Progressão (Evoluir OU Dominar) e Missões de Domínio dos 151 Pokémon (§8).
// Cada condição vira uma lista de metas com progresso (para a interface mostrar "1/2 vitórias").
// O texto oficial de cada carta continua no banco; aqui está a leitura dele em regras.
import { POKEMON } from '../data';
import type { Membro } from './estado';
import type { RegConfronto, RegKO } from './registro';

export interface Meta { rotulo: string; atual: number; alvo: number }
export interface Condicao {
  /** metas a cumprir */
  metas: Meta[];
  /** a carta exige Evolution Stone (gasta tanto para Evoluir quanto para Dominar) */
  pedra: boolean;
  /** espécies para as quais pode evoluir (vazio = só Domínio) */
  evolucoes: number[];
}

type H = RegConfronto[];
const m = (rotulo: string, atual: number, alvo: number): Meta => ({ rotulo, atual: Math.min(atual, alvo), alvo });
const soma = (h: H, f: (r: RegConfronto) => number) => h.reduce((s, r) => s + f(r), 0);
const vitorias = (h: H) => h.filter((r) => r.venceu);
const kos = (h: H) => h.flatMap((r) => r.kos);
const kosQue = (h: H, f: (k: RegKO) => boolean) => kos(h).filter(f).length;
const statusDe = (h: H, tipo?: string) => h.flatMap((r) => r.status).filter((s) => !tipo || s.tipo === tipo);
const alvosDiferentes = (h: H, tipo?: string) => new Set(statusDe(h, tipo).map((s) => s.alvo)).size;
const sobreviveu = (h: H) => h.filter((r) => r.sobreviveu).length;
const dano = (h: H) => soma(h, (r) => r.danoCausado);
const danoTipo = (h: H, t: string) => soma(h, (r) => r.danoPorTipo[t] ?? 0);
const danoGolpe = (h: H, ...g: string[]) => soma(h, (r) => g.reduce((s, x) => s + (r.danoPorGolpe[x] ?? 0), 0));
const curaGolpe = (h: H, ...g: string[]) => soma(h, (r) => g.reduce((s, x) => s + (r.curaPorGolpe[x] ?? 0), 0));
const reduzGolpe = (h: H, ...g: string[]) => soma(h, (r) => g.reduce((s, x) => s + (r.reduzidoPorGolpe[x] ?? 0), 0));
const seSobrevividos = (h: H) => soma(h, (r) => r.superEfetivosSobrevividos);
const golpesDistintosKO = (lista: RegKO[]) => new Set(lista.map((k) => k.golpe)).size;
const sim = (b: boolean) => (b ? 1 : 0);

/** Domínio sem evolução */
const D = (...metas: Meta[]): Omit<Condicao, 'evolucoes'> => ({ metas, pedra: false });
/** Progressão comum */
const P = (...metas: Meta[]): Omit<Condicao, 'evolucoes'> => ({ metas, pedra: false });
/** Progressão que exige Evolution Stone */
const S = (...metas: Meta[]): Omit<Condicao, 'evolucoes'> => ({ metas, pedra: true });

/** Regras de cada carta. Recebe o histórico desde que o Pokémon virou esta espécie. */
const REGRAS: Record<number, (h: H, p: Membro) => Omit<Condicao, 'evolucoes'>> = {
  1: (h) => P(m('vitórias', vitorias(h).length, 2)),
  2: (_h, p) => P(m('Prestígio ganho na equipe', p.cont.prestigio ?? 0, 3)),
  3: (h) => D(m('HP curado por drenagem', soma(h, (r) => r.curaDreno), 10), m('status aplicado', statusDe(h).length, 1)),
  4: (h) => P(m('KOs', kos(h).length, 2)),
  5: (h) => P(m('KO depois de ficar com ≤50% do HP', kosQue(h, (k) => k.menorHpPct <= 50), 1)),
  6: (h) => D(m('KOs com golpe super efetivo', kosQue(h, (k) => k.superEfetivo), 2)),
  7: (h) => P(m('confrontos sobrevividos', sobreviveu(h), 2)),
  8: (h) => P(m('vitória terminando com ≤50% do HP', vitorias(h).filter((r) => r.hpFinalPct <= 50).length, 1)),
  9: (h) => D(m('super efetivos sobrevividos', seSobrevividos(h), 2), m('vitória', vitorias(h).length, 1)),
  10: (h) => P(m('vitória', vitorias(h).length, 1)),
  11: (h) => P(m('confronto sobrevivido', sobreviveu(h), 1)),
  12: (h) => D(m('Pokémon diferentes adormecidos', alvosDiferentes(h, 'sono'), 2)),
  13: (h) => P(m('vitória', vitorias(h).length, 1)),
  14: (h) => P(m('confronto sobrevivido', sobreviveu(h), 1)),
  15: (h) => D(m('KOs com golpes Bug', kosQue(h, (k) => k.tipo === 'bug'), 2)),
  16: (h) => P(m('vitórias', vitorias(h).length, 2)),
  17: (h) => P(m('KOs contra Pokémon com VEL ≥ a sua', kosQue(h, (k) => k.alvoVel >= k.minhaVel), 2)),
  18: (h) => D(m('vitórias sem ser mais lento', vitorias(h).filter((r) => !r.fuiMaisLento).length, 2)),
  19: (h) => P(m('KOs', kos(h).length, 2)),
  20: (h) => D(m('dano com Hyper Fang/Super Fang', danoGolpe(h, 'Hyper Fang', 'Super Fang'), 25)),
  21: (h) => P(m('dano causado', dano(h), 20)),
  22: (h) => D(m('KOs com golpes Flying', kosQue(h, (k) => k.tipo === 'flying'), 2)),
  23: (h) => P(m('status aplicados', statusDe(h).length, 2)),
  24: (h) => {
    const ven = statusDe(h, 'veneno').map((s) => s.alvo);
    const par = statusDe(h, 'paralisia').map((s) => s.alvo);
    const ok = ven.some((a) => par.some((b) => b !== a));
    return D(m('Poison e Paralysis em Pokémon diferentes', sim(ok), 1));
  },
  25: () => S(),
  26: (h) => D(m('Pokémon diferentes paralisados', alvosDiferentes(h, 'paralisia'), 2), m('KO', kos(h).length, 1)),
  27: (h) => P(m('super efetivos sobrevividos', seSobrevividos(h), 2)),
  28: (h) => D(m('golpes Ground super efetivos', soma(h, (r) => r.superEfetivosCausados.filter((x) => x.tipo === 'ground').length), 3)),
  29: (h) => P(m('confrontos sobrevividos', sobreviveu(h), 2)),
  30: (h) => S(m('vitória', vitorias(h).length, 1)),
  31: (h) => D(m('vitória recebendo ≥20 de dano no confronto', vitorias(h).filter((r) => r.danoRecebido >= 20).length, 1)),
  32: (h) => P(m('KOs', kos(h).length, 2)),
  33: (h) => S(m('dano causado', dano(h), 20)),
  34: (h) => D(m('tipos de golpe com dano no mesmo confronto', Math.max(0, ...h.map((r) => r.tiposComDano.length)), 3)),
  35: (h) => S(m('vitória', vitorias(h).length, 1)),
  36: (h) => D(m('usos de Metronome', soma(h, (r) => r.golpes.filter((g) => g === 'Metronome').length), 3), m('Metronome com dano ≥10', sim(h.some((r) => r.metronomeMaior >= 10)), 1)),
  37: (h) => S(m('Burn aplicado', statusDe(h, 'queimadura').length, 1)),
  38: (h) => D(m('Pokémon diferentes queimados em vitórias', new Set(vitorias(h).flatMap((r) => r.status.filter((s) => s.tipo === 'queimadura').map((s) => s.alvo))).size, 2)),
  39: (h) => S(m('Sleep aplicado', statusDe(h, 'sono').length, 1)),
  40: (h) => D(m('HP curado com Rest', curaGolpe(h, 'Rest'), 20)),
  41: (h) => P(m('HP curado com Leech Life', curaGolpe(h, 'Leech Life'), 6)),
  42: (h) => D(m('HP curado com Leech Life', curaGolpe(h, 'Leech Life'), 10), m('KO', kos(h).length, 1)),
  43: (h) => P(m('status aplicados', statusDe(h).length, 2)),
  44: (h) => S(m('vitória enquanto afetado por status', vitorias(h).filter((r) => r.afetadoPorStatus).length, 1)),
  45: (h) => D(m('status diferentes aplicados', new Set(statusDe(h).map((s) => s.tipo)).size, 2), m('HP curado por drenagem', soma(h, (r) => r.curaDreno), 8)),
  46: (h) => P(m('vitória contra Pokémon inicialmente mais rápido', vitorias(h).filter((r) => r.enfrentouMaisRapido).length, 1)),
  47: (h) => D(m('KO num Pokémon que você adormeceu', kosQue(h, (k) => k.alvoQueEuAdormeci), 1)),
  48: (h) => P(m('danos super efetivos', soma(h, (r) => r.superEfetivosCausados.length), 2)),
  49: (h) => D(m('Pokémon diferentes adormecidos e atingidos', new Set(h.flatMap((r) => r.danoEmAdormecidos)).size, 2)),
  50: (h) => P(m('KOs agindo antes do alvo', kosQue(h, (k) => k.agiAntes), 2)),
  51: (h) => D(m('KOs antes de receber dano', kosQue(h, (k) => !k.jaRecebiDano), 2)),
  52: (h) => P(m('₽ com Pay Day', soma(h, (r) => r.payDay), 150)),
  53: (h) => D(m('₽ com Pay Day', soma(h, (r) => r.payDay), 300)),
  54: (h) => P(m('Headache com ≤50% do HP', soma(h, (r) => r.usosHeadacheBaixo), 2)),
  55: (h) => D(m('vitórias depois de cair a ≤50%', vitorias(h).filter((r) => r.menorHpPct <= 50).length, 2)),
  56: (h) => P(m('KOs com golpes Fighting', kosQue(h, (k) => k.tipo === 'fighting'), 2)),
  57: (h) => D(m('KOs com ≤50% do HP', kosQue(h, (k) => k.hpPct <= 50), 2)),
  58: (h) => S(m('vitória', vitorias(h).length, 1)),
  59: (h) => D(m('KOs', kos(h).length, 3), m('KO com golpe Fire', sim(kosQue(h, (k) => k.tipo === 'fire') > 0), 1), m('KO com golpe de Prioridade', sim(kosQue(h, (k) => k.prioridade) > 0), 1)),
  60: (h) => P(m('vitória em que aplicou Sleep', vitorias(h).filter((r) => r.status.some((s) => s.tipo === 'sono')).length, 1)),
  61: (h) => S(m('vitória em que aplicou Sleep', vitorias(h).filter((r) => r.status.some((s) => s.tipo === 'sono')).length, 1)),
  62: (h) => D(m('confrontos: adormecer e nocautear com Fighting', h.filter((r) => r.kos.some((k) => k.alvoQueEuAdormeci && k.tipo === 'fighting')).length, 2)),
  63: (h) => P(m('vitória sem fazer KO', vitorias(h).filter((r) => !r.kos.length).length, 1)),
  64: (h) => P(m('vitórias usando ≥2 golpes diferentes', vitorias(h).filter((r) => new Set(r.golpes).size >= 2).length, 2)),
  65: (h) => D(m('vitórias sem repetir antes de usar 3 golpes diferentes', vitorias(h).filter((r) => semRepetirAte3(r.golpes)).length, 2)),
  66: (h) => P(m('KOs com golpes Fighting', kosQue(h, (k) => k.tipo === 'fighting'), 2)),
  67: (h) => P(m('vitória recebendo 15+ de dano', vitorias(h).filter((r) => r.danoRecebido >= 15).length, 1)),
  68: (h) => { const ks = kos(h).filter((k) => k.tipo === 'fighting'); return D(m('KOs com golpes Fighting', ks.length, 3), m('golpes Fighting diferentes nesses KOs', golpesDistintosKO(ks), 2)); },
  69: (h) => P(m('status aplicados', statusDe(h).length, 2)),
  70: (h) => S(m('vitória em que aplicou Sleep ou Poison', vitorias(h).filter((r) => r.status.some((s) => s.tipo === 'sono' || s.tipo === 'veneno')).length, 1)),
  71: (h) => {
    const sono = statusDe(h, 'sono').map((s) => s.alvo);
    const ven = statusDe(h, 'veneno').map((s) => s.alvo);
    const ok = sono.some((a) => ven.some((b) => b !== a && kos(h).some((k) => k.alvo === a || k.alvo === b)));
    return D(m('Sleep e Poison em alvos diferentes + KO de um deles', sim(ok), 1));
  },
  72: (h) => P(m('confronto sobrevivido em que aplicou Poison', h.filter((r) => r.sobreviveu && r.status.some((s) => s.tipo === 'veneno')).length, 1)),
  73: (h) => D(m('dano com golpes Poison', danoTipo(h, 'poison'), 15), m('vitórias', vitorias(h).length, 2)),
  74: (h, p) => P(m('dano reduzido ou suportado', soma(h, (r) => r.reduzido) + (p.cont.recebidoSemKO ?? 0), 15)),
  75: (h) => P(m('super efetivos sobrevividos', seSobrevividos(h), 2)),
  76: (h) => D(m('super efetivos sobrevividos', seSobrevividos(h), 3), m('vitórias', vitorias(h).length, 2)),
  77: (h) => P(m('vitórias agindo antes', vitorias(h).filter((r) => r.agiPrimeiro).length, 2)),
  78: (h) => D(m('vitórias sem o adversário agir antes', vitorias(h).filter((r) => !r.inimigoAgiuAntes).length, 2)),
  79: (_h, p) => P(m('dano recebido sem KO', p.cont.recebidoSemKO ?? 0, 20)),
  80: (h) => D(m('HP curado', soma(h, (r) => r.curaTotal), 20), m('sobreviver chegando a ≤10 HP', h.filter((r) => r.sobreviveu && r.menorHp <= 10).length, 1)),
  81: (h) => P(m('paralisias aplicadas', statusDe(h, 'paralisia').length, 2)),
  82: (h) => D(m('Pokémon diferentes paralisados', alvosDiferentes(h, 'paralisia'), 3), m('vitórias', vitorias(h).length, 2)),
  83: (h) => D(m('KOs depois de Swords Dance', kosQue(h, (k) => k.golpesAntes.includes('Swords Dance')), 2)),
  84: (h) => P(m('dano causado', dano(h), 20)),
  85: (h) => D(m('KOs', kos(h).length, 3), m('golpes diferentes nesses KOs', golpesDistintosKO(kos(h)), 2)),
  86: (h) => P(m('confrontos sobrevividos', sobreviveu(h), 2), m('confronto com cura', h.filter((r) => r.curaTotal > 0).length, 1)),
  87: (h) => D(m('dano com golpes Ice', danoTipo(h, 'ice'), 20), m('confrontos sobrevividos', sobreviveu(h), 2)),
  88: (h) => P(m('Poison aplicado', statusDe(h, 'veneno').length, 1), m('confrontos sobrevividos', sobreviveu(h), 2)),
  89: (h, p) => D(m('dano com golpes Poison', danoTipo(h, 'poison'), 15), m('dano recebido sem KO', p.cont.recebidoSemKO ?? 0, 20)),
  90: (h) => S(m('dano reduzido com Withdraw', reduzGolpe(h, 'Withdraw'), 8)),
  91: (h) => D(m('dano reduzido', soma(h, (r) => r.reduzido), 15), m('super efetivo sobrevivido', seSobrevividos(h), 1)),
  92: (h) => P(m('controles/status diferentes', new Set([...statusDe(h).map((s) => s.tipo), ...(soma(h, (r) => r.controles) ? ['controle'] : [])]).size, 2)),
  93: (h) => P(m('usos de Dream Eater', soma(h, (r) => r.golpes.filter((g) => g === 'Dream Eater').length), 1), m('vitórias', vitorias(h).length, 2)),
  94: (h) => {
    const adormecidos = new Set(statusDe(h, 'sono').map((s) => s.alvo));
    const comie = new Set(h.flatMap((r) => r.dreamEater).filter((a) => adormecidos.has(a)));
    return D(m('Pokémon diferentes adormecidos e atingidos por Dream Eater', comie.size, 2));
  },
  95: (h, p) => D(m('dano recebido sem KO', p.cont.recebidoSemKO ?? 0, 25), m('vitórias', vitorias(h).length, 2)),
  96: (h) => P(m('Sleep aplicado', statusDe(h, 'sono').length, 2)),
  97: (h) => D(m('vitórias em que adormeceu alguém', vitorias(h).filter((r) => r.status.some((s) => s.tipo === 'sono')).length, 2)),
  98: (h) => P(m('dano causado', dano(h), 20)),
  99: (h) => D(m('KOs com Crabhammer', kosQue(h, (k) => k.golpe === 'Crabhammer'), 2)),
  100: (h) => P(m('vitórias agindo primeiro', vitorias(h).filter((r) => r.agiPrimeiro).length, 2)),
  101: (h) => D(m('KOs em confrontos em que agiu primeiro', h.filter((r) => r.agiPrimeiro).reduce((s, r) => s + r.kos.length, 0), 3)),
  102: (h) => S(m('HP curado com Leech Seed', soma(h, (r) => r.curaSemente), 6)),
  103: (h) => D(m('HP curado com Leech Seed', soma(h, (r) => r.curaSemente), 12), m('Sleep aplicado', statusDe(h, 'sono').length, 1)),
  104: (h) => P(m('vitórias em que recebeu dano', vitorias(h).filter((r) => r.danoRecebido > 0).length, 2)),
  105: (h) => D(m('KOs depois de receber dano no confronto', kosQue(h, (k) => k.jaRecebiDano), 2)),
  106: (h) => D(m('KOs', kos(h).length, 3), m('golpes diferentes nesses KOs', golpesDistintosKO(kos(h)), 2)),
  107: (h) => D(m('tipos diferentes com super efetivo', new Set(h.flatMap((r) => r.superEfetivosCausados.map((x) => x.tipo))).size, 2), m('KOs', kos(h).length, 2)),
  108: (h) => D(m('paralisias aplicadas', statusDe(h, 'paralisia').length, 2), m('KO', kos(h).length, 1)),
  109: (h) => P(m('Pokémon diferentes envenenados', alvosDiferentes(h, 'veneno'), 2)),
  110: (h) => D(m('Pokémon diferentes envenenados', alvosDiferentes(h, 'veneno'), 3), m('confrontos sobrevividos', sobreviveu(h), 2)),
  111: (_h, p) => P(m('dano recebido sem KO', p.cont.recebidoSemKO ?? 0, 25)),
  112: (h) => D(m('super efetivos sobrevividos', seSobrevividos(h), 3), m('KOs', kos(h).length, 2)),
  113: (h) => D(m('HP curado', soma(h, (r) => r.curaTotal), 30), m('confrontos sobrevividos', sobreviveu(h), 2)),
  114: (h) => D(m('trocas impedidas', soma(h, (r) => r.prendeu), 2), m('HP curado', soma(h, (r) => r.curaTotal), 8)),
  115: (h) => D(m('vitórias terminando com ≤50% do HP', vitorias(h).filter((r) => r.hpFinalPct <= 50).length, 2)),
  116: (h) => P(m('vitórias sem fazer KO', vitorias(h).filter((r) => !r.kos.length).length, 2)),
  117: (h) => D(m('vitórias reduzindo VEL ou com Smokescreen', vitorias(h).filter((r) => r.usouReducaoVel).length, 2)),
  118: (h) => P(m('dano causado', dano(h), 20), m('vitória', vitorias(h).length, 1)),
  119: (h) => D(m('KOs com golpes de chifre', kosQue(h, (k) => /Horn/.test(k.golpe)), 2), m('vitória depois de Agility', vitorias(h).filter((r) => r.golpes.includes('Agility')).length, 1)),
  120: (h) => S(m('HP curado com Recover', curaGolpe(h, 'Recover'), 12)),
  121: (h) => D(m('vitórias usando ≥3 golpes diferentes', vitorias(h).filter((r) => new Set(r.golpes).size >= 3).length, 2)),
  122: (h) => D(m('dano reduzido com Barrier/Substitute', reduzGolpe(h, 'Barrier', 'Substitute'), 20), m('vitórias', vitorias(h).length, 2)),
  123: (h) => D(m('KOs', kos(h).length, 3), m('KO depois de Swords Dance', sim(kosQue(h, (k) => k.golpesAntes.includes('Swords Dance')) > 0), 1)),
  124: (h) => {
    const venceuCom = (t: string) => vitorias(h).some((r) => r.status.some((s) => s.tipo === t));
    return D(m('vitória em que aplicou Sleep', sim(venceuCom('sono')), 1), m('vitória em que aplicou Freeze', sim(venceuCom('congelamento')), 1));
  },
  125: (h) => D(m('Pokémon diferentes paralisados', alvosDiferentes(h, 'paralisia'), 3), m('KOs', kos(h).length, 2)),
  126: (h) => D(m('Burns aplicados', statusDe(h, 'queimadura').length, 3), m('KOs com golpes Fire', kosQue(h, (k) => k.tipo === 'fire'), 2)),
  127: (h) => D(m('trocas impedidas', soma(h, (r) => r.prendeu), 2), m('KOs', kos(h).length, 2)),
  128: (h) => D(m('dano causado', dano(h), 30), m('KO com Take Down', sim(kosQue(h, (k) => k.golpe === 'Take Down') > 0), 1)),
  129: (h) => P(m('vitórias sem fazer KO, agindo ao menos 1 vez', vitorias(h).filter((r) => !r.kos.length && r.golpes.length >= 1).length, 2)),
  130: (h) => D(m('KOs', kos(h).length, 3), m('KO com Hydro Pump ou Hyper Beam', sim(kosQue(h, (k) => k.golpe === 'Hydro Pump' || k.golpe === 'Hyper Beam') > 0), 1)),
  131: (h) => D(m('Pokémon diferentes com Sleep/Freeze', new Set(statusDe(h).filter((s) => s.tipo === 'sono' || s.tipo === 'congelamento').map((s) => s.alvo)).size, 2), m('confrontos sobrevividos', sobreviveu(h), 3)),
  132: (h) => D(m('espécies copiadas com vitória', new Set(vitorias(h).flatMap((r) => r.transformouEm)).size, 3)),
  133: (_h, p) => S(m('Afinidade cumprida', p.afinidades?.length ? 1 : 0, 1)),
  134: (h) => D(m('dano recebido', soma(h, (r) => r.danoRecebido), 20), m('HP recuperado ou dano reduzido', soma(h, (r) => r.curaTotal + r.reduzido), 10), m('vitórias', vitorias(h).length, 2)),
  135: (h) => D(m('KOs agindo primeiro', kosQue(h, (k) => k.agiAntes), 3), m('paralisia aplicada', statusDe(h, 'paralisia').length, 1)),
  136: (h) => D(m('KOs com ≤50% do HP', kosQue(h, (k) => k.hpPct <= 50), 2), m('desses, com golpe Fire', sim(kosQue(h, (k) => k.hpPct <= 50 && k.tipo === 'fire') > 0), 1)),
  137: (h) => D(m('tipos com Conversion', new Set(h.flatMap((r) => r.conversao)).size, 3), m('vitórias', vitorias(h).length, 2)),
  138: (h) => P(m('confrontos sobrevividos', sobreviveu(h), 2), m('com super efetivo sobrevivido', h.filter((r) => r.sobreviveu && r.superEfetivosSobrevividos > 0).length, 1)),
  139: (h) => D(m('super efetivos sobrevividos', seSobrevividos(h), 3), m('KOs', kos(h).length, 2)),
  140: (h) => P(m('dano causado', dano(h), 20), m('confronto sobrevivido', sobreviveu(h), 1)),
  141: (h) => D(m('KOs', kos(h).length, 3), m('KOs com Slash', kosQue(h, (k) => k.golpe === 'Slash'), 2)),
  142: (h) => D(m('KOs', kos(h).length, 3), m('KOs antes da 2ª ação do alvo', kosQue(h, (k) => k.acoesDoAlvo < 2), 2)),
  143: (h) => D(m('HP curado com Rest', curaGolpe(h, 'Rest'), 30), m('KOs', kos(h).length, 2)),
  144: (h) => D(m('Pokémon diferentes congelados', alvosDiferentes(h, 'congelamento'), 2), m('KOs', kos(h).length, 3)),
  145: (h) => D(m('Pokémon diferentes paralisados', alvosDiferentes(h, 'paralisia'), 3), m('KOs', kos(h).length, 3)),
  146: (h) => D(m('Pokémon diferentes queimados', alvosDiferentes(h, 'queimadura'), 3), m('KOs', kos(h).length, 3)),
  147: (h) => P(m('vitórias', vitorias(h).length, 2), m('paralisia aplicada', statusDe(h, 'paralisia').length, 1)),
  148: (h) => P(m('KOs', kos(h).length, 2), m('sobreviver depois de cair a ≤50%', h.filter((r) => r.sobreviveu && r.menorHpPct <= 50).length, 1)),
  149: (h) => D(m('KOs', kos(h).length, 3), m('golpes diferentes nesses KOs', golpesDistintosKO(kos(h)), 3), m('super efetivo sobrevivido', seSobrevividos(h), 1)),
  150: (h) => D(m('KOs', kos(h).length, 4), m('vitórias', vitorias(h).length, 3), m('super efetivo sobrevivido', seSobrevividos(h), 1)),
  151: (h) => D(m('tipos de golpe usados', new Set(h.flatMap((r) => r.tiposUsados)).size, 4), m('vitórias', vitorias(h).length, 3)),
};

/** Alakazam: nos golpes do confronto, nenhuma repetição antes de ter usado 3 golpes diferentes */
function semRepetirAte3(golpes: string[]) {
  const vistos = new Set<string>();
  for (const g of golpes) {
    if (vistos.size >= 3) return true;
    if (vistos.has(g)) return false;
    vistos.add(g);
  }
  return vistos.size >= 3;
}

/** Para onde a carta evolui (lido do texto "→ X ou Domínio"). Eevee: as Afinidades cumpridas. */
export function evolucoesDe(id: number, texto: string, p?: Membro): number[] {
  if (id === 133) return p?.afinidades ?? [];
  if (/^Domínio:/.test(texto) || !/→/.test(texto)) return [];
  return POKEMON.filter((x) => x.pre === id).map((x) => x.id);
}

export function condicao(p: Membro, texto: string): Condicao {
  const r = REGRAS[p.id];
  if (!r) throw new Error(`Sem regra de Progressão para ${p.nome}`);
  return { ...r(p.hist, p), evolucoes: evolucoesDe(p.id, texto, p) };
}

export const cumprida = (c: Condicao) => c.metas.every((x) => x.atual >= x.alvo);

/** Eevee (§19 + decisão do autor): Afinidades cumpridas a partir dos confrontos */
export function afinidadesEevee(h: H): number[] {
  const out: number[] = [];
  if (vitorias(h).some((r) => r.golpes.includes('Bite') && r.adversarios.some((a) => a.tipos.includes('water')))) out.push(134);
  if (vitorias(h).some((r) => r.golpes.includes('Quick Attack') && r.adversarios.some((a) => a.vel >= 9))) out.push(135);
  if (kosQue(h, (k) => k.menorHpPct <= 50) > 0) out.push(136);
  return out;
}
