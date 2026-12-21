import { describe, expect, it } from 'vitest';
import { DADOS, carta } from '../src/data';
import { EfeitoDesconhecido, lerEfeito } from '../src/motor/efeitos';
import { acao, chanceCaptura, copiasLivres, ErroRegra, membroNovo, novoJogo, type Acao } from '../src/motor/jogo';
import type { Jogo } from '../src/motor/estado';
import { ativo, volatilNovo } from '../src/motor/combate';

const todosOsGolpes = () => [
  ...DADOS.pokemon.flatMap((p) => p.golpes),
  ...Object.values(DADOS.rotas).flat().flatMap((t) => t.pokemon.map((p) => p.golpe)),
  ...DADOS.arena.flatMap((a) => a.equipe.flatMap((p) => p.golpes)),
  ...DADOS.lideres.flatMap((l) => l.equipe.flatMap((p) => p.golpes)),
  ...DADOS.recrutas.flatMap((r) => r.pokemon.map((p) => p.golpe)),
  ...DADOS.chefesRocket.flatMap((r) => r.equipe.flatMap((p) => p.golpes)),
];

describe('efeitos dos golpes', () => {
  it('todo golpe do banco tem regra', () => {
    for (const g of todosOsGolpes()) {
      expect(() => lerEfeito(g.efeito), `${g.nome}: ${g.efeito}`).not.toThrow();
    }
  });
  it('lê os formatos principais', () => {
    expect(lerEfeito('6 de dano. Role 1D6; com 5+, aplica Queimadura.')).toEqual({ dano: 6, status: { tipo: 'queimadura', min: 5 } });
    expect(lerEfeito('0 dano; role 1D6: 4+ aplica Sleep (máx. 3 rodadas).')).toEqual({ dano: 0, status: { tipo: 'sono', min: 4 } });
    expect(lerEfeito('5 de dano e possui Prioridade.')).toEqual({ dano: 5, prioridade: true });
    expect(lerEfeito('não causa dano. O próximo golpe que acertar o alvo causa +3 de dano.')).toEqual({ dano: 0, expoe: 3 });
    expect(lerEfeito('14 de dano; após resolver, o usuário sofre 10 de dano.')).toEqual({ dano: 14, recuo: 10 });
    expect(lerEfeito('role 1D6 e cause o dano indicado pela tabela do golpe: 1-2=7, 3-4=9, 5=11, 6=13.').tabela).toHaveLength(4);
    expect(() => lerEfeito('faz algo novo que o motor não conhece')).toThrow(EfeitoDesconhecido);
  });
});

const jogo = (semente = 7, lideres = ['Brock', 'Misty', 'Lt. Surge']) => novoJogo({ semente, inicial: 4, lideres });
const faz = (j: Jogo, ...as: Acao[]) => as.reduce((x, a) => acao(x, a), j);

/** Vence o confronto atual usando o golpe de maior dano disponível (e cura se precisar). */
function lutar(j: Jogo, limite = 60): Jogo {
  let n = 0;
  while (j.combate && n++ < limite) {
    const c = j.combate;
    if (c.aguardandoTroca) { j = acao(j, { t: 'trocar', idx: j.equipe.findIndex((p) => p.hp > 0) }); continue; }
    const golpes = ativo(j, 'j').golpes.map((g, i) => ({ g, i }));
    let feito = false;
    for (const { i } of golpes.sort((a, b) => b.g.efeito.dano - a.g.efeito.dano)) {
      try { j = acao(j, { t: 'golpe', i }); feito = true; break; } catch (e) { if (!(e instanceof ErroRegra)) throw e; }
    }
    if (!feito) throw new Error('nenhum golpe disponível');
  }
  return j;
}

describe('preparação', () => {
  it('começa com o inicial, ₽500, 3 ações, 1 Rendição e 3 treinadores em cada Rota', () => {
    const j = jogo();
    expect(j.equipe.map((p) => p.nome)).toEqual(['Charmander']);
    expect([j.dinheiro, j.acoes, j.rendicao, j.area]).toEqual([500, 3, 1, 1]);
    expect(j.rotas.map((r) => r.vagas.filter(Boolean).length)).toEqual([3, 3]);
    expect(j.mart.vagas.filter(Boolean)).toHaveLength(3);
    expect(j.capturas.map((a) => a.baralho.length)).toEqual([12, 12]);
  });
  it('a mesma semente gera a mesma partida', () => {
    expect(JSON.stringify(jogo(42))).toBe(JSON.stringify(jogo(42)));
    expect(JSON.stringify(jogo(42))).not.toBe(JSON.stringify(jogo(43)));
  });
  it('sorteia 3 Líderes diferentes quando não são informados', () => {
    const j = novoJogo({ semente: 1, inicial: 1 });
    expect(new Set(j.lideres).size).toBe(3);
  });
});

