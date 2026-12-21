# Poke Jornada: jogo de tabuleiro de Kanto

Jogo de fã, sem fins lucrativos, do mesmo autor do Poke Battle. Versão digital (web/PWA para celular) do jogo de tabuleiro de Kanto: explore Rotas, enfrente treinadores, capture, evolua ou domine sua equipe, conquiste 3 Insígnias e vença a Elite.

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
  - Etapa 4: resto do solo (Áreas 2–3, Arena, Eventos, Rocket, Contratos, Eventos Especiais, lendários, Elite, IA estratégica)
  - Etapa 5: tutorial
- **Próximos blocos:**
  - PvP local (passar o celular)
  - tabuleiro compartilhado (site com o tabuleiro + celulares para as decisões)
  - PvP online
