import type { Tipo } from '../data';
import type { Efeito, Status } from './efeitos';
import type { RegConfronto } from './registro';
import type { EstadoPassiva } from './passivas';

export interface GolpeVivo {
  nome: string;
  tipo: Tipo | 'variável';
  /** texto da carta, para a interface */
  texto: string;
  efeito: Efeito;
  assinatura?: boolean;
}

/** Um Pokémon em jogo: da equipe do jogador ou de um adversário. */
export interface Lutador {
  id: number;
  nome: string;
  hp: number;
  hpMax: number;
  vel: number;
  tipos: Tipo[];
  golpes: GolpeVivo[];
  status: { tipo: Status; rodadas: number } | null;
}

/** Pokémon da equipe do jogador */
export interface Membro extends Lutador {
  uid: number;
  dominado: boolean;
  /** contadores gerais (Prestígio ganho na equipe, dano recebido sem KO etc.) */
  cont: Record<string, number>;
  /** registro de cada confronto desde que virou esta espécie (Progressão/Domínio) */
  hist: RegConfronto[];
  /** habilidade passiva do lado Dominado (texto; regras em etapa própria) */
  passiva?: string | null;
  /** Eevee: Afinidades cumpridas (134 Vaporeon, 135 Jolteon, 136 Flareon) */
  afinidades?: number[];
}

/** Selvagem revelado numa área de captura: fica público e guarda HP e status entre encontros */
export interface Selvagem { id: number; hp: number; status: Lutador['status']; lendario?: boolean }

/** Efeitos temporários do Pokémon ativo; somem quando ele sai do confronto */
export interface Volatil {
  velMod: number;
  fortalece: number;
  expoe: number;
  enfraquece: number;
  protege: number;
  perdeAcao: boolean;
  recarga: boolean;
  preso: boolean;
  bloqueado: string | null;
  semente: { rodadas: number; perde: number; cura: number } | null;
  /** Rage: bônus pronto para o próximo Rage */
  furia: number;
  usandoFuria: number;
  /** usos de cada golpe contra o alvo atual (antirrepetição) */
  usos: Record<string, number>;
  ultimoGolpe: string | null;
  /** último golpe ofensivo recebido (Mirror Move) */
  ultimoRecebido: GolpeVivo | null;
  /** Transform/Conversion */
  tipos: Tipo[] | null;
  golpes: GolpeVivo[] | null;
  vel: number | null;
  /** golpe que criou a redução ativa (Withdraw, Barrier…) */
  protegeDe: string | null;
}

export type TipoCombate = 'selvagem' | 'rota' | 'ginasio' | 'arena' | 'rocket' | 'elite' | 'duelo';
export type FimCombate = 'vitoria' | 'derrota' | 'fuga' | 'captura' | 'rendicao' | 'empate';

export interface Combate {
  tipo: TipoCombate;
  /** área de captura ou Rota (1 ou 2) de onde veio o adversário */
  local: 1 | 2 | null;
  /** id do treinador de Rota / nome do Líder */
  origem: string | null;
  /** índice da vaga da Rota (para remover o treinador vencido) */
  vaga: number | null;
  /** índice do selvagem na fila da área */
  selvagem: number | null;
  inimigos: Lutador[];
  /** adversário usa só o golpe automático (Rotas, selvagens, Recrutas) */
  automatico: boolean;
  itensInimigo: string[];
  ai: number;
  j: number;
  vj: Volatil;
  vi: Volatil;
  /** o jogador precisa escolher quem entra depois de um KO */
  aguardandoTroca: boolean;
  rodada: number;
  fim: FimCombate | null;
  /** uids dos Pokémon do jogador que entraram no confronto */
  participantes: number[];
  /** KOs sofridos pelo jogador neste confronto */
  kosSofridos: number;
  /** número do confronto na partida (identifica os alvos) */
  numero: number;
  /** registro deste confronto de cada Pokémon do jogador que entrou (uid → registro) */
  reg: Record<number, RegConfronto>;
  /** quem agiu primeiro na troca de golpes atual */
  ordem: 'j' | 'i' | null;
  /** ações do adversário ativo desde que entrou */
  acoesInimigo: number;
  /** o jogador já tentou fugir neste confronto */
  tentouFugir?: boolean;
  /** alvos que o jogador adormeceu neste confronto */
  adormecidos: string[];
  /** Arena: etapa 1–3 */
  etapa?: number;
  /** captura garantida (recompensas de Ginásio, Encontro Sortudo) */
  garantida?: boolean;
  /** encontro especial (Mewtwo, Encontro de Ginásio): não vem de uma área de captura */
  especial?: 'mewtwo' | 'encontro';
  /** prêmio fixo da vitória (Arena, Rocket) */
  premio?: { dinheiro: number; itens: string[]; carta?: boolean };
  /** Rocket: Giovanni */
  giovanni?: boolean;
  /** pode fugir (D6 mínimo) ou null = não pode */
  fugaMin?: number | null;
  /** duelo final: índice do rival e a escolha dele nesta rodada (golpe ou item) */
  duelo?: { rival: number; escolha: number | string | null };
  /** no confronto encerrado: equipe e dados de quem lutou (a vez pode já ter passado) */
  /** estado das habilidades passivas dos Dominados do jogador (uid → estado) */
  pas?: Record<number, EstadoPassiva>;
  quem?: { equipe: Membro[]; nome: string; retrato: string; inventario: Record<string, number>; rendicao: number };
}

