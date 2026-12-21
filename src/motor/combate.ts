// Confronto: regras do §6 (ordem, dano, tipo, status, antirrepetição) com os ajustes do §24.
import { multiplicador, REGRAS, type Tipo } from '../data';
import type { Efeito } from './efeitos';
import type { Combate, GolpeVivo, Jogo, Lutador, Membro, Volatil } from './estado';
import { regNovo, type RegConfronto } from './registro';
import { d6 } from './sorte';
import { aoAcordar, aoAplicarStatus, aoNocautear, aoReduzir, aposDanoRecebido, aposGolpe, bonusAtaque, reducaoDefesa, temPrioridade, venenoDoAdversario } from './passivas';

export const volatilNovo = (): Volatil => ({
  velMod: 0, fortalece: 0, expoe: 0, enfraquece: 0, protege: 0, perdeAcao: false, recarga: false, preso: false,
  bloqueado: null, semente: null, furia: 0, usandoFuria: 0, usos: {}, ultimoGolpe: null, ultimoRecebido: null,
  tipos: null, golpes: null, vel: null, protegeDe: null,
});

/** Registro do confronto do Pokémon ativo do jogador */
export function rg(j: Jogo): RegConfronto {
  const c = j.combate!;
  const m = j.equipe[c.j];
  return (c.reg[m.uid] ??= regNovo(m.id, c.tipo));
}
const alvoKey = (c: Combate) => `${c.numero}:${c.ai}`;
const pct = (p: Lutador) => Math.round((p.hp / p.hpMax) * 100);

/** Anota HP baixo e adversário mais rápido (chamado a cada mudança relevante) */
export function anotaEstado(j: Jogo) {
  const c = j.combate!;
  const r = rg(j);
  const eu = j.equipe[c.j];
  if (eu.hp > 0) { r.menorHp = Math.min(r.menorHp, eu.hp); r.menorHpPct = Math.min(r.menorHpPct, pct(eu)); }
  if (eu.status) r.afetadoPorStatus = true;
}

/** Quando um adversário entra (ou o meu Pokémon entra), anota quem ele enfrenta */
export function anotaAdversario(j: Jogo) {
  const c = j.combate!;
  const r = rg(j);
  const ini = c.inimigos[c.ai];
  if (!r.adversarios.some((a, k) => k === r.adversarios.length - 1 && a.id === ini.id)) r.adversarios.push({ id: ini.id, tipos: tiposAtuais(ini, c.vi), vel: velocidade(ini, c.vi) });
  if (velocidade(ini, c.vi) > velocidade(j.equipe[c.j], c.vj)) r.enfrentouMaisRapido = true;
}

const NOME_STATUS = { veneno: 'envenenado', queimadura: 'queimado', paralisia: 'paralisado', sono: 'dormindo', congelamento: 'congelado' };

type Lado = 'j' | 'i';
const outro = (l: Lado): Lado => (l === 'j' ? 'i' : 'j');

export function ativo(j: Jogo, lado: Lado): Lutador {
  const c = j.combate!;
  return lado === 'j' ? j.equipe[c.j] : c.inimigos[c.ai];
}
const vol = (c: Combate, lado: Lado) => (lado === 'j' ? c.vj : c.vi);
const log = (j: Jogo, s: string) => j.log.push(s);
const quem = (j: Jogo, lado: Lado) => (lado === 'j' ? ativo(j, lado).nome : `${ativo(j, lado).nome} adversário`);

export const tiposAtuais = (p: Lutador, v: Volatil) => v.tipos ?? p.tipos;
export const golpesAtuais = (p: Lutador, v: Volatil) => v.golpes ?? p.golpes;

/** Velocidade efetiva: base (ou copiada) + modificadores, -3 com Paralisia */
export function velocidade(p: Lutador, v: Volatil) {
  return (v.vel ?? p.vel) + v.velMod - (p.status?.tipo === 'paralisia' ? 3 : 0);
}

/** Antirrepetição vale para o jogador e para adversários estratégicos (os automáticos ignoram). */
const contaRepeticao = (c: Combate, lado: Lado) => lado === 'j' || !c.automatico;

