# Desenha o tabuleiro da Área em vetor (SVG), no mesmo layout do tabuleiro do autor,
# para ficar nítido em qualquer tela. Coordenadas: 1226 x 1055 (as mesmas das cartas no jogo).
# Uso: python3 -I scripts/gerar_tabuleiro.py public/tabuleiro/area.svg
import math, random, sys

W, H = 1226, 1055
rnd = random.Random(7)
out = []
add = out.append

# ---------------------------------------------------------------- áreas (iguais às do jogo)
ZONAS = {
    'rota1': (22, 60, 360, 245), 'cap1': (418, 60, 362, 245), 'gin': (820, 60, 388, 262),
    'centro': (40, 355, 358, 262), 'mart': (805, 360, 388, 272),
    'arena': (25, 655, 330, 282), 'rota2': (408, 665, 380, 222), 'cap2': (840, 680, 362, 227),
}
PRACA = (425, 355, 348, 298)
RUAS = [
    (0, 318, W, 34), (0, 627, W, 34),           # ruas horizontais
    (386, 0, 30, 900), (784, 0, 30, 900),       # ruas verticais
    (180, 300, 40, 60), (580, 300, 40, 60), (950, 300, 40, 62),   # ligações às áreas de cima
    (180, 612, 40, 48), (570, 645, 40, 26), (1000, 628, 40, 56),  # ligações às de baixo
]
RIO = [(345, 905), (420, 925), (520, 915), (620, 930), (720, 915), (830, 925)]
MONTANHA = [(815, 1055), (850, 960), (900, 930), (960, 905), (1030, 915), (1090, 895), (1150, 920), (1226, 905), (1226, 1055)]

FONTE_T = "Rubik, 'Arial Black', system-ui, sans-serif"
FONTE = "Rubik, 'Arial Black', system-ui, sans-serif"

def ret(x, y, w, h, fill, rx=0, extra=''):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" {extra}/>')

def txt(x, y, s, tam=12, cor='#1d2330', fonte=FONTE, peso=700, anc='middle', extra=''):
    add(f'<text x="{x}" y="{y}" font-family="{fonte}" font-size="{tam}" font-weight="{peso}" fill="{cor}" text-anchor="{anc}" {extra}>{s}</text>')

def dentro(px, py, r, folga=0):
    x, y, w, h = r
    return x - folga <= px <= x + w + folga and y - folga <= py <= y + h + folga

# ---------------------------------------------------------------- símbolos
add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Tabuleiro da Área">')
add('''<defs>
<pattern id="grama" width="28" height="28" patternUnits="userSpaceOnUse">
  <rect width="28" height="28" fill="#79c15b"/>
  <path d="M5 9l2-5 2 5M18 22l2-5 2 5" stroke="#62ad47" stroke-width="2" fill="none" stroke-linecap="round"/>
</pattern>
<pattern id="gramaClara" width="24" height="24" patternUnits="userSpaceOnUse">
  <rect width="24" height="24" fill="#a3d886"/>
  <path d="M4 8l1.5-4 1.5 4M15 19l1.5-4 1.5 4" stroke="#8cc96d" stroke-width="1.6" fill="none" stroke-linecap="round"/>
</pattern>
<pattern id="pedra" width="22" height="22" patternUnits="userSpaceOnUse">
  <rect width="22" height="22" fill="#d9d4c2"/>
  <rect x="1" y="1" width="9" height="9" rx="2" fill="#e5e0cf"/><rect x="12" y="12" width="9" height="9" rx="2" fill="#e5e0cf"/>
</pattern>
<pattern id="mato" width="16" height="16" patternUnits="userSpaceOnUse">
  <rect width="16" height="16" fill="#3f9a3a"/>
  <path d="M2 14l3-10 3 10M9 14l3-11 3 11" fill="#2f7d2c"/>
</pattern>
<linearGradient id="agua" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5fb4f0"/><stop offset="1" stop-color="#2f7fd0"/></linearGradient>
<linearGradient id="rocha" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8896a"/><stop offset="1" stop-color="#6d5340"/></linearGradient>
<symbol id="arvore" viewBox="-20 -34 40 44" overflow="visible">
  <ellipse cx="2" cy="8" rx="15" ry="4" fill="#2e6d27" opacity=".45"/>
  <rect x="-3" y="-2" width="6" height="10" rx="2" fill="#7a4d2b"/>
  <circle cx="0" cy="-14" r="15" fill="#2f8a3a"/>
  <circle cx="-6" cy="-19" r="9" fill="#3fa549"/>
  <circle cx="5" cy="-22" r="7" fill="#57bd5c"/>
  <circle cx="-7" cy="-21" r="3" fill="#7fd67c"/>
</symbol>
<symbol id="flor" viewBox="-6 -6 12 12" overflow="visible">
  <circle r="2.4" cx="-2.5" fill="#ff8fb1"/><circle r="2.4" cx="2.5" fill="#ff8fb1"/><circle r="2.4" cy="-2.5" fill="#ff8fb1"/><circle r="2.4" cy="2.5" fill="#ff8fb1"/><circle r="1.8" fill="#ffd34d"/>
</symbol>
<symbol id="ball" viewBox="-10 -10 20 20" overflow="visible">
  <circle r="9" fill="#fff" stroke="#1d2330" stroke-width="2"/>
  <path d="M-9 0a9 9 0 0 1 18 0z" fill="#e3350d" stroke="#1d2330" stroke-width="2"/>
  <path d="M-9 0h18" stroke="#1d2330" stroke-width="2"/>
  <circle r="3.2" fill="#fff" stroke="#1d2330" stroke-width="2"/>
</symbol>
<filter id="sombra" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="0" flood-color="#2c5e22" flood-opacity=".55"/></filter>
</defs>''')

