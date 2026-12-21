// Converte o banco do tabuleiro (JSON exportado, schema 3.7) e as regras curadas do Documento Mestre
// num único arquivo de dados do jogo: src/data/kanto.json.
// Uso: npm run data   (ou node scripts/build_data.mjs <banco.json> <regras.json> <saida.json>)
import { readFileSync, writeFileSync } from 'node:fs';

const [bancoPath, regrasPath, outPath] = process.argv.slice(2);
if (!bancoPath || !regrasPath || !outPath) {
  console.error('uso: node scripts/build_data.mjs <banco.json> <regras.json> <saida.json>');
  process.exit(1);
}
const banco = JSON.parse(readFileSync(bancoPath, 'utf8'));
const regras = JSON.parse(readFileSync(regrasPath, 'utf8'));
const D = banco.data;

const tipo = (t) => (t ? String(t).trim().toLowerCase() : '');
const tipos = (s) => String(s ?? '').split('/').map(tipo).filter(Boolean);
const golpe = (o, p) => ({
  nome: o[`${p}_name`],
  tipo: tipo(o[`${p}_type`]),
  dano: Number(o[`${p}_damage`] ?? 0),
  efeito: o[`${p}_effect`],
});

// ---------- Pokémon ----------
const nomeParaId = new Map();
const pre = regras.preEvolucao;
const estagio = (id) => { let e = 1; let x = id; while (pre[String(x)]) { e++; x = pre[String(x)]; } return e; };
const pokemon = D.T01.map((p) => {
  nomeParaId.set(p.name, p.dex_no);
  return {
    id: p.dex_no,
    nome: p.name,
    hp: p.hp,
    vel: p.speed,
    tipos: [tipo(p.type_1), tipo(p.type_2)].filter(Boolean),
    estagio: estagio(p.dex_no),
    pre: pre[String(p.dex_no)] ?? null,
    copias: regras.copias[String(p.dex_no)],
    golpes: [1, 2, 3, 4].map((i) => ({ ...golpe(p, `move_${i}`), assinatura: p[`move_${i}_signature`] === 'Sim' })),
    progressao: { condicao: p.progression_condition, escolha: p.progression_choice },
    dominado: { hp: p.dominated_hp, vel: p.dominated_speed, mudancas: p.dominated_changes, habilidade: p.dominated_ability },
  };
});
const id = (nome) => {
  const n = nomeParaId.get(nome);
  if (!n) throw new Error(`Pokémon desconhecido no banco: "${nome}"`);
  return n;
};

// Pokémon de NPC com um único golpe (Rotas e Recrutas)
const npcAuto = (o, i) => ({
  id: o[`pokemon_${i}_dex`] ?? id(o[`pokemon_${i}_species`]),
  nome: o[`pokemon_${i}_species`],
  hp: o[`pokemon_${i}_hp`],
  vel: o[`pokemon_${i}_speed`],
  tipos: tipos(o[`pokemon_${i}_types`]),
  golpe: golpe(o, `pokemon_${i}_signature`),
});
// Pokémon de NPC com 4 golpes (Arena e Ginásios)
const npc4 = (o) => ({
  id: id(o.name), nome: o.name, hp: o.hp, vel: o.speed, tipos: tipos(o.types),
  golpes: [1, 2, 3, 4].map((i) => golpe(o, `move_${i}`)),
});

// ---------- Treinadores de Rota (18 por Líder) ----------
const rotas = Object.fromEntries(Object.entries(D.T02).map(([lider, lista]) => [lider, lista.map((t) => ({
  id: t.id, nome: t.name, classe: t.class,
  pokemon: [1, 2, 3].map((i) => npcAuto(t, i)),
  recompensa: [1, 2, 3].map((g) => ({ dinheiro: t[`g${g}_money`], prestigio: t[`g${g}_prestige`] })),
}))]));

// ---------- Arena ----------
const arenaPokemon = D.T04.map((o) => ({ ...npc4(o), treinador: o.arena_trainer }));
const arena = D.T03.map((a) => ({
  id: a.id, nome: a.name, etapa: ['I', 'II', 'III'].indexOf(a.arena) + 1,
  prestigioMin: a.prestige_min, prestigioGasto: a.prestige_cost, entrada: a.money_cost,
  premio: a.reward_money, cartaPremio: a.reward_card, itens: a.notes.replace(/^Itens:\s*/, '').split(' + '),
  equipe: arenaPokemon.filter((p) => p.treinador === a.name).map(({ treinador, ...p }) => p),
}));

