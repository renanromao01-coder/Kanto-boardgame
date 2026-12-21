import { describe, expect, it } from 'vitest';
import { DADOS, carta } from '../src/data';
import { lerDominado } from '../src/motor/dominado';
import { acao, membroNovo, novoJogo, progresso } from '../src/motor/jogo';
import { condicao, evolucoesDe } from '../src/motor/progressao';
import { regNovo, type RegConfronto } from '../src/motor/registro';
import type { Jogo } from '../src/motor/estado';

const jogo = () => novoJogo({ semente: 11, inicial: 4, lideres: ['Brock', 'Misty', 'Erika'] });
const vitoria = (p: Partial<RegConfronto> = {}): RegConfronto => ({ ...regNovo(4, 'rota'), venceu: true, sobreviveu: true, ...p });
const ko = (p: Partial<RegConfronto['kos'][number]> = {}) => ({
  golpe: 'Slash', tipo: 'normal', superEfetivo: false, prioridade: false, hpPct: 100, menorHpPct: 100, agiAntes: true, acoesDoAlvo: 1,
  jaRecebiDano: false, alvo: '1:0', alvoVel: 3, minhaVel: 6, golpesAntes: [], alvoQueEuAdormeci: false, ...p,
});

describe('Progressão e Domínio', () => {
  it('as 151 cartas têm regra, e o destino da evolução bate com o texto da carta', () => {
    const j = jogo();
    for (const p of DADOS.pokemon) {
      const m = membroNovo(j, p.id);
      const c = condicao(m, p.progressao.condicao);
      expect(c.metas.length + (c.pedra ? 1 : 0), p.nome).toBeGreaterThan(0);
      const alvo = p.progressao.condicao.match(/→\s*(.+?) ou Domínio/)?.[1];
      if (alvo && p.id !== 133) expect(evolucoesDe(p.id, p.progressao.condicao).map((id) => carta(id).nome), p.nome).toEqual([alvo]);
      if (/^Domínio:/.test(p.progressao.condicao)) expect(c.evolucoes, p.nome).toEqual([]);
    }
  });

  it('Charmander: 2 KOs liberam Evoluir OU Dominar; Evoluir mantém o dano sofrido e zera o progresso', () => {
    let j = jogo();
    const m = j.equipe[0];
    expect(() => acao(j, { t: 'evoluir', idx: 0, para: 5 })).toThrow(/ainda não cumpriu/);
    m.hist = [vitoria({ kos: [ko(), ko()] })];
    m.hp = m.hpMax - 5;
    expect(progresso(j, 0)!.metas).toEqual([{ rotulo: 'KOs', atual: 2, alvo: 2 }]);
    j = acao(j, { t: 'evoluir', idx: 0, para: 5 });
    const e = j.equipe[0];
    expect([e.nome, e.hp, e.hpMax, e.hist.length]).toEqual(['Charmeleon', carta(5).hp - 5, carta(5).hp, 0]);
    expect(j.acoes).toBe(3); // não gasta ação
  });

  it('Dominar vira a carta: novo HP, VEL e valores dos golpes; encerra a linha evolutiva', () => {
    let j = jogo();
    j.equipe[0].hist = [vitoria({ kos: [ko(), ko()] })];
    j = acao(j, { t: 'dominar', idx: 0 });
    const m = j.equipe[0];
    const d = lerDominado(4);
    expect([m.dominado, m.hpMax, m.vel]).toEqual([true, d.hp, d.vel]);
    expect(progresso(j, 0)).toBeNull();
    expect(() => acao(j, { t: 'evoluir', idx: 0, para: 5 })).toThrow(/Dominado/);
  });

  it('a Evolution Stone é exigida e gasta (Pikachu)', () => {
    let j = jogo();
    j.equipe.push(membroNovo(j, 25));
    expect(() => acao(j, { t: 'evoluir', idx: 1, para: 26 })).toThrow(/Evolution Stone/);
    j.inventario['Evolution Stone'] = 1;
    j = acao(j, { t: 'evoluir', idx: 1, para: 26 });
    expect([j.equipe[1].nome, j.inventario['Evolution Stone']]).toEqual(['Raichu', undefined]);
  });

  it('Eevee: Afinidade cumprida + Stone libera só a evolução desbloqueada', () => {
    let j: Jogo = jogo();
    const ev = membroNovo(j, 133);
    ev.afinidades = [136];
    j.equipe.push(ev);
    j.inventario['Evolution Stone'] = 1;
    expect(() => acao(j, { t: 'evoluir', idx: 1, para: 134 })).toThrow(/não pode evoluir/);
    j = acao(j, { t: 'evoluir', idx: 1, para: 136 });
    expect(j.equipe[1].nome).toBe('Flareon');
  });

  it('o lado Dominado lê os novos valores dos golpes', () => {
    const b = lerDominado(1); // Tackle 6; Vine Whip 7; Leech Seed drena/cura3; Sleep Powder 3+
    expect(b.golpes[0]!.dano).toBe(6);
    expect(b.golpes[1]!.dano).toBe(7);
    expect(b.golpes[2]!.semente!.cura).toBe(3);
    expect(b.golpes[3]!.status!.min).toBe(3);
    expect(lerDominado(102).golpes[2]!.semente).toEqual({ rodadas: 3, perde: 3, cura: 3 }); // Seed3/3
    expect(lerDominado(122).golpes[3]).toMatchObject({ protege: 7, custoHp: 3 }); // Sub self3 reduce7
    for (const p of DADOS.pokemon) {
      const d = lerDominado(p.id);
      expect(d.golpes.filter(Boolean).length + (p.id === 132 ? 3 : 0) + (p.id === 63 ? 1 : 0), p.nome).toBeGreaterThanOrEqual(3);
    }
  });

  it('o registro do confronto alimenta a condição (Squirtle sobrevive a 2 confrontos)', () => {
    let j = novoJogo({ semente: 5, inicial: 7, lideres: ['Brock', 'Misty', 'Erika'] });
    j.rotas[0].vagas = [null, null, null];
    j.capturas[0].baralho = [10, 10];
    for (let k = 0; k < 2; k++) {
      j = acao(j, { t: 'explorar', area: 1 });
      for (let n = 0; j.combate && n < 50; n++) {
        for (const i of [1, 0, 3, 2]) { try { j = acao(j, { t: 'golpe', i }); break; } catch { /* golpe bloqueado: tenta outro */ } }
      }
      j.equipe[0].hp = j.equipe[0].hpMax;
    }
    expect(j.equipe[0].hist).toHaveLength(2);
    expect(progresso(j, 0)!.metas[0].atual).toBe(2);
  });
});
