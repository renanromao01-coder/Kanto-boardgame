import { describe, expect, it } from 'vitest';
import { carta } from '../src/data';
import { acao, ErroRegra, jogador, membroNovo, novoJogo, type Acao } from '../src/motor/jogo';
import { ativo } from '../src/motor/combate';
import { contratoCumprido, podeAtivar } from '../src/motor/eventos';
import type { Jogo } from '../src/motor/estado';

const faz = (j: Jogo, ...as: Acao[]) => as.reduce((x, a) => acao(x, a), j);
const LIDERES = ['Brock', 'Misty', 'Lt. Surge'];
const solo = (semente = 7) => novoJogo({ semente, inicial: 4, lideres: LIDERES });
const multi = (n = 2, semente = 7) =>
  novoJogo({ semente, lideres: LIDERES, jogadores: [{ nome: 'Ana', inicial: 1 }, { nome: 'Bia', inicial: 4 }, { nome: 'Caio', inicial: 7 }, { nome: 'Duda', inicial: 1 }].slice(0, n) });

/** Equipe forte para testes de luta */
const forte = (j: Jogo) => { j.equipe[0] = { ...membroNovo(j, 149), uid: j.equipe[0].uid, hp: 900, hpMax: 900 }; return j; };

function lutar(j: Jogo, limite = 80): Jogo {
  let n = 0;
  while (j.combate && n++ < limite) {
    const c = j.combate;
    if (c.aguardandoTroca) { j = acao(j, { t: 'trocar', idx: j.equipe.findIndex((p) => p.hp > 0) }); continue; }
    const golpes = ativo(j, 'j').golpes.map((g, i) => ({ g, i }));
    let feito = false;
    for (const { i } of golpes.sort((a, b) => b.g.efeito.dano - a.g.efeito.dano)) {
      try { j = acao(j, { t: 'golpe', i, rival: c.duelo ? 0 : undefined }); feito = true; break; } catch (e) { if (!(e instanceof ErroRegra)) throw e; }
    }
    if (!feito) throw new Error('nenhum golpe disponível');
  }
  return j;
}
/** Resolve todas as cartas pendentes com a 1ª opção liberada (e luta, se a carta abrir confronto) */
function resolver(j: Jogo): Jogo {
  let n = 0;
  while ((j.pendentes.length || j.combate) && n++ < 20) {
    if (j.combate) { j = lutar(j); continue; }
    const k = j.pendentes[0].opcoes.findIndex((o) => !o.bloq);
    j = acao(j, { t: 'escolher', k });
  }
  return j;
}
function vencerGinasio(j: Jogo): Jogo {
  j = forte(structuredClone(j));
  j.prestigio = 20; j.dinheiro += 1000;
  return resolver(lutar(faz(j, { t: 'ginasio' })));
}

describe('multijogador local', () => {
  it('cada jogador tem sua equipe, dinheiro e 2 Contratos; o mapa da Área é compartilhado', () => {
    const j = multi(3);
    expect(j.jogadores.map((p) => p.nome)).toEqual(['Ana', 'Bia', 'Caio']);
    expect(j.jogadores.map((p) => p.equipe[0].nome)).toEqual(['Bulbasaur', 'Charmander', 'Squirtle']);
    expect(j.jogadores.every((p) => p.contratos.length === 2)).toBe(true);
    expect(new Set(j.jogadores.flatMap((p) => p.contratos.map((c) => c.id))).size).toBe(6);
    expect(j.vez).toBe(0);
    expect(j.nome).toBe('Ana');
  });
  it('passa a vez ao fim das 3 ações; a rodada só avança quando todos jogaram', () => {
    let j = multi(2);
    j = faz(j, { t: 'centro', alvo: 'equipe' }, { t: 'passar' });
    expect([j.vez, j.nome, j.rodada, j.acoes]).toEqual([1, 'Bia', 1, 3]);
    expect(jogador(j, 0).dinheiro).toBe(200);
    expect(j.dinheiro).toBe(500);
    j = faz(j, { t: 'passar' });
    expect([j.vez, j.nome, j.rodada]).toEqual([0, 'Ana', 2]);
    expect(j.dinheiro).toBe(200);
  });
  it('o que um jogador faz no mapa vale para os outros da mesma Área', () => {
    let j = multi(2);
    const antes = j.rotas[0].vagas[0];
    j = forte(j);
    j = lutar(faz(j, { t: 'rota', rota: 1, vaga: 0 }));
    expect(j.rotas[0].vagas[0]).toBeNull();
    j = faz(j, { t: 'passar' });
    expect(j.nome).toBe('Bia');
    expect(j.rotas[0].vagas[0]).toBeNull();
    expect(antes).not.toBeNull();
  });
  it('quem é eliminado sai da rotação; o último vivo é o Treinador Mais Apto', () => {
    let j = multi(2);
    j.equipe[0].hp = 1;
    j.equipe[0].golpes = j.equipe[0].golpes.map((g) => ({ ...g, efeito: { dano: 0 } }));
    j = faz(j, { t: 'rota', rota: 1, vaga: 0 });
    for (let n = 0; n < 30 && j.combate; n++) j = faz(j, { t: 'golpe', i: n % 4 });
    expect(jogador(j, 0).fase).toBe('eliminado');
    expect(j.nome).toBe('Bia');
    expect(j.maisApto).toBe(1);
    j = faz(j, { t: 'passar' });
    expect(j.nome).toBe('Bia');
    j = faz(j, { t: 'encerrar' });
    expect(j.fim).toEqual({ tipo: 'maisApto', vencedor: 1 });
  });
  it('as Conquistas de Ginásio só vão para o primeiro a cumprir', () => {
    let j = multi(2);
    j = vencerGinasio(j);
    expect(j.conquistas.Brock).toContain('Pioneiro');
    expect(jogador(j, 0).insignias).toEqual(['Boulder']);
    expect(jogador(j, 0).area).toBe(2);
    // Bia continua na Área 1, com o mesmo mapa
    if (j.vez === 0) j = faz(j, { t: 'passar' });
    expect([j.nome, j.area]).toEqual(['Bia', 1]);
    const din = j.dinheiro + 1000;
    j = vencerGinasio(j);
    const bia = jogador(j, 1);
    expect(bia.insignias).toEqual(['Boulder']);
    expect(bia.dinheiro).toBeLessThan(din); // sem o ₽300 do Pioneiro
  });
});

