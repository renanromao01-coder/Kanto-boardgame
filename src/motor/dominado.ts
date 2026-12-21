// Lado Dominado da carta (§8): novo HP, nova VEL e novos valores dos golpes, lidos da linha resumida do banco
// ("HP39 V5; Tackle [Normal]6; Vine Whip [Grass]7; Leech Seed drena/cura3; Sleep Powder [Grass]3+").
// Regra do banco: cada golpe mantém a descrição e o efeito da versão normal, com os novos valores.
// O que sobra na linha e não é golpe é a habilidade passiva (aplicada em etapa própria).
import { carta } from '../data';
import { lerEfeito, type Efeito } from './efeitos';

export interface Dominado {
  hp: number;
  vel: number;
  /** efeito novo de cada golpe (mesma ordem da carta); null = sem mudança */
  golpes: (Efeito | null)[];
  /** texto da habilidade passiva, se houver */
  passiva: string | null;
}

const APELIDOS: Record<string, string> = {
  eq: 'Earthquake', twave: 'Thunder Wave', sub: 'Substitute', armor: 'Acid Armor', soft: 'Softboiled', kiss: 'Lovely Kiss',
  hyp: 'Hypnosis', confuse: 'Confuse Ray', smoke: 'Smokescreen', stun: 'Stun Spore', seed: 'Leech Seed', leech: 'Leech Life',
  self: 'Self-Destruct', take: 'Take Down', dream: 'Dream Eater', flame: 'Flamethrower', blast: 'Fire Blast', hydro: 'Hydro Pump',
  hyper: 'Hyper Beam', swords: 'Swords Dance', focus: 'Focus Energy', quick: 'Quick Attack', horn: 'Horn Attack',
};

/** Acha o golpe da carta a que o trecho se refere (nome completo, apelido ou começo do nome) */
function golpeDoTrecho(nomes: string[], trecho: string): number {
  const t = trecho.replace(/\[[^\]]*\]/g, ' ').trim();
  const cheio = nomes.findIndex((n) => t.toLowerCase().startsWith(n.toLowerCase()));
  if (cheio >= 0) return cheio;
  const palavra = (t.match(/^[A-Za-z]+/)?.[0] ?? '').toLowerCase();
  if (!palavra) return -1;
  const apelido = APELIDOS[palavra];
  if (apelido) { const k = nomes.indexOf(apelido); if (k >= 0) return k; }
  const comeco = nomes.findIndex((n) => n.toLowerCase().split(/[\s-]/).some((w) => w.startsWith(palavra)) && palavra.length >= 3);
  return comeco;
}

