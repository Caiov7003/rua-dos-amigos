// Atores, hitbox/hurtbox, dano, knockback, projéteis e IA dos inimigos.
(function () {
  const RDA = window.RDA;

  const ENEMY_TYPES = {
    capanga: {
      name: 'Capanga', color: '#a85d3c', dark: '#3a241b', maxHp: 40, speed: 95, scale: 1,
      attack: { dmg: 8, startup: 0.40, active: 0.10, recover: 0.55, reach: 52, knock: 180, stun: 0.25 }
    },
    correria: {
      name: 'Correria', color: '#c9a227', dark: '#3d3210', maxHp: 28, speed: 165, scale: 0.9,
      attack: { dmg: 6, startup: 0.30, active: 0.08, recover: 0.50, reach: 48, knock: 140, stun: 0.20 }
    },
    brutamontes: {
      name: 'Brutamontes', color: '#7b3f8c', dark: '#2a1731', maxHp: 100, speed: 62, scale: 1.25,
      attack: { dmg: 18, startup: 0.60, active: 0.12, recover: 0.80, reach: 66, knock: 360, stun: 0.45 }
    }
  };

  class Actor {
    constructor(def, x) {
      this.def = def;
      this.x = x;
      this.facing = 1;
      this.hp = def.maxHp;
      this.meter = 0;
      this.vx = 0;          // velocidade de knockback
      this.stun = 0;
      this.flash = 0;
      this.attack = null;   // { data, t, kind, hit:Set }
      this.guarding = false;
      this.parry = 0;       // tempo restante da janela de aparar
      this.tauntTime = 0;
      this.specialTime = 0;
      this.moving = false;
      this.cooldown = 0;
    }

    get dead() { return this.hp <= 0; }
    get busy() { return this.stun > 0 || !!this.attack || this.tauntTime > 0 || this.specialTime > 0; }
    get scale() { return this.def.scale || 1; }

    hurtbox() {
      const s = this.scale;
      return { x: this.x - 24 * s, y: -140 * s, w: 48 * s, h: 140 * s };
    }

    hitbox() {
      const a = this.attack;
      if (!a || a.t < a.data.startup || a.t > a.data.startup + a.data.active) return null;
      const w = a.data.reach * this.scale;
      return { x: this.facing > 0 ? this.x + 12 : this.x - 12 - w, y: -112, w, h: 50 };
    }

    startAttack(kind, data) {
      if (this.busy) return;
      this.attack = { kind, data, t: 0, hit: new Set() };
    }

    pose() {
      if (this.stun > 0) return 'hurt';
      if (this.specialTime > 0) return 'special';
      if (this.tauntTime > 0) return 'taunt';
      if (this.attack) return this.attack.kind === 'heavy' ? 'heavy' : 'light';
      if (this.guarding || this.parry > 0) return 'guard';
      return this.moving ? 'walk' : 'idle';
    }

    tick(dt) {
      this.x += this.vx * dt;
      this.vx *= Math.pow(0.001, dt);
      for (const k of ['stun', 'flash', 'parry', 'tauntTime', 'specialTime', 'cooldown']) {
        this[k] = Math.max(0, this[k] - dt);
      }
      const a = this.attack;
      if (a) {
        a.t += dt;
        if (a.t >= a.data.startup + a.data.active + a.data.recover) this.attack = null;
      }
    }
  }

  const overlap = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  function damage(target, dmg, knock, stun, dir) {
    target.hp = Math.max(0, target.hp - dmg);
    target.vx = dir * knock / (target.scale * target.scale);
    target.stun = stun / target.scale;
    target.flash = 0.12;
    target.attack = null;
    target.tauntTime = 0;
    target.specialTime = 0;
    target.parry = 0;
    target.guarding = false;
  }

  function gain(actor, amount) {
    actor.meter = Math.min(100, actor.meter + amount);
  }

  // Golpe de inimigo no jogador, passando por aparar e guarda.
  function hitPlayer(world, enemy, player, data) {
    const dir = player.x >= enemy.x ? 1 : -1;
    const facingAttacker = player.facing === -dir;

    if (player.parry > 0 && facingAttacker) {
      damage(enemy, data.dmg * 1.5, 420, 0.9, -dir);
      gain(player, 30);
      player.parry = 0;
      world.popup(player.x, -165, 'APAROU!', player.def.glow);
      return;
    }
    if (player.guarding && facingAttacker) {
      const passes = player.def.defense === 'guard' ? 0.15 : 0.6;
      player.hp = Math.max(0, player.hp - data.dmg * passes);
      player.vx = dir * data.knock * 0.25;
      gain(player, 6);
      world.popup(player.x, -165, 'defesa', '#cfd8e3');
      return;
    }
    damage(player, data.dmg, data.knock, data.stun, dir);
    gain(player, 5);
  }

  RDA.fireSpecial = function (world, player) {
    const sp = player.def.special;
    if (player.busy || player.meter < sp.cost) return;
    player.meter -= sp.cost;
    player.specialTime = 0.35;
    player.guarding = false;
    world.shots.push({
      def: player.def, sp, dir: player.facing,
      x: player.x + player.facing * 30, travelled: 0, hit: new Set()
    });
    world.popup(player.x, -175, sp.name + '!', player.def.glow);
  };

  RDA.spawnEnemy = function (type, x) {
    const e = new Actor(ENEMY_TYPES[type], x);
    e.cooldown = 0.4 + Math.random() * 0.8;
    return e;
  };

  function think(enemy, player, others, camera, dt) {
    enemy.moving = false;
    if (enemy.busy) return;
    const dx = player.x - enemy.x;
    enemy.facing = dx >= 0 ? 1 : -1;
    const range = enemy.def.attack.reach * enemy.scale + 20;
    // só para e ataca depois de entrar na tela
    const offScreen = enemy.x < camera + 40 || enemy.x > camera + 920;
    if (offScreen || Math.abs(dx) > range) {
      // não empilha em cima do inimigo que está logo à frente
      const blocked = others.some(o => o !== enemy && (o.x - enemy.x) * enemy.facing > 0 &&
        Math.abs(o.x - enemy.x) < 36);
      if (!blocked || offScreen) {
        enemy.x += enemy.facing * enemy.def.speed * dt;
        enemy.moving = true;
      }
    } else if (enemy.cooldown === 0) {
      enemy.startAttack('light', enemy.def.attack);
      enemy.cooldown = 1.2 + Math.random() * 0.8;
    }
  }

  RDA.updateCombat = function (world, dt) {
    const player = world.player;

    for (const e of world.enemies) {
      think(e, player, world.enemies, world.camera, dt);
      e.tick(dt);
      const box = e.hitbox();
      if (box && !e.attack.hit.has(player) && overlap(box, player.hurtbox())) {
        e.attack.hit.add(player);
        hitPlayer(world, e, player, e.attack.data);
      }
    }

    const box = player.hitbox();
    if (box) {
      for (const e of world.enemies) {
        if (player.attack.hit.has(e) || !overlap(box, e.hurtbox())) continue;
        const a = player.attack.data;
        player.attack.hit.add(e);
        damage(e, a.dmg, a.knock, a.stun, player.facing);
        gain(player, player.attack.kind === 'heavy' ? 14 : 8);
        world.popup(e.x, -150 * e.scale, String(a.dmg), '#fff');
      }
    }

    for (const s of world.shots) {
      const move = s.sp.speed * dt;
      s.x += s.dir * move;
      s.travelled += move;
      const shotBox = { x: s.x - s.sp.w / 2, y: -90 - s.sp.h / 2, w: s.sp.w, h: s.sp.h };
      for (const e of world.enemies) {
        if (s.hit.has(e) || !overlap(shotBox, e.hurtbox())) continue;
        s.hit.add(e);
        damage(e, s.sp.dmg, s.sp.knock, s.sp.stun, s.dir);
        world.popup(e.x, -150 * e.scale, String(s.sp.dmg), s.def.glow);
      }
    }
    world.shots = world.shots.filter(s => s.travelled < s.sp.range);
    world.enemies = world.enemies.filter(e => !e.dead);
  };

  RDA.Actor = Actor;
})();
