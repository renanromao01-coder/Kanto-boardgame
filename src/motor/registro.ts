// Registro do que cada Pokémon do jogador fez em cada confronto.
// As Condições de Progressão e as Missões de Domínio (progressao.ts) são calculadas a partir destes registros.
import type { Status } from './efeitos';

export interface RegKO {
  golpe: string;
  tipo: string;
  superEfetivo: boolean;
  prioridade: boolean;
  /** HP do meu Pokémon (em %) no momento do KO e o menor HP que ele teve no confronto até ali */
  hpPct: number;
  menorHpPct: number;
  /** agi antes do alvo nesta troca de golpes */
  agiAntes: boolean;
  /** quantas ações o alvo já tinha feito */
  acoesDoAlvo: number;
  /** já tinha recebido dano neste confronto */
  jaRecebiDano: boolean;
  alvo: string;
  alvoVel: number;
  minhaVel: number;
  /** golpes que eu já tinha usado neste confronto antes do KO */
  golpesAntes: string[];
  /** o alvo estava dormindo por um golpe meu antes */
  alvoQueEuAdormeci: boolean;
}

export interface RegConfronto {
  /** espécie (id) quando o confronto aconteceu */
  especie: number;
  tipoConfronto: string;
  venceu: boolean;
  sobreviveu: boolean;
  hpFinalPct: number;
  menorHp: number;
  menorHpPct: number;
  golpes: string[];
  tiposUsados: string[];
  tiposComDano: string[];
  danoCausado: number;
  danoPorGolpe: Record<string, number>;
  danoPorTipo: Record<string, number>;
  danoRecebido: number;
  /** dano evitado por reduções (Withdraw, Barrier…) */
  reduzido: number;
  reduzidoPorGolpe: Record<string, number>;
  curaDreno: number;
  curaSemente: number;
  curaPorGolpe: Record<string, number>;
  curaTotal: number;
  superEfetivosCausados: { tipo: string; golpe: string }[];
  superEfetivosSofridos: number;
  /** super efetivos sofridos sem ser nocauteado pelo golpe */
  superEfetivosSobrevividos: number;
  kos: RegKO[];
  status: { tipo: Status; alvo: string }[];
  controles: number;
  prendeu: number;
  /** alvos atingidos por dano depois de eu tê-los adormecido */
  danoEmAdormecidos: string[];
  /** alvos atingidos por Dream Eater */
  dreamEater: string[];
  agiPrimeiro: boolean | null;
  inimigoAgiuAntes: boolean;
  fuiMaisLento: boolean;
  enfrentouMaisRapido: boolean;
  /** tipos e VEL dos adversários enfrentados */
  adversarios: { id: number; tipos: string[]; vel: number }[];
  afetadoPorStatus: boolean;
  usosHeadacheBaixo: number;
  metronomeMaior: number;
  transformouEm: number[];
  conversao: string[];
  payDay: number;
  usouReducaoVel: boolean;
}

export const regNovo = (especie: number, tipoConfronto: string): RegConfronto => ({
  especie, tipoConfronto, venceu: false, sobreviveu: false, hpFinalPct: 100, menorHp: 999, menorHpPct: 100,
  golpes: [], tiposUsados: [], tiposComDano: [], danoCausado: 0, danoPorGolpe: {}, danoPorTipo: {}, danoRecebido: 0,
  reduzido: 0, reduzidoPorGolpe: {}, curaDreno: 0, curaSemente: 0, curaPorGolpe: {}, curaTotal: 0,
  superEfetivosCausados: [], superEfetivosSofridos: 0, superEfetivosSobrevividos: 0, kos: [], status: [], controles: 0, prendeu: 0,
  danoEmAdormecidos: [], dreamEater: [], agiPrimeiro: null, inimigoAgiuAntes: false, fuiMaisLento: false, enfrentouMaisRapido: false,
  adversarios: [], afetadoPorStatus: false, usosHeadacheBaixo: 0, metronomeMaior: 0, transformouEm: [], conversao: [], payDay: 0,
  usouReducaoVel: false,
});
