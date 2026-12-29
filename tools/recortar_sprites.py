#!/usr/bin/env python3
"""Gera assets/fighters/movimentos.png (transparente) e src/frames.js a partir de movimentos.jpg.

Uso (na raiz do projeto): python3 tools/recortar_sprites.py
Requer numpy e opencv-python. Só precisa rodar de novo se a sheet mudar.
"""
import json
import numpy as np
import cv2

SHEET = 'assets/fighters/movimentos.jpg'
# Linhas usadas: a 2ª (Dilúvio) e a 4ª (Cight).
ROWS = {'diluvio': (212, 352), 'cight': (592, 726)}
X0, X1 = 0, 1344
# Nomes dos desenhos, da esquerda para a direita. None = não usar.
NAMES = {
    'diluvio': ['idle', 'walk1', 'walk2', 'light1', 'light2', 'heavy1', 'heavy2',
                'guard1', 'guard2', 'special1', 'special2', 'special3', 'hurt1', 'hurt2'],
    'cight': ['idle', 'walk1', 'walk2', 'light1', 'heavy1', 'heavy2', None,
              'guard1', 'guard2', 'special1', 'special2', 'special3', 'hurt1', 'hurt2'],
}
# Os dois chutes giratórios se cruzam: linha de corte (x, y na sheet) entre eles.
CUT = {'cight': [(563, 592), (563, 627), (585, 634), (611, 664), (611, 726)]}
# Ajuste do ponto de apoio (px da sheet) quando só um pé está no chão.
ANCHOR_SHIFT = {('cight', 'heavy1'): 14, ('cight', 'heavy2'): 16}


def cut_out(r):
    """Remove o fundo branco. Devolve (BGRA, máscara)."""
    low = r.min(axis=2)
    white = (low > 232).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(white, connectivity=4)
    border = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    bg = np.isin(lab, [i for i in range(1, n) if i in border or st[i, cv2.CC_STAT_AREA] > 12])
    # brilhos coloridos (aura, água) esmaecem para o branco: viram semitransparentes
    soft = (low > 120) & (r.max(axis=2) - low > 25)
    n, lab = cv2.connectedComponents((bg | soft).astype(np.uint8), connectivity=4)
    glow = soft & np.isin(lab, np.unique(lab[bg]))
    # franja clara do JPEG em volta do contorno
    near = cv2.dilate(bg.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    alpha = np.where(bg | (near & (low > 185) & ~glow), 0.0, 1.0)
    alpha[glow] = np.clip((255 - low[glow]) / 135.0, 0, 1)
    color = r.copy()
    a = np.maximum(alpha[glow], 0.05)[:, None]
    color[glow] = np.clip((r[glow] - 255 * (1 - a)) / a, 0, 255)  # tira o branco misturado
    return np.dstack([color, alpha * 255]).astype(np.uint8), (alpha > 0.15).astype(np.uint8)


def main():
    sheet = cv2.imread(SHEET)
    frames, crops = {}, []
    for who, (y0, y1) in ROWS.items():
        r = sheet[y0:y1, X0:X1]
        bgra, mask = cut_out(r.astype(float))
        if who in CUT:
            cv2.polylines(mask, [np.array(CUT[who]) - [X0, y0]], False, 0, 2)
        n, lab, st, cen = cv2.connectedComponentsWithStats(mask, connectivity=8)
        main_ids = sorted((i for i in range(1, n) if st[i, 4] > 2000), key=lambda i: st[i, 0])
        assert len(main_ids) == len(NAMES[who]), (who, len(main_ids))
        owner = {i: i for i in main_ids}
        for i in range(1, n):  # gotas, faíscas etc. vão para o desenho mais próximo
            if i not in owner and st[i, 4] > 3:
                owner[i] = min(main_ids, key=lambda m: abs(cen[m][0] - cen[i][0]))
        frames[who] = {}
        for m, name in zip(main_ids, NAMES[who]):
            if name is None:
                continue
            sel = np.isin(lab, [i for i, o in owner.items() if o == m])
            ys, xs = np.nonzero(sel)
            left, top, right, bottom = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
            by, bx = np.nonzero(lab[top:bottom, left:right] == m)
            feet = bx[by >= by.max() - 12]
            anchor = int((feet.min() + feet.max()) / 2) + ANCHOR_SHIFT.get((who, name), 0)
            rgba = bgra[top:bottom, left:right].copy()
            rgba[:, :, 3] *= sel[top:bottom, left:right]
            crops.append((who, name, rgba, anchor))

    width = 1024
    x = y = row_h = 0
    places = []
    for who, name, img, anchor in crops:
        h, w = img.shape[:2]
        if x + w > width:
            x, y, row_h = 0, y + row_h + 2, 0
        places.append((x, y))
        x, row_h = x + w + 2, max(row_h, h)
    atlas = np.zeros((y + row_h, width, 4), np.uint8)
    for (who, name, img, anchor), (x, y) in zip(crops, places):
        h, w = img.shape[:2]
        atlas[y:y + h, x:x + w] = img
        frames[who][name] = [x, y, w, h, anchor]
    cv2.imwrite('assets/fighters/movimentos.png', atlas)
    with open('src/frames.js', 'w') as f:
        f.write('// Gerado por tools/recortar_sprites.py. Cada quadro: [x, y, largura, altura, x dos pés].\n')
        f.write('(window.RDA = window.RDA || {}).FRAMES = ' + json.dumps(frames, default=int) + ';\n')


main()