/** Por que o golpe não pode ser usado agora (ou null se pode). */
export function golpeBloqueado(j: Jogo, lado: Lado, g: GolpeVivo): string | null {
  const c = j.combate!;
  const v = vol(c, lado);
  const eu = ativo(j, lado);
  const alvo = ativo(j, outro(lado));
  if (g.efeito.especial === 'copiado' && !v.golpes) return 'só funciona depois do Transform';
  if (contaRepeticao(c, lado) && (v.usos[g.nome] ?? 0) >= 3) return 'já foi usado 3 vezes contra este alvo';
  if (v.bloqueado === g.nome) return 'está bloqueado nesta ação';
  if (g.efeito.soContraDormindo && alvo.status?.tipo !== 'sono') return 'só contra alvo dormindo';
  if (g.efeito.soComHp && eu.hp * 100 > eu.hpMax * g.efeito.soComHp) return `só com ${g.efeito.soComHp}% do HP ou menos`;
  return null;
}

export const golpesDisponiveis = (j: Jogo, lado: Lado) =>
  golpesAtuais(ativo(j, lado), vol(j.combate!, lado)).map((g, i) => ({ g, i, motivo: golpeBloqueado(j, lado, g) }));

/**
 * Regra provisória (pendência em DECISOES.md): se a antirrepetição esgotou todos os golpes
 * contra o alvo atual, os contadores reiniciam para não travar o confronto.
 */
export function destravarGolpes(j: Jogo, lado: Lado) {
  const v = vol(j.combate!, lado);
  if (golpesDisponiveis(j, lado).some((o) => !o.motivo)) return;
  if (!Object.keys(v.usos).length) return;
  v.usos = {};
  log(j, `${quem(j, lado)} esgotou os golpes contra este alvo: a contagem recomeça.`);
}

// ---------------------------------------------------------------- dano

/** Dano previsto sem a rolagem de tipo (para a IA e a interface). */
export function danoBase(j: Jogo, lado: Lado, g: GolpeVivo): number {
  const c = j.combate!;
  const eu = ativo(j, lado);
  const v = vol(c, lado);
  const e = g.efeito;
  let base = e.dano;
  if (e.tabela) base = e.tabela.reduce((s, [a, b, d]) => s + d * (b - a + 1), 0) / 6;
  if (e.desespero && eu.hp * 100 <= eu.hpMax * e.desespero.pct) base = e.desespero.dano;
  if (base <= 0) return 0;
  if (e.furia) base += v.furia;
  return base;
}