describe('mapa e turno', () => {
  it('a primeira ida a cada área de captura é livre; depois, só com a Rota vencida', () => {
    let j = jogo();
    j.capturas[0].baralho = [16];
    j = faz(j, { t: 'explorar', area: 1 }, { t: 'fugir' });
    while (j.combate) j = faz(j, { t: 'fugir' });
    if (j.fase !== 'jogando') return;
    expect(j.idaLivre).toEqual([false, true]);
    expect(() => acao(j, { t: 'explorar', area: 1 })).toThrow(/Derrote os 3 treinadores/);
    expect(() => acao(j, { t: 'selvagem', area: 1, idx: 0 })).toThrow(/Derrote os 3 treinadores/);
  });
  it('entrar num confronto gasta 1 ação; o confronto vai até o fim sem gastar mais', () => {
    let j = faz(jogo(), { t: 'rota', rota: 1, vaga: 0 });
    expect(j.acoes).toBe(2);
    expect(j.combate).not.toBeNull();
    j = lutar(j);
    expect(j.combate).toBeNull();
    expect(j.acoes === 2 || j.fase === 'eliminado').toBe(true);
  });
  it('vencer treinador de Rota dá dinheiro e Prestígio da carta e libera a vaga', () => {
    let j = faz(jogo(), { t: 'rota', rota: 1, vaga: 0 });
    const id = j.combate!.origem!;
    j = lutar(j);
    if (j.fase === 'eliminado') return;
    const t = DADOS.rotas.Brock.find((x) => x.id === id)!;
    expect(j.dinheiro).toBe(500 + t.recompensa[0].dinheiro);
    expect(j.prestigio).toBe(t.recompensa[0].prestigio);
    expect(j.rotas[0].vagas[0]).toBeNull();
  });
  it('3 ações encerram o turno; a cada 3 rodadas as vagas vazias são repostas', () => {
    let j = jogo();
    j = faz(j, { t: 'passar' });
    expect([j.rodada, j.acoes]).toEqual([2, 3]);
    j.rotas[0].vagas[0] = null;
    j = faz(j, { t: 'passar' });
    expect(j.rotas[0].vagas[0]).toBeNull();
    j = faz(j, { t: 'passar' });
    expect(j.rodada).toBe(4);
    expect(j.rotas[0].vagas[0]).not.toBeNull();
    expect(j.capturas.map((a) => a.reveladas.length)).toEqual([1, 1]);
  });
});

describe('ajustes de equilíbrio do autor', () => {
  it('começa com 1 Poké Ball e 1 Potion', () => {
    expect(jogo().inventario).toEqual({ 'Poké Ball': 1, Potion: 1 });
  });
  it('treinadores de Rota da Área 1 têm 75% do HP', () => {
    let j = jogo();
    const t = DADOS.rotas.Brock.find((x) => x.id === j.rotas[0].vagas[0])!;
    j = faz(j, { t: 'rota', rota: 1, vaga: 0 });
    expect(j.combate!.inimigos[0].hpMax).toBe(Math.round(t.pokemon[0].hp * 0.75));
  });
  it('a primeira tentativa de fuga de cada confronto sempre funciona', () => {
    let j = faz(jogo(), { t: 'rota', rota: 1, vaga: 0 });
    j = faz(j, { t: 'fugir' });
    expect(j.combate).toBeNull();
    expect(j.rotas[0].vagas[0]).not.toBeNull(); // o treinador continua na Rota
  });
});