export type Modo = 'normal' | 'acelerada' | 'rodadas';
export type Fase = 'jogando' | 'eliminado' | 'elite' | 'campeao';

/** Contadores para os Contratos de Pesquisa */
export interface Stats {
  vitorias: number; vitoriasRota: number; vitoriasArena: number; vitoriasRocket: number;
  compras: number; itensUsados: number; capturas: number; capturasBoas: number;
  evolucoes: number; dominios: number;
  /** vitórias em que participou um Pokémon do tipo */
  vitoriasTipo: Record<string, number>;
  /** tipos dos participantes de cada vitória (Treinador Versátil) */
  tiposPorVitoria: string[][][];
}

export interface ContratoVivo { id: string; /** turno do jogador em que concluiu */ concluido: number | null; ativado: boolean }

/** Efeitos pessoais de Eventos e recompensas */
export interface Pessoais {
  turnos: number;
  sortudo?: boolean;
  /** Oportunidade de Treino: uid que ganha +1 participação na próxima vitória */
  treino?: number;
  /** encontros especiais ganhos (Ginásio): espécie e se a captura é garantida */
  encontros: { id: number; garantida: boolean }[];
  mewtwo?: boolean;
  eliteIdx: number;
  /** vezes que o dinheiro chegou a ₽0 (decisão do autor: na 2ª, eliminado) */
  falencias?: number;
}

export type LocalG = 'rota1' | 'rota2' | 'captura1' | 'captura2' | 'mart' | 'centro' | 'arena';

export interface Opcao { rotulo: string; sub?: string; dado: unknown; bloq?: string }
/** Escolha que o jogador precisa fazer antes de seguir (Evento, recompensa, Giovanni) */
export interface Pendente { t: string; titulo: string; texto: string; carta?: string; opcoes: Opcao[] }

/** Campos de cada jogador (o jogador da vez fica nos campos do topo do Jogo) */
export const PESSOAIS = ['nome', 'fase', 'area', 'acoes', 'dinheiro', 'prestigio', 'insignias', 'rendicao', 'equipe', 'inventario', 'liberar', 'idaLivre', 'contratos', 'stats', 'pess', 'perdido', 'retrato'] as const;
export type Jogador = Pick<Jogo, (typeof PESSOAIS)[number]>;

export interface VagasRota { baralho: string[]; vagas: (string | null)[] }
export interface AreaCaptura { baralho: number[]; reveladas: Selvagem[] }

export interface Jogo {
  v: 1;
  sorte: number;
  fase: Fase;
  nome: string;
  /** 1, 2 ou 3 */
  area: number;
  /** Líderes sorteados, na ordem das Áreas */
  lideres: string[];
  rodada: number;
  acoes: number;
  dinheiro: number;
  prestigio: number;
  insignias: string[];
  rendicao: number;
  equipe: Membro[];
  /** itens e Balls: nome → quantidade; equipamentos: nome → usos restantes */
  inventario: Record<string, number>;
  rotas: VagasRota[];
  capturas: AreaCaptura[];
  mart: { baralho: string[]; vagas: (string | null)[] };
  combate: Combate | null;
  /** o confronto que acabou de terminar nesta ação (para a interface mostrar o final) */
  ultimo?: Combate | null;
  /** escolha obrigatória antes de seguir: liberar 1 Pokémon quando a equipe passa de 4 */
  liberar: boolean;
  /** a primeira ida a cada área de captura, em cada Área, não exige vencer a Rota (decisão do autor, 21/12/2026) */
  idaLivre: boolean[];
  proximoUid: number;
  /** contador de confrontos da partida */
  confrontos: number;
  /** mensagens para a interface, em ordem */
  log: string[];
  // ---- modo de jogo
  modo: Modo;
  /** Limite de rodadas: a partida acaba ao fim desta rodada */
  limite: number | null;
  // ---- jogo completo / multijogador
  contratos: ContratoVivo[];
  stats: Stats;
  pess: Pessoais;
  /** Pokémon Perdido (Evento): fora da equipe até gastar 1 ação procurando */
  perdido: Membro | null;
  retrato: string;
  /** todos os jogadores; o da vez está desatualizado aqui e vale o topo do Jogo */
  jogadores: Jogador[];
  vez: number;
  /** mapas das Áreas que não são a do jogador da vez */
  mapas: Record<number, { rotas: VagasRota[]; capturas: AreaCaptura[] }>;
  eventos: string[];
  especiais: string[];
  contratosBaralho: string[];
  /** Arena: treinadores restantes por etapa; baralho de recompensa */
  arena: string[][];
  recompensasArena: string[];
  giovanni: { area: number; local: LocalG; saiu?: LocalG } | null;
  /** efeitos globais até o próximo Evento: quem já usou */
  globais: { promocao?: number[]; calmaria?: boolean; perigosas?: number[] };
  /** conquistas de Ginásio já entregues: Líder → nomes */
  conquistas: Record<string, string[]>;
  pendentes: Pendente[];
  /** fim da partida */
  fim: { tipo: 'campeao' | 'maisApto' | 'eliminados' | 'limite'; vencedor: number | null } | null;
  /** multijogador: só resta 1 vivo (Treinador Mais Apto); pode seguir até a Elite */
  maisApto: number | null;
  /** finalistas da Elite aguardando duelo */
  finalistas: number[];
}
