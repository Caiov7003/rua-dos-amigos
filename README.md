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

`assets/fighters/amigo_1.png` (Dilúvio) e `assets/fighters/amigo_2.png` (Cight), com fundo transparente.
Se um arquivo não carregar, o jogo desenha um boneco por código.

Ao trocar uma imagem, ajuste o campo `art` do lutador em `src/fighters.js`: recorte útil, posição dos
pés e direção para onde a foto olha.