function aplicaDano(j: Jogo, lado: Lado, alvoLado: Lado, g: GolpeVivo, terceiroUso: boolean) {
  const c = j.combate!;
  const eu = ativo(j, lado);
  const alvo = ativo(j, alvoLado);
  const v = vol(c, lado);
  const va = vol(c, alvoLado);
  const e = g.efeito;
  let base = e.dano;
  if (e.tabela) {
    const r = d6(j);
    base = e.tabela.find(([a, b]) => r >= a && r <= b)![2];
    log(j, `${quem(j, lado)} rolou ${r} no D6.`);
  }
  if (e.desespero && eu.hp * 100 <= eu.hpMax * e.desespero.pct) base = e.desespero.dano;
  if (base <= 0) return { dano: 0, mult: 1 };
  if (lado === 'j' && g.nome === 'Metronome') rg(j).metronomeMaior = Math.max(rg(j).metronomeMaior, base);
  if (e.furia && v.furia) { base += v.furia; v.furia = 0; }
  base += v.fortalece; v.fortalece = 0;
  base -= v.enfraquece; v.enfraquece = 0;
  if (eu.status?.tipo === 'queimadura') base -= 1;
  if (terceiroUso) base -= REGRAS.antirrepeticao.terceiroUsoMenosDano;
  base += va.expoe; va.expoe = 0;

  const tipoGolpe = g.tipo === 'variável' ? 'normal' : g.tipo;
  const mult = multiplicador(tipoGolpe as Tipo, tiposAtuais(alvo, va));
  let dano = base;
  if (mult === 0) {
    log(j, `${alvo.nome} é imune a ${g.nome}.`);
    return { dano: 0, mult };
  }
  if (lado === 'j') {
    dano += bonusAtaque(j, {
      g, tipo: tipoGolpe, mult, alvo, maisRapido: velocidade(eu, v) > velocidade(alvo, va), copiado: !!v.golpes, recebeuDano: rg(j).danoRecebido > 0, alvoPreso: va.preso,
    }, base);
  }
  if (!e.fixo && mult > 1) { const r = d6(j); dano += r; log(j, `Super efetivo! +${r}.`); }
  if (!e.fixo && mult < 1) { const r = d6(j); dano -= r; log(j, `Pouco efetivo: -${r}.`); }
  dano = Math.max(1, dano);
  if (va.protege) {
    const antes = dano;
    dano = Math.max(1, dano - va.protege);
    if (alvoLado === 'j') { aoReduzir(j, antes - dano); const r = rg(j); r.reduzido += antes - dano; if (va.protegeDe) r.reduzidoPorGolpe[va.protegeDe] = (r.reduzidoPorGolpe[va.protegeDe] ?? 0) + antes - dano; }
    va.protege = 0; va.protegeDe = null;
  }
  if (alvoLado === 'j') dano = Math.max(1, dano - reducaoDefesa(j, { mult, dano }));
  dano = Math.min(dano, alvo.hp);
  const dormia = alvo.status?.tipo === 'sono';
  const hpAntes = alvo.hp;
  alvo.hp -= dano;
  if (alvoLado === 'j') aposDanoRecebido(j, hpAntes);
  if (lado === 'j') {
    const r = rg(j);
    const k = alvoKey(c);
    r.danoCausado += dano;
    r.danoPorGolpe[g.nome] = (r.danoPorGolpe[g.nome] ?? 0) + dano;
    r.danoPorTipo[tipoGolpe] = (r.danoPorTipo[tipoGolpe] ?? 0) + dano;
    if (!r.tiposComDano.includes(tipoGolpe)) r.tiposComDano.push(tipoGolpe);
    if (mult > 1) r.superEfetivosCausados.push({ tipo: tipoGolpe, golpe: g.nome });
    if (dormia && c.adormecidos.includes(k)) r.danoEmAdormecidos.push(k);
    if (g.nome === 'Dream Eater') r.dreamEater.push(k);
    if (alvo.hp <= 0) {
      r.kos.push({
        golpe: g.nome, tipo: tipoGolpe, superEfetivo: mult > 1, prioridade: !!e.prioridade, hpPct: pct(eu), menorHpPct: Math.min(r.menorHpPct, pct(eu)),
        agiAntes: c.ordem === 'j', acoesDoAlvo: c.acoesInimigo, jaRecebiDano: r.danoRecebido > 0, alvo: k, alvoVel: velocidade(alvo, va),
        minhaVel: velocidade(eu, v), golpesAntes: r.golpes.slice(0, -1), alvoQueEuAdormeci: c.adormecidos.includes(k),
      });
    }
  } else {
    const r = rg(j);
    r.danoRecebido += dano;
    if (mult > 1) { r.superEfetivosSofridos++; if (alvo.hp > 0) r.superEfetivosSobrevividos++; }
    anotaEstado(j);
  }
  log(j, `${g.nome} causou ${dano} de dano em ${quem(j, alvoLado)}.`);
  va.ultimoRecebido = g;
  if (va.usandoFuria) va.furia = va.usandoFuria;
  conta(j, lado, 'danoCausado', dano);
  conta(j, alvoLado, 'danoRecebido', dano);
  if (mult > 1) { conta(j, lado, 'superEfetivos', 1); conta(j, alvoLado, 'superEfetivosSofridos', 1); }
  return { dano, mult };
}

/** Contadores de Progressão/Domínio, só para os Pokémon do jogador */
function conta(j: Jogo, lado: Lado, chave: string, n: number) {
  if (lado !== 'j') return;
  const m = ativo(j, 'j') as Membro;
  m.cont[chave] = (m.cont[chave] ?? 0) + n;
}

function aplicaStatus(j: Jogo, lado: Lado, alvoLado: Lado, st: NonNullable<Efeito['status']>) {
  const alvo = ativo(j, alvoLado);
  if (alvo.hp <= 0) return;
  if (alvo.status) { log(j, `${alvo.nome} já está ${NOME_STATUS[alvo.status.tipo]}.`); return; }
  if (st.min) {
    const r = d6(j);
    if (r < st.min) { log(j, `Rolou ${r}: o efeito não pegou.`); return; }
    log(j, `Rolou ${r}!`);
  }
  alvo.status = { tipo: st.tipo, rodadas: 0 };
  log(j, `${quem(j, alvoLado)} ficou ${NOME_STATUS[st.tipo]}.`);
  if (lado === 'j') {
    const c = j.combate!;
    rg(j).status.push({ tipo: st.tipo, alvo: alvoKey(c) });
    if (st.tipo === 'sono') c.adormecidos.push(alvoKey(c));
    aoAplicarStatus(j, st.tipo);
  } else anotaEstado(j);
  conta(j, lado, 'statusAplicados', 1);
  conta(j, lado, `status_${st.tipo}`, 1);
}

