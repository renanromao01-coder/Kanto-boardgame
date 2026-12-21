import { describe, expect, it } from 'vitest';
import { DADOS, REGRAS, carta, multiplicador } from '../src/data';

describe('dados do tabuleiro', () => {
  it('tem os 151 Pokémon com 4 golpes cada', () => {
    expect(DADOS.pokemon).toHaveLength(151);
    for (const p of DADOS.pokemon) {
      expect(p.golpes, p.nome).toHaveLength(4);
      expect(p.hp, p.nome).toBeGreaterThan(0);
      for (const g of p.golpes) expect(g.efeito, `${p.nome} / ${g.nome}`).toBeTruthy();
    }
  });

  it('soma 395 cartas físicas (§34)', () => {
    expect(DADOS.pokemon.reduce((s, p) => s + p.copias, 0)).toBe(395);
  });

  it('calcula o estágio pela pré-evolução', () => {
    expect([carta(1).estagio, carta(2).estagio, carta(3).estagio]).toEqual([1, 2, 3]);
    expect(carta(106).estagio).toBe(1); // Hitmonlee: a pré-evolução é da Ger. II
  });

  it('tem 18 treinadores de Rota por Líder, com 3 Pokémon e 3 recompensas', () => {
    expect(Object.keys(DADOS.rotas)).toHaveLength(6);
    for (const [lider, lista] of Object.entries(DADOS.rotas)) {
      expect(lista, lider).toHaveLength(18);
      for (const t of lista) {
        expect(t.pokemon).toHaveLength(3);
        // cada carta traz a própria recompensa; nunca abaixo da tabela base do §5.1
        t.recompensa.forEach((r, i) => {
          expect(r.dinheiro, t.id).toBeGreaterThanOrEqual(REGRAS.areas.rotaDinheiro[i]);
          expect(r.prestigio, t.id).toBeGreaterThanOrEqual(REGRAS.areas.rotaPrestigio[i]);
        });
      }
    }
  });

  it('tem 12 espécies por ecossistema, todas no banco', () => {
    for (const [lider, e] of Object.entries(REGRAS.ecossistemas)) {
      expect(e.rota1, lider).toHaveLength(12);
      expect(e.rota2, lider).toHaveLength(12);
      [...e.rota1, ...e.rota2].forEach((id) => expect(() => carta(id)).not.toThrow());
    }
  });

  it('Arena: 12 treinadores, 4 por etapa, 3 Pokémon com 4 golpes', () => {
    expect(DADOS.arena).toHaveLength(12);
    for (const etapa of [1, 2, 3]) expect(DADOS.arena.filter((a) => a.etapa === etapa)).toHaveLength(4);
    for (const a of DADOS.arena) {
      expect(a.equipe, a.nome).toHaveLength(3);
      a.equipe.forEach((p) => expect(p.golpes).toHaveLength(4));
    }
  });

  it('Ginásios: 6 Líderes com 3 Pokémon', () => {
    expect(DADOS.lideres).toHaveLength(6);
    DADOS.lideres.forEach((l) => expect(l.equipe, l.nome).toHaveLength(3));
  });

  it('Rocket: 4 Recrutas e 3 Executivos + Giovanni com 3 Pokémon', () => {
    expect(DADOS.recrutas).toHaveLength(4);
    expect(DADOS.chefesRocket.map((c) => c.nome)).toContain('Giovanni');
    DADOS.chefesRocket.forEach((c) => expect(c.equipe, c.nome).toHaveLength(3));
  });

  it('cartas: 28 itens, 8 Contratos, 18 Eventos, 4 Eventos Especiais', () => {
    expect(DADOS.itens).toHaveLength(28);
    expect(DADOS.contratos).toHaveLength(8);
    expect(DADOS.eventos).toHaveLength(18);
    expect(DADOS.eventosEspeciais).toHaveLength(4);
  });

  it('usa a tabela de tipos da Ger. I com as imunidades do documento', () => {
    expect(multiplicador('ground', ['flying'])).toBe(0);
    expect(multiplicador('electric', ['ground'])).toBe(0);
    expect(multiplicador('normal', ['ghost'])).toBe(0);
    expect(multiplicador('ghost', ['normal'])).toBe(0);
    expect(multiplicador('water', ['fire'])).toBe(2);
    expect(multiplicador('fire', ['water'])).toBe(0.5);
  });
});

import { existsSync } from 'node:fs';
import { ICONE_ITEM, ICONE_INSIGNIA } from '../src/data/icones';
import { RETRATO_ARENA, RETRATO_CLASSE, RETRATO_LIDER, RETRATO_ROCKET } from '../src/data/retratos';

describe('imagens', () => {
  it('todo item, Insígnia e treinador tem imagem', () => {
    for (const i of DADOS.itens) expect(existsSync(`public/itens/${ICONE_ITEM[i.nome]}.png`), i.nome).toBe(true);
    for (const b of DADOS.insignias) expect(existsSync(`public/insignias/${ICONE_INSIGNIA[b.nome]}.png`), b.nome).toBe(true);
    const nomes = [
      ...Object.values(DADOS.rotas).flat().map((t) => RETRATO_CLASSE[t.nome.replace(/\s+\d+$/, '')]),
      ...DADOS.arena.map((a) => RETRATO_ARENA[a.nome]),
      ...DADOS.lideres.map((l) => RETRATO_LIDER[l.nome]),
      ...[...DADOS.recrutas, ...DADOS.chefesRocket].map((r) => RETRATO_ROCKET[r.nome]),
    ];
    for (const n of nomes) expect(existsSync(`public/treinadores/${n}.png`), n).toBe(true);
  });
});
