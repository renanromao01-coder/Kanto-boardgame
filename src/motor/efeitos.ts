// Lê o texto do golpe (como está na carta) e transforma em regras que o motor executa.
// Cada formato de texto do banco v37 tem uma regra aqui; o teste garante que nenhum golpe fica sem regra.

export type Status = 'veneno' | 'queimadura' | 'paralisia' | 'sono' | 'congelamento';

export interface Efeito {
  /** dano base (0 = golpe sem dano) */
  dano: number;
  prioridade?: boolean;
  /** dano fixo: não recebe ±1D6 do tipo (mas respeita imunidade) */
  fixo?: boolean;
  /** aplica status no alvo; min = rolagem mínima no D6 (0 = sempre) */
  status?: { tipo: Status; min: number };
  /** o alvo perde a próxima ação (controle pontual, não ocupa o status principal) */
  perdeAcao?: { min: number };
  /** o alvo não pode trocar voluntariamente até o fim da próxima ação dele */
  prende?: boolean;
  /** dano de recuo no usuário */
  recuo?: number;
  /** recuo só se o golpe for resistido (ou também se atingir imunidade) */
  recuoSeFalhar?: { dano: number; imunidade: boolean };
  /** cura o usuário depois de causar dano */
  dreno?: number;
  /** cura o usuário (golpe sem dano) */
  cura?: number;
  /** o próprio usuário dorme (Rest) */
  dormeUsuario?: boolean;
  /** reduz o próximo dano recebido pelo usuário */
  protege?: number;
  /** custo em HP para o usuário (Substitute) */
  custoHp?: number;
  /** +N no próximo golpe ofensivo do usuário */
  fortalece?: number;
  /** +N no próximo dano que o alvo receber */
  expoe?: number;
  /** -N no próximo golpe ofensivo do alvo (mín. 1) */
  enfraquece?: number;
  /** chance (D6) para enfraquecer o alvo */
  enfraqueceMin?: number;
  /** +N de VEL do usuário até o fim do confronto */
  velUsuario?: number;
  /** -N de VEL do alvo até o fim do confronto, com rolagem opcional */
  velAlvo?: { n: number; min: number };
  /** drenagem contínua (Leech Seed) */
  semente?: { rodadas: number; perde: number; cura: number };
  /** o usuário perde a próxima ação (Hyper Beam) */
  recarga?: boolean;
  /** bloqueia o último golpe do alvo na próxima ação dele (Disable) */
  bloqueia?: boolean;
  /** só pode ser usado contra alvo dormindo */
  soContraDormindo?: boolean;
  /** só pode ser usado com HP ≤ N% */
  soComHp?: number;
  /** dano maior com HP ≤ pct% */
  desespero?: { pct: number; dano: number };
  /** Rage: depois de receber dano, o próximo Rage causa +N */
  furia?: number;
  /** Pay Day: ₽ ao treinador quando causa dano */
  dinheiro?: number;
  /** dano por tabela do D6: [mínimo, máximo, dano] */
  tabela?: [number, number, number][];
  /** golpes especiais com regra própria */
  especial?: 'espelho' | 'transformar' | 'copiado' | 'conversao' | 'teleporte' | 'nada';
}

const STATUS: Record<string, Status> = {
  veneno: 'veneno', poison: 'veneno', queimadura: 'queimadura', burn: 'queimadura',
  paralisia: 'paralisia', paralysis: 'paralisia', sono: 'sono', sleep: 'sono', congelamento: 'congelamento', freeze: 'congelamento',
};

export class EfeitoDesconhecido extends Error {}

