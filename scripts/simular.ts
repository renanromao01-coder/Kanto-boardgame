// Simulação do modo solo com um jogador-robô razoável, para medir dificuldade e duração.
// Uso: npx vite-node scripts/simular.ts [partidas]
import { DADOS, multiplicador, REGRAS, type Tipo } from '../src/data';
import { ativo, golpeBloqueado, golpesAtuais, tiposAtuais, danoBase } from '../src/motor/combate';
import { acao, ErroRegra, novoJogo, type Acao } from '../src/motor/jogo';
import type { Jogo } from '../src/motor/estado';
const FUGA = Number(process.env.FUGA ?? 70);
const CURA = Number(process.env.CURA ?? 90);

const tenta = (j: Jogo, a: Acao): Jogo | null => { try { return acao(j, a); } catch (e) { if (e instanceof ErroRegra) return null; throw e; } };

function melhorGolpe(j: Jogo): number {
  const c = j.combate!;
  const eu = ativo(j, 'j'); const alvo = ativo(j, 'i');
  let melhor = -1; let mv = -Infinity;
  golpesAtuais(eu, c.vj).forEach((g, i) => {
    if (golpeBloqueado(j, 'j', g)) return;
    let v = danoBase(j, 'j', g);
    if (v > 0) {
      const m = multiplicador((g.tipo === 'variável' ? 'normal' : g.tipo) as Tipo, tiposAtuais(alvo, c.vi));
      v = m === 0 ? -5 : m > 1 && !g.efeito.fixo ? v + 3.5 : m < 1 && !g.efeito.fixo ? Math.max(1, v - 3.5) : v;
      if ((c.vj.usos[g.nome] ?? 0) === 2) v -= 3;
    } else if (g.efeito.status && !alvo.status) v = 4; else if (g.efeito.cura && eu.hp < eu.hpMax / 2) v = 5; else v = 0.5;
    if (v > mv) { mv = v; melhor = i; }
  });
  return melhor < 0 ? 0 : melhor;
}

function combate(j: Jogo): Jogo {
  for (let n = 0; j.combate && n < 200; n++) {
    const c = j.combate;
    if (c.aguardandoTroca) {
      const idx = j.equipe.map((p, i) => ({ p, i })).filter((x) => x.p.hp > 0).sort((a, b) => b.p.hp - a.p.hp)[0].i;
      j = acao(j, { t: 'trocar', idx }); continue;
    }
    const eu = ativo(j, 'j'); const alvo = ativo(j, 'i');
    const vivos = j.equipe.filter((p) => p.hp > 0).length;
    // impasse (ex.: Normal x Ghost, imunes um ao outro): troca ou foge
    if (c.rodada > 30) {
      const outro = j.equipe.findIndex((p, i) => i !== c.j && p.hp > 0);
      const r = (outro >= 0 && tenta(j, { t: 'trocar', idx: outro })) || tenta(j, { t: 'fugir' }) || tenta(j, { t: 'render' });
      if (r) { j = r; continue; }
    }
    // perigo: último Pokémon perdendo a troca de golpes (turnos para cair <= turnos para derrubar)
    const meuDano = Math.max(1, danoBase(j, 'j', golpesAtuais(eu, c.vj)[melhorGolpe(j)]));
    const restoInimigo = c.inimigos.slice(c.ai).reduce((s, p) => s + p.hp, 0);
    const danoDele = Math.max(...golpesAtuais(alvo, c.vi).map((g) => danoBase(j, 'i', g)), 1);
    const perdendo = Math.ceil(eu.hp / danoDele) < Math.ceil(restoInimigo / meuDano);
    if (vivos === 1 && (eu.hp <= eu.hpMax * 0.3 || (perdendo && eu.hp <= eu.hpMax * (FUGA / 100)))) {
      if (c.tipo === 'ginasio' && j.rendicao > 0) { j = acao(j, { t: 'render' }); continue; }
      if (c.tipo !== 'ginasio') { const f = tenta(j, { t: 'fugir' }); if (f) { j = f; continue; } }
    }
    if (eu.hp <= eu.hpMax * 0.35) {
      for (const it of ['Super Potion', 'Potion']) if (j.inventario[it]) { const r = tenta(j, { t: 'usarItem', item: it, alvo: c.j }); if (r) { j = r; break; } }
      if (j !== null && j.combate && j.combate !== c) continue;
    }
    // captura: selvagem fraco e equipe com espaço
    if (c.tipo === 'selvagem' && j.equipe.length < 4 && alvo.hp <= alvo.hpMax * 0.5) {
      for (const b of ['Ultra Ball', 'Great Ball', 'Poké Ball']) if (j.inventario[b]) { const r = tenta(j, { t: 'capturar', ball: b }); if (r) { j = r; break; } }
      if (!j.combate || j.combate.rodada !== c.rodada) continue;
    }
    j = acao(j, { t: 'golpe', i: melhorGolpe(j) });
  }
  if (j.combate) {
    const c = j.combate;
    console.log(`TRAVOU: ${ativo(j, 'j').nome} ${ativo(j, 'j').hp}HP [${golpesAtuais(ativo(j, 'j'), c.vj).map((g) => g.nome).join('/')}] x ${ativo(j, 'i').nome} ${ativo(j, 'i').hp}HP [${golpesAtuais(ativo(j, 'i'), c.vi).map((g) => g.nome).join('/')}] ${j.log.slice(-4).join(' | ')}`);
    j = { ...j, combate: null, fase: 'eliminado' };
  }
  return j;
}

