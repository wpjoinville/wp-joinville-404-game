const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../wp-joinville-404-game/assets/game-core.js');
// Ajuste de dado da rodada 10: o jogo nasce em 'ready'; os testes antigos assumem 'playing' sem espera do 1º item.
const criar = (rng, opts) => { const g = Core.createGame(rng, opts); Core.startGame(g); g.spawnTimer = 0; return g; };

const fixedRng = () => 0.5;
const novo = () => criar(fixedRng);
const perto = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg || ''} ${a} != ${b}`);

test('Dado nenhum rng, Quando createGame é chamado, Então lança erro claro', () => {
  assert.throws(() => Core.createGame(), /rng/i);
  assert.throws(() => Core.createGame('x'), /rng/i);
});

test('Dado um rng injetado, Quando createGame roda, Então não usa Math.random', () => {
  const original = Math.random;
  Math.random = () => { throw new Error('Math.random proibido'); };
  try {
    const g = Core.createGame(fixedRng);
    Core.step(g, 1, 0.5);
    assert.equal(g.rng, fixedRng);
    assert.equal(Object.keys(g).includes('rng'), false, 'rng deve ser não enumerável');
  } finally {
    Math.random = original;
  }
});

test('Dado um rng, Quando createGame(rng), Então o estado inicial está completo', () => {
  const g = Core.createGame(fixedRng);
  assert.equal(g.width, 640);
  assert.equal(g.height, 480);
  assert.equal(g.basket.x, 320);
  assert.equal(g.basket.vx, 0);
  assert.ok(g.basket.y > 400 && g.basket.y <= 480, 'cesta embaixo');
  assert.deepEqual(g.blades, { angle: 0, energy: 1 });
  assert.equal(g.score, 0);
  assert.equal(g.lives, 3);
  assert.equal(g.level, 1);
  assert.equal(g.status, 'ready');
  assert.deepEqual(g.items, []);
});

test('Dado dois jogos criados, Quando um muda, Então não compartilham objetos', () => {
  const a = novo();
  const b = novo();
  assert.notEqual(a.basket, b.basket);
  assert.notEqual(a.blades, b.blades);
  assert.notEqual(a.items, b.items);
  Core.step(a, 1, 0.3);
  a.items.push({});
  assert.equal(b.basket.x, 320);
  assert.equal(b.items.length, 0);
});

test('Dado a cesta parada, Quando step com input 1, Então vx e x aumentam e vx respeita o limite', () => {
  const g = novo();
  Core.step(g, 1, 0.05);
  assert.ok(g.basket.vx > 0);
  assert.ok(g.basket.x > 320);
  Core.step(g, 1, 0.5);
  assert.ok(g.basket.vx <= Core.MAX_VX + 1e-9);
  assert.ok(g.basket.vx > 0);
});

test('Dado a cesta parada, Quando step com input -1, Então vai à esquerda', () => {
  const g = novo();
  Core.step(g, -1, 0.05);
  assert.ok(g.basket.vx < 0);
  assert.ok(g.basket.x < 320);
  Core.step(g, -1, 0.5);
  assert.ok(g.basket.vx >= -Core.MAX_VX - 1e-9);
});

test('Dado a cesta em movimento, Quando input 0, Então o atrito reduz |vx| até parar sem inverter', () => {
  const g = novo();
  Core.step(g, 1, 0.2);
  let anterior = g.basket.vx;
  assert.ok(anterior > 0);
  for (let i = 0; i < 400; i++) {
    Core.step(g, 0, 1 / 60);
    assert.ok(g.basket.vx >= 0, 'sem inverter sinal');
    assert.ok(g.basket.vx <= anterior + 1e-9, 'nunca acelera');
    anterior = g.basket.vx;
  }
  assert.equal(g.basket.vx, 0);
});

test('Dado a cesta empurrada para a borda, Quando step, Então x fica no mapa e vx zera', () => {
  const g = novo();
  Core.step(g, 1, 10);
  const meia = Core.BASKET_WIDTH / 2;
  assert.ok(g.basket.x <= g.width - meia + 1e-9);
  assert.equal(g.basket.vx, 0);
  const h = novo();
  Core.step(h, -1, 10);
  assert.ok(h.basket.x >= meia - 1e-9);
  assert.equal(h.basket.vx, 0);
});

test('Dado status over, Quando step, Então nada muda', () => {
  const g = novo();
  g.status = 'over';
  const antes = JSON.stringify(g);
  Core.step(g, 1, 1);
  assert.equal(JSON.stringify(g), antes);
});

test('Dado o mesmo tempo total, Quando step 1x0.1 e 10x0.01, Então o resultado é igual', () => {
  const a = novo();
  const b = novo();
  Core.step(a, 1, 0.1);
  for (let i = 0; i < 10; i++) Core.step(b, 1, 0.01);
  perto(a.basket.x, b.basket.x, 'x');
  perto(a.basket.vx, b.basket.vx, 'vx');
});

// ---- Rodada 2: itens caem ----
const sequencia = (valores) => { let i = 0; return () => valores[i++ % valores.length]; };
// Rodada 6: o nascimento sorteia tipo, cor, x (nesta ordem); 0.999 no tipo garante uma flor.
const comRng = (r) => criar(sequencia([0.999, r, r]));

test('Dado rng 0, 0.5 e 0.999, Quando spawnItem, Então a cor sai por terços e 0.999 não estoura o índice', () => {
  const cores = [0, 0.5, 0.999].map((r) => {
    const g = comRng(r);
    Core.spawnItem(g);
    return g.items[0].color;
  });
  assert.deepEqual(cores, ['blue', 'teal', 'navy']);
});

test('Dado qualquer rng em [0,1), Quando spawnItem, Então x fica nas margens e nasce acima do topo com vy 0', () => {
  for (const r of [0, 0.25, 0.5, 0.999]) {
    const g = comRng(r);
    Core.spawnItem(g);
    const it = g.items[0];
    assert.ok(it.x >= Core.ITEM_RADIUS && it.x <= Core.WIDTH - Core.ITEM_RADIUS, `x ${it.x}`);
    assert.ok(it.y < 0, 'acima do topo');
    assert.equal(it.vy, 0);
  }
});

test('Dado um item no ar, Quando step 1x0.1 e 10x0.01, Então vy e y são iguais e o item só desce', () => {
  const a = novo();
  const b = novo();
  a.items.push({ x: 100, y: 10, vy: 0, color: 'blue' });
  b.items.push({ x: 100, y: 10, vy: 0, color: 'blue' });
  Core.step(a, 0, 0.1);
  for (let i = 0; i < 10; i++) Core.step(b, 0, 0.01);
  perto(a.items[0].vy, b.items[0].vy, 'vy');
  perto(a.items[0].y, b.items[0].y, 'y');
  assert.ok(a.items[0].vy > 0);
  assert.ok(a.items[0].y > 10);
  assert.equal(a.items[0].x, 100);
});

test('Dado MAX_ITEMS no ar, Quando passa SPAWN_INTERVAL, Então não nasce item novo', () => {
  const g = novo();
  for (let i = 0; i < Core.MAX_ITEMS; i++) g.items.push({ x: 50, y: -1000, vy: 0, color: 'blue' }); // alto: não chega ao chão (rodada 3)
  Core.step(g, 0, Core.SPAWN_INTERVAL + 0.5);
  assert.equal(g.items.length, Core.MAX_ITEMS);
});

test('Dado menos que MAX_ITEMS, Quando passa SPAWN_INTERVAL, Então nasce um só e o timer reinicia', () => {
  const g = novo();
  Core.step(g, 0, Core.SPAWN_INTERVAL * 0.5);
  assert.equal(g.items.length, 0, 'ainda cedo');
  Core.step(g, 0, Core.SPAWN_INTERVAL * 0.5 + 0.01);
  assert.equal(g.items.length, 1);
  Core.step(g, 0, Core.SPAWN_INTERVAL * 0.5);
  assert.equal(g.items.length, 1, 'timer reiniciou');
  Core.step(g, 0, Core.SPAWN_INTERVAL * 0.5);
  assert.equal(g.items.length, 2);
});

test('Dado status diferente de playing, Quando step, Então nada nasce nem se move', () => {
  for (const status of ['over', 'paused']) {
    const g = novo();
    g.items.push({ x: 50, y: 50, vy: 0, color: 'blue' });
    g.status = status;
    const antes = JSON.stringify(g);
    Core.step(g, 1, Core.SPAWN_INTERVAL * 3);
    assert.equal(JSON.stringify(g), antes, status);
  }
});

test('Dado um rng contado, Quando o jogo roda, Então rng só é chamado no nascimento (cor e x) e a partida é reproduzível', () => {
  let chamadas = 0;
  const contado = () => { chamadas++; return 0.3; };
  const g = criar(contado);
  g.items.push({ x: 50, y: 50, vy: 0, color: 'blue' });
  Core.step(g, 1, 0.5);
  assert.equal(chamadas, 0, 'nada nasceu, rng intocado');
  Core.step(g, 1, Core.SPAWN_INTERVAL);
  assert.equal(chamadas, 3, 'um nascimento = tipo + cor + x');

  const jogar = () => {
    const j = criar(sequencia([0.1, 0.9, 0.5, 0.2, 0.7, 0.4]));
    for (let i = 0; i < 300; i++) Core.step(j, i % 3 - 1, 1 / 60);
    return JSON.stringify(j);
  };
  assert.equal(jogar(), jogar());
});

// ---- Rodada 3: pegar, perder, fim de jogo, restart, recorde ----
// Ordem decidida (M e B): em cada passo fixo, 1) a cesta anda, 2) os itens caem, 3) colisão, 4) nascimento.
const hortensia = (x, y, vy = 0) => ({ x, y, vy, color: 'blue' });
const meia = () => Core.BASKET_WIDTH / 2 + Core.ITEM_RADIUS;

test('Dado uma hortênsia na borda da cesta à altura dela, Quando step, Então +1 ponto e sai de items; 1 px além não pega', () => {
  const g = novo();
  g.items.push(hortensia(320 + meia(), Core.BASKET_Y));
  Core.step(g, 0, 1 / 120);
  assert.equal(g.score, 1);
  assert.equal(g.items.length, 0);
  const h = novo();
  h.items.push(hortensia(320 + meia() + 1, Core.BASKET_Y));
  Core.step(h, 0, 1 / 120);
  assert.equal(h.score, 0);
  assert.equal(h.items.length, 1);
});

test('Dado um dt grande, Quando step de 0.5 s, Então a colisão roda a cada passo fixo e a hortênsia não atravessa a cesta', () => {
  const g = novo();
  g.items.push(hortensia(320, 300, 600));
  Core.step(g, 0, 0.5);
  assert.equal(g.score, 1);
  assert.equal(g.lives, Core.START_LIVES);
  assert.equal(g.items.filter((it) => it.y > 300).length, 0);
});

test('Dado uma pega e outra no chão no mesmo step, Quando step, Então +1 score e -1 vida, cada evento uma vez', () => {
  const g = novo();
  g.items.push(hortensia(320, Core.BASKET_Y), hortensia(100, Core.HEIGHT - 0.001, 100));
  Core.step(g, 0, 1 / 120);
  assert.equal(g.score, 1);
  assert.equal(g.lives, Core.START_LIVES - 1);
  assert.equal(g.items.length, 0);
  Core.step(g, 0, 1 / 120);
  assert.equal(g.score, 1);
  assert.equal(g.lives, Core.START_LIVES - 1);
});

test('Dado vidas 1, Quando uma hortênsia passa do chão, Então vidas 0, over, e novo step não muda nada', () => {
  const g = novo();
  g.lives = 1;
  g.items.push(hortensia(100, Core.HEIGHT - 0.001, 100));
  Core.step(g, 0, 1 / 120);
  assert.equal(g.lives, 0);
  assert.equal(g.status, 'over');
  const antes = JSON.stringify(g);
  Core.step(g, 1, 1);
  assert.equal(JSON.stringify(g), antes);
});

test('Dado a ordem do passo, Quando a cesta chega à hortênsia no mesmo passo, Então a cesta anda primeiro e pega', () => {
  const g = novo();
  g.items.push(hortensia(320 + meia() + 0.1, Core.BASKET_Y));
  Core.step(g, 1, 1 / 120);
  assert.equal(g.score, 1);
});

test('Dado um jogo over, Quando restart, Então volta ao início, mantém o rng sem chamá-lo e mantém o recorde', () => {
  let chamadas = 0;
  const g = criar(() => { chamadas++; return 0.5; });
  g.score = 9; g.lives = 1; g.level = 4; g.status = 'playing';
  g.items.push(hortensia(100, Core.HEIGHT - 0.001, 100));
  g.blades.angle = 1; g.blades.energy = 0.2; g.basket.x = 50; g.basket.vx = 99;
  g.acc = 0.004; g.spawnTimer = 0.9;
  Core.step(g, 0, 1 / 120);
  assert.equal(g.status, 'over');
  const rngAntes = g.rng;
  Core.restart(g);
  assert.equal(g.score, 0);
  assert.equal(g.lives, 3);
  assert.equal(g.level, 1);
  assert.deepEqual(g.items, []);
  assert.deepEqual(g.blades, { angle: 0, energy: 1 });
  assert.equal(g.basket.x, 320);
  assert.equal(g.basket.vx, 0);
  assert.equal(g.status, 'ready');
  assert.equal(g.acc, 0);
  assert.equal(g.spawnTimer, 0);
  assert.equal(g.best, 9);
  assert.equal(g.rng, rngAntes);
  assert.equal(chamadas, 0);
});

test('Dado o recorde, Quando o jogo vira over, Então best = max(best, score) só nesse momento e nunca diminui', () => {
  const g = novo();
  assert.equal(g.best, 0);
  g.score = 5;
  Core.step(g, 0, 1 / 120);
  assert.equal(g.best, 0, 'jogando, best não muda');
  const h = criar(fixedRng, { best: 7 });
  assert.equal(h.best, 7);
  h.score = 3; h.lives = 1;
  h.items.push(hortensia(100, Core.HEIGHT - 0.001, 100));
  Core.step(h, 0, 1 / 120);
  assert.equal(h.status, 'over');
  assert.equal(h.best, 7, 'nunca diminui');
  const k = criar(fixedRng, { best: 2 });
  k.score = 6; k.lives = 1;
  k.items.push(hortensia(100, Core.HEIGHT - 0.001, 100));
  Core.step(k, 0, 1 / 120);
  assert.equal(k.best, 6);
});

// ---- Rodada 4: vento ----
const sopro = (g, blades, dt) => Core.step(g, { move: 0, blades }, dt);

test('Dado as pás em 0, Quando blades=1 por 0,1 s, Então o ângulo sobe limitado por BLADE_SPEED e nunca passa de 1; -1 vai a -1; soltar volta ao neutro sem inverter', () => {
  const g = novo();
  sopro(g, 1, 0.1);
  perto(g.blades.angle, Core.BLADE_SPEED * 0.1, 'sobe com a velocidade limite');
  sopro(g, 1, 1);
  assert.ok(g.blades.angle <= 1 && g.blades.angle > 0.99);
  const h = novo();
  sopro(h, -1, 1);
  perto(h.blades.angle, -1, 'vai a -1');
  let prev = h.blades.angle;
  for (let i = 0; i < 40; i++) {
    sopro(h, 0, 0.05);
    assert.ok(h.blades.angle <= 0 && h.blades.angle >= prev - 1e-9, 'volta sem inverter o sinal');
    prev = h.blades.angle;
  }
  assert.equal(h.blades.angle, 0);
});

test('Dado energia cheia, Quando sopra e depois para, Então gasta BLOW_COST/s, recarrega REGEN/s e fica em [0,1]; com energia 0 o sopro não age e o ângulo volta ao neutro', () => {
  const g = novo();
  sopro(g, 1, 0.5);
  perto(g.blades.energy, 1 - Core.BLOW_COST * 0.5, 'gasta');
  const antes = g.blades.energy;
  sopro(g, 0, 0.5);
  perto(g.blades.energy, Math.min(1, antes + Core.REGEN * 0.5), 'recarrega');
  sopro(g, 0, 100);
  assert.equal(g.blades.energy, 1);
  const h = novo();
  for (let i = 0; i < 400; i++) {
    sopro(h, 1, 0.05);
    assert.ok(h.blades.energy >= 0 && h.blades.energy <= 1);
  }
  const k = novo();
  k.blades.energy = 0;
  k.blades.angle = 0.8;
  sopro(k, 1, 0.1);
  assert.ok(k.blades.angle < 0.8, 'sem energia o sopro não age e o ângulo recua');
});

test('Dado um ângulo a, Quando windAt(a), Então 0 em 0, ímpar e crescente', () => {
  assert.equal(Core.windAt(0), 0);
  perto(Core.windAt(-0.7), -Core.windAt(0.7), 'simetria');
  assert.ok(Core.windAt(1) > Core.windAt(0.5) && Core.windAt(0.5) > 0);
});

test('Dado um item no ar e pás em 1, Quando step, Então x muda com o vento e vy/y iguais aos de uma partida sem vento', () => {
  const a = novo();
  const b = novo();
  a.items.push({ x: 300, y: 100, vy: 0, color: 'blue' });
  b.items.push({ x: 300, y: 100, vy: 0, color: 'blue' });
  sopro(a, 1, 0.1);
  Core.step(b, 0, 0.1);
  assert.ok(a.items[0].x > 300, 'empurrado para a direita');
  perto(a.items[0].vy, b.items[0].vy, 'vy');
  perto(a.items[0].y, b.items[0].y, 'y');
});

test('Dado sopro, Quando step 1x0.1 e 10x0.01, Então ângulo, energia e item iguais', () => {
  const a = novo();
  const b = novo();
  a.items.push({ x: 300, y: 100, vy: 0, color: 'teal' });
  b.items.push({ x: 300, y: 100, vy: 0, color: 'teal' });
  sopro(a, 1, 0.1);
  for (let i = 0; i < 10; i++) sopro(b, 1, 0.01);
  perto(a.blades.angle, b.blades.angle, 'ângulo');
  perto(a.blades.energy, b.blades.energy, 'energia');
  perto(a.items[0].x, b.items[0].x, 'x');
  perto(a.items[0].y, b.items[0].y, 'y');
});

test('Dado input número, Quando step(g,1,dt), Então igual a step(g,{move:1},dt)', () => {
  const a = novo();
  const b = novo();
  Core.step(a, 1, 0.3);
  Core.step(b, { move: 1 }, 0.3);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
});

test('Dado status over, Quando sopra, Então pás e energia não mudam', () => {
  const g = novo();
  g.status = 'over';
  sopro(g, 1, 1);
  assert.deepEqual(g.blades, { angle: 0, energy: 1 });
});

test('Dado um item empurrado para fora do mapa, Quando step, Então some sem ponto e sem tirar vida', () => {
  const g = novo();
  g.blades.angle = 1;
  g.items.push({ x: Core.WIDTH + Core.ITEM_RADIUS - 0.1, y: 100, vy: 0, color: 'navy' });
  g.items.push({ x: -Core.ITEM_RADIUS + 0.1, y: 100, vy: 0, color: 'navy' });
  sopro(g, 1, 0.1);
  assert.equal(g.items.length, 1, 'só o da esquerda (empurrado para a direita) fica');
  assert.equal(g.score, 0);
  assert.equal(g.lives, Core.START_LIVES);
});

// ---------- Rodada 5: previsão (predictLanding) e combo ----------
const noAr = (g, x, y, color) => { const it = { x, y, vy: 0, color: color || 'blue' }; g.items.push(it); return it; };
const pega = (g, color) => { g.items.push({ x: g.basket.x, y: Core.BASKET_Y, vy: 0, color }); Core.step(g, 0, Core.STEP_DT); };

test('Dado item no ar e pás em 0, Quando predictLanding, Então termina com o x do item e y = BASKET_Y', () => {
  const g = novo(); const it = noAr(g, 100, 50);
  const p = Core.predictLanding(g, it, 0);
  perto(p.x, 100); perto(p.y, Core.BASKET_Y);
  const last = p.points[p.points.length - 1];
  perto(last.x, 100); perto(last.y, Core.BASKET_Y);
});

test('Dado a mesma entrada de pás, Quando predictLanding e step até y >= BASKET_Y, Então o x previsto bate', () => {
  const g = novo(); const it = noAr(g, 300, 50);
  const p = Core.predictLanding(g, it, 1);
  const sim = novo(); sim.basket.x = 5000; // cesta longe: só observa o item
  sim.basket.x = 40; const si = noAr(sim, 300, 50);
  while (si.y < Core.BASKET_Y) Core.step(sim, { blades: 1 }, Core.STEP_DT);
  perto(p.x, si.x); assert.ok(p.x > 300, 'o vento empurrou');
});

test('Dado a previsão, Quando roda, Então é pura: game, item e blades intactos e rng não chamado', () => {
  let calls = 0; const g = criar(() => { calls++; return 0.5; });
  const it = noAr(g, 200, 20);
  const antes = JSON.stringify([g, it]);
  Core.predictLanding(g, it, 1);
  assert.equal(JSON.stringify([g, it]), antes); assert.equal(calls, 0);
});

test('Dado a cesta embaixo, Quando predictLanding, Então inside, outside ou side', () => {
  const g = novo(); const bx = g.basket.x; const reach = Core.BASKET_WIDTH / 2 + Core.ITEM_RADIUS;
  assert.equal(Core.predictLanding(g, noAr(g, bx + reach - 1, 50), 0).result, 'inside');
  assert.equal(Core.predictLanding(g, noAr(g, bx + reach + 1, 50), 0).result, 'outside');
  assert.equal(Core.predictLanding(g, noAr(g, Core.WIDTH - 5, 50), 1).result, 'side');
});

test('Dado item abaixo da cesta ou item acima, Quando predictLanding, Então null ou pontos crescentes em y', () => {
  const g = novo();
  assert.equal(Core.predictLanding(g, noAr(g, 100, Core.BASKET_Y), 0), null);
  const it = noAr(g, 100, 50); const p = Core.predictLanding(g, it, 0);
  assert.deepEqual(p.points[0], { x: 100, y: 50 });
  for (let i = 1; i < p.points.length; i++) assert.ok(p.points[i].y > p.points[i - 1].y);
});

test('Dado o início e um restart, Então streak 0 e multiplier 1', () => {
  const g = novo(); assert.equal(g.streak, 0); assert.equal(g.multiplier, 1);
  pega(g, 'blue'); Core.restart(g); assert.equal(g.streak, 0); assert.equal(g.multiplier, 1); assert.equal(g.blooms, 0);
});

test('Dado 3 da mesma cor seguidas, Quando a 3ª é pega, Então floresce e a sequência de cor zera; outra cor recomeça em 1', () => {
  const g = novo();
  pega(g, 'blue'); pega(g, 'blue'); assert.equal(g.blooms, 0); assert.equal(g.run, 2);
  pega(g, 'blue'); assert.equal(g.blooms, 1); assert.equal(g.run, 0);
  pega(g, 'blue'); pega(g, 'teal'); assert.equal(g.run, 1); assert.equal(g.blooms, 1);
});

test('Dado o streak, Então multiplier = min(4, 1 + floor(streak/3)) e o ponto usa o multiplicador de antes da pega', () => {
  const g = novo();
  for (let i = 0; i < 3; i++) pega(g, i % 2 ? 'teal' : 'blue');
  assert.equal(g.score, 3); assert.equal(g.streak, 3); assert.equal(g.multiplier, 2);
  pega(g, 'navy'); assert.equal(g.score, 5);
  for (let i = 0; i < 20; i++) pega(g, i % 2 ? 'teal' : 'blue');
  assert.equal(g.multiplier, 4);
});

test('Dado streak, Quando perde no chão, Então zera streak e run; sair pela lateral não mexe; rng não é chamado', () => {
  let calls = 0; const g = criar(() => { calls++; return 0.5; });
  pega(g, 'blue'); pega(g, 'teal'); const n = calls;
  g.items.push({ x: -1000, y: 100, vy: 0, color: 'blue' }); Core.step(g, 0, Core.STEP_DT);
  assert.equal(g.streak, 2); assert.equal(g.lives, 3);
  g.items.push({ x: 20, y: Core.HEIGHT, vy: 0, color: 'blue' }); g.basket.x = 600; Core.step(g, 0, Core.STEP_DT);
  assert.equal(g.streak, 0); assert.equal(g.multiplier, 1); assert.equal(g.run, 0); assert.equal(g.lives, 2);
  assert.equal(calls, n);
});

test('Dado status over, Quando step, Então o combo não muda', () => {
  const g = novo(); pega(g, 'blue'); g.status = 'over';
  const antes = [g.streak, g.run, g.blooms]; g.items.push({ x: g.basket.x, y: Core.BASKET_Y, vy: 0, color: 'blue' }); Core.step(g, 0, Core.STEP_DT);
  assert.deepEqual([g.streak, g.run, g.blooms], antes);
});

// ---------- Rodada 6: pedras, níveis, rajadas e horizonte ----------
const seq = sequencia;
const pedra = (g, x, y) => { const it = { x, y, vy: 0, color: null, type: 'rock' }; g.items.push(it); return it; };
const passo = (g) => Core.step(g, 0, Core.STEP_DT);

test('Dado rng constante 0.5 e rockChance(1)=0.1, Quando spawnItem, Então nasce flower; rng 0 nasce rock e 0.999 flower', () => {
  assert.equal(Core.rockChance(1), 0.1);
  const g = novo(); Core.spawnItem(g);
  assert.equal(g.items[0].type, 'flower');
  const r = criar(() => 0); Core.spawnItem(r);
  assert.equal(r.items[0].type, 'rock');
  const f = criar(() => 0.999); Core.spawnItem(f);
  assert.equal(f.items[0].type, 'flower');
});

test('Dado a sequência 0.9, 0.5, 0.25, Quando spawnItem, Então a ordem do rng é tipo, cor, x e a mesma sequência dá o mesmo item', () => {
  const nasce = () => { const g = criar(seq([0.9, 0.5, 0.25])); Core.spawnItem(g); return g.items[0]; };
  const it = nasce();
  assert.equal(it.type, 'flower');
  assert.equal(it.color, 'teal');
  assert.equal(it.x, Core.ITEM_RADIUS + 0.25 * (Core.WIDTH - 2 * Core.ITEM_RADIUS));
  assert.deepEqual(nasce(), it);
});

test('Dado combo ativo, Quando uma pedra cai na cesta, Então -1 vida, combo zerado, score igual e a pedra sai', () => {
  const g = novo();
  pega(g, 'blue'); pega(g, 'teal');
  const score = g.score;
  assert.ok(g.streak > 0);
  pedra(g, g.basket.x, Core.BASKET_Y); passo(g);
  assert.equal(g.lives, Core.START_LIVES - 1);
  assert.equal(g.streak, 0); assert.equal(g.multiplier, 1); assert.equal(g.run, 0);
  assert.equal(g.score, score);
  assert.equal(g.items.length, 0);
});

test('Dado vidas 1, Quando uma pedra cai na cesta, Então vidas 0 e over', () => {
  const g = novo(); g.lives = 1;
  pedra(g, g.basket.x, Core.BASKET_Y); passo(g);
  assert.equal(g.lives, 0); assert.equal(g.status, 'over');
});

test('Dado pedra que chega ao chão, Quando passa de HEIGHT, Então some sem custar vida nem zerar a sequência; flor perdida ainda custa vida', () => {
  const g = novo();
  pega(g, 'blue');
  const streak = g.streak;
  pedra(g, 50, Core.HEIGHT); passo(g);
  assert.equal(g.lives, Core.START_LIVES);
  assert.equal(g.streak, streak);
  assert.equal(g.items.length, 0);
  g.items.push({ x: 50, y: Core.HEIGHT, vy: 0, color: 'blue' }); passo(g);
  assert.equal(g.lives, Core.START_LIVES - 1);
});

test('Dado flores pegas, Quando se contam, Então nível = 1 + floor(pegas/5) com teto 10; pedra e flor perdida não contam; nunca desce; restart volta', () => {
  const g = novo();
  for (let i = 0; i < 4; i++) pega(g, 'blue');
  assert.equal(g.level, 1);
  pega(g, 'teal');
  assert.equal(g.level, 2);
  pedra(g, g.basket.x, Core.BASKET_Y); passo(g);
  g.items.push({ x: 50, y: Core.HEIGHT, vy: 0, color: 'blue' }); passo(g);
  assert.equal(g.level, 2);
  assert.equal(g.caught, 5);
  const h = novo(); h.lives = 1000;
  let anterior = 1;
  for (let i = 0; i < 60; i++) { pega(h, 'blue'); assert.ok(h.level >= anterior); anterior = h.level; }
  assert.equal(h.level, 10);
  g.status = 'over'; Core.restart(g);
  assert.equal(g.level, 1); assert.equal(g.caught, 0);
});

test('Dado nível 1, Quando leio a dificuldade, Então gravidade 320, intervalo 1.2 e rockChance 0.1 como antes', () => {
  assert.equal(Core.gravityFor(1), 320);
  assert.equal(Core.intervalFor(1), 1.2);
  assert.equal(Core.rockChance(1), 0.1);
});

test('Dado os níveis de 1 a 10, Quando a dificuldade sobe, Então gravidade e pedras nunca diminuem, o intervalo nunca aumenta, com teto e piso', () => {
  for (let l = 2; l <= 10; l++) {
    assert.ok(Core.gravityFor(l) >= Core.gravityFor(l - 1));
    assert.ok(Core.rockChance(l) >= Core.rockChance(l - 1));
    assert.ok(Core.intervalFor(l) <= Core.intervalFor(l - 1));
  }
  assert.ok(Core.gravityFor(10) > Core.gravityFor(1));
  assert.ok(Core.rockChance(10) > Core.rockChance(1));
  assert.ok(Core.intervalFor(10) < Core.intervalFor(1));
  assert.ok(Core.rockChance(10) <= 0.5, 'teto de pedras');
  assert.ok(Core.intervalFor(10) >= 0.4, 'piso do intervalo');
  assert.ok(Core.gravityFor(10) <= 800, 'teto da gravidade');
});

test('Dado o nível 2, Quando um item cai, Então cai mais rápido que no nível 1 (a dificuldade vale de verdade no passo)', () => {
  const a = novo(); const b = novo(); b.level = 2;
  noAr(a, 100, 50); noAr(b, 100, 50);
  Core.step(a, 0, 0.3); Core.step(b, 0, 0.3);
  assert.ok(b.items[0].y > a.items[0].y);
});

test('Dado níveis 1 e 2, Quando gustAt, Então 0; do 3 em diante a rajada é determinística pelo tempo e step 1x0.1 = 10x0.01', () => {
  const g = novo();
  assert.equal(Core.gustAt(g), 0);
  g.level = 2; g.time = 1; assert.equal(Core.gustAt(g), 0);
  g.level = 3;
  const valores = [0, 0.5, 1, 1.5, 2, 3].map((t) => { g.time = t; return Core.gustAt(g); });
  assert.ok(valores.some((v) => v !== 0));
  g.time = 1; assert.equal(Core.gustAt(g), Core.gustAt(g), 'pura');
  const a = novo(); const b = novo();
  a.level = 3; b.level = 3;
  noAr(a, 300, 20); noAr(b, 300, 20);
  Core.step(a, 0, 0.1);
  for (let i = 0; i < 10; i++) Core.step(b, 0, 0.01);
  perto(a.items[0].x, b.items[0].x, 'x'); perto(a.items[0].y, b.items[0].y, 'y');
});

test('Dado gustAt, Quando é chamada, Então não chama o rng', () => {
  let c = 0; const g = criar(() => { c++; return 0.5; });
  g.level = 5; g.time = 2; Core.gustAt(g);
  assert.equal(c, 0);
});

test('Dado horizonFor, Quando o nível sobe, Então encurta e o nível 1 não corta a previsão de hoje', () => {
  assert.equal(Core.horizonFor(1), Infinity);
  for (let l = 2; l <= 10; l++) assert.ok(Core.horizonFor(l) <= Core.horizonFor(l - 1));
  assert.ok(Core.horizonFor(10) < Core.horizonFor(1));
  assert.ok(Core.horizonFor(10) > 0);
});

test('Dado nível alto, Quando predictLanding de um item no alto, Então corta no horizonte e marca truncated; no nível 1 não corta', () => {
  const g = novo(); g.level = 10;
  const it = noAr(g, 300, -14);
  const p = Core.predictLanding(g, it, 0);
  assert.equal(p.truncated, true);
  const ultimo = p.points[p.points.length - 1];
  assert.ok(ultimo.y < Core.BASKET_Y);
  assert.ok((p.points.length - 1) * Core.STEP_DT <= Core.horizonFor(10) + 1e-9);
  const h = novo();
  const q = Core.predictLanding(h, noAr(h, 300, -14), 0);
  assert.ok(!q.truncated);
  assert.equal(q.y, Core.BASKET_Y);
});

test('Dado subir de nível, Quando a pega acontece, Então o rng não é chamado e os outros itens em queda não mudam', () => {
  let c = 0;
  const mk = () => { const g = criar(() => { c++; return 0.5; }); g.caught = 4; return g; };
  const a = mk(); const b = mk();
  noAr(a, 100, 100); noAr(b, 100, 100);
  a.items.push({ x: a.basket.x, y: Core.BASKET_Y, vy: 0, color: 'blue' });
  passo(a); passo(b);
  assert.equal(a.level, 2);
  assert.equal(c, 0);
  assert.deepEqual(a.items[0], b.items[0]);
});

test('Dado status over, Quando step com nível alto, Então time e itens não mudam', () => {
  const g = novo(); g.level = 5; g.status = 'over'; noAr(g, 10, 10);
  const antes = JSON.stringify(g);
  Core.step(g, 0, 1);
  assert.equal(JSON.stringify(g), antes);
});

// ---------- Rodada 10: estado 'ready', primeiro item e acabamento ----------
test('Dado createGame, Quando step em ready, Então nada nasce, cai ou sorteia; startGame só vai de ready a playing', () => {
  let calls = 0; const g = Core.createGame(() => { calls++; return 0.5; });
  assert.equal(g.status, 'ready');
  const antes = JSON.stringify(g);
  Core.step(g, { move: 1, blades: 1 }, 5);
  assert.equal(JSON.stringify(g), antes); assert.equal(calls, 0);
  Core.startGame(g); assert.equal(g.status, 'playing');
  g.status = 'over'; Core.startGame(g); assert.equal(g.status, 'over');
  g.status = 'paused'; Core.startGame(g); assert.equal(g.status, 'paused');
});

test('Dado um jogo over, Quando restart, Então volta a ready mantendo recorde e rng', () => {
  const g = novo(); const rng = g.rng; g.best = 8; g.status = 'over';
  Core.restart(g);
  assert.equal(g.status, 'ready'); assert.equal(g.best, 8); assert.equal(g.rng, rng);
});

test('Dado startGame, Quando passa FIRST_SPAWN_DELAY, Então o 1º item só nasce depois, sem rng antes, e ninguém perde vida em 4,2 s', () => {
  let calls = 0; const g = Core.createGame(() => { calls++; return 0.95; });
  Core.startGame(g);
  assert.equal(Core.FIRST_SPAWN_DELAY, 2.5);
  for (let t = 0; t < 2.4; t += 0.1) Core.step(g, 0, 0.1);
  assert.equal(g.items.length, 0); assert.equal(calls, 0);
  Core.step(g, 0, 0.2);
  assert.equal(g.items.length, 1); assert.ok(calls > 0);
  for (let t = 0; t < 1.6; t += 0.1) Core.step(g, 0, 0.1);
  assert.equal(g.lives, 3);
  assert.equal(g.status, 'playing');
});
