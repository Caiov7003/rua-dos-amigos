#!/usr/bin/env python3
"""Deixa assets/fighters/movimentos.png transparente e gera src/frames.js.

Uso (na raiz do projeto): python3 tools/recortar_sprites.py [imagem_de_entrada]
Sem argumento, lê o próprio movimentos.png (pode rodar de novo sem problema).
A entrada é a sheet de 1344x756 com 4 linhas (Dilúvio nas 2 primeiras, Cight nas
2 últimas), com fundo branco ou transparente, sem grade nem rótulos.
Requer numpy e opencv-python. O jogo não precisa deste script para rodar.
"""
import json
import sys
import numpy as np
import cv2

SHEET = 'assets/fighters/movimentos.png'
# Linhas animadas: a 2ª (Dilúvio) e a 4ª (Cight). As outras ficam na imagem, sem uso.
ROWS = {'diluvio': (212, 352), 'cight': (592, 726)}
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


def clean_aura(f):
    """Troca os restos claros do fundo dentro da aura por verde translúcido."""
    rgb, a = f[:, :, :3].astype(int), f[:, :, 3]
    pale = (rgb.min(axis=2) > 165) & (a > 0)
    a[pale] = np.minimum(a[pale], np.clip((255 - rgb.min(axis=2)[pale]) * 2, 0, 200))
    f[:, :, :3][pale] = (110, 205, 120)


def load(path):
    """Lê a entrada como BGR sobre branco, com ou sem canal alfa."""
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    assert im is not None, 'não abriu ' + path
    assert im.shape[:2] == (756, 1344), 'esperado 1344x756; os recortes dependem desse layout'
    if im.shape[2] == 4:
        a = im[:, :, 3:].astype(float) / 255
        im = (im[:, :, :3] * a + 255 * (1 - a)).round().astype(np.uint8)
    return im.astype(float)


def main():
    bgra, mask_all = cut_out(load(sys.argv[1] if len(sys.argv) > 1 else SHEET))
    frames = {}
    for who, (y0, y1) in ROWS.items():
        mask = mask_all[y0:y1].copy()
        n, lab, st, cen = cv2.connectedComponentsWithStats(mask, connectivity=8)
        if who in CUT and st[1:, cv2.CC_STAT_WIDTH].max() > 150:  # chutes ainda grudados
            cv2.polylines(mask, [np.array(CUT[who]) - [0, y0]], False, 0, 2)
            n, lab, st, cen = cv2.connectedComponentsWithStats(mask, connectivity=8)
        ids = sorted((i for i in range(1, n) if st[i, 4] > 2000), key=lambda i: st[i, 0])
        names = NAMES[who]
        if len(ids) == len(names) - names.count(None):  # entrada já processada
            names = [x for x in names if x]
        assert len(ids) == len(names), (who, len(ids))
        owner = {i: i for i in ids}
        for i in range(1, n):  # gotas, faíscas etc. vão para o desenho mais próximo
            if i not in owner and st[i, 4] > 3:
                owner[i] = min(ids, key=lambda m: abs(cen[m][0] - cen[i][0]))
        frames[who] = {}
        band = bgra[y0:y1]
        crops = []
        for m, name in zip(ids, names):
            if name is None:  # 2º chute giratório: não é usado e sai da imagem
                continue
            sel = np.isin(lab, [i for i, o in owner.items() if o == m])
            ys, xs = np.nonzero(sel)
            left, top, right, bottom = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
            by, bx = np.nonzero(lab[top:bottom, left:right] == m)
            feet = bx[by >= by.max() - 12]
            anchor = int((feet.min() + feet.max()) / 2) + ANCHOR_SHIFT.get((who, name), 0)
            crop = band[top:bottom, left:right].copy()
            # só os pixels deste desenho (mais a borda suave), nada dos vizinhos
            crop[:, :, 3] *= cv2.dilate(sel.astype(np.uint8), np.ones((3, 3)))[top:bottom, left:right]
            if who == 'cight' and name.startswith('special'):
                clean_aura(crop)
            crops.append((name, int(top), crop, anchor))
        # reespaça a linha para os recortes nunca se sobreporem
        gap = (bgra.shape[1] - sum(c.shape[1] for _, _, c, _ in crops)) // (len(crops) + 1)
        assert gap >= 2, (who, 'desenhos não cabem na linha')
        band[:] = 0
        x = gap
        for name, top, crop, anchor in crops:
            h, w = crop.shape[:2]
            band[top:top + h, x:x + w] = crop
            frames[who][name] = [x, y0 + top, w, h, anchor]
            x += w + gap

    bgra[bgra[:, :, 3] == 0] = 0
    cv2.imwrite(SHEET, bgra, [cv2.IMWRITE_PNG_COMPRESSION, 9])
    with open('src/frames.js', 'w') as f:
        f.write('// Gerado por tools/recortar_sprites.py. Cada quadro: [x, y, largura, altura, x dos pés].\n')
        f.write('(window.RDA = window.RDA || {}).FRAMES = ' + json.dumps(frames, default=int) + ';\n')


main()
