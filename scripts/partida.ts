// Robô que joga partidas inteiras (solo e multijogador) para achar travamentos e erros do motor.
// Uso: npx vite-node scripts/partida.ts [partidas] [jogadores]
import { carta, REGRAS } from '../src/data';
import { ativo, golpeBloqueado, golpesAtuais } from '../src/motor/combate';
import { podeAtivar } from '../src/motor/eventos';
import type { Jogo } from '../src/motor/estado';
import { acao, chanceCaptura, ErroRegra, giovanniAqui, itensDeCombate, limiteItens, LOCAIS_G, novoJogo, progresso, proximoArena, type Acao } from '../src/motor/jogo';
import { cumprida } from '../src/motor/progressao';

const N = Number(process.argv[2] ?? 40);
const NJ = Number(process.argv[3] ?? 1);

function tenta(j: Jogo, ...as: Acao[]): Jogo | null {
  for (const a of as) {
    try { return acao(j, a); } catch (e) { if (!(e instanceof ErroRegra)) throw e; }
  }
  return null;
}

function passoCombate(j: Jogo): Jogo {
  const c = j.combate!;
  if (c.aguardandoTroca) return tenta(j, ...j.equipe.map((m, idx) => ({ t: 'trocar', idx }) as Acao))!;
  const eu = ativo(j, 'j');
  const ini = ativo(j, 'i');
  const rival = c.duelo ? 0 : undefined;
  // captura: selvagem com HP baixo, ou lendário
  if (c.tipo === 'selvagem' && j.equipe.length < 4) {
    for (const b of ['Master Ball', 'Ultra Ball', 'Great Ball', 'Poké Ball']) {
      if (!j.inventario[b]) continue;
      const ch = chanceCaptura(ini, b);
      if (!ch.motivo && (ch.min <= 4 || c.garantida || b === 'Master Ball' || ini.hp * 3 < ini.hpMax)) { const n = tenta(j, { t: 'capturar', ball: b }); if (n) return n; }
    }
  }
  const melhor = j.equipe.map((m, i) => ({ m, i })).filter(({ m, i }) => i !== c.j && m.hp * 2 > m.hpMax).sort((a, b) => b.m.hp - a.m.hp)[0];
  if (eu.hp * 4 < eu.hpMax && melhor && !c.duelo) { const n = tenta(j, { t: 'trocar', idx: melhor.i }); if (n) return n; }
  if (eu.hp * 4 < eu.hpMax && c.fugaMin != null && c.fugaMin <= 4 && j.dinheiro >= 300) { const n = tenta(j, { t: 'fugir' }); if (n) return n; }
  if (eu.hp * 3 < eu.hpMax) {
    for (const it of ['Super Potion', 'Potion']) if (j.inventario[it]) { const n = tenta(j, { t: 'usarItem', item: it, alvo: c.j, rival }); if (n) return n; }
  }
  const gs = golpesAtuais(eu, c.vj).map((g, i) => ({ g, i })).filter(({ g }) => !golpeBloqueado(j, 'j', g)).sort((a, b) => b.g.efeito.dano - a.g.efeito.dano);
  for (const { i } of gs) { const n = tenta(j, { t: 'golpe', i, rival }); if (n) return n; }
  const n = tenta(j, ...[0, 1, 2, 3].map((i) => ({ t: 'golpe', i, rival }) as Acao), { t: 'fugir' }, { t: 'render' });
  if (!n) throw new Error('combate travado');
  return n;
}

