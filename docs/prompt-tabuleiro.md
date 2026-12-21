# Prompt para gerar o tabuleiro da Área (Poke Jornada)

## Usando o mapa antigo como base (recomendado)

Anexe a imagem do tabuleiro antigo (só a parte do mapa, sem a coluna da direita com logo e legendas) e use o prompt abaixo. Assim a IA mantém o mesmo layout, e as cartas do jogo continuam encaixando nos mesmos lugares.

Onde fazer:
- **ChatGPT (imagem):** anexe a imagem e cole o prompt.
- **Midjourney:** use a imagem como referência com peso alto (`--iw 2`) e `--ar 7:6`.
- **Só deixar nítido, sem redesenhar:** um "upscaler" criativo (Krea, Magnific, Leonardo Upscale, ou o Upscayl, que é grátis) aumenta a mesma arte em 4x. É a opção que mais preserva o original.

### Prompt com a imagem de base (inglês)

```
Use the attached image as the exact base. Recreate this same board game map in high resolution (4096 x 3520 px), keeping the exact same layout, composition, proportions and positions of every element: the 3 x 3 grid of fenced areas, the cobblestone roads between them, every building, the fountain square in the center, the river and wooden bridge at the bottom, the start signpost in the bottom-left corner, the rocky mountain with the cave in the bottom-right corner, and every card slot in the same place and size.

Redraw it as clean, crisp 16-bit pixel art in the style of Game Boy Advance era monster-catching RPG towns: sharp pixels, no blur, no smeared or muddy details, consistent pixel size across the whole image, bright saturated colors, soft pixel shadows from the top-left, round dark-green pixel trees, small flowers, lighter grass inside each fenced area.

Keep all card slots as clean, empty, perfectly rectangular cream frames (decks slightly darker), aligned exactly as in the base image. Keep the title plaques and signboards as empty cream wooden plaques: remove all text, letters, numbers and tables from the image (the game will draw the text on top). Remove the logo and the legend column if present. No characters, no people, no watermark, no frame around the image.
```

### Prompt com a imagem de base (português)

```
Use a imagem anexada como base exata. Recrie este mesmo mapa de jogo de tabuleiro em alta resolução (4096 x 3520 px), mantendo exatamente o mesmo layout, composição, proporções e posição de cada elemento: a grade 3 x 3 de áreas cercadas, as ruas de pedra entre elas, todos os prédios, a praça com a fonte no centro, o rio e a ponte de madeira embaixo, a placa de início no canto inferior esquerdo, a montanha rochosa com a caverna no canto inferior direito, e todos os espaços de carta no mesmo lugar e tamanho.

Redesenhe em pixel art 16-bit limpa e nítida, no estilo das cidades dos RPGs de captura de monstros da era Game Boy Advance: pixels definidos, sem borrado, sem detalhes embolados, tamanho de pixel igual na imagem toda, cores vivas, sombras suaves em pixel vindo do canto superior esquerdo, árvores redondas verde-escuras, florzinhas, grama mais clara dentro de cada área cercada.

Mantenha todos os espaços de carta como molduras creme vazias, perfeitamente retangulares (os baralhos um pouco mais escuros), alinhadas exatamente como na imagem de base. Mantenha as placas de título e os quadros como placas de madeira creme vazias: tire todo texto, letra, número e tabela da imagem (o jogo escreve os textos por cima). Tire o logotipo e a coluna de legendas, se aparecerem. Sem personagens, sem pessoas, sem marca d'água, sem moldura em volta da imagem.
```

**Negativo (se a ferramenta aceitar):** `text, letters, numbers, logo, watermark, blurry, smeared pixels, 3D, isometric, perspective, people, characters, changed layout, moved buildings, distorted card slots`

---

## Sem imagem de base (do zero)

Use numa IA de imagem (Midjourney, DALL·E/ChatGPT, Ideogram, Leonardo etc.). O prompt em inglês costuma dar resultado melhor; a versão em português tem o mesmo conteúdo.

**Dicas**
- Peça a maior resolução possível (ideal: 4096 × 3520 px, proporção 1,16 : 1; no Midjourney, `--ar 7:6`).
- Gere **sem textos** nas placas e nos espaços de carta: IA de imagem costuma escrever errado. O jogo coloca os nomes por cima, nítidos.
- Os espaços de carta precisam ficar **vazios e bem retangulares**, porque o jogo encaixa as cartas neles. Depois que você mandar a imagem, eu meço as posições.
- Se sair bom mas com detalhes errados, gere de novo só a parte com problema (inpainting) em vez de refazer tudo.

---

## Prompt (inglês)

