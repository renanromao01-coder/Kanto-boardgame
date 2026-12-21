import type { Tipo } from '../data';
import type { Efeito, Status } from './efeitos';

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
  /** contadores para Progressão/Domínio (Etapa 1b) */
  cont: Record<string, number>;
}

/** Selvagem revelado numa área de captura: fica público e guarda HP e status entre encontros */
export interface Selvagem { id: number; hp: number; status: Lutador['status'] }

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
}

export type TipoCombate = 'selvagem' | 'rota' | 'ginasio';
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
}

export type Fase = 'jogando' | 'eliminado' | 'elite';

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
  /** escolha obrigatória antes de seguir: liberar 1 Pokémon quando a equipe passa de 4 */
  liberar: boolean;
  /** a primeira ida a cada área de captura, em cada Área, não exige vencer a Rota (decisão do autor, 21/12/2026) */
  idaLivre: boolean[];
  proximoUid: number;
  /** mensagens para a interface, em ordem */
  log: string[];
}
