(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WPJ404Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var WIDTH = 640;
  var HEIGHT = 480;
  var BASKET_WIDTH = 96;
  var BASKET_Y = 424;
  var ACCEL = 1800;
  var FRICTION = 1500;
  var MAX_VX = 420;
  var STEP_DT = 1 / 120;
  var EPS = 1e-9;
  var START_LIVES = 3;
  var GRAVITY = 320;
  var SPAWN_INTERVAL = 1.2;
  var MAX_ITEMS = 5;
  var ITEM_RADIUS = 14;
  var COLORS = ['blue', 'teal', 'navy'];
  var BLADE_SPEED = 4;
  var BLOW_COST = 0.5;
  var REGEN = 0.25;
  var WIND_MAX = 160;
  var RESUME = 0.2;
  var MAX_MULT = 4;
  var FLOWERS_PER_LEVEL = 5;
  var MAX_LEVEL = 10;
  var ROCK_BASE = 0.1;
  var ROCK_PER_LEVEL = 0.03;
  var ROCK_MAX = 0.35;
  var GRAVITY_PER_LEVEL = 30;
  var GRAVITY_MAX = 600;
  var INTERVAL_PER_LEVEL = 0.07;
  var INTERVAL_MIN = 0.5;
  var GUST_FROM_LEVEL = 3;
  var GUST_PER_LEVEL = 25;
  var GUST_PERIOD = 4;
  var HORIZON_START = 1.6;
  var HORIZON_PER_LEVEL = 0.12;
  var HORIZON_MIN = 0.5;
  var FIRST_SPAWN_DELAY = 2.5;

  // Dificuldade por nível: só direção e limites são regra; os números são ajustáveis.
  function rockChance(level) { return Math.min(ROCK_MAX, ROCK_BASE + ROCK_PER_LEVEL * (level - 1)); }
  function gravityFor(level) { return Math.min(GRAVITY_MAX, GRAVITY + GRAVITY_PER_LEVEL * (level - 1)); }
  function intervalFor(level) { return Math.max(INTERVAL_MIN, SPAWN_INTERVAL - INTERVAL_PER_LEVEL * (level - 1)); }
  function horizonFor(level) {
    if (level <= 1) return Infinity;
    return Math.max(HORIZON_MIN, HORIZON_START - HORIZON_PER_LEVEL * (level - 2));
  }
  // Rajada pura: só depende do nível e do tempo acumulado (sem rng).
  function gustAt(game) {
    if (game.level < GUST_FROM_LEVEL) return 0;
    return GUST_PER_LEVEL * (game.level - GUST_FROM_LEVEL + 1) * Math.sin(2 * Math.PI * game.time / GUST_PERIOD);
  }

  function resetRound(game) {
    game.basket = { x: WIDTH / 2, y: BASKET_Y, vx: 0 };
    game.blades = { angle: 0, energy: 1 };
    game.score = 0; game.lives = START_LIVES; game.level = 1; game.status = 'ready';
    game.items = []; game.winded = false;
    game.streak = 0; game.multiplier = 1; game.run = 0; game.runColor = null; game.blooms = 0; game.acc = 0; game.spawnTimer = 0; game.caught = 0; game.time = 0;
    return game;
  }

  function createGame(rng, options) {
    if (typeof rng !== 'function') throw new Error('createGame precisa de um rng (função) injetado');
    var game = resetRound({ width: WIDTH, height: HEIGHT, best: (options && options.best) || 0 });
    Object.defineProperty(game, 'rng', { value: rng, enumerable: false });
    return game;
  }

  function restart(game) { return resetRound(game); }

  // 'ready' -> 'playing'. O 1º item só nasce depois de FIRST_SPAWN_DELAY (o timer começa negativo).
  function startGame(game) {
    if (game.status !== 'ready') return game;
    game.status = 'playing';
    game.spawnTimer = intervalFor(1) - FIRST_SPAWN_DELAY;
    return game;
  }

  function moveBasket(game, input, dt) {
    var b = game.basket;
    var half = BASKET_WIDTH / 2;
    if (input === 0) {
      var drop = FRICTION * dt;
      b.vx = Math.abs(b.vx) <= drop ? 0 : b.vx - Math.sign(b.vx) * drop;
    } else {
      b.vx = Math.max(-MAX_VX, Math.min(MAX_VX, b.vx + input * ACCEL * dt));
    }
    b.x += b.vx * dt;
    if (b.x < half) { b.x = half; b.vx = 0; }
    if (b.x > game.width - half) { b.x = game.width - half; b.vx = 0; }
  }

  function spawnItem(game) {
    // Ordem fixa do rng: tipo, cor, x.
    var type = game.rng() < rockChance(game.level) ? 'rock' : 'flower';
    var color = COLORS[Math.min(COLORS.length - 1, Math.floor(game.rng() * COLORS.length))];
    var span = game.width - 2 * ITEM_RADIUS;
    var x = ITEM_RADIUS + game.rng() * span;
    game.items.push({ x: x, y: -ITEM_RADIUS, vy: 0, color: type === 'rock' ? null : color, type: type });
  }

  function windAt(angle) { return WIND_MAX * angle; }

  function moveBlades(game, dir, dt) {
    var bl = game.blades;
    if (bl.energy <= 0) game.winded = true;
    else if (bl.energy >= RESUME) game.winded = false;
    var blowing = dir !== 0 && !game.winded;
    var target = blowing ? dir : 0;
    var d = BLADE_SPEED * dt;
    bl.angle = Math.abs(target - bl.angle) <= d ? target : bl.angle + Math.sign(target - bl.angle) * d;
    bl.angle = Math.max(-1, Math.min(1, bl.angle));
    bl.energy = Math.max(0, Math.min(1, bl.energy + (blowing ? -BLOW_COST : REGEN) * dt));
  }

  function moveItems(game, dt) {
    var wind = windAt(game.blades.angle) + gustAt(game);
    var g = gravityFor(game.level);
    game.items.forEach(function (it) {
      it.x += wind * dt;
      it.vy += g * dt;
      it.y += it.vy * dt;
    });
  }

  // Combo: o ponto usa o multiplicador de ANTES desta pega; depois atualiza streak, run e bloom.
  function breakCombo(game) { game.streak = 0; game.multiplier = 1; game.run = 0; game.runColor = null; }

  function catchItem(game, it) {
    game.score += game.multiplier;
    game.streak += 1;
    game.caught += 1;
    game.level = Math.min(MAX_LEVEL, 1 + Math.floor(game.caught / FLOWERS_PER_LEVEL));
    game.multiplier = Math.min(MAX_MULT, 1 + Math.floor(game.streak / 3));
    game.run = it.color === game.runColor ? game.run + 1 : 1;
    game.runColor = it.color;
    if (game.run >= 3) { game.blooms += 1; game.run = 0; game.runColor = null; }
  }

  // Previsão pura: simula uma cópia de pás e item com os mesmos passos fixos do jogo.
  function predictLanding(game, item, dir) {
    if (item.y >= BASKET_Y) return null;
    var sim = { blades: { angle: game.blades.angle, energy: game.blades.energy }, winded: game.winded };
    var x = item.x, y = item.y, vy = item.vy;
    var g = gravityFor(game.level), horizon = horizonFor(game.level), n = 0;
    var points = [{ x: x, y: y }];
    while (y < BASKET_Y) {
      if ((n + 1) * STEP_DT > horizon + EPS) return { points: points, x: x, y: y, result: 'unknown', truncated: true };
      n += 1;
      moveBlades(sim, dir, STEP_DT);
      x += windAt(sim.blades.angle) * STEP_DT;
      vy += g * STEP_DT;
      y += vy * STEP_DT;
      if (x < -ITEM_RADIUS || x > WIDTH + ITEM_RADIUS) {
        points.push({ x: x, y: y });
        return { points: points, x: x, y: y, result: 'side' };
      }
      points.push({ x: x, y: Math.min(y, BASKET_Y) });
    }
    var inside = Math.abs(x - game.basket.x) <= BASKET_WIDTH / 2 + ITEM_RADIUS;
    return { points: points, x: x, y: BASKET_Y, result: inside ? 'inside' : 'outside' };
  }

  // Ordem do passo fixo: cesta, pás/energia, itens (vento em x, gravidade em y), colisão, nascimento.
  function resolveItems(game) {
    var reach = BASKET_WIDTH / 2 + ITEM_RADIUS;
    game.items = game.items.filter(function (it) {
      if (it.x < -ITEM_RADIUS || it.x > WIDTH + ITEM_RADIUS) return false;
      if (it.y >= BASKET_Y && it.y < HEIGHT && Math.abs(it.x - game.basket.x) <= reach) {
        if (it.type === 'rock') { game.lives -= 1; breakCombo(game); }
        else catchItem(game, it);
        return false;
      }
      if (it.y >= HEIGHT) {
        if (it.type !== 'rock') { game.lives -= 1; breakCombo(game); }
        return false;
      }
      return true;
    });
    if (game.lives <= 0) {
      game.lives = 0;
      game.status = 'over';
      game.best = Math.max(game.best, game.score);
    }
  }

  function tickSpawn(game, dt) {
    if (game.items.length >= MAX_ITEMS) return;
    game.spawnTimer += dt;
    if (game.spawnTimer >= intervalFor(game.level) - EPS) {
      game.spawnTimer = 0;
      spawnItem(game);
    }
  }

  function step(game, input, dt) {
    if (game.status !== 'playing') return game;
    var move = typeof input === 'number' ? input : (input && input.move) || 0;
    var blades = (input && input.blades) || 0;
    game.acc += dt;
    while (game.acc >= STEP_DT - EPS) {
      moveBasket(game, move, STEP_DT);
      moveBlades(game, blades, STEP_DT);
      moveItems(game, STEP_DT);
      resolveItems(game);
      if (game.status !== 'playing') { game.acc = 0; break; }
      tickSpawn(game, STEP_DT);
      game.time += STEP_DT;
      game.acc -= STEP_DT;
    }
    return game;
  }

  return {
    createGame: createGame, step: step, restart: restart, startGame: startGame, FIRST_SPAWN_DELAY: FIRST_SPAWN_DELAY, spawnItem: spawnItem, windAt: windAt, predictLanding: predictLanding,
    rockChance: rockChance, gravityFor: gravityFor, intervalFor: intervalFor, horizonFor: horizonFor, gustAt: gustAt,
    FLOWERS_PER_LEVEL: FLOWERS_PER_LEVEL, MAX_LEVEL: MAX_LEVEL,
    BLADE_SPEED: BLADE_SPEED, BLOW_COST: BLOW_COST, REGEN: REGEN, WIND_MAX: WIND_MAX,
    WIDTH: WIDTH, HEIGHT: HEIGHT, BASKET_WIDTH: BASKET_WIDTH, BASKET_Y: BASKET_Y,
    ACCEL: ACCEL, FRICTION: FRICTION, MAX_VX: MAX_VX, STEP_DT: STEP_DT, START_LIVES: START_LIVES,
    GRAVITY: GRAVITY, SPAWN_INTERVAL: SPAWN_INTERVAL, MAX_ITEMS: MAX_ITEMS, ITEM_RADIUS: ITEM_RADIUS, COLORS: COLORS
  };
});
