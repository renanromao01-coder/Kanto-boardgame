// Formato de src/data/kanto.json (gerado por scripts/build_data.mjs).

export type Tipo =
  | 'normal' | 'fighting' | 'flying' | 'poison' | 'ground' | 'rock' | 'bug' | 'ghost'
  | 'fire' | 'water' | 'grass' | 'electric' | 'psychic' | 'ice' | 'dragon';

export interface Golpe {
  nome: string;
  /** tipo do golpe ('variável' no Ditto, que copia o golpe do adversário) */
  tipo: Tipo | 'variável';
  /** dano base; 0 quando o golpe não causa dano */
  dano: number;
  /** texto completo da carta */
  efeito: string;
  /** ☆ Golpe Assinatura (o golpe automático quando a carta é usada por NPC) */
  assinatura?: boolean;
}

export interface CartaPokemon {
  id: number;
  nome: string;
  hp: number;
  vel: number;
  tipos: Tipo[];
  /** 1 = Básico, 2 = segundo estágio, 3 = terceiro estágio (define a Ball mínima) */
  estagio: 1 | 2 | 3;
  /** pré-evolução dentro da Ger. I */
  pre: number | null;
  /** cópias físicas da carta (§34); vale também no digital */
  copias: number;
  golpes: Golpe[];
  progressao: { condicao: string; escolha: string };
  dominado: { hp: number; vel: number; mudancas: string; habilidade: string };
}

/** Pokémon de NPC com um único golpe automático (Rotas e Recrutas) */
export interface PokemonAuto { id: number; nome: string; hp: number; vel: number; tipos: Tipo[]; golpe: Golpe }
/** Pokémon de NPC com 4 golpes, controlado pela IA estratégica (Arena, Ginásio, Executivos, Giovanni) */
export interface Pokemon4 { id: number; nome: string; hp: number; vel: number; tipos: Tipo[]; golpes: Golpe[] }

export interface TreinadorRota {
  id: string; nome: string; classe: string;
  /** Área 1 usa o ①, Área 2 usa ①②, Área 3 usa ①②③ */
  pokemon: PokemonAuto[];
  recompensa: { dinheiro: number; prestigio: number }[];
}

export interface TreinadorArena {
  id: string; nome: string; etapa: 1 | 2 | 3;
  prestigioMin: number; prestigioGasto: number; entrada: number; premio: number; cartaPremio: string;
  itens: string[]; equipe: Pokemon4[];
}

export interface Lider { nome: string; insignia: string; identidade: Tipo[]; equipe: Pokemon4[]; itens: string[][] }
export interface Recruta { id: string; nome: string; pokemon: PokemonAuto[]; regra: string; captura: string }
export interface ChefeRocket { id: string; nome: string; itens: string[]; regra: string; captura: string; equipe: Pokemon4[] }
export interface Item { id: string; nome: string; categoria: string; preco: number; quantidade: number; efeito: string; quando: string }
export interface Contrato { id: string; nome: string; objetivo: string; progresso: string; recompensa: string; ativacao: string }
export interface Evento { id: string; nome: string; tipo: 'pessoal' | 'global'; efeito: string }
export interface EventoEspecial { id: string; nome: string; pokemon: number; aparicao: string; encontro: string; destino: string }

export interface Regras {
  acoesPorTurno: number;
  reabastecerACadaRodadas: number;
  equipeMax: number;
  selvagensVisiveis: number;
  dinheiroInicial: number;
  rendicoes: number;
  iniciais: number[];
  areas: {
    curaPokemon: number[]; curaEquipe: number[]; limiteItens: number[]; limiteItensElite: number;
    ginasioPrestigioMin: number[]; ginasioTaxa: number[]; rotaDinheiro: number[]; rotaPrestigio: number[];
  };
  fuga: { selvagem: number; rota: number; arena: number[]; ginasio: null; elite: null };
  captura: { faixas: number[][]; poke: number[]; great: number[]; ultra: number[]; ballMinPorEstagio: string[]; bonusSonoParalisia: number };
  status: { duracaoMax: number };
  antirrepeticao: { terceiroUsoMenosDano: number; terceiroUsoSemEfeito: boolean };
  mercado: { slots: number };
  ecossistemas: Record<string, { rota1: number[]; rota2: number[] }>;
  recompensasGinasio: Record<string, unknown>;
  baralhoRecompensaArena: Record<string, number>;
  giovanni: { custoEvitar: number; recompensa: string; locais: string[] };
  lendarios: Record<string, string>;
  tabelaTipos: { tipos: Tipo[]; m: number[][] };
  /** ajustes de equilíbrio decididos pelo autor */
  modos: { acelerada: { ginasioPrestigioMin: number[]; dinheiroInicial: number; prestigioExtraRota: number }; limites: number[] };
  ajustes: { inventarioInicial: Record<string, number>; hpTreinadorRota: number[]; primeiraFugaGarantida: boolean; curaEmergencia: boolean; falenciasParaPerder: number };
}

export interface DadosKanto {
  regras: Regras;
  pokemon: CartaPokemon[];
  rotas: Record<string, TreinadorRota[]>;
  arena: TreinadorArena[];
  lideres: Lider[];
  recrutas: Recruta[];
  chefesRocket: ChefeRocket[];
  itens: Item[];
  contratos: Contrato[];
  eventos: Evento[];
  eventosEspeciais: EventoEspecial[];
  insignias: { nome: string; lider: string; regra: string }[];
}
