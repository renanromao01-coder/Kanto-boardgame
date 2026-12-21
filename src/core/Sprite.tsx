import { CSSProperties } from 'react';
import { carta } from '../data';

// Arte da Ger. I numa folha WebP (a mesma do Poke Battle): células de 200 px, 16 colunas, 151 Pokémon.
const COLS = 16;
const ROWS = Math.ceil(151 / COLS);

export function Sprite({ id, size = 96, style }: { id: number; size?: number | string; style?: CSSProperties }) {
  const k = id - 1;
  const col = k % COLS;
  const row = Math.floor(k / COLS);
  return (
    <div
      role="img"
      aria-label={carta(id).nome}
      className="sprite"
      style={{
        width: size,
        height: size,
        backgroundImage: 'url(./sprites/gen1.webp)',
        backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
        backgroundPosition: `${(col / (COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`,
        ...style,
      }}
    />
  );
}
