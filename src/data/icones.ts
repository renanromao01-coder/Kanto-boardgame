// Ícone de cada carta de item (public/itens/, imagens da PokéAPI). Aprovado pelo autor em 21/12/2026.

export const ICONE_ITEM: Record<string, string> = {
  Potion: 'potion', 'Super Potion': 'super-potion', Antidote: 'antidote', Awakening: 'awakening',
  'Paralyze Heal': 'paralyze-heal', 'Burn Heal': 'burn-heal', 'Ice Heal': 'ice-heal', Revive: 'revive',
  'Evolution Stone': 'fire-stone',
  'Poké Ball': 'poke-ball', 'Great Ball': 'great-ball', 'Ultra Ball': 'ultra-ball', 'Master Ball': 'master-ball',
  // Equipamentos de Exploração: itens oficiais do mesmo tema do tipo
  'Fishing Rod': 'old-rod', 'Thermal Detector': 'charcoal', 'Botanical Kit': 'miracle-seed', 'Voltage Detector': 'magnet',
  'Geological Kit': 'hard-stone', 'Excavation Kit': 'explorer-kit', 'Psychic Sensor': 'twisted-spoon', 'Silph Scope': 'silph-scope',
  'Bug Net': 'silver-powder', 'Sample Kit': 'poison-barb', Binoculars: 'sharp-beak', 'Training Belt': 'black-belt',
  'Thermal Sensor': 'never-melt-ice', 'Poké Radar': 'poke-radar', 'Dragon Radar': 'dragon-fang',
};

export const ICONE_INSIGNIA: Record<string, string> = {
  Boulder: 'boulder', Cascade: 'cascade', Thunder: 'thunder', Rainbow: 'rainbow', Marsh: 'marsh', Volcano: 'volcano',
};

/** Itens com arte em alta (public/itens-hd, PokéAPI dream-world); os demais usam a pixel art */
const HD = new Set(['potion', 'super-potion', 'antidote', 'awakening', 'paralyze-heal', 'burn-heal', 'ice-heal', 'revive', 'fire-stone', 'poke-ball', 'great-ball', 'ultra-ball', 'master-ball', 'charcoal', 'miracle-seed', 'magnet', 'hard-stone', 'twisted-spoon', 'silver-powder', 'poison-barb', 'sharp-beak', 'black-belt', 'never-melt-ice', 'dragon-fang']);
export const iconeItemUrl = (nome: string) => { const f = ICONE_ITEM[nome]; return HD.has(f) ? `./itens-hd/${f}.png` : `./itens/${f}.png`; };
export const ehPixel = (nome: string) => !HD.has(ICONE_ITEM[nome]);
export const insigniaUrl = (nome: string) => `./insignias/${ICONE_INSIGNIA[nome]}.png`;
