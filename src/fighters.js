// Fichas dos lutadores, carregamento dos PNGs e desenho dos personagens.
(function () {
  const RDA = (window.RDA = window.RDA || {});

  // Tempos em segundos, distâncias em pixels do canvas.
  RDA.FIGHTERS = [
    {
      id: 'diluvio', name: 'Dilúvio', image: 'amigo_1.png',
      // área útil do PNG, x do meio dos pés (px da imagem) e para onde a foto olha
      art: { x: 201, y: 0, w: 647, h: 1430, anchorX: 524, facing: 1 },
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
      id: 'cight', name: 'Cight', image: 'amigo_2.png',
      art: { x: 153, y: 22, w: 802, h: 1408, anchorX: 554, facing: -1 },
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

  // O jogo não espera o carregamento; se falhar, fica o boneco desenhado por código.
  RDA.loadSprites = function () {
    for (const def of RDA.FIGHTERS) {
      def.sprite = null;
      const img = new Image();
      img.onload = () => { def.sprite = img; };
      img.onerror = () => console.warn('Não carregou: ' + img.src);
      img.src = 'assets/fighters/' + def.image;
    }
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

  const SPRITE_HEIGHT = 156;

  // Desenha a foto com os pés em (0, 0), já no sistema virado para a direita.
  function drawSprite(g, def, pose, t, actor) {
    const art = def.art;
    const k = SPRITE_HEIGHT / art.h;
    const push = pose === 'light' ? 14 : pose === 'heavy' ? 24 : pose === 'hurt' ? -12 : 0;
    const bob = pose === 'walk' ? Math.abs(Math.sin(t * 12)) * 5 : 0;

    g.save();
    g.translate(push, -bob);
    g.scale(art.facing, 1); // espelha fotos que olham para a esquerda
    g.imageSmoothingQuality = 'high';
    g.shadowColor = def.glow; // contorno para a roupa escura não sumir no cenário
    g.shadowBlur = 10;
    g.drawImage(def.sprite, art.x, art.y, art.w, art.h,
      (art.x - art.anchorX) * k, -SPRITE_HEIGHT, art.w * k, SPRITE_HEIGHT);
    g.restore();

    // a foto não muda de pose, então golpe e defesa ganham um efeito
    if (pose === 'light' || pose === 'heavy') circle(g, push + 48, -100, pose === 'heavy' ? 14 : 9, def.glow);
    if (pose === 'guard') {
      g.strokeStyle = actor.parry > 0 ? '#fff' : def.glow;
      g.lineWidth = actor.parry > 0 ? 7 : 5;
      g.beginPath();
      g.arc(0, -90, 58, -0.9, 0.9);
      g.stroke();
    }
  }

  // Sprite PNG se houver; senão, o boneco desenhado por código.
  RDA.drawBody = function (g, actor, x, y, t) {
    const def = actor.def;
    const pose = actor.pose();
    g.save();
    g.translate(x, y);
    g.scale(actor.facing, 1);
    if (def.sprite) {
      drawSprite(g, def, pose, t, actor);
    } else {
      drawPuppet(g, {
        color: def.color, dark: def.dark,
        skin: def.skin || '#b98260', glove: def.glow || '#d9d9d9'
      }, pose, t);
    }
    g.restore();
  };
})();
