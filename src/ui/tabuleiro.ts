// Posições no tabuleiro HD do autor (public/tabuleiro/area.webp), em pixels de uma arte de 2072 x 1780.
export const W = 2072;
export const H = 1780;
export type Ret = [number, number, number, number];
const B = (x1: number, y1: number, x2: number, y2: number): Ret => [x1, y1, x2 - x1, y2 - y1];
export const pct = ([x, y, w, h]: Ret) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` });

export type ZonaId = 'rota1' | 'cap1' | 'gin' | 'centro' | 'pallet' | 'mart' | 'arena' | 'rota2' | 'cap2';
export const ZONAS: Record<ZonaId, { nome: string; r: Ret; etqY: number }> = {
  rota1: { nome: 'Rota 1', r: B(40, 110, 640, 520), etqY: 205 },
  cap1: { nome: 'Área de Captura 1', r: B(710, 110, 1310, 525), etqY: 205 },
  gin: { nome: 'Ginásio', r: B(1390, 110, 2040, 555), etqY: 212 },
  centro: { nome: 'Poké Center', r: B(70, 605, 665, 1050), etqY: 700 },
  pallet: { nome: 'Cidade de Pallet', r: B(720, 605, 1300, 1065), etqY: 700 },
  mart: { nome: 'Poké Mart', r: B(1355, 620, 2000, 1055), etqY: 700 },
  arena: { nome: 'Arena', r: B(42, 1108, 597, 1600), etqY: 1200 },
  rota2: { nome: 'Rota 2', r: B(690, 1150, 1310, 1500), etqY: 1230 },
  cap2: { nome: 'Área de Captura 2', r: B(1410, 1170, 2040, 1535), etqY: 1250 },
};

export const VAGAS = {
  rota: [
    [B(193, 288, 313, 462), B(333, 288, 455, 462), B(473, 288, 595, 462)],
    [B(862, 1275, 980, 1440), B(995, 1275, 1115, 1440), B(1130, 1275, 1250, 1440)],
  ],
  captura: [
    [B(768, 232, 893, 342), B(913, 232, 1038, 342), B(768, 362, 893, 470), B(913, 362, 1038, 470)],
    [B(1470, 1280, 1603, 1372), B(1623, 1280, 1758, 1372), B(1470, 1390, 1603, 1488), B(1623, 1390, 1758, 1488)],
  ],
  lider: B(1425, 345, 1572, 490),
  ginasio: [B(1668, 353, 1770, 480), B(1785, 353, 1888, 480), B(1902, 353, 2005, 480)],
  mart: [B(1543, 862, 1668, 1010), B(1688, 862, 1812, 1010), B(1832, 862, 1955, 1010)],
};

/** Textos fixos desenhados por cima da arte */
export const TEXTOS: { r: Ret; html: string; cls: string }[] = [
  { r: B(255, 112, 430, 165), html: 'ROTA 1', cls: 'tit' },
  { r: B(810, 112, 1225, 178), html: 'ÁREA DE CAPTURA 1', cls: 'tit longo' },
  { r: B(1510, 115, 1935, 182), html: 'GINÁSIO', cls: 'tit' },
  { r: B(140, 605, 530, 668), html: 'POKÉ CENTER', cls: 'tit' },
  { r: B(1480, 612, 1855, 668), html: 'POKÉ MART', cls: 'tit' },
  { r: B(210, 1107, 445, 1168), html: 'ARENA', cls: 'tit' },
  { r: B(868, 1142, 1095, 1197), html: 'ROTA 2', cls: 'tit' },
  { r: B(1487, 1157, 1900, 1225), html: 'ÁREA DE CAPTURA 2', cls: 'tit longo' },
  { r: B(876, 1027, 1118, 1090), html: 'CIDADE DE PALLET<small>ponto de partida</small>', cls: 'tit mini' },
  { r: B(105, 1625, 230, 1690), html: 'INÍCIO', cls: 'tit' },
  { r: B(1790, 1605, 2005, 1680), html: 'LIGA POKÉMON<small>objetivo final</small>', cls: 'tit mini' },
  { r: B(52, 285, 180, 465), html: 'BARALHO<br>DE<br>TREINADORES', cls: 'rot' },
  { r: B(162, 475, 520, 500), html: 'Vença os 3 para seguir', cls: 'rod' },
  { r: B(720, 1268, 848, 1440), html: 'BARALHO<br>DE<br>TREINADORES', cls: 'rot' },
  { r: B(815, 1445, 1172, 1478), html: 'Vença os 3 para seguir', cls: 'rod' },
  { r: B(1072, 213, 1278, 372), html: 'ORDEM DA FILA<b>1 → 2 → 3 → 4</b><small>No 5º selvagem, o mais antigo foge</small>', cls: 'aviso' },
  { r: B(1810, 1255, 2002, 1412), html: 'ORDEM DA FILA<b>1 → 2 → 3 → 4</b><small>No 5º selvagem, o mais antigo foge</small>', cls: 'aviso' },
  { r: B(1082, 382, 1272, 492), html: 'BARALHO DE<br>ENCONTROS', cls: 'rot' },
  { r: B(1815, 1420, 2000, 1510), html: 'BARALHO DE<br>ENCONTROS', cls: 'rot' },
  { r: B(1720, 490, 1985, 528), html: 'Ordem de combate · use só os desta Área', cls: 'rod' },
  { r: B(1395, 853, 1525, 1023), html: 'BARALHO<br>DE<br>ITENS', cls: 'rot' },
  { r: B(1560, 1022, 1850, 1052), html: 'Revele 3 itens à venda', cls: 'rod' },
  { r: B(122, 855, 610, 1030), html: '<b>PREÇOS DE CURA</b><table><tr><th>Área</th><th>1 Pokémon</th><th>Equipe</th></tr><tr><td>I</td><td>₽100</td><td>₽300</td></tr><tr><td>II</td><td>₽150</td><td>₽450</td></tr><tr><td>III</td><td>₽200</td><td>₽600</td></tr></table>', cls: 'tab' },
  { r: B(72, 1255, 202, 1398), html: 'TREINA-<br>DORES DA<br>ARENA', cls: 'rot' },
  { r: B(437, 1250, 572, 1398), html: 'RECOM-<br>PENSAS', cls: 'rot' },
  { r: B(72, 1413, 570, 1580), html: '<table><tr><th>Etapa</th><th>★ mín.</th><th>Entrada</th><th>Prêmio</th></tr><tr><td>I</td><td>2</td><td>₽200</td><td>₽300+ e carta</td></tr><tr><td>II</td><td>5</td><td>₽300</td><td>₽500+ e carta</td></tr><tr><td>III</td><td>8</td><td>₽400</td><td>₽750+ e carta</td></tr></table>', cls: 'tab' },
];
/** rótulo de vaga vazia */
export const ROTULO_VAGA = { rota: (i: number) => `TREINADOR<br>${i + 1}`, captura: (i: number) => String(i + 1), ginasio: (i: number) => `POKÉMON<br>#${i + 1}`, mart: (i: number) => `ITEM<br>${i + 1}` };
