#!/usr/bin/env python3
"""Gera assets/fighters/sprites.png e src/frames.js a partir de movimentos.jpg.

Uso (na raiz do projeto): python3 tools/recortar_sprites.py
Requer numpy e opencv-python. Só precisa rodar de novo se a sheet mudar.
"""
import json
import numpy as np
import cv2

SHEET = 'assets/fighters/movimentos.jpg'
# Faixas usadas (só os desenhos, sem títulos nem rótulos).
ROWS = {'diluvio': (207, 343), 'cight': (585, 718)}
X0, X1 = 26, 1318
# Nomes dos desenhos, da esquerda para a direita. None = não usar.
NAMES = {
    'diluvio': ['idle', 'walk1', 'walk2', 'light1', 'light2', 'heavy1', 'heavy2',
                'guard1', 'guard2', 'special1', 'special2', 'special3', 'hurt1', 'hurt2'],
    'cight': ['idle', 'walk1', 'walk2', 'light1', 'heavy1', 'heavy2', None,
              'guard1', 'guard2', 'special1', 'special2', 'special3', 'hurt1', 'hurt2'],
}
CUT = {'cight': [580]}  # os dois chutes giratórios se encostam na sheet
# Ajuste do ponto de apoio (px da sheet) quando só um pé está no chão.
ANCHOR_SHIFT = {('cight', 'heavy1'): 14, ('cight', 'heavy2'): 16}


def foreground(r):
    """Máscara dos personagens: remove o fundo azul e a grade."""
    cols = np.median(r[:14], axis=0)          # faixa vazia: linhas verticais da grade
    rows = np.percentile(r, 40, axis=1)       # linhas horizontais da grade
    bg = np.maximum(cols[None, :, :], rows[:, None, :])
    like = (np.abs(r - bg).max(axis=2) < 13).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(like, connectivity=4)
    border = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
    drop = [i for i in range(1, n) if i in border or st[i, cv2.CC_STAT_AREA] > 150]
    mask = (~np.isin(lab, drop)).astype(np.uint8)
    return cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))


def main():
    sheet = cv2.imread(SHEET)
    frames, crops = {}, []
    for who, (y0, y1) in ROWS.items():
        r = sheet[y0:y1, X0:X1]
        mask = foreground(r.astype(float))
        for x in CUT.get(who, []):
            mask[:, x - X0 - 1:x - X0 + 1] = 0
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
            rgba = np.dstack([r[top:bottom, left:right], sel[top:bottom, left:right] * 255])
            crops.append((who, name, rgba.astype(np.uint8), anchor))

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
    cv2.imwrite('assets/fighters/sprites.png', atlas)
    with open('src/frames.js', 'w') as f:
        f.write('// Gerado por tools/recortar_sprites.py. Cada quadro: [x, y, largura, altura, x dos pés].\n')
        f.write('(window.RDA = window.RDA || {}).FRAMES = ' + json.dumps(frames, default=int) + ';\n')


main()
