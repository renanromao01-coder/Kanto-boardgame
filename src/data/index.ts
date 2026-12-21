import raw from './kanto.json';
import type { CartaPokemon, DadosKanto, Tipo } from './tipos';

export * from './tipos';

export const DADOS = raw as unknown as DadosKanto;
export const REGRAS = DADOS.regras;
export const POKEMON = DADOS.pokemon;
const POR_ID = new Map(POKEMON.map((p) => [p.id, p]));

export function carta(id: number): CartaPokemon {
  const p = POR_ID.get(id);
  if (!p) throw new Error(`Pokémon ${id} não existe no banco`);
  return p;
}

/** Multiplicador de tipo (tabela da Ger. I) do golpe contra os tipos do defensor. */
export function multiplicador(atk: Tipo, def: Tipo[]): number {
  const { tipos, m } = REGRAS.tabelaTipos;
  const a = tipos.indexOf(atk);
  if (a < 0) return 1;
  return def.reduce((x, d) => x * m[a][tipos.indexOf(d)], 1);
}

/** Interface em português; golpes e Pokémon ficam com o nome original, como nas cartas. */
export const TIPO_PT: Record<Tipo, string> = {
  normal: 'Normal', fighting: 'Lutador', flying: 'Voador', poison: 'Venenoso', ground: 'Terrestre',
  rock: 'Pedra', bug: 'Inseto', ghost: 'Fantasma', fire: 'Fogo', water: 'Água',
  grass: 'Planta', electric: 'Elétrico', psychic: 'Psíquico', ice: 'Gelo', dragon: 'Dragão',
};

export const TIPO_COR: Record<Tipo, string> = {
  normal: '#9fa19f', fighting: '#e07a1f', flying: '#81b9ef', poison: '#9141cb', ground: '#915121',
  rock: '#afa981', bug: '#91a119', ghost: '#704170', fire: '#e62829', water: '#2980ef',
  grass: '#3fa129', electric: '#e8b800', psychic: '#ef4179', ice: '#3dcef3', dragon: '#5060e1',
};
