# Poke Jornada: jogo de tabuleiro de Kanto

Jogo de fã, sem fins lucrativos, do mesmo autor do Poke Battle. Versão digital (web/PWA para celular) do jogo de tabuleiro de Kanto: explore Rotas, enfrente treinadores, capture, evolua ou domine sua equipe, conquiste 3 Insígnias e vença a Elite.

## Jogar online

https://poke-jornada.pokebattlemasteredition.workers.dev (Cloudflare Worker; abre em qualquer navegador e pode ser instalado na tela inicial do celular).

Publicar uma versão nova: `npm run build`, depois `node scripts/worker-publicar.mjs <sha do commit enviado ao GitHub> > worker.js` e enviar o `worker.js` ao Worker `poke-jornada`. A página e o código vão dentro do Worker; as imagens vêm de `public/` no GitHub pela jsDelivr, fixadas naquele commit (por isso o commit precisa estar no GitHub antes).

## Rodar

```bash
npm install
npm run dev      # desenvolvimento
npm test         # testes
npm run build    # gera dist/ (zip da pasta dist para o Netlify)
npm run data     # regenera src/data/kanto.json a partir de dados/
```

## Fontes dos dados

- `dados/banco-v37.json`: banco de cartas exportado (schema 3.7). É a fonte dos números: Pokémon, golpes, treinadores, Arena, Ginásios, Rocket, itens, Eventos, Contratos e Eventos Especiais.
- `dados/regras-v2.json`: regras e tabelas do Documento Mestre V2.2 que não estão no banco (ecossistemas selvagens, cópias físicas, custos por Área, captura, fuga, tabela de tipos da Ger. I).
- `src/data/kanto.json`: gerado por `npm run data`. Não editar à mão.
- `public/sprites/gen1.webp`: arte da Ger. I (a mesma folha do Poke Battle).
- `public/itens/` e `public/insignias/`: ícones de itens e Insígnias da PokéAPI (repositório PokeAPI/sprites). Prévia em `docs/previa-imagens-pokeapi.png`.
- `public/treinadores/`: retratos de treinadores do Pokémon Showdown (mapa em `src/data/retratos.ts`, prévia em `docs/previa-treinadores.png`). Aprovados em 21/12/2026.

Decisões de regra e pendências: `docs/DECISOES.md`.

## Estrutura

```
dados/          fontes (banco do tabuleiro e regras curadas)
scripts/        build_data.mjs (banco + regras → src/data/kanto.json)
src/data        kanto.json, tipos e acesso aos dados
src/core        sprite, salvamento (prefixo "pj.")
tests/          testes (Vitest)
public/sw.js    cache offline: subir o nome do cache a cada entrega
```

## Plano

- **Bloco 1, modo solo:**
  - Etapa 0: base ✅
  - Etapa 1a: motor de regras com testes ✅ (`src/motor/`; medições em `scripts/duelo.ts` e `scripts/simular.ts`)
  - Etapa 1b: as 151 Condições de Progressão/Domínio e o lado Dominado ✅ (habilidades passivas dos Dominados: pendente)
  - Etapa 2: prévia visual para aprovação
  - Etapa 3: Área 1 jogável ✅ (interface em `src/ui/`, ligada ao motor)
  - Etapa 4: jogo completo ✅ (Áreas 2–3, Arena, Eventos, Rocket/Giovanni, Contratos, Eventos Especiais, lendários, Mewtwo, Elite, IA estratégica; `src/motor/eventos.ts`)
  - Etapa 5: tutorial ✅ (`src/ui/Tutorial.tsx`, inclui Contratos e Eventos Especiais)
- **Bloco 2, multijogador local:** ✅ 2 a 4 jogadores no mesmo celular, passando a vez, com duelo final
- **Próximos blocos:**
  - tabuleiro compartilhado (site com o tabuleiro + celulares para as decisões)
  - PvP online