describe('Centro e Mart', () => {
  it('cura no Centro pelo preço da Área e remove status', () => {
    let j = jogo();
    j.equipe[0].hp = 3; j.equipe[0].status = { tipo: 'veneno', rodadas: 0 };
    j = faz(j, { t: 'centro', alvo: 0 });
    expect([j.equipe[0].hp, j.equipe[0].status, j.dinheiro, j.acoes]).toEqual([j.equipe[0].hpMax, null, 400, 2]);
  });
  it('compra várias vagas numa visita e respeita o limite de itens de combate', () => {
    let j = jogo();
    j.dinheiro = 5000;
    j.inventario = {};
    j.mart.vagas = ['Potion', 'Potion', 'Super Potion'];
    expect(() => faz(j, { t: 'mart', vagas: [0, 1, 2] })).toThrow(/Limite de 2/);
    j.mart.vagas = ['Potion', 'Poké Ball', 'Great Ball'];
    j = faz(j, { t: 'mart', vagas: [0, 1, 2] });
    expect(j.inventario).toEqual({ Potion: 1, 'Poké Ball': 1, 'Great Ball': 1 });
    expect(j.mart.vagas).toEqual([null, null, null]);
    j = faz(j, { t: 'passar' });
    expect(j.mart.vagas.filter(Boolean)).toHaveLength(3); // repostas no início da rodada seguinte
  });
});

describe('captura', () => {
  it('segue a tabela do §7 e a Ball mínima por estágio', () => {
    const pidgey = { ...membroNovo(jogo(), 16) };
    expect(chanceCaptura(pidgey, 'Poké Ball').min).toBe(6);
    pidgey.hp = Math.floor(pidgey.hpMax * 0.1);
    expect(chanceCaptura(pidgey, 'Poké Ball').min).toBe(3);
    pidgey.status = { tipo: 'sono', rodadas: 0 };
    expect(chanceCaptura(pidgey, 'Poké Ball').min).toBe(2);
    const graveler = membroNovo(jogo(), 75);
    expect(chanceCaptura(graveler, 'Poké Ball').motivo).toMatch(/Great Ball/);
    expect(chanceCaptura(graveler, 'Master Ball').min).toBe(1);
  });
  it('captura com Master Ball, a carta sai da área e conta nas cópias', () => {
    let j = jogo();
    j.rotas[0].vagas = [null, null, null];
    j.inventario['Master Ball'] = 1;
    j = faz(j, { t: 'explorar', area: 1 });
    const id = j.combate!.inimigos[0].id;
    const livres = copiasLivres(j, id);
    j = faz(j, { t: 'capturar', ball: 'Master Ball' });
    expect(j.combate).toBeNull();
    expect(j.equipe.map((p) => p.id)).toContain(id);
    expect(j.capturas[0].reveladas).toHaveLength(0);
    expect(copiasLivres(j, id)).toBe(livres);
  });
  it('com 5 Pokémon, é preciso liberar 1 antes de seguir', () => {
    let j = jogo();
    for (const id of [16, 19, 21]) j.equipe.push(membroNovo(j, id));
    j.rotas[0].vagas = [null, null, null];
    j.inventario['Master Ball'] = 1;
    j = faz(j, { t: 'explorar', area: 1 }, { t: 'capturar', ball: 'Master Ball' });
    expect(j.liberar).toBe(true);
    expect(() => faz(j, { t: 'passar' })).toThrow(/liberar/);
    j = faz(j, { t: 'liberar', idx: 1 });
    expect(j.equipe).toHaveLength(4);
  });
});