# ---------------------------------------------------------------- chão, ruas, rio, montanha
ret(0, 0, W, H, 'url(#grama)')
for r in RUAS:
    ret(*r, 'url(#pedra)', rx=6, extra='stroke="#bdb6a0" stroke-width="2"')
# praça de Pallet
x, y, w, h = PRACA
ret(x, y, w, h, 'url(#gramaClara)', rx=22, extra='stroke="#fff" stroke-width="5"')
add(f'<path d="M{x+60} {y+70} L{x+w-60} {y+70} L{x+w-25} {y+140} L{x+w-60} {y+220} L{x+60} {y+220} L{x+25} {y+140} Z" fill="url(#pedra)" stroke="#bdb6a0" stroke-width="3"/>')
ret(x + w / 2 - 18, y + 220, 36, 78, 'url(#pedra)')
cx, cy = 599, 487
add(f'<circle cx="{cx}" cy="{cy}" r="62" fill="#c9c2ad"/><circle cx="{cx}" cy="{cy}" r="54" fill="url(#agua)"/>')
add(f'<circle cx="{cx}" cy="{cy}" r="54" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="10 14"/>')
add(f'<rect x="{cx-14}" y="{cy-24}" width="28" height="34" rx="6" fill="#b8b2a0" stroke="#8d8673" stroke-width="2"/><circle cx="{cx}" cy="{cy-30}" r="11" fill="#d8d2bf" stroke="#8d8673" stroke-width="2"/>')
add(f'<path d="M{cx-8} {cy-40}q8-14 16 0" stroke="#9fdcff" stroke-width="3" fill="none"/>')
for bx in (x + 110, x + 210):
    ret(bx, y + 240, 34, 9, '#8a5a35', rx=2); ret(bx + 3, y + 249, 4, 7, '#5d3b22'); ret(bx + 27, y + 249, 4, 7, '#5d3b22')
for lx in (x + 50, x + w - 50):
    ret(lx - 2, y + 110, 4, 40, '#55606d'); add(f'<circle cx="{lx}" cy="{y+106}" r="7" fill="#fff6c4" stroke="#55606d" stroke-width="2"/>')
# placa de Pallet
ret(520, 612, 158, 36, '#fbf6e3', rx=6, extra='stroke="#1d2330" stroke-width="3"')
txt(599, 629, 'CIDADE DE PALLET', 12, fonte=FONTE_T, peso=900)
txt(599, 642, 'ponto de partida', 10, cor='#55606d', peso=600)
# rio e ponte
pts = ' '.join(f'{px},{py}' for px, py in RIO)
add(f'<polyline points="{pts}" fill="none" stroke="url(#agua)" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>')
add(f'<polyline points="{pts}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-dasharray="14 22" stroke-linecap="round"/>')
add('<path d="M1185 340 Q1205 470 1188 620 Q1175 760 1200 905" fill="none" stroke="url(#agua)" stroke-width="30" stroke-linecap="round"/>')
ret(565, 885, 56, 70, '#b07a46', rx=4, extra='stroke="#7a4d2b" stroke-width="3"')
for k in range(7):
    add(f'<line x1="565" y1="{893+k*9}" x2="621" y2="{893+k*9}" stroke="#7a4d2b" stroke-width="2"/>')
