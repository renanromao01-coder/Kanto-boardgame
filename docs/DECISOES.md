# Decisões e pendências

Registro do que foi combinado com o autor. Regras do jogo: **Documento Mestre V2.2** (PDF do autor). Números: **banco v37** (`dados/banco-v37.json`).

## Como trabalhar

- Tudo em português do Brasil, inclusive os textos do jogo.
- Alinhar e executar só com permissão. Para coisas novas (telas, visuais, mecânicas), mostrar uma prévia (imagem ou HTML) antes de inserir e esperar aprovação. "Pode fazer" ou "fazer" é autorização.
- Gerar zip só quando o autor pedir.
- Enviar sempre para o repositório no GitHub (`kanto-boardgame`, público) do jeito que está, a cada entrega (autorizado pelo autor em 21/12/2026).
- Testar no Playwright com emulação de Pixel 7 e eventos de toque antes de entregar.
- Subir o nome do cache em `public/sw.js` e a versão em `vite.config.ts` a cada entrega.
- Recomendações com opções (A/B) para o autor decidir.

## Decisões (21/12/2026)

1. **Combate e ações:** entrar num confronto gasta 1 das 3 ações do turno, e o confronto vai até o fim. Golpes, itens, trocas, fuga e captura dentro do confronto não gastam ações do turno.
2. **§21, golpes e 3º uso:** valem as decisões do adendo §24.
   - Só nomes de golpes da Ger. I, com valores do tabuleiro.
   - O 3º uso do mesmo golpe contra o mesmo alvo causa -3 de dano (mínimo 1) e perde o efeito secundário. Depois, o golpe fica bloqueado contra aquele alvo até haver troca.
3. **Eevee, Afinidade Water:** participar de uma vitória contra um Pokémon do tipo Water e usar Bite ao menos uma vez.
4. **Mart:** 3 vagas visíveis, compartilhadas por itens, Balls e equipamentos. Vagas vazias são repostas no início da rodada seguinte (§24).
5. **Limite de cópias (§34):** vale no digital (395 cartas no total).
6. **IA:**
   - Rotas, selvagens e Recrutas usam o golpe automático (☆ Assinatura), sem antirrepetição.
   - Arena, Ginásio, Executivos, Giovanni e Mewtwo usam uma IA estratégica com os 4 golpes.
7. **Selvagens:** o Líder sorteado define o ecossistema da Rota 1 e da Rota 2 (§17, 12 espécies cada).
   - O baralho de cada área tem 1 carta por espécie.
   - O capturado sai do baralho.
   - Os que fogem ou são derrotados voltam embaralhados.
   - Ficam no máximo 4 revelados; ao entrar o 5º, o mais antigo foge.
8. **Fonte:** em conflito, vale o documento e o banco, não a imagem do tabuleiro. Entre os dois, o banco (mais recente) vale para os números.
9. **Contratos de Pesquisa e Eventos Especiais:** entram no jogo e no tutorial.
10. **Modos, em blocos:**
    1. Solo (primeiro).
    2. PvP local, mostrando de quem é a vez e pedindo para passar o celular.
    3. Tabuleiro compartilhado: um site com a visão geral e cada celular para as decisões.
    4. PvP online.
11. **Nome e marca:** **Poke Jornada**. O autor informou que tem autorização para usar a marca e o nome Pokémon, como no Poke Battle e no Poke Battle Master Edition. Repositório: `kanto-boardgame`.
12. **Idioma:** tipos em português na interface; nomes de golpes e Pokémon no original, como nas cartas.
13. **Save:** prefixo `pj.` no localStorage, para não misturar com o Poke Battle (`pa.`).
14. **Imagens (aprovadas):** ícones de itens e Insígnias da PokéAPI e retratos de treinadores do Showdown, conforme `docs/previa-imagens-pokeapi.png` e `docs/previa-treinadores.png`. A Evolution Stone usa a Fire Stone (opção A).
15. **Primeira ida à área de captura (21/12/2026):** a primeira ida a cada área de captura, em cada Área, não enfrenta ninguém: não precisa vencer os treinadores da Rota. Depois, vale a regra normal.
16. **Impasse (21/12/2026):** se nenhum dos dois Pokémon ativos consegue causar dano ao outro (por exemplo, Normal contra Ghost), o confronto termina empatado: sem recompensa e sem eliminação. O treinador continua na Rota, o selvagem continua na área com o HP que tinha e, no Ginásio, não há Insígnia e a taxa não volta. Veneno, Queimadura e Leech Seed contam como dano.