// ---------- Ginásios ----------
const lideres = D.T05.map((l) => ({
  nome: l.name, insignia: l.badge, identidade: tipos(l.type_identity),
  equipe: D.T06.filter((p) => p.gym_leader === l.name).map(npc4),
  itens: regras.itensDoLider[l.name],
}));

// ---------- Equipe Rocket ----------
const recrutas = D.T11.map((r) => ({
  id: r.id, nome: r.name, pokemon: [1, 2, 3].map((i) => npcAuto(r, i)), regra: r.mode, captura: r.capture_rule,
}));
// Executivos e Giovanni: a equipe vem em texto, em dois formatos:
//   "Golbat 46/10 [" / "Persian HP48 V12 ["  ou  "Primeape — HP 45 | VEL 9 | Fighting", seguidos de linhas "• Golpe [Tipo]: efeito"
function equipeTexto(txt) {
  const equipe = [];
  for (const linha of txt.split('\n').map((l) => l.replace(/^\];?\s*/, '').trim()).filter((l) => l && l !== ']')) {
    if (linha.startsWith('•')) {
      const gm = linha.slice(1).trim().match(/^(.+?)\s*\[(\w+)\]:\s*(.+)$/);
      if (!gm || !equipe.length) throw new Error(`Golpe ilegível: ${linha}`);
      const dano = gm[3].match(/^(\d+) de dano/);
      equipe.at(-1).golpes.push({ nome: gm[1].trim(), tipo: tipo(gm[2]), dano: dano ? Number(dano[1]) : 0, efeito: gm[3].trim() });
      continue;
    }
    const m = linha.match(/^([A-Z][\w.' ]+?)\s*(?:—\s*HP\s*(\d+)\s*\|\s*VEL\s*(\d+)\s*\|\s*([\w/]+)|HP(\d+)\s+V(\d+)\s*\[|(\d+)\/(\d+)\s*\[)$/);
    if (!m) throw new Error(`Equipe Rocket ilegível: ${linha}`);
    const nome = m[1].trim();
    const base = pokemon.find((p) => p.id === id(nome));
    equipe.push({
      id: base.id, nome, hp: Number(m[2] ?? m[5] ?? m[7]), vel: Number(m[3] ?? m[6] ?? m[8]),
      tipos: m[4] ? tipos(m[4]) : base.tipos, golpes: [],
    });
  }
  for (const p of equipe) if (p.golpes.length !== 4) throw new Error(`${p.nome} da Rocket sem 4 golpes`);
  return equipe;
}
const chefesRocket = D.T12.map((c) => ({
  id: c.id, nome: c.name, itens: c.items.split(' + '), regra: c.mode, captura: c.capture_rule, equipe: equipeTexto(c.team),
}));

// ---------- Cartas ----------
const itens = D.T07.map((i) => ({ id: i.id, nome: i.name, categoria: i.category, preco: i.price, quantidade: i.uses, efeito: i.effect, quando: i.use_timing }));
const contratos = D.T08.map((c) => ({ id: c.id, nome: c.name, objetivo: c.objective, progresso: c.progress, recompensa: c.reward, ativacao: c.activation }));
const eventos = D.T09.map((e) => ({ id: e.id, nome: e.name, tipo: e.classification === 'GLOBAL' ? 'global' : 'pessoal', efeito: e.resolution }));
const eventosEspeciais = D.T10.map((e) => ({
  id: e.id, nome: e.name, pokemon: id(e.rare_pokemon), aparicao: e.placement, encontro: e.encounter_rule, destino: e.card_destination,
}));
const insignias = D.C01.map((c) => ({ nome: c.name, lider: c.leader, regra: c.rule }));

// ---------- Ecossistemas: nomes → números ----------
const ecossistemas = Object.fromEntries(Object.entries(regras.ecossistemas).map(([l, e]) => [l, { rota1: e.rota1.map(id), rota2: e.rota2.map(id) }]));

const { copias, preEvolucao, ecossistemas: _e, itensDoLider: _i, ...resto } = regras;
const out = {
  _gerado: `Gerado por scripts/build_data.mjs a partir do banco v${banco.schema_version} (${banco.generated_at}) e de ${regrasPath}. Não edite à mão.`,
  regras: { ...resto, ecossistemas },
  pokemon, rotas, arena, lideres, recrutas, chefesRocket, itens, contratos, eventos, eventosEspeciais, insignias,
};
writeFileSync(outPath, JSON.stringify(out));
console.log(`ok: ${pokemon.length} Pokémon, ${Object.values(rotas).flat().length} treinadores de Rota, ${arena.length} da Arena, ${lideres.length} Líderes, ${eventos.length} Eventos, ${contratos.length} Contratos → ${outPath}`);