# montanha com caverna (Liga)
mp = ' '.join(f'{px},{py}' for px, py in MONTANHA)
add(f'<polygon points="{mp}" fill="url(#rocha)" stroke="#5a4433" stroke-width="3"/>')
for px, py in [(900, 950), (980, 935), (1060, 940), (1140, 950), (940, 1000), (1100, 1000), (1190, 990)]:
    add(f'<path d="M{px-26} {py+30} L{px} {py-6} L{px+26} {py+30} Z" fill="#8c6c51" opacity=".55"/>')
add('<path d="M985 1055 v-48 a26 26 0 0 1 52 0 v48 z" fill="#1d1712"/>')
ret(1052, 952, 150, 40, '#c9945e', rx=6, extra='stroke="#6d4a2a" stroke-width="3"')
txt(1127, 969, 'LIGA POKÉMON', 12, fonte=FONTE_T, peso=900, cor='#2b1a0b')
txt(1127, 984, 'objetivo final', 10, cor='#4a2f16', peso=600)
# início
ret(48, 962, 104, 42, '#c9945e', rx=6, extra='stroke="#6d4a2a" stroke-width="3"')
ret(96, 1004, 8, 26, '#6d4a2a')
txt(100, 981, 'INÍCIO', 13, fonte=FONTE_T, peso=900, cor='#2b1a0b')
txt(100, 996, 'aqui', 10, cor='#4a2f16', peso=600)
for k in range(8):
    add(f'<circle cx="{185+k*32}" cy="1000" r="6" fill="#d9d4c2" stroke="#8d8673" stroke-width="2"/>')

# ---------------------------------------------------------------- árvores e flores (fora das áreas)
bloqueios = list(ZONAS.values()) + [PRACA] + RUAS + [(330, 880, 520, 80), (800, 890, 430, 170), (40, 950, 120, 90), (510, 600, 180, 60), (1040, 945, 170, 55), (1160, 330, 60, 590)]
arvores = []
for gy in range(30, H, 34):
    for gx in range(14, W, 34):
        px, py = gx + rnd.randint(-8, 8), gy + rnd.randint(-6, 6)
        if any(dentro(px, py, b, 14) for b in bloqueios):
            continue
        if rnd.random() < 0.82:
            arvores.append((px, py))
for px, py in sorted(arvores, key=lambda p: p[1]):
    s = rnd.uniform(0.9, 1.15)
    add(f'<use href="#arvore" x="{px-20*s}" y="{py-34*s}" width="{40*s}" height="{44*s}"/>')
for _ in range(60):
    px, py = rnd.randint(10, W - 10), rnd.randint(10, H - 10)
    if not any(dentro(px, py, b, 4) for b in bloqueios):
        add(f'<use href="#flor" x="{px-6}" y="{py-6}" width="12" height="12"/>')

# ---------------------------------------------------------------- áreas do tabuleiro
def painel(r, titulo, sub=None, fundo='url(#gramaClara)'):
    x, y, w, h = r
    ret(x, y, w, h, fundo, rx=18, extra='stroke="#fff" stroke-width="6" filter="url(#sombra)"')
    ret(x + 6, y + 6, w - 12, h - 12, 'none', rx=14, extra='stroke="#5ea845" stroke-width="2" stroke-dasharray="2 6"')
    tw = max(150, len(titulo) * 14 + 56)
    ret(x + w / 2 - tw / 2, y - 12, tw, 34, '#fbf6e3', rx=9, extra='stroke="#1d2330" stroke-width="3"')
    add(f'<use href="#ball" x="{x + w/2 - tw/2 + 8}" y="{y - 5}" width="20" height="20"/>')
    txt(x + w / 2 + 12, y + 12, titulo, 16, fonte=FONTE_T, peso=900, extra='letter-spacing="1.5"')
    if sub:
        txt(x + w / 2, y + 38, sub, 11, cor='#2f5a24', peso=800, extra='letter-spacing="1"')

def vaga(r, rotulo, ball=False, cor='#fbf6e3'):
    x, y, w, h = r
    ret(x, y, w, h, cor, rx=8, extra='stroke="#6b7a63" stroke-width="2.5"')
    linhas = rotulo.split('|')
    base = y + h / 2 - (len(linhas) - 1) * 6 - (8 if ball else 0)
    for i, l in enumerate(linhas):
        txt(x + w / 2, base + i * 12 + 4, l, 9, cor='#4b5546', peso=800)
    if ball:
        add(f'<use href="#ball" x="{x + w/2 - 9}" y="{y + h - 26}" width="18" height="18"/>')