const cura = (p: Lutador, n: number) => { const antes = p.hp; p.hp = Math.min(p.hpMax, p.hp + n); return p.hp - antes; };

/** Usa um golpe. Não confere disponibilidade (quem chama já conferiu). */
function usarGolpe(j: Jogo, lado: Lado, g: GolpeVivo) {
  const c = j.combate!;
  const eu = ativo(j, lado);
  const alvoLado = outro(lado);
  const alvo = ativo(j, alvoLado);
  const v = vol(c, lado);
  const va = vol(c, alvoLado);
  let e = g.efeito;
  log(j, `${quem(j, lado)} usou ${g.nome}.`);
  const R = lado === 'j' ? rg(j) : null;
  if (R) {
    R.golpes.push(g.nome);
    const t = g.tipo === 'variável' ? 'normal' : g.tipo;
    if (!R.tiposUsados.includes(t)) R.tiposUsados.push(t);
    if (g.nome === 'Headache' && eu.hp * 2 <= eu.hpMax) R.usosHeadacheBaixo++;
    if (e.especial === 'transformar') R.transformouEm.push(alvo.id);
  }

  if (e.especial === 'espelho') {
    if (!v.ultimoRecebido) { log(j, 'Não há golpe para copiar.'); return; }
    g = { ...v.ultimoRecebido };
    e = g.efeito;
    log(j, `Copiou ${g.nome}!`);
  }
  if (e.especial === 'transformar') { transformar(j, lado); return; }
  if (e.especial === 'conversao') {
    const opcoes = golpesAtuais(eu, v).map((x) => x.tipo).filter((t): t is Tipo => t !== 'variável');
    // escolhe o tipo que mais resiste ao último golpe recebido; sem histórico, o primeiro tipo diferente do atual
    const atual = tiposAtuais(eu, v);
    const novo = opcoes.find((t) => !atual.includes(t)) ?? opcoes[0];
    v.tipos = [novo];
    if (R && !R.conversao.includes(novo)) R.conversao.push(novo);
    log(j, `${eu.nome} agora é do tipo ${novo}.`);
    return;
  }
  if (e.especial === 'teleporte') {
    if (c.tipo === 'selvagem') { log(j, `${eu.nome} se teleportou para longe.`); c.fim = 'fuga'; } else log(j, 'Não teve efeito aqui.');
    return;
  }
  if (e.especial === 'nada') { log(j, 'Nada aconteceu.'); return; }

  const conta3 = contaRepeticao(c, lado);
  const usos = (v.usos[g.nome] ?? 0) + 1;
  if (conta3) v.usos[g.nome] = usos;
  const terceiro = conta3 && usos === 3;
  if (terceiro) log(j, `3º uso de ${g.nome} contra este alvo: -${REGRAS.antirrepeticao.terceiroUsoMenosDano} de dano e sem efeito secundário.`);
  v.ultimoGolpe = g.nome;
  v.usandoFuria = e.furia ?? 0;

  const ofensivo = e.dano > 0 || !!e.tabela;
  // só a parte secundária some no 3º uso; golpe sem dano mantém o efeito principal
  const secundario = !(terceiro && ofensivo);

  if (e.custoHp) { eu.hp = Math.max(1, eu.hp - e.custoHp); }
  const r = ofensivo ? aplicaDano(j, lado, alvoLado, g, terceiro) : { dano: 0, mult: 1 };

  if (r.dano > 0 && e.dreno && secundario) {
    const n = cura(eu, e.dreno);
    if (n) { log(j, `${eu.nome} recuperou ${n} HP.`); if (R) { R.curaDreno += n; R.curaTotal += n; R.curaPorGolpe[g.nome] = (R.curaPorGolpe[g.nome] ?? 0) + n; } }
  }
  if (e.dinheiro && r.dano > 0 && lado === 'j' && secundario) { j.dinheiro += e.dinheiro; log(j, `Pay Day: +₽${e.dinheiro}.`); R!.payDay += e.dinheiro; }
  if (e.recuo) { eu.hp = Math.max(0, eu.hp - e.recuo); log(j, `${eu.nome} sofreu ${e.recuo} de recuo.`); }
  if (e.recuoSeFalhar && ofensivo && (r.mult < 1 && (r.mult > 0 || e.recuoSeFalhar.imunidade))) {
    eu.hp = Math.max(0, eu.hp - e.recuoSeFalhar.dano); log(j, `${eu.nome} sofreu ${e.recuoSeFalhar.dano} de dano.`);
  }
  if (e.recarga) v.recarga = true;
  if (e.cura) {
    const n = cura(eu, e.cura);
    log(j, `${eu.nome} recuperou ${n} HP.`);
    if (R) { R.curaTotal += n; R.curaPorGolpe[g.nome] = (R.curaPorGolpe[g.nome] ?? 0) + n; }
  }
  if (e.dormeUsuario) { eu.status = { tipo: 'sono', rodadas: 0 }; log(j, `${eu.nome} dormiu.`); }
  if (e.protege) { v.protege = e.protege; v.protegeDe = g.nome; }
  if (e.fortalece) v.fortalece = e.fortalece;
  if (e.velUsuario) { v.velMod += e.velUsuario; log(j, `A VEL de ${eu.nome} subiu ${e.velUsuario}.`); }

  const acertou = r.mult !== 0;
  if (!secundario || !acertou || alvo.hp <= 0) return;
  if (e.status) aplicaStatus(j, lado, alvoLado, e.status);
  if (e.perdeAcao) {
    const x = d6(j);
    if (x >= e.perdeAcao.min) { va.perdeAcao = true; if (R) R.controles++; log(j, `Rolou ${x}: ${alvo.nome} vai perder a próxima ação.`); }
    else log(j, `Rolou ${x}: não pegou.`);
  }
  if (e.prende) { va.preso = true; if (R) R.prendeu++; log(j, `${alvo.nome} não pode trocar.`); }
  if (e.expoe) va.expoe = e.expoe;
  if (e.enfraquece) {
    const x = e.enfraqueceMin ? d6(j) : 6;
    if (x >= (e.enfraqueceMin ?? 0)) { va.enfraquece = e.enfraquece; if (R && g.nome === 'Smokescreen') R.usouReducaoVel = true; }
  }
  if (e.velAlvo) {
    const x = e.velAlvo.min ? d6(j) : 6;
    if (x >= e.velAlvo.min) { va.velMod -= e.velAlvo.n; if (R) R.usouReducaoVel = true; log(j, `A VEL de ${alvo.nome} caiu ${e.velAlvo.n}.`); }
  }
  if (e.semente) { va.semente = { ...e.semente }; log(j, `${alvo.nome} foi semeado.`); }
  if (e.bloqueia && va.ultimoGolpe) { va.bloqueado = va.ultimoGolpe; log(j, `${va.ultimoGolpe} de ${alvo.nome} ficou bloqueado.`); }
}

