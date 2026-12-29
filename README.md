# rua-dos-amigos

Beat 'em up em linha reta, em HTML5 Canvas, sem dependências nem build.

## Como abrir

**No navegador:** <https://caiov7003.github.io/rua-dos-amigos/> (depois de ativar o GitHub Pages em
Settings → Pages → Deploy from a branch → `main`, pasta `/ (root)`).

Para rodar na sua máquina:

- **Mais simples:** dê dois cliques em `index.html`.
- **Com servidor local** (recomendado): na pasta do projeto, rode `python3 -m http.server 8000` e abra <http://localhost:8000>.

## Controles

| Tecla | Ação |
| --- | --- |
| A / D ou ← / → | Andar |
| J | Ataque leve |
| K | Ataque pesado |
| L | Dilúvio: segurar a guarda. Cight: aparar no momento do golpe |
| I | Especial (custa metade da barra) |
| T | Provocar (enche um pouco o especial, mas deixa exposto) |
| Q ou Tab | Trocar de lutador |
| P | Pausar |
| Enter | Começar / reiniciar |

## Lutadores

| | Dilúvio | Cight |
| --- | --- | --- |
| Vida | 120 | 100 |
| Velocidade | 230 | 265 |
| Dano leve / pesado | 8 / 20 | 7 / 17 |
| Defesa | Guarda de boxe (bloqueia 85%) | Parry com contra-ataque (segurando, bloqueia 40%) |
| Especial | Enxurrada: onda com mais dano e empurrão | Trovoada: raio rápido que atordoa |
| Provocação | "tlgd, boy, tu é doido" | "Ae dento" |

Os números ficam em `src/fighters.js`.

## Imagens

`assets/fighters/movimentos.png` é a única imagem do jogo: um PNG transparente de 1344x756, com 4 linhas
(Dilúvio nas duas primeiras, Cight nas duas últimas). `src/frames.js` guarda a posição de cada quadro;
hoje são usadas a 2ª e a 4ª linha.

Ao substituir a imagem, mantenha o mesmo layout e rode `python3 tools/recortar_sprites.py` (requer numpy
e opencv-python): o script remove o fundo branco, salva o PNG por cima e atualiza `src/frames.js`.
Depois aumente o `?v=` em `index.html` e em `src/fighters.js`.

Se a imagem não carregar ou vier sem transparência, ou se o `frames.js` não carregar, o jogo desenha um boneco por código e avisa no console com `[sprites]`.