describe('impasse', () => {
  it('selvagem automático: só o golpe ☆ conta (Gastly × Pidgey termina empatado)', () => {
    let j = solo();
    j.equipe[0] = { ...membroNovo(j, 92), uid: j.equipe[0].uid };
    j.capturas[0].reveladas = [{ id: 16, hp: 27, status: null }];
    j = faz(j, { t: 'selvagem', area: 1, idx: 0 });
    expect(j.combate).toBeNull();
    expect(j.ultimo?.fim).toBe('empate');
  });
});

describe('falência (decisão do autor)', () => {
  it('zerar o dinheiro conta 1 falência; a 2ª elimina', () => {
    let j = solo();
    j.dinheiro = 300;
    j = faz(j, { t: 'centro', alvo: 'equipe' });
    expect([j.dinheiro, j.pess.falencias, j.fase]).toEqual([0, 1, 'jogando']);
    j.equipe[0].hp = 1;
    j = faz(j, { t: 'centro', alvo: 0 }); // cura de emergência não muda o dinheiro: não conta de novo
    expect(j.pess.falencias).toBe(1);
    j.dinheiro = 100; j.equipe[0].hp = 1;
    j = faz(j, { t: 'centro', alvo: 0 });
    expect(j.fase).toBe('eliminado');
    expect(j.fim?.tipo).toBe('eliminados');
  });
});

describe('falência no fim do turno', () => {
  it('conta mesmo quando a ação que zerou também passa a vez', () => {
    let j = multi(2);
    j.dinheiro = 100; j.acoes = 1; j.equipe[0].hp = 1;
    j = faz(j, { t: 'centro', alvo: 0 });
    expect(j.nome).toBe('Bia');
    expect(jogador(j, 0).pess.falencias).toBe(1);
  });
});

describe('Cura de emergência', () => {
  it('sem dinheiro para nenhuma cura, o Centro cura 1 Pokémon até a metade, de graça', () => {
    let j = solo();
    j.dinheiro = 50; j.equipe[0].hp = 3; j.pess.falencias = 0;
    expect(() => faz(j, { t: 'centro', alvo: 'equipe' })).toThrow(/custa/);
    j = faz(j, { t: 'centro', alvo: 0 });
    expect([j.equipe[0].hp, j.dinheiro, j.acoes]).toEqual([14, 50, 2]);
    expect(() => faz(j, { t: 'centro', alvo: 0 })).toThrow(/metade/);
  });
});

