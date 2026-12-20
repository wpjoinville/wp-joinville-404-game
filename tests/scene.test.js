const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Scene = require('../wp-joinville-404-game/assets/game-scene.js');
const Core = require('../wp-joinville-404-game/assets/game-core.js');
// Ajuste de dado da rodada 10: o jogo nasce em 'ready'; os testes antigos assumem 'playing' sem espera do 1º item.
const criar = (rng, opts) => { const g = Core.createGame(rng, opts); Core.startGame(g); g.spawnTimer = 0; return g; };

const novo = () => criar(() => 0.5);
const perto = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg || ''} ${a} != ${b}`);

test('Dado pás neutras, Quando windmillAngle, Então gira só com o tempo; angle 1 difere do neutro e -1 gira ao contrário; é pura', () => {
  const g = novo();
  assert.notEqual(Scene.windmillAngle(g, 1), 0);
  const neutro = Scene.windmillAngle(g, 1);
  g.blades.angle = 1;
  const forte = Scene.windmillAngle(g, 1);
  assert.notEqual(forte, neutro);
  g.blades.angle = -1;
  const contra = Scene.windmillAngle(g, 1);
  assert.ok(Math.sign(contra) !== Math.sign(neutro), 'sentido oposto');
  const antes = JSON.stringify(g);
  assert.equal(Scene.windmillAngle(g, 2.5), Scene.windmillAngle(g, 2.5));
  assert.equal(JSON.stringify(g), antes);
});

test('Dado centro, raio e ângulo, Quando bladeTips, Então 4 pontas a r do centro, 90 graus entre si, a 1ª em (cx+r, cy) com ângulo 0', () => {
  const t = Scene.bladeTips(100, 80, 50, 0);
  assert.equal(t.length, 4);
  perto(t[0].x, 150, 'x0'); perto(t[0].y, 80, 'y0');
  t.forEach((p, i) => {
    perto(Math.hypot(p.x - 100, p.y - 80), 50, 'raio');
    const q = t[(i + 1) % 4];
    perto((p.x - 100) * (q.x - 100) + (p.y - 80) * (q.y - 80), 0, 'perpendiculares');
  });
  const r = Scene.bladeTips(0, 0, 10, Math.PI / 2);
  perto(r[0].x, 0, 'girou 90'); perto(r[0].y, 10, 'girou 90');
});

test('Dado larguras 320, 640 e 1280, Quando houseLayout, Então determinístico, casas inteiras, sem sobreposição e ordenadas por x', () => {
  [320, 640, 1280].forEach((w) => {
    const a = Scene.houseLayout(w);
    assert.deepEqual(a, Scene.houseLayout(w));
    assert.ok(a.length >= 2);
    a.forEach((h, i) => {
      assert.ok(h.x >= 0 && h.x + h.w <= w, 'dentro do mapa');
      if (i > 0) assert.ok(h.x >= a[i - 1].x + a[i - 1].w, 'sem sobreposição e ordenadas');
    });
  });
});

test('Dado o tempo, Quando riverY, Então é determinística, fica em [RIVER_MIN, RIVER_MAX] e varia com t', () => {
  const vistos = new Set();
  for (let t = 0; t < 20; t += 0.37) {
    const y = Scene.riverY(t);
    assert.equal(y, Scene.riverY(t));
    assert.ok(y >= Scene.RIVER_MIN && y <= Scene.RIVER_MAX);
    vistos.add(y);
  }
  assert.ok(vistos.size > 5);
});

test('Dado floração, Quando bloomParticles, Então sem floração [], com floração partículas puras, alpha em [0,1], some com o tempo, sem rng', () => {
  let chamadas = 0;
  const g = criar(() => { chamadas++; return 0.5; });
  assert.deepEqual(Scene.bloomParticles(g, 0.2), []);
  g.blooms = 1;
  const a = Scene.bloomParticles(g, 0.3);
  assert.ok(a.length > 0);
  assert.deepEqual(a, Scene.bloomParticles(g, 0.3));
  a.forEach((p) => { assert.ok(p.alpha >= 0 && p.alpha <= 1); assert.equal(typeof p.x, 'number'); assert.equal(typeof p.y, 'number'); });
  const depois = Scene.bloomParticles(g, 0.3 + Scene.BLOOM_LIFE / 2);
  assert.ok(depois.length === 0 || depois[0].alpha < a[0].alpha, 'alpha cai');
  assert.deepEqual(Scene.bloomParticles(g, Scene.BLOOM_LIFE + 1), []);
  assert.equal(chamadas, 0);
});

test('Dado um item, Quando flowerPetals, Então 4 a 5 pétalas simétricas dentro de ITEM_RADIUS e cor da paleta', () => {
  ['blue', 'teal', 'navy'].forEach((c) => {
    const f = Scene.flowerPetals({ x: 0, y: 0, color: c });
    assert.ok(f.petals.length >= 4 && f.petals.length <= 5);
    assert.equal(f.fill, Scene.palette[c]);
    f.petals.forEach((p) => {
      assert.ok(Math.hypot(p.x, p.y) + p.r <= Core.ITEM_RADIUS + 1e-9, 'dentro do raio');
      assert.ok(f.petals.some((q) => Math.abs(q.x + p.x) < 1e-9 && Math.abs(q.y - p.y) < 1e-9), 'espelho em x');
    });
  });
});

test('Dado a paleta, Quando confiro, Então tem exatamente as cores do tema e contraste texto/fundo >= 4.5', () => {
  assert.deepEqual(Scene.palette, { bg: '#EFF2FF', text: '#1E1E1E', blue: '#3858E9', navy: '#204184', teal: '#89D0C0' });
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(Scene.palette.bg), lum(Scene.palette.text)];
  assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5);
});

test('Dado o game.js, Quando leio o arquivo, Então só consome game-scene.js e game-core.js, sem reimplementar nem cor solta', () => {
  const src = fs.readFileSync(path.join(__dirname, '../wp-joinville-404-game/assets/game.js'), 'utf8');
  assert.ok(/window\.WPJ404Scene\b/.test(src) && /Scene\.(palette|riverY|windmillAngle)/.test(src));
  assert.ok(!/function\s+(windmillAngle|riverY|bladeTips|houseLayout)/.test(src));
  assert.ok(!/#[0-9a-fA-F]{6}\b/.test(src), 'cor hex solta fora de palette');
  assert.ok(!/Math\.random\s*\(/.test(fs.readFileSync(path.join(__dirname, '../wp-joinville-404-game/assets/game-scene.js'), 'utf8')));
});