def predio(x, y, w, h, telhado, parede='#f6f2e8', placa=None, cor_placa='#fff'):
    add(f'<ellipse cx="{x + w/2}" cy="{y + h + 4}" rx="{w/2 + 8}" ry="8" fill="#2e6d27" opacity=".35"/>')
    ret(x + 6, y + h * 0.42, w - 12, h * 0.58, parede, rx=4, extra='stroke="#1d2330" stroke-width="3"')
    add(f'<path d="M{x} {y + h*0.46} L{x + 14} {y} L{x + w - 14} {y} L{x + w} {y + h*0.46} Z" fill="{telhado}" stroke="#1d2330" stroke-width="3" stroke-linejoin="round"/>')
    add(f'<path d="M{x + 18} {y + 8} L{x + w - 18} {y + 8}" stroke="#fff" stroke-opacity=".35" stroke-width="4"/>')
    ret(x + w / 2 - 14, y + h - 26, 28, 26, '#7fc6e8', rx=3, extra='stroke="#1d2330" stroke-width="2.5"')
    add(f'<line x1="{x + w/2}" y1="{y + h - 26}" x2="{x + w/2}" y2="{y + h}" stroke="#1d2330" stroke-width="2"/>')
    for wx in (x + 18, x + w - 40):
        ret(wx, y + h * 0.55, 22, 16, '#bfe6f7', rx=2, extra='stroke="#1d2330" stroke-width="2"')
    if placa:
        ret(x + w / 2 - 30, y + h * 0.40, 60, 16, cor_placa, rx=3, extra='stroke="#1d2330" stroke-width="2"')
        txt(x + w / 2, y + h * 0.40 + 12, placa, 10, cor='#1d2330', peso=900)

def tabela(x, y, w, cab, linhas, tam=10):
    ret(x, y, w, 20 + 18 * len(linhas), '#fbf6e3', rx=8, extra='stroke="#6b7a63" stroke-width="2"')
    cols = len(cab)
    for i, c in enumerate(cab):
        txt(x + w * (i + 0.5) / cols, y + 14, c, tam - 1, cor='#4b5546', peso=800)
    for j, l in enumerate(linhas):
        add(f'<line x1="{x+6}" y1="{y + 20 + 18*j}" x2="{x + w - 6}" y2="{y + 20 + 18*j}" stroke="#d8d2bf"/>')
        for i, c in enumerate(l):
            txt(x + w * (i + 0.5) / cols, y + 33 + 18 * j, c, tam, cor='#1d2330', peso=700)

def capim(x, y, w, h):
    ret(x, y, w, h, 'url(#mato)', rx=10)

# Rota 1
painel(ZONAS['rota1'], 'ROTA 1', 'TRÊS TREINADORES')
vaga((32, 168, 73, 107), 'BARALHO|DE|TREINADORES', True, '#e9e3cf')
for i, r in enumerate([(115, 170, 70, 102), (197, 170, 71, 102), (280, 170, 72, 102)]):
    vaga(r, f'TREINADOR|{i+1}')
txt(202, 292, 'Revele 3 cartas e derrote todos para seguir', 10, cor='#2f5a24', peso=700)
# Área de captura 1
painel(ZONAS['cap1'], 'CAPTURA 1', 'ENCONTRO SELVAGEM')
capim(438, 118, 190, 172)
for i, r in enumerate([(455, 137, 72, 65), (541, 137, 72, 65), (455, 213, 72, 65), (541, 213, 72, 65)]):
    vaga(r, str(i + 1))
ret(636, 118, 118, 100, '#fbf6e3', rx=8, extra='stroke="#6b7a63" stroke-width="2"')
txt(695, 136, 'ORDEM DA FILA', 9, cor='#4b5546', peso=900)
txt(695, 156, '1 → 2 → 3 → 4', 12, peso=900)
for k, l in enumerate(['No 5º selvagem,', 'o mais antigo', 'foge.']):
    txt(695, 176 + k * 13, l, 9.5, cor='#55606d', peso=600)