function passoMapa(j: Jogo): Jogo {
  if (j.pendentes.length) return tenta(j, ...j.pendentes[0].opcoes.map((_, k) => ({ t: 'escolher', k }) as Acao))!;
  if (j.liberar) {
    const pior = j.equipe.map((m, i) => ({ i, v: m.hpMax + (m.dominado ? 30 : 0) })).sort((a, b) => a.v - b.v)[0].i;
    return acao(j, { t: 'liberar', idx: pior });
  }
  if (j.fase !== 'jogando' && j.fase !== 'elite') return acao(j, { t: 'passar' });
  // progressão (não gasta ação)
  for (let i = 0; i < j.equipe.length; i++) {
    const c = progresso(j, i);
    if (c && cumprida(c)) { const n = tenta(j, ...c.evolucoes.map((para) => ({ t: 'evoluir', idx: i, para }) as Acao), { t: 'dominar', idx: i }); if (n) return n; }
  }
  for (let k = 0; k < j.contratos.length; k++) if (!podeAtivar(j, k)) { const n = tenta(j, { t: 'contrato', idx: k }); if (n) return n; }
  if (j.perdido) { const n = tenta(j, { t: 'procurar' }); if (n) return n; }
  const vivos = j.equipe.filter((m) => m.hp > 0);
  const saude = j.equipe.reduce((s, m) => s + m.hp, 0) / j.equipe.reduce((s, m) => s + m.hpMax, 0);
  if (j.fase === 'elite') {
    if (j.pess.eliteIdx === 0) {
      for (let k = 0; k < j.pess.encontros.length; k++) { const n = tenta(j, { t: 'encontro', k }); if (n) return n; }
      if (j.equipe.length < 4) for (const a of [1, 2]) { const n = tenta(j, { t: 'explorar', area: a }); if (n) return n; }
    }
    for (const it of ['Super Potion', 'Potion', 'Revive']) for (let i = 0; i < j.equipe.length; i++) {
      const m = j.equipe[i];
      if ((it === 'Revive') === (m.hp <= 0) && m.hp < m.hpMax * 0.6 && j.inventario[it]) { const n = tenta(j, { t: 'item', item: it, alvo: i }); if (n) return n; }
    }
    return tenta(j, { t: 'elite' }, { t: 'passar' })!;
  }
  // Giovanni no caminho: paga se der, senão luta
  const n0 = LOCAIS_G.find((l) => giovanniAqui(j, l));
  if (n0 && j.dinheiro > 900) { const n = tenta(j, { t: 'giovanni', pagar: LOCAIS_G.find((l) => l !== n0)! }); if (n) return n; }
  if (j.dinheiro < 300) for (let i = 0; i < j.equipe.length; i++) if (j.equipe[i].hp * 2 < j.equipe[i].hpMax) { const n = tenta(j, { t: 'centro', alvo: i }); if (n) return n; }
  if (saude < 0.55 || vivos.length < j.equipe.length) {
    const n = tenta(j, { t: 'centro', alvo: 'equipe' }, ...j.equipe.map((m, i) => (m.hp < m.hpMax ? ({ t: 'centro', alvo: i } as Acao) : null)).filter(Boolean) as Acao[]);
    if (n) return n;
  }
  const g = Math.min(j.area, 3) - 1;
  if (j.prestigio >= REGRAS.areas.ginasioPrestigioMin[g] && saude > 0.8 && (j.equipe.length >= j.area || j.prestigio > 12)) { const n = tenta(j, { t: 'ginasio' }); if (n) return n; }
  // Mart: Balls e Potions
  const quer = j.mart.vagas.map((v, i) => ({ v, i })).filter(({ v }) => v && ((v === 'Poké Ball' || v === 'Great Ball') && (j.inventario[v] ?? 0) < 2 || (v === 'Potion' || v === 'Super Potion') && itensDeCombate(j) < limiteItens(j)));
  if (quer.length && j.dinheiro > 600 + j.area * 200) { const n = tenta(j, { t: 'mart', vagas: [quer[0].i] }); if (n) return n; }
  if (proximoArena(j) && j.prestigio >= REGRAS.areas.ginasioPrestigioMin[g] + 3 && saude > 0.9) { const n = tenta(j, { t: 'arena' }); if (n) return n; }
  // captura enquanto a equipe é pequena
  const balls = ['Poké Ball', 'Great Ball', 'Ultra Ball'].some((b) => j.inventario[b]);
  if (balls && j.equipe.length < 4) for (const a of [1, 2]) { const n = tenta(j, { t: 'explorar', area: a }); if (n) return n; }
  // Rotas
  for (const r of [1, 2]) for (let v = 0; v < 3; v++) { const n = tenta(j, { t: 'rota', rota: r, vaga: v }); if (n) return n; }
  if (j.giovanni && j.giovanni.area === j.area && saude > 0.8) { const n = tenta(j, { t: 'giovanni' }); if (n) return n; }
  for (const a of [1, 2]) { const n = tenta(j, { t: 'explorar', area: a }); if (n) return n; }
  return acao(j, { t: 'passar' });
}

const res: Record<string, number> = {};
const ins: number[] = [];
let rodadas = 0;
for (let s = Number(process.env.DE ?? 1); s <= N; s++) {
  let j = novoJogo({ semente: s * 7919, lideres: undefined, jogadores: Array.from({ length: NJ }, (_, k) => ({ nome: `R${k + 1}`, inicial: REGRAS.iniciais[(s + k) % 3] })) });
  if (process.env.FORTE) {
    // modo de verificação do fluxo: equipe muito forte para atravessar a partida inteira
    const reforca = (eq: typeof j.equipe) => eq.forEach((m) => { m.hp = m.hpMax = 400; });
    j.jogadores.forEach((p) => reforca(p.equipe));
    reforca(j.equipe);
  }
  let passos = 0;
  try {
    while (!j.fim && passos++ < 3000) j = j.combate ? passoCombate(j) : passoMapa(j);
  } catch (e) {
    console.log(`partida ${s}: ERRO ${(e as Error).message}\n${(e as Error).stack?.split('\n').slice(1, 4).join('\n')}`);
    res.erro = (res.erro ?? 0) + 1;
    continue;
  }
  const k = j.fim ? j.fim.tipo : "travou";
  console.log(`partida ${s}: ${k}, rodada ${j.rodada}, passos ${passos}`);
  if (k === 'travou' && process.env.DBG) console.log(JSON.stringify({ din: j.dinheiro, pr: j.prestigio, acoes: j.acoes, giov: j.giovanni, rotas: j.rotas.map((r) => [r.vagas, r.baralho.length]), cap: j.capturas.map((a) => [a.reveladas.length, a.baralho.length]), eq: j.equipe.map((m) => `${m.nome} ${m.hp}/${m.hpMax}`), inv: j.inventario, log: j.log.slice(-12), cb: j.combate && { tipo: j.combate.tipo, ini: j.combate.inimigos.map((p) => `${p.nome} ${p.hp}/${p.hpMax} ${p.golpes.map((g) => g.nome).join(',')}`), rod: j.combate.rodada, eu: j.equipe.map((m) => m.golpes.map((g) => g.nome).join(',')) }, arena: j.arena }));
  if (k === 'travou') console.log(`partida ${s}: travou na rodada ${j.rodada}, fase ${j.fase}, área ${j.area}, pendentes ${j.pendentes.length}, combate ${!!j.combate}`);
  res[k] = (res[k] ?? 0) + 1;
  rodadas += j.rodada;
  ins.push(Math.max(...j.jogadores.map((_, i) => (i === j.vez ? j : j.jogadores[i]).insignias.length)));
}
console.log(`${N} partidas, ${NJ} jogador(es):`, res);
console.log('Insígnias (máximo por partida):', [0, 1, 2, 3].map((n) => `${n}: ${ins.filter((x) => x === n).length}`).join(' · '), `· rodada média ${(rodadas / N).toFixed(1)}`);
void carta;