describe('combate', () => {
  /** Monta um confronto controlado contra um Pokémon de carta */
  function duelo(meu: number, dele: number) {
    let j = jogo(3);
    j.equipe = [membroNovo(j, meu)];
    j.rotas[0].vagas = [null, null, null];
    j.capturas[0].baralho = [dele];
    j = faz(j, { t: 'explorar', area: 1 });
    return j;
  }
  it('super efetivo soma 1D6; resistido tira 1D6 (mínimo 1); imunidade zera', () => {
    let j = duelo(7, 4); // Squirtle x Charmander: Water Gun é super efetivo
    const antes = j.combate!.inimigos[0].hp;
    const iWater = j.equipe[0].golpes.findIndex((g) => g.nome === 'Water Gun');
    j = faz(j, { t: 'golpe', i: iWater });
    const sofreu = antes - (j.combate?.inimigos[0].hp ?? 0);
    expect(sofreu).toBeGreaterThanOrEqual(6 + 1);
    expect(j.log.some((l) => l.startsWith('Super efetivo'))).toBe(true);
  });
  it('antirrepetição: 3º uso tem -3 de dano e depois o golpe fica bloqueado', () => {
    let j = duelo(1, 143); // Bulbasaur x Snorlax (HP alto)
    const i = j.equipe[0].golpes.findIndex((g) => g.nome === 'Tackle');
    j = faz(j, { t: 'golpe', i }, { t: 'golpe', i });
    j = faz(j, { t: 'golpe', i });
    if (j.combate) {
      expect(j.log.some((l) => l.includes('3º uso de Tackle'))).toBe(true);
      expect(() => faz(j, { t: 'golpe', i })).toThrow(/3 vezes/);
    }
  });
  it('o jogador nocauteado escolhe quem entra; sem ninguém de pé, a jornada termina', () => {
    let j = duelo(10, 6); // Caterpie x Charizard
    j.equipe.push(membroNovo(j, 1));
    j.equipe[0].hp = 1;
    for (let k = 0; k < 5 && j.combate && !j.combate.aguardandoTroca; k++) j = faz(j, { t: 'golpe', i: 0 });
    if (j.combate?.aguardandoTroca) {
      expect(() => faz(j, { t: 'golpe', i: 0 })).toThrow(/Escolha quem entra/);
      j = faz(j, { t: 'trocar', idx: 1 });
      expect(ativo(j, 'j').nome).toBe('Bulbasaur');
    }
  });
  it('status: Veneno tira 3 HP ao fim da própria ação e dura no máximo 3 rodadas', () => {
    let j = duelo(7, 143);
    j.equipe[0].status = { tipo: 'veneno', rodadas: 0 };
    j.combate!.vi = { ...volatilNovo(), perdeAcao: true };
    const hp = j.equipe[0].hp;
    const i = j.equipe[0].golpes.findIndex((g) => g.efeito.especial === undefined && g.efeito.protege);
    j = faz(j, { t: 'golpe', i: i < 0 ? 0 : i });
    expect(j.equipe[0].hp).toBeLessThanOrEqual(hp - 3);
    j.equipe[0].status!.rodadas = 2;
    j = faz(j, { t: 'golpe', i: 0 });
    expect(j.equipe[0].status).toBeNull();
  });
  it('impasse: se nenhum dos lados consegue causar dano, o confronto termina empatado', () => {
    let j = jogo(5, ['Sabrina', 'Misty', 'Brock']);
    j.equipe = [membroNovo(j, 19)]; // Rattata: só golpes Normal
    j.rotas[0].vagas[0] = 'T02-SABRINA-06'; // Gastly com Lick (Ghost)
    j = faz(j, { t: 'rota', rota: 1, vaga: 0 });
    expect(j.combate).toBeNull();
    expect(j.log.some((l) => l.includes('empatado'))).toBe(true);
    expect(j.fase).toBe('jogando');
    expect(j.rotas[0].vagas[0]).toBe('T02-SABRINA-06'); // o treinador continua na Rota
    expect([j.dinheiro, j.prestigio]).toEqual([500, 0]);
  });
  it('não pode fugir de Ginásio; a Rendição é única', () => {
    let j = jogo();
    j.prestigio = 4;
    j = faz(j, { t: 'ginasio' });
    expect(j.dinheiro).toBe(200);
    expect(() => faz(j, { t: 'fugir' })).toThrow(/Ginásio/);
    j = faz(j, { t: 'render' });
    expect([j.combate, j.rendicao, j.insignias]).toEqual([null, 0, []]);
  });
  it('vencer o Ginásio dá a Insígnia, prêmios e leva à Área 2 com Prestígio zerado', () => {
    let j = jogo();
    j.prestigio = 4;
    j.equipe[0] = { ...membroNovo(j, 150), uid: j.equipe[0].uid };
    j = lutar(faz(j, { t: 'ginasio' }));
    expect(j.insignias).toEqual(['Boulder']);
    expect([j.area, j.prestigio]).toEqual([2, 0]);
    expect(j.dinheiro).toBeGreaterThanOrEqual(200 + 300);
    expect(j.rotas[0].vagas.every(Boolean)).toBe(true);
  });
});

describe('dados de captura', () => {
  it('estágios evoluídos na natureza exigem Ball melhor', () => {
    expect(carta(44).estagio).toBe(2); // Gloom no ecossistema de Erika
  });
});
