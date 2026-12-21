import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// versão mostrada no rodapé: ajuda a saber se o aparelho está com a versão nova
const VERSION = 'v0.1';
const d = new Date();
const BUILD = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

export default defineConfig({
  base: './',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(`${VERSION} · ${BUILD}`) },
});
