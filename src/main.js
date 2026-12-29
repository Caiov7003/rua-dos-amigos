// Loop, entrada, câmera, ondas e HUD.
(function () {
  const RDA = window.RDA;
  const canvas = document.getElementById('game');
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, GROUND = 440;
  const LEVEL_END = 3900;

  // Cada onda dispara quando o jogador passa de "at" e trava a tela até acabar.
  const WAVES = [
    { at: 420, list: ['capanga', 'capanga'] },
    { at: 1300, list: ['capanga', 'correria', 'capanga'] },
    { at: 2200, list: ['correria', 'brutamontes', 'correria'] },
    { at: 3100, list: ['brutamontes', 'capanga', 'correria', 'brutamontes'] }
  ];

  const keys = new Set();
  let pressed = new Set();
  let world, state = 'title', time = 0;

  const GAME_KEYS = ['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter',
    'KeyA', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'KeyI', 'KeyT', 'KeyQ', 'KeyP'];

  addEventListener('keydown', (e) => {
    if (!GAME_KEYS.includes(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); if (state === 'play') state = 'pause'; });

  function reset() {
    const team = RDA.FIGHTERS.map(def => new RDA.Actor(def, 120));
    world = {
      team, active: 0, player: team[0],
      enemies: [], shots: [], popups: [],
      wave: 0, locked: false, camera: 0,
      popup(x, y, text, color) { this.popups.push({ x, y, text, color, life: 0.8 }); }
    };
  }

  function swap(forced) {
    const cur = world.player;
    const next = world.team[1 - world.active];
    if (next.dead) return;
    if (!forced && (cur.busy || cur.cooldown > 0)) return;
    Object.assign(next, { x: cur.x, facing: cur.facing, vx: 0, stun: 0, attack: null,
      parry: 0, guarding: false, tauntTime: 0, specialTime: 0, cooldown: 0.8 });
    world.active = 1 - world.active;
    world.player = next;
    world.popup(next.x, -175, next.def.name + '!', next.def.glow);
  }

  function control(dt) {
    const p = world.player;
    if (pressed.has('KeyQ') || pressed.has('Tab')) return swap(false);

    p.moving = false;
    const holdGuard = keys.has('KeyL');
    p.guarding = holdGuard && !p.busy && p.parry === 0;
    if (pressed.has('KeyL') && !p.busy && p.def.defense === 'parry' && p.cooldown === 0) {
      p.parry = 0.22;
      p.cooldown = 0.5; // impede spam de aparar
      p.guarding = false;
    }
    if (p.busy || holdGuard) return;

    const dir = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
                (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    if (dir) {
      p.facing = dir;
      p.x += dir * p.def.speed * dt;
      p.moving = true;
    }
    if (pressed.has('KeyJ')) p.startAttack('light', p.def.attacks.light);
    else if (pressed.has('KeyK')) p.startAttack('heavy', p.def.attacks.heavy);
    else if (pressed.has('KeyI')) RDA.fireSpecial(world, p);
    else if (pressed.has('KeyT')) {
      p.tauntTime = 1.1;
      p.meter = Math.min(100, p.meter + 15); // provocar enche o especial, mas deixa exposto
      world.popup(p.x, -185, p.def.taunt, p.def.glow);
    }
  }

  function updateWaves() {
    const p = world.player;
    const next = WAVES[world.wave];
    if (!world.locked && next && p.x >= next.at) {
      world.locked = true;
      next.list.forEach((type, i) => {
        // entram alternando pela direita e pela esquerda
        const x = i % 2 === 0 ? world.camera + W + 60 + i * 50 : world.camera - 60 - i * 50;
        world.enemies.push(RDA.spawnEnemy(type, x));
      });
    } else if (world.locked && world.enemies.length === 0) {
      world.locked = false;
      world.wave++;
      for (const f of world.team) if (!f.dead) f.hp = Math.min(f.def.maxHp, f.hp + 25);
      if (world.wave === WAVES.length) state = 'win';
    }
  }

  function update(dt) {
    time += dt;
    if (pressed.has('Enter') && state !== 'play') {
      if (state !== 'pause') reset();
      state = 'play';
    } else if (pressed.has('KeyP')) {
      if (state === 'play') state = 'pause';
      else if (state === 'pause') state = 'play';
    }
    if (state !== 'play') return;

    control(dt);
    const p = world.player;
    p.tick(dt);
    // o reserva descansa: recupera um pouco de vida
    const bench = world.team[1 - world.active];
    if (!bench.dead) bench.hp = Math.min(bench.def.maxHp, bench.hp + 1.5 * dt);

    RDA.updateCombat(world, dt);

    const min = world.locked ? world.camera + 30 : 30;
    const max = world.locked ? world.camera + W - 30 : LEVEL_END;
    p.x = Math.max(min, Math.min(max, p.x));

    if (!world.locked) {
      const target = Math.max(0, Math.min(LEVEL_END - W + 100, p.x - W * 0.4));
      world.camera += (target - world.camera) * Math.min(1, dt * 6);
    }
    updateWaves();

    for (const t of world.popups) { t.life -= dt; t.y -= 30 * dt; }
    world.popups = world.popups.filter(t => t.life > 0);

    if (world.player.dead) {
      if (world.team[1 - world.active].dead) state = 'over';
      else swap(true);
    }
  }

  function text(str, x, y, size, color, align) {
    g.font = 'bold ' + size + 'px system-ui, sans-serif';
    g.textAlign = align || 'center';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.8)';
    g.strokeText(str, x, y);
    g.fillStyle = color || '#fff';
    g.fillText(str, x, y);
  }

  function drawStreet(cam) {
    const sky = g.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, '#0b1020');
    sky.addColorStop(1, '#27314a');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // casarões ao fundo, com parallax
    const colors = ['#2b3a55', '#3b2f4a', '#2f4a48', '#4a3a2f'];
    const far = cam * 0.4;
    for (let i = Math.floor(far / 170); i * 170 - far < W; i++) {
      const x = i * 170 - far, h = 180 + ((i * 53) % 90 + 90) % 90;
      g.fillStyle = colors[((i % 4) + 4) % 4];
      g.fillRect(x, GROUND - h, 160, h);
      g.fillStyle = '#d9b86c';
      for (let wx = 18; wx < 140; wx += 44) g.fillRect(x + wx, GROUND - h + 30, 24, 38);
    }

    g.fillStyle = '#1a1e27';
    g.fillRect(0, GROUND, W, H - GROUND);
    g.fillStyle = '#4b5263';
    g.fillRect(0, GROUND, W, 6);
    g.fillStyle = '#8d8a6a';
    for (let x = -(cam % 120); x < W; x += 120) g.fillRect(x, GROUND + 52, 60, 6);
  }

  function drawActor(a, cam, isEnemy) {
    const x = a.x - cam;
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.ellipse(x, GROUND, 32 * a.scale, 8, 0, 0, Math.PI * 2);
    g.fill();

    g.save();
    if (a.flash > 0) g.globalAlpha = 0.5;
    g.translate(x, GROUND);
    g.scale(a.scale, a.scale);
    RDA.drawBody(g, a, 0, 0, time);
    g.restore();

    if (isEnemy) {
      const top = GROUND - 155 * a.scale;
      g.fillStyle = '#000';
      g.fillRect(x - 26, top, 52, 6);
      g.fillStyle = '#e5533d';
      g.fillRect(x - 25, top + 1, 50 * a.hp / a.def.maxHp, 4);
      const wind = a.attack && a.attack.t < a.attack.data.startup;
      if (wind) text('!', x, top - 8, 24, '#ffd23f'); // aviso para aparar
    }
  }

  function drawShot(s, cam) {
    const x = s.x - cam, y = GROUND - 90;
    g.save();
    g.translate(x, y);
    g.scale(s.dir, 1);
    g.strokeStyle = s.def.glow;
    g.shadowColor = s.def.glow;
    g.shadowBlur = 16;
    g.lineWidth = 6;
    if (s.def.id === 'diluvio') {
      g.fillStyle = s.def.color;
      g.beginPath();
      g.ellipse(0, 0, s.sp.w / 2, s.sp.h / 2, 0, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(-20 - i * 18, 0, 34 - i * 7, -1, 1);
        g.stroke();
      }
    } else {
      g.beginPath();
      g.moveTo(-70, 0);
      for (let i = 1; i <= 7; i++) g.lineTo(-70 + i * 16, i === 7 ? 0 : (Math.random() - 0.5) * s.sp.h);
      g.stroke();
    }
    g.restore();
  }

  function bar(x, y, w, h, ratio, color) {
    g.fillStyle = 'rgba(0,0,0,0.6)';
    g.fillRect(x, y, w, h);
    g.fillStyle = color;
    g.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, ratio), h - 4);
  }

  function drawHud() {
    world.team.forEach((f, i) => {
      const x = 20 + i * 320, on = i === world.active;
      g.globalAlpha = on ? 1 : 0.5;
      text(f.def.name + (f.dead ? ' (caído)' : on ? '' : ' [Q]'), x, 30, 20, f.def.glow, 'left');
      bar(x, 40, 280, 18, f.hp / f.def.maxHp, '#e5533d');
      bar(x, 62, 200, 12, f.meter / 100, f.def.color);
      if (f.meter >= f.def.special.cost) text('ESPECIAL [I]', x + 210, 73, 12, f.def.glow, 'left');
      g.globalAlpha = 1;
    });
    text('Onda ' + Math.min(world.wave + 1, WAVES.length) + '/' + WAVES.length, W - 20, 30, 20, '#fff', 'right');
    if (!world.locked && state === 'play' && Math.sin(time * 6) > -0.3) text('SIGA →', W - 30, 250, 30, '#ffd23f', 'right');
  }

  function overlay(title, lines) {
    g.fillStyle = 'rgba(5,7,12,0.75)';
    g.fillRect(0, 0, W, H);
    text(title, W / 2, 180, 52, '#fff');
    lines.forEach((l, i) => text(l, W / 2, 250 + i * 34, 20, '#cfd8e3'));
  }

  function draw() {
    const cam = Math.round(world.camera);
    drawStreet(cam);
    for (const e of world.enemies) drawActor(e, cam, true);
    drawActor(world.player, cam, false);
    for (const s of world.shots) drawShot(s, cam);
    for (const t of world.popups) text(t.text, t.x - cam, GROUND + t.y, 18, t.color);
    drawHud();

    if (state === 'title') overlay('RUA DOS AMIGOS', [
      'A/D ou setas: andar     J: leve     K: pesado',
      'L: guarda (Dilúvio) / aparar (Cight)',
      'I: especial     T: provocar     Q ou Tab: trocar     P: pausar',
      'Enter para começar'
    ]);
    if (state === 'pause') overlay('PAUSA', ['P ou Enter para continuar']);
    if (state === 'over') overlay('CAIU NA RUA', ['Enter para tentar de novo']);
    if (state === 'win') overlay('A RUA É NOSSA', ['Enter para jogar de novo']);
  }

  // Passo fixo de 60 Hz: o jogo roda igual em telas de 60 ou 144 Hz.
  const STEP = 1 / 60;
  let last = performance.now(), acc = 0;
  function frame(now) {
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      update(STEP);
      pressed = new Set();
      acc -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }

  RDA.loadSprites();
  reset();
  requestAnimationFrame(frame);

  // Acesso para depuração pelo console.
  RDA.debug = { get world() { return world; }, get state() { return state; } };
})();