describe('modos de jogo', () => {
  it('Jornada acelerada: ₽800, Ginásio com 3★ e Rota vale +1★', () => {
    let j = novoJogo({ semente: 7, inicial: 4, lideres: LIDERES, modo: 'acelerada' });
    expect(j.dinheiro).toBe(800);
    j = forte(j);
    j = lutar(faz(j, { t: 'rota', rota: 1, vaga: 0 }));
    expect(j.prestigio).toBeGreaterThanOrEqual(2);
    j.prestigio = 3;
    j = faz(j, { t: 'ginasio' });
    expect(j.combate?.tipo).toBe('ginasio');
  });
  it('Limite de rodadas: acaba no fim da rodada limite e vence o melhor placar', () => {
    let j = novoJogo({ semente: 7, lideres: LIDERES, modo: 'rodadas', limite: 15, jogadores: [{ nome: 'Ana', inicial: 1 }, { nome: 'Bia', inicial: 4 }] });
    expect(j.limite).toBe(15);
    jogador(j, 1).insignias = ['Boulder'];
    for (let k = 0; k < 40 && !j.fim; k++) j = faz(j, { t: 'passar' });
    expect(j.rodada).toBe(15);
    expect(j.fim).toEqual({ tipo: 'limite', vencedor: 1 });
  });
  it('Limite de rodadas no solo: sem Campeão dentro do limite, não há vencedor', () => {
    let j = novoJogo({ semente: 7, inicial: 4, lideres: LIDERES, modo: 'rodadas', limite: 15 });
    for (let k = 0; k < 20 && !j.fim; k++) j = faz(j, { t: 'passar' });
    expect(j.fim).toEqual({ tipo: 'limite', vencedor: null });
  });
});

describe('Arena', () => {
  it('exige Prestígio, cobra entrada, consome Prestígio e dá prêmio + carta de recompensa', () => {
    let j = solo();
    expect(() => faz(j, { t: 'arena' })).toThrow(/Prestígio/);
    j.prestigio = 3;
    j = forte(j);
    const t = j.arena[0][0];
    j = faz(j, { t: 'arena' });
    expect(j.combate?.tipo).toBe('arena');
    expect(j.combate?.inimigos).toHaveLength(2);
    expect([j.dinheiro, j.prestigio]).toEqual([300, 2]);
    j = lutar(j);
    expect(j.arena[0]).not.toContain(t);
    expect(j.dinheiro).toBeGreaterThanOrEqual(600);
    expect(j.stats.vitoriasArena).toBe(1);
    expect(j.recompensasArena).toHaveLength(11);
  });
  it('Arena: fuga só com 5+, sem a 1ª fuga garantida; Rendição sem prêmio', () => {
    let j = solo();
    j.prestigio = 3;
    j = faz(j, { t: 'arena' });
    expect(j.combate?.fugaMin).toBe(5);
    j = faz(j, { t: 'render' });
    expect([j.combate, j.rendicao]).toEqual([null, 0]);
    expect(j.dinheiro).toBe(300);
  });
});

describe('Eventos e Equipe Rocket', () => {
  it('cada Insígnia compra 1 Evento, que precisa ser resolvido antes de seguir', () => {
    let j = solo();
    j = forte(j); j.prestigio = 4; j.dinheiro = 2000;
    j = lutar(faz(j, { t: 'ginasio' }));
    expect(j.pendentes.length).toBeGreaterThan(0);
    expect(j.eventos).toHaveLength(17);
    expect(() => faz(j, { t: 'centro', alvo: 'equipe' })).toThrow(/pendente/);
    j = resolver(j);
    expect(j.pendentes).toHaveLength(0);
  });
  it('Giovanni ocupa um local: lutar ou pagar ₽400 para reposicionar', () => {
    let j = solo();
    j.pendentes.push({ t: 'evento', carta: 'T09-04', titulo: 'Invasão', texto: '', opcoes: [{ rotulo: 'Mart', dado: 'mart' }] });
    j = faz(j, { t: 'escolher', k: 0 });
    expect(j.giovanni).toEqual({ area: 1, local: 'mart' });
    expect(() => faz(j, { t: 'mart', vagas: [0] })).toThrow(/Giovanni/);
    j = faz(j, { t: 'giovanni', pagar: 'arena' });
    expect([j.dinheiro, j.giovanni?.local, j.acoes]).toEqual([100, 'arena', 3]);
    j = forte(j);
    j.giovanni!.local = 'centro';
    j = lutar(faz(j, { t: 'giovanni' }));
    expect(j.giovanni).toBeNull();
    expect(j.stats.vitoriasRocket).toBe(1);
    expect(j.inventario['Ultra Ball']).toBe(1);
  });
  it('Executivo é tático e não deixa fugir; Recruta é automático', () => {
    let j = solo();
    j.area = 2;
    j.pendentes.push({ t: 'evento', carta: 'T09-03', titulo: 'Executivo', texto: '', opcoes: [{ rotulo: 'ok', dado: null }] });
    j = faz(j, { t: 'escolher', k: 0 });
    expect(j.combate?.tipo).toBe('rocket');
    expect(j.combate?.automatico).toBe(false);
    expect(() => faz(j, { t: 'fugir' })).toThrow(/fugir/);
    let k = solo();
    k.pendentes.push({ t: 'evento', carta: 'T09-01', titulo: 'Emboscada', texto: '', opcoes: [{ rotulo: 'ok', dado: null }] });
    k = faz(k, { t: 'escolher', k: 0 });
    expect(k.combate?.automatico).toBe(true);
  });
});

