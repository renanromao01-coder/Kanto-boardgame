// Sorte com semente: a mesma semente e as mesmas ações dão sempre a mesma partida.
// O estado do sorteio fica dentro do jogo, então salvar/carregar e (no futuro) o online continuam iguais.

export interface ComSorte { sorte: number }

/** Próximo número entre 0 e 1 (mulberry32). Atualiza o estado do sorteio no objeto. */
export function aleatorio(j: ComSorte): number {
  j.sorte = (j.sorte + 0x6d2b79f5) >>> 0;
  let t = j.sorte;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const d6 = (j: ComSorte) => 1 + Math.floor(aleatorio(j) * 6);

export function embaralhar<T>(j: ComSorte, lista: T[]): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(aleatorio(j) * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}
