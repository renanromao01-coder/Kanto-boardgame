// Salvamento local. Prefixo "pj." para não misturar com o Poke Battle ("pa.") no mesmo navegador.
const PREFIXO = 'pj.';

export function ler<T>(chave: string): T | null {
  try {
    const s = localStorage.getItem(PREFIXO + chave);
    return s ? (JSON.parse(s) as T) : null;
  } catch {
    return null;
  }
}

export function gravar(chave: string, valor: unknown) {
  try {
    if (valor == null) localStorage.removeItem(PREFIXO + chave);
    else localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
  } catch {
    /* armazenamento indisponível: o jogo segue sem salvar */
  }
}