describe('Contratos de Pesquisa e Eventos Especiais', () => {
  it('concluído num turno, ativa no início de um turno futuro e põe o lendário numa área de captura', () => {
    let j = solo();
    j.contratos = [{ id: 'T08-08', concluido: null, ativado: false }];
    j.insignias = ['Boulder', 'Cascade'];
    j.stats.evolucoes = 1; j.stats.dominios = 1;
    j = faz(j, { t: 'centro', alvo: 'equipe' });
    expect(j.contratos[0].concluido).toBe(1);
    expect(podeAtivar(j, 0)).toMatch(/turno futuro/);
    j = faz(j, { t: 'passar' });
    j = faz(j, { t: 'contrato', idx: 0 });
    expect(j.pendentes[0].t).toBe('lendario');
    j = faz(j, { t: 'escolher', k: 1 });
    const s = j.capturas[1].reveladas.at(-1)!;
    expect(s.lendario).toBe(true);
    expect([144, 145, 146]).toContain(s.id);
  });
  it('lendário exige Ultra Ball e, se não for capturado, some de volta para o baralho', () => {
    let j = solo();
    j.capturas[0].reveladas.push({ id: 144, hp: carta(144).hp, status: null, lendario: true });
    j.idaLivre = [true, true];
    j.inventario['Great Ball'] = 1;
    j = faz(j, { t: 'selvagem', area: 1, idx: 0 });
    expect(j.combate?.automatico).toBe(false);
    expect(() => faz(j, { t: 'capturar', ball: 'Great Ball' })).toThrow(/Ultra Ball/);
    j = faz(j, { t: 'fugir' });
    expect(j.capturas[0].reveladas.some((s) => s.id === 144)).toBe(false);
    expect(j.capturas[0].baralho).toContain(144);
  });
  it('Treinador Versátil conta 1 tipo por Pokémon em cada vitória', () => {
    const j = solo();
    j.stats.vitorias = 5;
    j.stats.tiposPorVitoria = [[['fire']], [['fire', 'flying']], [['fire']], [['fire']], [['fire']]];
    expect(contratoCumprido(j, 'T08-07')).toBe(false);
    j.stats.tiposPorVitoria.push([['water']]);
    expect(contratoCumprido(j, 'T08-07')).toBe(true);
  });
});

describe('Elite e fim da partida', () => {
  function naElite(): Jogo {
    let j = solo();
    j = vencerGinasio(j);
    j = vencerGinasio(j);
    j = vencerGinasio(j);
    return j;
  }
  it('depois da 3ª Insígnia: sem Centro/Mart; Cura da Liga ao entrar; 3 Líderes em sequência; Campeão', () => {
    let j = naElite();
    expect(j.insignias).toHaveLength(3);
    expect(j.fase).toBe('elite');
    expect(() => faz(j, { t: 'centro', alvo: 'equipe' })).toThrow(/Elite/);
    j.equipe[0].hp = 5;
    j = faz(j, { t: 'elite' });
    expect(j.equipe[0].hp).toBe(j.equipe[0].hpMax);
    expect(j.combate?.inimigos).toHaveLength(3);
    expect(() => faz(j, { t: 'fugir' })).toThrow();
    expect(() => faz(j, { t: 'render' })).toThrow(/Elite/);
    for (let k = 0; k < 3 && !j.fim; k++) {
      if (!j.combate) { if (j.acoes === 0) j = faz(j, { t: 'passar' }); j = faz(j, { t: 'elite' }); }
      j = lutar(j);
    }
    expect(j.fim).toEqual({ tipo: 'campeao', vencedor: 0 });
  });
  it('Mewtwo: desafio opcional antes da Elite, uma vez, Ultra Ball mínima', () => {
    let j = naElite();
    j = faz(j, { t: 'mewtwo' });
    expect(j.combate?.especial).toBe('mewtwo');
    expect(j.combate?.automatico).toBe(false);
    j = faz(j, { t: 'fugir' });
    expect(() => faz(j, { t: 'mewtwo' })).toThrow(/já desafiou/);
  });
  it('dois Campeões: duelo final com as escolhas do rival', () => {
    let j = multi(2);
    for (const k of [0, 1]) {
      const p = jogador(j, k);
      p.fase = 'campeao';
      p.equipe[0] = { ...membroNovo(j, k === 0 ? 150 : 19), uid: p.equipe[0].uid, ...(k === 0 ? { hp: 900, hpMax: 900 } : {}) };
    }
    j = faz(j, { t: 'passar' });
    expect(j.combate?.tipo).toBe('duelo');
    expect(j.combate?.duelo?.rival).toBe(1);
    j = lutar(j);
    expect(j.fim).toEqual({ tipo: 'campeao', vencedor: 0 });
  });
});