function turno(j: Jogo): Jogo {
  const g = j.area - 1;
  const ferido = j.equipe.some((p) => p.hp < p.hpMax * (CURA / 100));
  const curaEq = REGRAS.areas.curaEquipe[g];
  if (ferido && j.dinheiro >= curaEq) return acao(j, { t: 'centro', alvo: 'equipe' });
  if (ferido) {
    const i = j.equipe.findIndex((p) => p.hp <= 0) >= 0 ? j.equipe.findIndex((p) => p.hp <= 0) : j.equipe.findIndex((p) => p.hp < p.hpMax * 0.6);
    const r = tenta(j, { t: 'centro', alvo: i }); if (r) return r;
  }
  if (j.prestigio >= REGRAS.areas.ginasioPrestigioMin[g] && j.dinheiro >= REGRAS.areas.ginasioTaxa[g] && !ferido) {
    return combate(acao(j, { t: 'ginasio' }));
  }
  // sem Ball: compra a mais barata que estiver à venda
  if (!['Poké Ball', 'Great Ball', 'Ultra Ball'].some((b) => j.inventario[b])) {
    const v = j.mart.vagas.findIndex((n) => n === 'Poké Ball' || n === 'Great Ball');
    if (v >= 0) { const r = tenta(j, { t: 'mart', vagas: [v] }); if (r) return r; }
  }
  // primeira ida livre às áreas de captura
  if (j.equipe.length < 4 && ['Poké Ball', 'Great Ball', 'Ultra Ball'].some((b) => j.inventario[b])) {
    for (let area = 1; area <= 2; area++) if (j.idaLivre[area - 1] && j.rotas[area - 1].vagas.some(Boolean)) { const r = tenta(j, { t: 'explorar', area }); if (r) return combate(r); }
  }
  // Mart: Balls e Potions quando sobra dinheiro
  if (j.dinheiro > 700) {
    const quer = j.mart.vagas.map((n, i) => ({ n, i })).filter((x) => x.n && ['Poké Ball', 'Great Ball', 'Potion', 'Super Potion', 'Ultra Ball'].includes(x.n));
    if (quer.length) { const r = tenta(j, { t: 'mart', vagas: [quer[0].i] }); if (r) return r; }
  }
  let escolha: { rota: number; vaga: number; v: number } | null = null;
  const lider = j.lideres[j.area - 1];
  for (let rota = 1; rota <= 2; rota++) j.rotas[rota - 1].vagas.forEach((id, vaga) => {
    if (!id) return;
    const t = DADOS.rotas[lider].find((x) => x.id === id)!;
    const meus = j.equipe.filter((p) => p.hp > 0);
    let v = 0;
    for (const p of t.pokemon.slice(0, j.area)) {
      v += Math.max(...meus.flatMap((m) => m.golpes.map((g) => g.efeito.dano > 0 ? multiplicador((g.tipo === 'variável' ? 'normal' : g.tipo) as Tipo, p.tipos) : 0)));
      v -= Math.max(...meus.map((m) => multiplicador(p.golpe.tipo as Tipo, m.tipos))) - p.hp / 30;
    }
    if (!escolha || v > escolha.v) escolha = { rota, vaga, v };
  });
  if (escolha) { const e = escolha as { rota: number; vaga: number }; return combate(acao(j, { t: 'rota', rota: e.rota, vaga: e.vaga })); }
  if (j.equipe.length < 4 && (j.inventario['Poké Ball'] || j.inventario['Great Ball'])) {
    for (let area = 1; area <= 2; area++) { const r = tenta(j, { t: 'explorar', area }); if (r) return combate(r); }
  }
  return acao(j, { t: 'passar' });
}