```
Top-down board game map in detailed 16-bit pixel art, in the style of Game Boy Advance era monster-catching RPG towns (bright, clean, crisp pixels, no blur, no anti-aliasing smear). Orthographic top-down view, flat lighting from the top-left, soft pixel shadows. Lush green grass background with small tufts, rows of round dark-green pixel trees framing every area, small pink and white flowers, light grey cobblestone paths connecting all areas.

The board is a 3 x 3 grid of nine rectangular areas separated by cobblestone roads (one horizontal road between each row, one vertical road between each column). Each area is a slightly lighter grass panel with a white wooden fence border and rounded corners, and an empty cream-colored wooden title plaque centered on its top edge (no letters).

Top row, left: "Route 1" area — a dirt path with a small wooden signpost; inside, a horizontal row of 4 empty cream card slots (portrait rectangles, like tarot-card frames): the first slot is darker (a deck), the other three are empty.
Top row, center: "Wild area 1" — a big patch of tall dark-green grass; inside it a 2 x 2 grid of 4 empty cream card slots; to the right, an empty cream notice board and below it a darker card slot (deck).
Top row, right: "Gym" — a small gym building with a red roof and a big double door at the top center of the panel; below it, one larger empty card slot on the left and a row of 3 smaller empty card slots on the right.
Middle row, left: "Pokémon Center"-style healing building with a red roof and a white pokéball-like emblem (generic red-and-white ball, no logo), centered in the upper half; below it an empty cream signboard (for a price table).
Middle row, center: the starting town square — a round stone plaza with a blue water fountain and a small statue in the center, benches, two street lamps, flower beds, and an empty wooden sign at the bottom.
Middle row, right: shop building with a blue roof and a blank sign over the door, centered in the upper half; below it a row of 4 empty card slots (the first one darker, a deck).
Bottom row, left: "Arena" — a grey stadium-like building with a striped roof at the top; one empty card slot on the left and one on the right of the building (decks); an empty cream signboard below (for a table).
Bottom row, center: "Route 2" — same layout as Route 1: a row of 4 empty card slots, the first one darker.
Bottom row, right: "Wild area 2" — tall grass patch with a 2 x 2 grid of 4 empty card slots; an empty notice board and a darker deck slot on the right.

Bottom edge of the board: a winding blue river with a small wooden bridge under the bottom-center area; a small wooden "start" signpost with a path of stepping stones in the bottom-left corner; a brown rocky mountain with a dark cave entrance in the bottom-right corner (the final league). A small river also runs along the right edge.

Cohesive, readable, game-ready, symmetrical layout, all card slots perfectly rectangular, aligned and clearly visible, plenty of contrast between panels and roads. No text, no letters, no numbers, no logos, no UI, no characters, no people, no watermarks, no frame around the image.
```

**Negativo (se a ferramenta aceitar):**
```
text, letters, words, numbers, logo, watermark, signature, blurry, smeared pixels, 3D render, isometric, perspective, people, characters, monsters, UI, frame, border, cropped areas, distorted card slots
```

---

## Prompt (português)

```
Mapa de jogo de tabuleiro visto de cima, em pixel art 16-bit detalhada, no estilo das cidades dos RPGs de captura de monstros da era Game Boy Advance (cores vivas, pixels nítidos, sem borrado). Vista ortográfica de cima, luz vindo do canto superior esquerdo, sombras suaves em pixel. Fundo de grama verde com tufos, fileiras de árvores redondas verde-escuras contornando cada área, florzinhas rosa e brancas, caminhos de pedra cinza-claro ligando todas as áreas.

O tabuleiro é uma grade 3 x 3 com nove áreas retangulares separadas por ruas de pedra (uma rua horizontal entre as linhas e uma vertical entre as colunas). Cada área é um painel de grama um pouco mais clara, com cerca de madeira branca e cantos arredondados, e uma placa de título de madeira creme vazia no meio da borda de cima (sem letras).

Linha de cima, esquerda: Rota 1 — caminho de terra com uma plaquinha de madeira; dentro, uma fileira de 4 espaços de carta creme vazios (retângulos em pé, como molduras de carta): o primeiro mais escuro (o baralho), os outros três vazios.
Linha de cima, centro: Área de captura 1 — grande mancha de mato alto verde-escuro; dentro dela, uma grade 2 x 2 com 4 espaços de carta creme vazios; à direita, um quadro de avisos creme vazio e, embaixo dele, um espaço de carta mais escuro (baralho).
Linha de cima, direita: Ginásio — prédio de ginásio pequeno, telhado vermelho e porta dupla, no alto do painel; embaixo, um espaço de carta maior à esquerda e uma fileira de 3 espaços menores à direita.
Linha do meio, esquerda: centro de cura com telhado vermelho e um emblema de bola vermelha e branca genérica (sem logotipo), na metade de cima; embaixo, uma placa creme vazia (para a tabela de preços).
Linha do meio, centro: praça da cidade inicial — praça redonda de pedra com uma fonte de água azul e uma pequena estátua no meio, bancos, dois postes, canteiros de flores e uma placa de madeira vazia embaixo.
Linha do meio, direita: loja com telhado azul e placa em branco sobre a porta, na metade de cima; embaixo, uma fileira de 4 espaços de carta vazios (o primeiro mais escuro, o baralho).
Linha de baixo, esquerda: Arena — prédio cinza tipo estádio com telhado listrado no alto; um espaço de carta à esquerda e outro à direita do prédio (baralhos); uma placa creme vazia embaixo (para uma tabela).
Linha de baixo, centro: Rota 2 — igual à Rota 1: fileira de 4 espaços de carta vazios, o primeiro mais escuro.
Linha de baixo, direita: Área de captura 2 — mancha de mato alto com uma grade 2 x 2 de 4 espaços de carta vazios; quadro de avisos vazio e espaço de baralho mais escuro à direita.

Borda de baixo: um rio azul sinuoso com uma pontezinha de madeira sob a área de baixo do centro; uma plaquinha de madeira de "início" com caminho de pedrinhas no canto inferior esquerdo; uma montanha rochosa marrom com a entrada escura de uma caverna no canto inferior direito (a liga final). Um riacho também corre pela borda direita.

Visual coeso, legível, pronto para jogo, layout simétrico, todos os espaços de carta perfeitamente retangulares, alinhados e bem visíveis, bom contraste entre os painéis e as ruas. Sem texto, sem letras, sem números, sem logotipos, sem interface, sem personagens, sem pessoas, sem marca d'água, sem moldura em volta da imagem.
```