## Pendências para o autor confirmar

- **Prestígio mínimo da Arena:** o banco diz 2/5/8 (igual à imagem do tabuleiro), e o documento (§9 e §11) diz 2/4/6. **Em uso: banco, 2/5/8.**
- **Recompensa dos treinadores de Rota:** o §5.1 dá ₽150/250/400. No banco, cada carta tem o próprio valor, em 4 faixas:
  - 150/250/400 (48 cartas);
  - 200/300/450 (36 cartas);
  - 250/350/500, com Prestígio maior (18 cartas);
  - 300/450/600 (6 cartas).

  **Em uso: o valor de cada carta.**
- **Tabela de tipos:** está em uso a da Ger. I, a mesma do Poke Battle. Ela tem três particularidades que o documento não comenta:
  - Ghost → Psychic = 0 (o "erro" famoso da Ger. I);
  - Bug ↔ Poison = 2×;
  - Ice → Fire = 1×.
- **Tipo duplo:** os multiplicadores são combinados.
  - Resultado acima de 1: +1D6.
  - Resultado abaixo de 1: -1D6 (mínimo 1).
  - Resultado 0: imune.
  - Super efetivo contra um tipo e resistido pelo outro: neutro.
  - 4× continua sendo só +1D6.

## Interpretações do motor (Etapa 1a, para o autor confirmar)

O motor precisou decidir pontos que o documento não fecha. Em uso:

1. **Ações no confronto:** item, troca, tentativa de fuga ou de captura gastam a vez do jogador, e o adversário age em seguida.
2. **Fora do confronto:**
   - usar um item gasta 1 ação;
   - uma visita ao Mart gasta 1 ação e permite comprar várias vagas;
   - o Centro cura 1 Pokémon ou a equipe por ação e também recupera os nocauteados.
3. **3º uso do mesmo golpe:**
   - golpe com dano perde o efeito secundário (status, dreno, Pay Day etc.);
   - golpe sem dano (Sleep Powder, Withdraw…) mantém o efeito.
4. **Todos os golpes esgotados (provisório):** se a antirrepetição bloquear os 4 golpes contra o mesmo alvo, a contagem recomeça. Sem isso, um Pokémon forte contra um alvo resistente trava o confronto.
5. **Dano fixo (Seismic Toss, Night Shade, Sonic Boom):** não recebe ±1D6 de tipo, mas respeita imunidade.
6. **Dano mínimo:** 1, também depois de Withdraw/Barrier, salvo imunidade.
7. **Prender (Wrap, Bind, Fire Spin):** dura até o fim da próxima ação do alvo.
8. **Áreas de captura:** começam vazias e recebem 1 selvagem a cada 3 rodadas ou quando o jogador usa Explorar.
9. **Treinadores de Rota:** os 18 do pacote do Líder são divididos entre as 2 Rotas, 9 em cada.

## Equilíbrio: primeira medição (21/12/2026)

`scripts/duelo.ts` coloca cada inicial, com HP cheio, contra os 108 treinadores de Rota na Área 1, sem fuga. Vitórias:
- Charmander: 63%;
- Squirtle: 33%;
- Bulbasaur: 25%;
- média: 40%.

Como o jogo começa com 1 Pokémon e a área de captura só abre depois de vencer os 3 treinadores da Rota, uma derrota no início costuma eliminar o jogador.