vaga((638, 225, 114, 62), 'BARALHO DE|ENCONTROS', False, '#e9e3cf')
# Ginásio
painel(ZONAS['gin'], 'GINÁSIO')
predio(890, 100, 120, 96, '#c9473b', placa='GYM', cor_placa='#ffe39a')
ret(980, 190, 214, 14, '#fbf6e3', rx=4)
txt(1087, 201, 'ORDEM DE COMBATE', 9, cor='#4b5546', peso=900)
vaga((843, 205, 87, 95), 'LÍDER|DO GINÁSIO')
for i, r in enumerate([(986, 208, 62, 79), (1056, 208, 63, 79), (1126, 208, 62, 79)]):
    vaga(r, f'POKÉMON|#{i+1}')
txt(1087, 303, 'Use só os disponíveis nesta Área', 9.5, cor='#2f5a24', peso=700)
# Poké Center
painel(ZONAS['centro'], 'POKÉ CENTER')
predio(150, 393, 140, 96, '#e3350d', placa='POKÉ', cor_placa='#fff')
add('<use href="#ball" x="207" y="398" width="26" height="26"/>')
txt(219, 512, 'PREÇOS DE CURA', 10, cor='#2f5a24', peso=900)
tabela(70, 518, 298, ['ÁREA', '1 POKÉMON', 'EQUIPE'], [['I', '₽100', '₽300'], ['II', '₽150', '₽450'], ['III', '₽200', '₽600']])
# Poké Mart
painel(ZONAS['mart'], 'POKÉ MART')
predio(925, 392, 150, 100, '#2f6fd8', placa='MART', cor_placa='#fff')
vaga((825, 505, 77, 100), 'BARALHO|DE|ITENS', True, '#e9e3cf')
for i, r in enumerate([(913, 510, 74, 90), (999, 510, 73, 90), (1084, 510, 73, 90)]):
    vaga(r, f'ITEM|{i+1}')
txt(999, 620, 'Revele 3 itens à venda', 10, cor='#2f5a24', peso=700)
# Arena
painel(ZONAS['arena'], 'ARENA')
predio(130, 688, 120, 76, '#6f7f95', placa='ARENA', cor_placa='#fff')
vaga((43, 740, 77, 82), 'TREINADORES|DA ARENA', True, '#e9e3cf')
vaga((258, 740, 80, 82), 'RECOMPENSAS', True, '#e9e3cf')
tabela(45, 830, 290, ['ETAPA', '★ MÍN.', 'ENTRADA', 'PRÊMIO'], [['I', '2', '₽200', '₽300+ e carta'], ['II', '5', '₽300', '₽500+ e carta'], ['III', '8', '₽400', '₽750+ e carta']], 9.5)
# Rota 2
painel(ZONAS['rota2'], 'ROTA 2', 'TRÊS TREINADORES')
vaga((425, 748, 77, 107), 'BARALHO|DE|TREINADORES', True, '#e9e3cf')
for i, r in enumerate([(510, 755, 70, 100), (590, 755, 70, 100), (668, 755, 72, 100)]):
    vaga(r, f'TREINADOR|{i+1}')
txt(598, 874, 'Revele 3 cartas e derrote todos para seguir', 10, cor='#2f5a24', peso=700)
# Área de captura 2
painel(ZONAS['cap2'], 'CAPTURA 2', 'ENCONTRO SELVAGEM')
capim(856, 742, 200, 150)
for i, r in enumerate([(870, 757, 78, 55), (962, 757, 78, 55), (870, 822, 78, 58), (962, 822, 78, 58)]):
    vaga(r, str(i + 1))
ret(1068, 738, 120, 94, '#fbf6e3', rx=8, extra='stroke="#6b7a63" stroke-width="2"')
txt(1128, 756, 'ORDEM DA FILA', 9, cor='#4b5546', peso=900)
txt(1128, 776, '1 → 2 → 3 → 4', 12, peso=900)
for k, l in enumerate(['No 5º selvagem,', 'o mais antigo foge.']):
    txt(1128, 796 + k * 13, l, 9.5, cor='#55606d', peso=600)
vaga((1072, 840, 114, 56), 'BARALHO DE|ENCONTROS', False, '#e9e3cf')

add('</svg>')
open(sys.argv[1], 'w', encoding='utf-8').write('\n'.join(out))
if len(sys.argv) > 2:
    corpo = '\n'.join(out[1:-1])
    defs_fim = corpo.index('</defs>')
    simbolo = (f'<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0" aria-hidden="true">'
               f'{corpo[:defs_fim]}<symbol id="tabuleiro" viewBox="0 0 {W} {H}">{corpo[defs_fim + 7:]}</symbol></defs></svg>')
    open(sys.argv[2], 'w', encoding='utf-8').write(simbolo)
print('ok', sys.argv[1], sum(len(s) for s in out), 'bytes')