function transformar(j: Jogo, lado: Lado) {
  const c = j.combate!;
  const eu = ativo(j, lado);
  const alvo = ativo(j, outro(lado));
  const v = vol(c, lado);
  const va = vol(c, outro(lado));
  v.tipos = [...tiposAtuais(alvo, va)];
  v.vel = va.vel ?? alvo.vel;
  v.golpes = golpesAtuais(alvo, va).map((g) => ({ ...g }));
  log(j, `${eu.nome} se transformou em ${alvo.nome}!`);
}

/** Ditto se transforma sozinho ao entrar (todos os golpes dele dependem disso). */
export function aoEntrar(j: Jogo, lado: Lado) {
  const p = ativo(j, lado);
  if (p.golpes.every((g) => g.efeito.especial === 'transformar' || g.efeito.especial === 'copiado')) transformar(j, lado);
}

// ---------------------------------------------------------------- turno de ação

/** Antes de agir: recarga, perda de ação, sono, congelamento, paralisia. Retorna se pode agir. */
function podeAgir(j: Jogo, lado: Lado): boolean {
  const c = j.combate!;
  const p = ativo(j, lado);
  const v = vol(c, lado);
  if (v.recarga) { v.recarga = false; log(j, `${quem(j, lado)} precisa recarregar.`); return false; }
  if (v.perdeAcao) { v.perdeAcao = false; log(j, `${quem(j, lado)} perdeu a ação.`); return false; }
  const s = p.status?.tipo;
  if (s === 'sono') {
    const r = d6(j);
    if (r >= 4) { p.status = null; log(j, `Rolou ${r}: ${p.nome} acordou!`); if (lado === 'j') aoAcordar(j); return true; }
    log(j, `Rolou ${r}: ${p.nome} continua dormindo.`); return false;
  }
  if (s === 'congelamento') {
    const r = d6(j);
    if (r >= 5) { p.status = null; log(j, `Rolou ${r}: ${p.nome} descongelou!`); return true; }
    log(j, `Rolou ${r}: ${p.nome} continua congelado.`); return false;
  }
  if (s === 'paralisia') {
    const r = d6(j);
    if (r <= 2) { log(j, `Rolou ${r}: ${p.nome} está paralisado e não age.`); return false; }
  }
  return true;
}