/** Aplica os números de um trecho ao efeito normal do golpe */
function aplicaValores(base: Efeito, trecho: string): Efeito {
  const e: Efeito = JSON.parse(JSON.stringify(base));
  const t = trecho.replace(/\[[^\]]*\]/g, ' ').replace(/–/g, '-');
  // tabela: "1=8,2-3=10,4-5=12,6=14" ou "5-6=13 senão6" ou "Metronome +1 em cada faixa"
  if (/\+1 em cada faixa/.test(t) && e.tabela) { e.tabela = e.tabela.map(([a, b, d]) => [a, b, d + 1]); return e; }
  const faixas = [...t.matchAll(/(\d)(?:-(\d))?=(\d+)/g)];
  if (faixas.length >= 2) { e.tabela = faixas.map((f) => [Number(f[1]), Number(f[2] ?? f[1]), Number(f[3])]); return e; }
  const guilh = t.match(/(\d)-(\d)=(\d+)\s*senão\s*(\d+)/);
  if (guilh) { e.tabela = [[1, Number(guilh[1]) - 1, Number(guilh[4])], [Number(guilh[1]), 6, Number(guilh[3])]]; return e; }

  const limiar = t.match(/(\d)\+/);
  if (limiar) {
    const n = Number(limiar[1]);
    if (e.status) e.status.min = n;
    else if (e.perdeAcao) e.perdeAcao.min = n;
    else if (e.velAlvo) e.velAlvo.min = n;
    else if (e.enfraqueceMin) e.enfraqueceMin = n;
  }
  const recuo = t.match(/(?:self|recoil)\s*(\d+)/);
  if (recuo) { if (e.custoHp) e.custoHp = Number(recuo[1]); else e.recuo = Number(recuo[1]); }
  const cura = t.match(/(?:cura|heal)\s*(\d+)/);
  if (cura && !/drena\/cura/.test(t)) { if (e.dano > 0 || e.soContraDormindo) e.dreno = Number(cura[1]); else e.cura = Number(cura[1]); }
  const reduz = t.match(/reduce\s*(\d+)/);
  if (reduz) e.protege = Number(reduz[1]);
  const vel = t.match(/\(-(\d+) VEL\)/);
  if (vel) e.velAlvo = { n: Number(vel[1]), min: e.velAlvo?.min ?? 0 };
  const semente2 = t.match(/Seed\s*(\d+)~(\d+)/);
  if (semente2 && e.semente) { e.semente.perde = Number(semente2[1]); e.semente.cura = Number(semente2[2]); return e; }
  const semente = t.match(/(?:drena\/cura|Seed)\s*(\d+)/);
  if (semente && e.semente) { e.semente.cura = Number(semente[1]); return e; }
  // número principal: o primeiro que não é limiar, recuo, cura nem redução
  const limpo = t.replace(/(\d)\+/g, ' ').replace(/(?:self|recoil|cura|heal|reduce)\s*\d+/g, ' ').replace(/\(-\d+ VEL\)/g, ' ');
  const sinal = limpo.match(/([+-]?)(\d+)(?:\/(\d+))?/);
  if (!sinal) return e;
  const n = Number(sinal[2]);
  if (sinal[3] && e.desespero) { e.dano = n; e.desespero.dano = Number(sinal[3]); return e; }
  if (sinal[1] === '-') {
    if (e.protege) e.protege = n; else if (e.enfraquece) e.enfraquece = n; else if (e.velAlvo) e.velAlvo.n = n;
  } else if (sinal[1] === '+') {
    if (e.fortalece) e.fortalece = n; else if (e.expoe) e.expoe = n; else if (e.velUsuario) e.velUsuario = n;
  } else if (e.dano > 0) e.dano = n;
  else if (e.cura) e.cura = n;
  else if (e.protege) e.protege = n;
  else if (e.status && !limiar) e.status.min = n;
  return e;
}

/** Lê o lado Dominado de uma carta */
export function lerDominado(id: number): Dominado {
  const c = carta(id);
  const linha = c.dominado.mudancas.split('\n')[0];
  const nomes = c.golpes.map((g) => g.nome);
  const base = c.golpes.map((g) => lerEfeito(g.efeito));
  const golpes: (Efeito | null)[] = nomes.map(() => null);
  const resto = linha.replace(/^HP\d+(?:\s+V\d+)?;\s*/, '');
  const trechos = resto.split(/;\s*/);
  const passiva: string[] = [];
  const livre = () => golpes.findIndex((g) => !g);
  for (const t of trechos) {
    const partes = t.replace(/Seed\s*(\d+)\/(\d+)/g, 'Seed$1~$2').split('/');
    const posicional = partes.length >= 3 && !/\d=\d/.test(partes[0]);
    if (posicional) {
      // formato "9/9 4+/7/12": cada parte é um golpe; parte com nome vai para o golpe do nome, sem nome vai para o próximo livre
      for (const parte of partes) {
        let g = golpeDoTrecho(nomes, parte);
        if (g < 0 || golpes[g]) g = livre();
        if (g >= 0) golpes[g] = aplicaValores(base[g], parte);
      }
      continue;
    }
    const g = golpeDoTrecho(nomes, t);
    if (g >= 0 && !golpes[g]) golpes[g] = aplicaValores(base[g], t);
    else passiva.push(t);
  }
  // golpe repetido na carta (ex.: Caterpie com 2 Tackle) recebe o mesmo valor
  nomes.forEach((n, i) => { if (!golpes[i]) { const k = nomes.findIndex((x, j) => x === n && golpes[j]); if (k >= 0) golpes[i] = golpes[k]; } });
  return { hp: c.dominado.hp, vel: c.dominado.vel, golpes, passiva: passiva.join('; ') || null };
}
