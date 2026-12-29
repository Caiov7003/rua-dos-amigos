# rua-dos-amigos

Beat 'em up em linha reta, em HTML5 Canvas, sem dependências nem build.

## Como abrir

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

Coloque `amigo_1.png` (Dilúvio) e `amigo_2.png` (Cight) em `assets/fighters/` (ou na raiz).
Use PNG com fundo transparente, corpo inteiro, olhando para a direita.

Sem o arquivo, o jogo desenha um boneco por código. Com servidor local, uma imagem com os quatro
cantos opacos (com fundo) também é trocada pelo boneco. Abrindo direto pelo arquivo, o navegador
não deixa verificar o fundo, e a imagem é usada como está.