/** Fim da própria ação: Veneno, Queimadura, semente, duração dos status e travas de uma ação. */
function fimDaAcao(j: Jogo, lado: Lado) {
  const c = j.combate!;
  const p = ativo(j, lado);
  const v = vol(c, lado);
  v.preso = false;
  v.bloqueado = null;
  if (p.hp <= 0) return;
  const s = p.status;
  if (s?.tipo === 'veneno') { const n = Math.min(lado === 'i' ? venenoDoAdversario(j) : 3, p.hp); p.hp -= n; log(j, `${p.nome} perdeu ${n} HP pelo Veneno.`); }
  if (s?.tipo === 'queimadura') { const n = Math.min(2, p.hp); p.hp -= n; log(j, `${p.nome} perdeu ${n} HP pela Queimadura.`); }
  if (v.semente && p.hp > 0) {
    const n = Math.min(v.semente.perde, p.hp);
    p.hp -= n;
    const o = ativo(j, outro(lado));
    const curou = o.hp > 0 ? cura(o, v.semente.cura) : 0;
    log(j, `A semente drenou ${n} HP de ${p.nome}.`);
    if (lado === 'i') { const r = rg(j); r.curaSemente += curou; r.curaDreno += curou; r.curaTotal += curou; r.curaPorGolpe['Leech Seed'] = (r.curaPorGolpe['Leech Seed'] ?? 0) + curou; }
    if (--v.semente.rodadas <= 0) v.semente = null;
  }
  if (lado === 'j' && p.hp > 0) anotaEstado(j);
  if (p.status && ++p.status.rodadas >= REGRAS.status.duracaoMax) {
    log(j, `${p.nome} não está mais ${NOME_STATUS[p.status.tipo]}.`);
    p.status = null;
  }
}

function agir(j: Jogo, lado: Lado, g: GolpeVivo | null) {
  const c = j.combate!;
  if (c.fim || ativo(j, lado).hp <= 0) return;
  if (lado === 'i') c.acoesInimigo++;
  if (podeAgir(j, lado) && g) {
    const alvo = c.inimigos[c.ai];
    const antes = alvo.hp;
    usarGolpe(j, lado, g);
    if (lado === 'j') aposGolpe(j, g, alvo.hp < antes || !!alvo.status);
  }
  fimDaAcao(j, lado);
}

// ---------------------------------------------------------------- IA

