// Gera estados de exemplo para testar telas raras no navegador (Evento, Elite, duelo final).
import { writeFileSync } from 'node:fs';
import { acao, jogador, membroNovo, novoJogo } from '../src/motor/jogo';
const L = ['Brock', 'Misty', 'Lt. Surge'];
const dir = process.argv[2];
// 1) carta de Evento pendente (Cobrança Rocket) no solo
let a = novoJogo({ semente: 3, inicial: 4, lideres: L });
a.pendentes.push({ t: 'evento', carta: 'T09-02', titulo: 'Cobrança Rocket', texto: 'Pessoal · Pague ₽200 ou lute com Recruta; vitória ₽350.', opcoes: [{ rotulo: 'Pagar ₽200', dado: 'pagar' }, { rotulo: 'Lutar com o Recruta', sub: 'vitória ₽350', dado: 'lutar' }] });
writeFileSync(`${dir}/evento.json`, JSON.stringify(a));
// 2) caminho da Elite (solo)
let b = novoJogo({ semente: 5, inicial: 7, lideres: L });
b.insignias = ['Boulder', 'Cascade', 'Thunder']; b.area = 3; b.fase = 'elite';
b.equipe.push(membroNovo(b, 9), membroNovo(b, 26));
writeFileSync(`${dir}/elite.json`, JSON.stringify(b));
// 3) dois Campeões → duelo final
let c = novoJogo({ semente: 9, lideres: L, jogadores: [{ nome: 'Ana', inicial: 1 }, { nome: 'Bia', inicial: 4 }] });
for (const k of [0, 1]) { const p = jogador(c, k); p.fase = 'campeao'; p.equipe.push(membroNovo(c, k ? 6 : 3)); p.inventario.Potion = 2; }
c = acao(c, { t: 'passar' });
writeFileSync(`${dir}/duelo.json`, JSON.stringify(c));
console.log('ok', c.combate?.tipo);
