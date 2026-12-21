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

export const iconeItemUrl = (nome: string) => `./itens/${ICONE_ITEM[nome]}.png`;
export const insigniaUrl = (nome: string) => `./insignias/${ICONE_INSIGNIA[nome]}.png`;