/** Golpe do adversário: automático (☆ Assinatura) ou estratégico (melhor valor esperado). */
export function escolhaInimigo(j: Jogo): GolpeVivo | null {
  const c = j.combate!;
  destravarGolpes(j, 'i');
  const opcoes = golpesDisponiveis(j, 'i').filter((o) => !o.motivo);
  if (!opcoes.length) return null;
  if (c.automatico) return (opcoes.find((o) => o.g.assinatura) ?? opcoes[0]).g;
  const eu = ativo(j, 'i');
  const alvo = ativo(j, 'j');
  const tiposAlvo = tiposAtuais(alvo, c.vj);
  const valor = (g: GolpeVivo) => {
    const e = g.efeito;
    let base = danoBase(j, 'i', g);
    if (base > 0) {
      const t = g.tipo === 'variável' ? 'normal' : g.tipo;
      const m = multiplicador(t as Tipo, tiposAlvo);
      if (m === 0) return -1;
      base += c.vi.fortalece + c.vj.expoe - c.vi.enfraquece;
      if (!e.fixo && m > 1) base += 3.5;
      if (!e.fixo && m < 1) base = Math.max(1, base - 3.5);
      if ((c.vi.usos[g.nome] ?? 0) === 2) base -= 3;
      let v = base;
      if (base >= alvo.hp) v += 100;
      if (e.status && !alvo.status) v += 3 * ((7 - (e.status.min || 1)) / 6);
      if (e.recuo) v -= e.recuo * 0.5;
      if (e.prioridade && base >= alvo.hp) v += 10;
      return v;
    }
    if (e.status) return alvo.status ? -1 : 6 * ((7 - (e.status.min || 1)) / 6);
    if (e.cura) return eu.hp < eu.hpMax / 2 ? e.cura : -1;
    if (e.perdeAcao) return 3;
    if (e.fortalece) return c.vi.fortalece ? -1 : e.fortalece * 0.8;
    if (e.protege) return c.vi.protege ? -1 : e.protege * 0.6;
    if (e.expoe) return c.vj.expoe ? -1 : e.expoe * 0.7;
    if (e.enfraquece) return c.vj.enfraquece ? -1 : e.enfraquece * 0.6;
    if (e.velUsuario) return velocidade(eu, c.vi) <= velocidade(alvo, c.vj) ? 3 : -1;
    if (e.semente) return c.vj.semente ? -1 : 4;
    if (e.especial === 'transformar') return c.vi.golpes ? -1 : 5;
    return 0;
  };
  let melhor = opcoes[0].g;
  let mv = -Infinity;
  for (const o of opcoes) { const v = valor(o.g); if (v > mv) { mv = v; melhor = o.g; } }
  return melhor;
}

/** Adversário estratégico usa Potion/Super Potion quando o HP fica baixo (gasta a ação dele). */
function inimigoUsaItem(j: Jogo): boolean {
  const c = j.combate!;
  if (c.automatico) return false;
  const p = ativo(j, 'i');
  if (p.hp <= 0 || p.hp * 100 > p.hpMax * 35) return false;
  const k = c.itensInimigo.findIndex((x) => x === 'Super Potion' || x === 'Potion');
  if (k < 0) return false;
  const item = c.itensInimigo.splice(k, 1)[0];
  const n = cura(p, item === 'Super Potion' ? 20 : 10);
  log(j, `O adversário usou ${item}: ${p.nome} recuperou ${n} HP.`);
  return true;
}

// ---------------------------------------------------------------- troca de rodada

function primeiro(j: Jogo, gj: GolpeVivo, gi: GolpeVivo | null): Lado {
  const c = j.combate!;
  const pj = !!gj.efeito.prioridade || temPrioridade(j, gj);
  const pi = !!gi?.efeito.prioridade;
  if (pj !== pi) return pj ? 'j' : 'i';
  const vj = velocidade(ativo(j, 'j'), c.vj);
  const vi = velocidade(ativo(j, 'i'), c.vi);
  if (vj !== vi) return vj > vi ? 'j' : 'i';
  for (;;) {
    const a = d6(j); const b = d6(j);
    if (a !== b) { log(j, `Empate de VEL: ${a} contra ${b}.`); return a > b ? 'j' : 'i'; }
  }
}

/** O jogador usa o golpe i: os dois agem na ordem de VEL/Prioridade. */
export function rodadaComGolpe(j: Jogo, i: number) {
  const c = j.combate!;
  const gj = golpesAtuais(ativo(j, 'j'), c.vj)[i];
  if (inimigoUsaItem(j)) {
    agir(j, 'j', gj);
  } else {
    const gi = escolhaInimigo(j);
    const quemPrimeiro = primeiro(j, gj, gi);
    c.ordem = quemPrimeiro;
    const R = rg(j);
    if (R.agiPrimeiro === null) R.agiPrimeiro = quemPrimeiro === 'j';
    if (quemPrimeiro === 'i') R.inimigoAgiuAntes = true;
    if (velocidade(ativo(j, 'j'), c.vj) < velocidade(ativo(j, 'i'), c.vi)) R.fuiMaisLento = true;
    const ordem: Lado[] = quemPrimeiro === 'j' ? ['j', 'i'] : ['i', 'j'];
    for (const lado of ordem) {
      if (c.fim) break;
      agir(j, lado, lado === 'j' ? gj : gi);
      if (verificaKO(j)) break;
    }
  }
  fecharRodada(j);
}