`scripts/simular.ts` roda 300 partidas com um robô que se cura, foge e escolhe o confronto de tipo mais favorável. Nenhuma chegou à 1ª Insígnia. **Pendente: decisão do autor sobre o equilíbrio do início.**

Depois da regra da primeira ida livre (decisão 15), a mesma simulação ficou entre 93% e 96% de eliminação, dentro da variação normal.

Também testei, só na simulação, três variantes. Nenhuma passou de 3% das partidas com a 1ª Insígnia:
- área de captura sempre aberta;
- treinadores de Rota com 25% menos HP;
- começar com ₽1.000.

O robô é simples (não troca de Pokémon pelo tipo nem usa bem os golpes de status), então esses números servem para comparar variantes, não como a dificuldade final. Para isso, o melhor é o teste do autor na Área 1 jogável (Etapa 3). Para comparar variantes: `VARIANTE=capturaAberta,rota75,din1000 npx vite-node scripts/simular.ts 200`.

## Etapa 1b: Progressão e Domínio (interpretações para o autor conferir)

As 151 condições estão em `src/motor/progressao.ts`. Elas são calculadas a partir de um registro do que cada Pokémon fez em cada confronto.

1. **Quando:** Evoluir e Dominar podem ser feitos a qualquer momento fora do confronto e não gastam ação.
2. **HP na troca de carta (decisão do autor, 21/12/2026):** ao Evoluir ou Dominar, o HP enche até o máximo da carta nova. O status continua.
3. **Progresso:** zera ao evoluir ("o progresso de uma carta anterior não passa para a seguinte").
4. **Vitória:** só conta derrotar o adversário. Captura e fuga não contam. O Pokémon precisa ter entrado no confronto e terminado de pé.
5. **KO:** fica com o Pokémon cujo golpe derrubou o alvo.
6. **"Diferentes":** quer dizer adversários diferentes. Dois Pidgey em confrontos diferentes contam como 2.
7. **"Sem KO" (Slowpoke, Rhyhorn, Onix, Muk):** o dano recebido acumula entre confrontos e volta a 0 se o Pokémon for nocauteado.
8. **"Agindo antes/primeiro":** no confronto, agiu antes do adversário na primeira troca de golpes; num KO, agiu antes naquela troca.
9. **Eevee:** as Afinidades são verificadas depois de cada confronto. Com uma Evolution Stone, a evolução escolhida tem que estar desbloqueada.
   - **Water:** vitória contra um Pokémon Water usando Bite.
   - **Electric:** vitória contra um Pokémon com VEL 9+ usando Quick Attack.
   - **Fire:** KO depois de cair a ≤50% do HP.
10. **Lado Dominado:** HP, VEL e os novos valores dos golpes são lidos da linha resumida do banco. Exemplos de leitura:
    - "Tackle 6" muda o dano;
    - "3+" muda a rolagem mínima;
    - "self2" muda o recuo;
    - "cura4" muda a cura;
    - "-4" e "+4" mudam reduções e bônus.

**Pendente: habilidades passivas.** Cerca de 60 cartas Dominadas têm uma habilidade a mais, por exemplo "ao cair ≤50%, próximo golpe +2". O texto já fica guardado no Pokémon, mas as regras dessas habilidades ainda não foram feitas.

## Ajustes de equilíbrio do início (decisão do autor, 22/12/2026)

Ficam em `dados/regras-v2.json` → `ajustes`:
1. O jogador começa com **1 Poké Ball e 1 Potion**.
2. Os treinadores de Rota da **Área 1** têm **75% do HP**. Nas Áreas 2 e 3, o HP é cheio.
3. A **primeira tentativa de fuga de cada confronto sempre funciona**. As seguintes rolam o D6 normalmente. No Ginásio continua sem fuga.

Na simulação com os mesmos 300 jogos:
- **Eliminação:** caiu de 93% para **3%**.
- **1ª Insígnia:** 13 partidas chegaram a ela, em média na rodada 9.

O robô ainda é cauteloso demais para medir o ritmo do jogo.
