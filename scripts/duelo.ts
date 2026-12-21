// Mede a chance de um inicial com HP cheio vencer um treinador de Rota da Área 1 (todos os 108). Uso: npx vite-node scripts/duelo.ts
import { DADOS } from '../src/data';
import { ativo, golpeBloqueado, golpesAtuais, danoBase } from '../src/motor/combate';
import { acao, novoJogo } from '../src/motor/jogo';
let tot = 0, win = 0;
const por: Record<string, [number, number]> = {};
for (const ini of [1, 4, 7]) for (const lider of Object.keys(DADOS.rotas)) for (let k = 0; k < 18; k++) for (let s = 0; s < 6; s++) {
  let j = novoJogo({ semente: 1000 * k + s + ini, inicial: ini, lideres: [lider, 'Misty', 'Brock'].filter((x, i, a) => a.indexOf(x) === i).concat(['Erika']).slice(0, 3) });
  const id = DADOS.rotas[lider][k].id;
  j.rotas[0].vagas[0] = id;
  j = acao(j, { t: 'rota', rota: 1, vaga: 0 });
  while (j.combate) {
    const c = j.combate; const eu = ativo(j, 'j');
    let best = 0, bv = -Infinity;
    golpesAtuais(eu, c.vj).forEach((g, i) => { if (golpeBloqueado(j, 'j', g)) return; const v = danoBase(j, 'j', g) - ((c.vj.usos[g.nome] ?? 0) === 2 ? 3 : 0); if (v > bv) { bv = v; best = i; } });
    j = acao(j, { t: 'golpe', i: best });
  }
  tot++; const w = j.fase !== 'eliminado'; if (w) win++;
  const key = ['', 'Bulbasaur', '', '', 'Charmander', '', '', 'Squirtle'][ini];
  por[key] = por[key] ?? [0, 0]; por[key][0] += w ? 1 : 0; por[key][1]++;
}
console.log('Inicial (HP cheio) x treinador de Rota da Área 1, sem fugir: vitória', (100 * win / tot).toFixed(1) + '%');
for (const [k, [a, b]] of Object.entries(por)) console.log(' ', k, (100 * a / b).toFixed(1) + '%');
