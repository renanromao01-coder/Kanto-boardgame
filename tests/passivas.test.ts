import { describe, expect, it } from 'vitest';
import { DADOS } from '../src/data';
import { lerDominado } from '../src/motor/dominado';
import { acao, membroNovo, novoJogo } from '../src/motor/jogo';
import { COM_PASSIVA } from '../src/motor/passivas';
import type { Jogo } from '../src/motor/estado';

const dominado = (j: Jogo, id: number) => {
  const m = membroNovo(j, id);
  const d = lerDominado(id);
  m.dominado = true; m.passiva = d.passiva; m.hp = m.hpMax = 300; m.vel = 99;
  m.golpes = m.golpes.map((g, i) => (d.golpes[i] ? { ...g, efeito: d.golpes[i]! } : g));
  return m;
};
const selvagemContra = (id: number, alvo: number) => {
  let j = novoJogo({ semente: 11, inicial: 4, lideres: ['Brock', 'Misty', 'Lt. Surge'] });
  j.equipe = [dominado(j, id)];
  j.capturas[0].reveladas = [{ id: alvo, hp: 200, status: null }];
  j = acao(j, { t: 'selvagem', area: 1, idx: 0 });
  j.combate!.inimigos[0].hpMax = 200;
  return j;
};

describe('habilidades passivas dos Dominados', () => {
  it('toda carta Dominada com habilidade tem regra', () => {
    const faltam = DADOS.pokemon.filter((p) => lerDominado(p.id).passiva && !COM_PASSIVA.includes(p.id)).map((p) => `${p.id} ${p.nome}`);
    expect(faltam).toEqual([]);
  });
  it('Charizard: o 1º golpe super efetivo ganha +2 (só uma vez)', () => {
    let j = selvagemContra(6, 1); // Bulbasaur: Fire é super efetivo
    const i = j.equipe[0].golpes.findIndex((g) => g.tipo === 'fire' && g.efeito.dano > 0);
    j = acao(j, { t: 'golpe', i });
    expect(j.log.some((l) => /Habilidade de Charizard: \+2/.test(l))).toBe(true);
    j = acao(j, { t: 'golpe', i });
    expect(j.log.some((l) => /Habilidade de Charizard/.test(l))).toBe(false);
  });
  it('Tentacruel: o Veneno do adversário tira 4 por ação', () => {
    let j = selvagemContra(73, 19);
    j.combate!.inimigos[0].status = { tipo: 'veneno', rodadas: 0 };
    const i = j.equipe[0].golpes.findIndex((g) => g.efeito.dano > 0);
    j = acao(j, { t: 'golpe', i });
    expect(j.log.some((l) => /perdeu 4 HP pelo Veneno/.test(l))).toBe(true);
  });
  it('Blastoise: o 1º golpe super efetivo recebido causa −3', () => {
    let j = selvagemContra(9, 25); // Pikachu: Electric é super efetivo contra Water
    j.equipe[0].vel = 1;
    const i = j.equipe[0].golpes.findIndex((g) => g.efeito.dano > 0);
    for (let k = 0; k < 6 && !j.log.some((l) => /−3 de dano recebido/.test(l)); k++) j = acao(j, { t: 'golpe', i: (i + k) % 4 });
    expect(j.log.some((l) => /Habilidade de Blastoise: −3 de dano recebido/.test(l))).toBe(true);
  });
  it('Gyarados: depois do 1º nocaute, cura 4', () => {
    let j = selvagemContra(130, 19);
    j.combate!.inimigos[0].hp = 1;
    j.equipe[0].hp = 100;
    const i = j.equipe[0].golpes.findIndex((g) => g.efeito.dano > 0);
    j = acao(j, { t: 'golpe', i });
    expect(j.log.some((l) => /Gyarados recuperou 4 HP \(habilidade\)/.test(l))).toBe(true);
  });
});