/** Converte o texto de efeito da carta numa regra. Lança EfeitoDesconhecido se o formato for novo. */
export function lerEfeito(texto: string): Efeito {
  const t = texto.trim().replace(/–/g, '-');
  const num = (re: RegExp) => { const m = t.match(re); return m ? Number(m[1]) : undefined; };
  const e: Efeito = { dano: 0 };

  // ----- especiais -----
  if (/^não causa dano próprio\. Copia o último golpe/.test(t)) return { dano: 0, especial: 'espelho' };
  if (/Ao entrar no confronto,.*copia os tipos/.test(t)) return { dano: 0, especial: 'transformar' };
  if (/^após Transform|^os dois golpes restantes/.test(t)) return { dano: 0, especial: 'copiado' };
  if (/^não causa dano\. Escolha o tipo de um dos golpes/.test(t)) return { dano: 0, especial: 'conversao' };
  if (/^não causa dano\. Contra selvagem, permite fugir/.test(t)) return { dano: 0, especial: 'teleporte' };
  if (/^não causa dano e não possui efeito/.test(t)) return { dano: 0, especial: 'nada' };

  // ----- dano por tabela -----
  if (/tabela do golpe/.test(t)) {
    const tabela: [number, number, number][] = [];
    for (const m of t.matchAll(/(\d)(?:-(\d))?=(\d+)/g)) tabela.push([Number(m[1]), Number(m[2] ?? m[1]), Number(m[3])]);
    if (tabela.length < 3) throw new EfeitoDesconhecido(texto);
    return { dano: 0, tabela };
  }
  const guilhotina = t.match(/D6=(\d):(\d+),?\s*senão\s*(\d+)/);
  if (guilhotina) {
    const [, n, alto, baixo] = guilhotina.map(Number);
    return { dano: 0, tabela: [[1, n - 1, baixo], [n, 6, alto]] };
  }

  // ----- dano -----
  const dano = num(/^(?:causa )?(\d+) (?:de )?dano/) ?? num(/Causa (\d+) de dano/);
  const semDano = /^(?:não causa dano|0 dano)/.test(t);
  if (dano === undefined && !semDano && !/^só pode ser usado contra alvo adormecido/.test(t)) throw new EfeitoDesconhecido(texto);
  e.dano = dano ?? 0;
  if (/dano fixo nesta adaptação/.test(t)) e.fixo = true;
  if (/possui Prioridade/.test(t)) e.prioridade = true;

  // ----- status -----
  const st = t.match(/(?:[Rr]ole 1D6[;:,]\s*(?:com )?(\d)\+,?\s*)?aplica (\w+)/);
  if (st && !/ao próprio usuário/.test(t)) {
    const tipo = STATUS[st[2].toLowerCase()];
    if (!tipo) throw new EfeitoDesconhecido(texto);
    e.status = { tipo, min: st[1] ? Number(st[1]) : 0 };
  }
  const perde = t.match(/(\d)\+,? o alvo perde (?:a|sua) próxima ação/);
  if (perde) e.perdeAcao = { min: Number(perde[1]) };

  // ----- controle e trocas -----
  if (/não pode trocar/.test(t)) e.prende = true;
  if (/O usuário perde sua próxima ação/.test(t)) e.recarga = true;
  if (/último golpe usado pelo alvo fica indisponível|escolha 1 golpe do alvo/.test(t)) e.bloqueia = true;

  // ----- recuo -----
  const recuo = num(/usuário sofre (\d+) de dano(?: de recuo)?\.?$/);
  const falha = t.match(/Se o golpe for resistido( ou atingir imunidade)?, o usuário sofre (\d+) de dano/);
  if (falha) e.recuoSeFalhar = { dano: Number(falha[2]), imunidade: !!falha[1] };
  else if (recuo !== undefined) e.recuo = recuo;

  // ----- cura -----
  const dreno = num(/(?:cure|recupera) (\d+) HP do usuário/) ?? num(/cure (\d+) HP do usuário após causar dano/);
  if (dreno !== undefined) {
    if (e.dano > 0 || /alvo (?:adormecido|com Sleep)/.test(t)) e.dreno = dreno;
    else e.cura = dreno;
  }
  const rest = t.match(/Recupera (\d+) HP e aplica Sono ao próprio usuário/);
  if (rest) { e.cura = Number(rest[1]); e.dormeUsuario = true; }
  const recupera = num(/^não causa dano\. Recupera (\d+) HP do usuário/);
  if (recupera !== undefined) e.cura = recupera;
  if (/contra alvo (?:adormecido|com Sleep)/.test(t)) e.soContraDormindo = true;

  // ----- modificadores -----
  const protege = num(/[Rr]eduz(?:a)? em (\d+) o (?:próximo dano|dano do próximo golpe) (?:recebido|que receber)/);
  if (protege !== undefined) e.protege = protege;
  const custo = num(/O usuário perde (\d+) HP/);
  if (custo !== undefined) e.custoHp = custo;
  const forte = num(/próximo golpe ofensivo deste Pokémon (?:causa|recebe) \+(\d+)/);
  if (forte !== undefined) e.fortalece = forte;
  const expoe = num(/próximo golpe que (?:acertar o|causar dano ao) alvo (?:causa|recebe) \+(\d+)/) ?? num(/próximo dano sofrido pelo alvo aumenta em (\d+)/);
  if (expoe !== undefined) e.expoe = expoe;
  const fraco = num(/próximo golpe ofensivo do alvo (?:causa|sofre) -(\d+)/);
  if (fraco !== undefined) e.enfraquece = fraco;
  const fracoMin = num(/Com (\d)\+ no D6, o próximo golpe ofensivo do alvo/);
  if (fracoMin !== undefined) e.enfraqueceMin = fracoMin;
  const vel = num(/Aumenta a VEL deste Pokémon em (\d+)/);
  if (vel !== undefined) e.velUsuario = vel;
  const velAlvo = t.match(/(?:com (\d)\+, )?[Rr]eduz a VEL do alvo em (\d+)/);
  if (velAlvo) e.velAlvo = { n: Number(velAlvo[2]), min: velAlvo[1] ? Number(velAlvo[1]) : 0 };
  const semente = t.match(/Durante até (\d+) rodadas, ao fim da ação do alvo, ele perde (\d+) HP e o usuário recupera (\d+) HP/);
  if (semente) e.semente = { rodadas: Number(semente[1]), perde: Number(semente[2]), cura: Number(semente[3]) };
  const soHp = num(/estiver com (\d+)% ou menos do HP máximo/);
  if (soHp !== undefined) e.soComHp = soHp;
  const desesp = t.match(/se o usuário estiver com (\d+)% ou menos do HP, causa (\d+)/);
  if (desesp) e.desespero = { pct: Number(desesp[1]), dano: Number(desesp[2]) };
  const furia = num(/próximo Rage causa \+(\d+)/);
  if (furia !== undefined) e.furia = furia;
  const din = num(/receb\w+ ₽(\d+)/);
  if (din !== undefined) e.dinheiro = din;

  // ----- conferência: o texto precisa ter sido entendido por inteiro -----
  const entendido = Object.keys(e).length > 1 || e.dano > 0
    || /sem efeito adicional|não recebe outro efeito/.test(t);
  if (!entendido) throw new EfeitoDesconhecido(texto);
  return e;
}
