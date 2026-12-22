// Gera um Worker que serve o jogo: página, JS e CSS embutidos; imagens do repositório público via jsDelivr (versão fixa).
// Uso: npm run build && node scripts/worker-publicar.mjs <sha-do-commit> > /caminho/worker.js
import { readFileSync, readdirSync } from 'node:fs';
const sha = process.argv[2];
const emb = {};
const tipo = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webmanifest: 'application/manifest+json' };
emb['/index.html'] = readFileSync('dist/index.html', 'utf8');
for (const f of readdirSync('dist/assets')) emb['/assets/' + f] = readFileSync('dist/assets/' + f, 'utf8');
emb['/sw.js'] = readFileSync('dist/sw.js', 'utf8');
emb['/manifest.webmanifest'] = readFileSync('dist/manifest.webmanifest', 'utf8');
const src = `const EMB = ${JSON.stringify(emb)};
const TIPO = ${JSON.stringify(tipo)};
const CDN = 'https://cdn.jsdelivr.net/gh/renanromao01-coder/kanto-boardgame@${sha}/public';
export default {
  async fetch(req) {
    const url = new URL(req.url);
    let p = decodeURIComponent(url.pathname);
    if (p === '/') p = '/index.html';
    if (EMB[p] !== undefined) {
      const ext = p.split('.').pop();
      const imut = p.startsWith('/assets/');
      return new Response(EMB[p], { headers: { 'content-type': TIPO[ext] ?? 'text/plain; charset=utf-8', 'cache-control': imut ? 'public, max-age=31536000, immutable' : 'no-cache' } });
    }
    if (!/\\.[a-z0-9]+$/i.test(p)) return new Response(EMB['/index.html'], { headers: { 'content-type': TIPO.html, 'cache-control': 'no-cache' } });
    const r = await fetch(CDN + p, { cf: { cacheEverything: true, cacheTtl: 31536000 } });
    if (!r.ok) return new Response('Não encontrado', { status: 404 });
    const h = new Headers(r.headers);
    h.set('cache-control', 'public, max-age=31536000, immutable');
    h.delete('access-control-allow-origin');
    return new Response(r.body, { status: 200, headers: h });
  },
};
`;
process.stdout.write(src);
