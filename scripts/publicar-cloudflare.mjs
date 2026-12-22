// Publica dist/ no Cloudflare Pages (projeto poke-jornada) por envio direto.
// Uso: npm run build && node scripts/publicar-cloudflare.mjs dist <ID_DA_CONTA>  (precisa de blake3-wasm e de um token da Cloudflare no cabeçalho Authorization)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { hash } from 'blake3-wasm';
const [dir, acc] = process.argv.slice(2);
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } };
walk(dir);
const manifest = {}; const form = new FormData();
for (const p of files) {
  const buf = readFileSync(p);
  const h = hash(buf.toString('base64') + extname(p).slice(1)).toString('hex').slice(0, 32);
  manifest['/' + relative(dir, p)] = h;
  form.append(h, new Blob([buf]), relative(dir, p));
}
form.append('manifest', JSON.stringify(manifest));
form.append('branch', 'main');
const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acc}/pages/projects/poke-jornada/deployments`, { method: 'POST', body: form, headers: { Authorization: 'Bearer dummy' } });
const j = await r.json();
console.log(r.status, j.success, JSON.stringify(j.errors), j.result?.url, j.result?.latest_stage?.status, files.length);
