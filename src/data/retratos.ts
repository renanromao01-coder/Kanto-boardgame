// Retratos de treinadores (sprites do Pokémon Showdown, em public/treinadores/).
// Provisório: aguardando aprovação do autor na prévia.

export const RETRATO_CLASSE: Record<string, string> = {
  Jovem: 'youngster', Escoteiro: 'bugcatcher', Caçadora: 'pokemonrangerf', Campista: 'camper',
  Pescador: 'fisherman', Marinheiro: 'sailor', Lutador: 'blackbelt', Mochileira: 'backpackerf',
  Cientista: 'scientist', Domador: 'pokemonbreeder', Treinadora: 'lass', 'Pokémaníaco': 'pokemaniac',
  Guarda: 'policeman', Colecionador: 'collector', Veterano: 'veteran', Corredora: 'picnicker',
  Explorador: 'hiker', 'Ace Trainer': 'acetrainer',
};

export const RETRATO_ARENA: Record<string, string> = {
  'Black Belt Ken': 'blackbelt', 'Ace Trainer Aya': 'acetrainerf', 'Biker Rex': 'biker', 'Veteran Miles': 'veteran',
  'Psychic Luna': 'psychicf', 'Ranger Cole': 'pokemonranger', 'Veteran Hana': 'veteranf', 'Black Belt Jin': 'blackbelt',
  'Elite Trainer Victor': 'acetrainer', 'Elite Trainer Iris': 'acetrainerf', 'Veteran Drake': 'veteran',
  'Champion Challenger Leon': 'blue',
};

export const RETRATO_LIDER: Record<string, string> = {
  Brock: 'brock', Misty: 'misty', 'Lt. Surge': 'ltsurge', Erika: 'erika', Sabrina: 'sabrina', Blaine: 'blaine',
};

export const RETRATO_ROCKET: Record<string, string> = {
  'Recruta Veneno': 'rocketgrunt', 'Recruta Intimidação': 'rocketgruntf', 'Recruta Subterrâneo': 'rocketgrunt',
  'Recruta Gangue': 'rocketgruntf', 'Executivo Controle': 'archer', 'Executivo Força': 'proton',
  'Executivo Operações': 'ariana', Giovanni: 'giovanni',
};

/** Personagens do jogador */
export const AVATARES = ['red', 'leaf', 'blue'];

/** Nome da classe sem o número ("Jovem 3" → "Jovem") */
export const classeDe = (nome: string) => nome.replace(/\s+\d+$/, '');
export const retratoUrl = (arquivo: string) => `./treinadores/${arquivo}.png`;