const N = Number(process.argv[2] ?? 300);
// variantes de equilíbrio para comparar (não mudam o jogo, só esta simulação)
const V = (process.env.VARIANTE ?? '').split(',');
if (V.includes('rota75')) for (const l of Object.values(DADOS.rotas)) for (const t of l) for (const p of t.pokemon) p.hp = Math.round(p.hp * 0.75);
const res = { area: [0, 0, 0, 0], eliminado: 0, rodadas: [] as number[][], rendicao: 0, acoes: 0 };
for (let s = 1; s <= N; s++) {
  let j = novoJogo({ semente: s * 7919, inicial: [1, 4, 7][s % 3] });
  if (V.includes('din1000')) j.dinheiro = 1000;
  const chegada: number[] = [];
  let guard = 0;
  while (j.fase === 'jogando' && j.rodada < 120 && guard++ < 3000) {
    const ins = j.insignias.length;
    if (V.includes('capturaAberta')) j.idaLivre = [true, true];
    j = turno(j);
    if (j.liberar) j = acao(j, { t: 'liberar', idx: j.equipe.length - 1 });
    if (j.insignias.length > ins) chegada.push(j.rodada);
  }
  res.area[j.insignias.length]++;
  if (process.env.DET && s <= 15) console.log(`#${s} rodada ${j.rodada} P${j.prestigio} $${j.dinheiro} equipe ${j.equipe.map((p) => p.nome).join(',')} vagas ${j.rotas.map((r) => r.vagas.filter(Boolean).length + '/' + r.baralho.length).join(' ')} inv ${JSON.stringify(j.inventario)}`);
  if (j.fase === 'eliminado') res.eliminado++;
  if (j.rendicao === 0) res.rendicao++;
  res.rodadas.push(chegada);
}
const media = (k: number) => { const xs = res.rodadas.filter((r) => r.length > k).map((r) => r[k]); return xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : '-'; };
console.log(`${N} partidas solo (robô simples)`);
console.log(`Insígnias ao fim: 0=${res.area[0]} 1=${res.area[1]} 2=${res.area[2]} 3=${res.area[3]}`);
console.log(`Eliminados: ${res.eliminado} (${((100 * res.eliminado) / N).toFixed(0)}%) · usaram a Rendição: ${res.rendicao}`);
console.log(`Rodada média da 1ª/2ª/3ª Insígnia: ${media(0)} / ${media(1)} / ${media(2)}`);