/** O jogador fez outra coisa (item, troca, fuga falha, captura falha): o adversário age. */
export function inimigoAge(j: Jogo) {
  const c = j.combate!;
  if (c.fim) return;
  c.ordem = 'j';
  if (!inimigoUsaItem(j)) agir(j, 'i', escolhaInimigo(j));
  verificaKO(j);
  fecharRodada(j);
}

function fecharRodada(j: Jogo) {
  const c = j.combate!;
  verificaKO(j);
  verificaImpasse(j);
  c.rodada++;
}

/** O Pokémon ativo deste lado consegue tirar HP do outro? (dano direto, Veneno, Queimadura ou semente) */
function podeFerir(j: Jogo, lado: Lado): boolean {
  const c = j.combate!;
  const alvoLado = outro(lado);
  const alvo = ativo(j, alvoLado);
  if (alvo.status?.tipo === 'veneno' || alvo.status?.tipo === 'queimadura' || vol(c, alvoLado).semente) return true;
  const tiposAlvo = tiposAtuais(alvo, vol(c, alvoLado));
  let golpes = golpesAtuais(ativo(j, lado), vol(c, lado));
  // adversário automático (selvagem, Rota, Recruta) só usa o golpe ☆
  if (lado === 'i' && c.automatico) golpes = golpes.filter((g) => g.assinatura).length ? golpes.filter((g) => g.assinatura) : golpes.slice(0, 1);
  return golpes.some((g) => {
    const e = g.efeito;
    const t = (g.tipo === 'variável' ? 'normal' : g.tipo) as Tipo;
    const atinge = multiplicador(t, tiposAlvo) !== 0;
    if (e.dano > 0 || e.tabela || e.desespero) return atinge;
    if (e.status && (e.status.tipo === 'veneno' || e.status.tipo === 'queimadura')) return atinge;
    if (e.semente) return true;
    if (e.especial === 'espelho' || e.especial === 'transformar') return true;
    return false;
  });
}

/** Decisão do autor (21/12/2026): se nenhum dos lados consegue causar dano, o confronto termina empatado. */
export function verificaImpasse(j: Jogo) {
  const c = j.combate!;
  if (c.fim || c.aguardandoTroca) return;
  if (ativo(j, 'j').hp <= 0 || ativo(j, 'i').hp <= 0) return;
  if (podeFerir(j, 'j') || podeFerir(j, 'i')) return;
  log(j, 'Nenhum dos dois consegue causar dano: o confronto termina empatado.');
  c.fim = 'empate';
}

/** Confere KOs. Retorna true se a troca de golpes deve parar. */
export function verificaKO(j: Jogo): boolean {
  const c = j.combate!;
  if (c.fim) return true;
  let parar = false;
  const ini = ativo(j, 'i');
  if (ini.hp <= 0) {
    log(j, `${ini.nome} adversário foi nocauteado!`);
    aoNocautear(j);
    conta(j, 'j', 'kos', 1);
    parar = true;
    const prox = c.inimigos.findIndex((p, k) => k > c.ai && p.hp > 0);
    if (prox < 0) { c.fim = 'vitoria'; return true; }
    c.ai = prox;
    c.vi = volatilNovo();
    c.vj.usos = {};
    c.acoesInimigo = 0;
    log(j, `O adversário enviou ${ativo(j, 'i').nome}.`);
    aoEntrar(j, 'i');
    anotaAdversario(j);
  }
  const eu = ativo(j, 'j');
  if (eu.hp <= 0 && !c.aguardandoTroca) {
    log(j, `${eu.nome} foi nocauteado!`);
    eu.status = null;
    c.kosSofridos++;
    parar = true;
    if (j.equipe.some((p) => p.hp > 0)) c.aguardandoTroca = true;
    else { c.fim = 'derrota'; return true; }
  }
  return parar;
}

/** Troca o Pokémon ativo do jogador. */
export function trocarAtivo(j: Jogo, idx: number) {
  const c = j.combate!;
  c.j = idx;
  c.vj = volatilNovo();
  c.vi.usos = {};
  c.aguardandoTroca = false;
  const m = j.equipe[idx];
  if (!c.participantes.includes(m.uid)) c.participantes.push(m.uid);
  log(j, `Vai, ${m.nome}!`);
  aoEntrar(j, 'j');
  anotaAdversario(j);
  anotaEstado(j);
}

export const podeTrocarVoluntario = (j: Jogo) => !j.combate!.vj.preso;
