// Fichas dos lutadores, carregamento dos PNGs e desenho dos personagens.
(function () {
  const RDA = (window.RDA = window.RDA || {});

  // Tempos em segundos, distâncias em pixels do canvas.
  RDA.FIGHTERS = [
    {
      id: 'diluvio', name: 'Dilúvio',
      color: '#2f7fd1', dark: '#0d1b2e', glow: '#7cc6ff',
      taunt: 'tlgd, boy, tu é doido',
      maxHp: 120, speed: 230,
      defense: 'guard', // guarda de boxe: segurar reduz muito o dano
      attacks: {
        light: { dmg: 8, startup: 0.07, active: 0.08, recover: 0.12, reach: 58, knock: 140, stun: 0.22 },
        heavy: { dmg: 20, startup: 0.20, active: 0.10, recover: 0.28, reach: 76, knock: 380, stun: 0.45 }
      },
      special: { name: 'Enxurrada', cost: 50, dmg: 28, speed: 520, range: 620, w: 70, h: 90, knock: 420, stun: 0.5 }
    },
    {
      id: 'cight', name: 'Cight',
      color: '#35c95a', dark: '#0d2415', glow: '#b6ff6a',
      taunt: 'Ae dento',
      maxHp: 100, speed: 265,
      defense: 'parry', // aparar no tempo certo devolve o golpe
      attacks: {
        light: { dmg: 7, startup: 0.05, active: 0.07, recover: 0.10, reach: 54, knock: 110, stun: 0.20 },
        heavy: { dmg: 17, startup: 0.16, active: 0.10, recover: 0.24, reach: 72, knock: 320, stun: 0.40 }
      },
      special: { name: 'Trovoada', cost: 50, dmg: 22, speed: 900, range: 700, w: 90, h: 40, knock: 200, stun: 1.0 }
    }
  ];

  // O jogo não espera o carregamento. O boneco de reserva só entra se algo falhar.
  const SHEET_URL = './assets/fighters/movimentos.png?v=8';
  RDA.sheet = null;
  RDA.sheetFailed = false;

  function fail(reason) {
    RDA.sheetFailed = true;
    console.warn('[sprites] ' + reason + '. Usando o desenho geométrico de reserva.');
  }

  // Recusa a sheet crua (fundo branco, JPEG renomeado), que seria desenhada como blocos.
  // Em file:// o navegador não deixa ler os pixels; nesse caso a imagem é aceita.
  function isProcessed(img) {
    try {
      const g = document.createElement('canvas').getContext('2d');
      g.drawImage(img, 0, 0, 1, 1, 0, 0, 1, 1); // o canto tem de ser transparente
      return g.getImageData(0, 0, 1, 1).data[3] === 0;
    } catch (e) {
      return true;
    }
  }

  RDA.loadSprites = function () {
    if (!RDA.FRAMES) return fail('src/frames.js não carregou');
    const img = new Image();
    img.onload = () => {
      if (isProcessed(img)) RDA.sheet = img;
      else fail(img.src + ' não tem fundo transparente; rode tools/recortar_sprites.py');
    };
    img.onerror = () => fail('Não foi possível carregar ' + img.src);
    img.src = SHEET_URL;
  };

  function limb(g, x1, y1, x2, y2, width, color) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  }

  function circle(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // Desenha com os pés em (0, 0), virado para a direita.
  // pose: idle | walk | light | heavy | guard | hurt | special | taunt
  function drawPuppet(g, look, pose, t) {
    const step = pose === 'walk' ? Math.sin(t * 12) * 14 : 0;
    const lean = pose === 'hurt' ? -12 : pose === 'heavy' ? 10 : 0;

    limb(g, -6, -50, -16 - step, -4, 14, look.dark);
    limb(g, 6, -50, 16 + step, -4, 14, look.dark);
    limb(g, 0, -52, lean, -94, 34, look.color);
    circle(g, lean * 1.4, -122, 19, look.skin);
    g.fillStyle = look.dark; // cabelo
    g.beginPath();
    g.arc(lean * 1.4, -126, 20, Math.PI, Math.PI * 2);
    g.fill();
    g.fillRect(lean * 1.4 + 6, -124, 5, 5); // olho

    let front = [24, -82], back = [14, -76];
    if (pose === 'light') front = [56, -94];
    if (pose === 'heavy') front = [72, -88];
    if (pose === 'guard') { front = [24, -112]; back = [18, -102]; }
    if (pose === 'special') { front = [56, -86]; back = [50, -74]; }
    if (pose === 'taunt') { front = [30, -140]; back = [-18, -66]; }
    if (pose === 'hurt') { front = [-22, -108]; back = [-30, -82]; }

    limb(g, lean - 6, -90, back[0], back[1], 11, look.dark);
    circle(g, back[0], back[1], 9, look.glove);
    limb(g, lean + 6, -90, front[0], front[1], 11, look.color);
    circle(g, front[0], front[1], 11, look.glove);
  }

  const SPRITE_SCALE = 1.25; // os desenhos têm ~118 px de altura

  // Escolhe o quadro a partir do estado real do ator.
  function frameName(id, actor, pose, t) {
    const a = actor.attack;
    const phase = a && (a.t < a.data.startup ? 0 : a.t < a.data.startup + a.data.active ? 1 : 2);
    const diluvio = id === 'diluvio';
    switch (pose) {
      case 'walk': return ['walk1', 'walk2', 'walk1', 'idle'][Math.floor(t * 8) % 4];
      case 'light': return ['idle', 'light1', diluvio ? 'light2' : 'idle'][phase];
      case 'heavy': return (diluvio ? ['guard1', 'heavy2', 'heavy1'] : ['heavy1', 'heavy2', 'heavy1'])[phase];
      case 'guard':
        if (diluvio) return Math.floor(t * 4) % 2 ? 'guard2' : 'guard1';
        return actor.parry > 0 ? 'guard2' : 'guard1';
      // specialTime vai de 0.35 a 0
      case 'special': return actor.specialTime > 0.23 ? 'special1' : actor.specialTime > 0.11 ? 'special2' : 'special3';
      case 'hurt': return Math.abs(actor.vx) > 80 ? 'hurt2' : 'hurt1'; // hurt2 = arremessado
      default: return 'idle';
    }
  }

  // Desenha o quadro com os pés em (0, 0), já no sistema virado para a direita.
  function drawSprite(g, def, pose, t, actor) {
    const [x, y, w, h, anchor] = RDA.FRAMES[def.id][frameName(def.id, actor, pose, t)];
    const k = SPRITE_SCALE;
    g.imageSmoothingEnabled = false;
    g.drawImage(RDA.sheet, x, y, w, h, Math.round(-anchor * k), Math.round(-h * k),
      Math.round(w * k), Math.round(h * k));
  }

  // Sprite da sheet, se houver; senão, o boneco desenhado por código.
  RDA.drawBody = function (g, actor, x, y, t) {
    const def = actor.def;
    const pose = actor.pose();
    g.save();
    g.translate(x, y);
    g.scale(actor.facing, 1);
    // inimigos não têm quadros na sheet: são sempre desenhados por código
    const isFighter = RDA.FIGHTERS.includes(def);
    if (isFighter && RDA.sheet) {
      drawSprite(g, def, pose, t, actor);
    } else if (!isFighter || RDA.sheetFailed) {
      drawPuppet(g, {
        color: def.color, dark: def.dark,
        skin: def.skin || '#b98260', glove: def.glow || '#d9d9d9'
      }, pose, t);
    } // ainda carregando: não desenha, para o boneco não piscar na tela
    g.restore();
  };
})();
