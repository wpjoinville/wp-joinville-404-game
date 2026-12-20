const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../wp-joinville-404-game/assets/game-core.js');
// Ajuste de dado da rodada 10: o jogo nasce em 'ready'; os testes antigos assumem 'playing' sem espera do 1º item.
const criar = (rng, opts) => { const g = Core.createGame(rng, opts); Core.startGame(g); g.spawnTimer = 0; return g; };
const Input = require('../wp-joinville-404-game/assets/game-input.js');

const novo = () => criar(() => 0.5);
const rect = { left: 10, top: 20, width: 320, height: 240 }; // canvas desenhado a metade do tamanho (640x480)

test('Dado as setas e A/D, Quando inputFromKeys, Então move -1/-1/+1/+1 e esquerda+direita juntas = 0', () => {
  assert.equal(Input.inputFromKeys({ ArrowLeft: true }).move, -1);
  assert.equal(Input.inputFromKeys({ a: true }).move, -1);
  assert.equal(Input.inputFromKeys({ ArrowRight: true }).move, 1);
  assert.equal(Input.inputFromKeys({ d: true }).move, 1);
  assert.equal(Input.inputFromKeys({ ArrowLeft: true, ArrowRight: true }).move, 0);
  assert.equal(Input.inputFromKeys({ a: false }).move, 0);
});

test('Dado W/Q e S/E, Quando inputFromKeys, Então pás +1 e -1, e juntas = 0', () => {
  assert.equal(Input.inputFromKeys({ w: true }).blades, 1);
  assert.equal(Input.inputFromKeys({ q: true }).blades, 1);
  assert.equal(Input.inputFromKeys({ s: true }).blades, -1);
  assert.equal(Input.inputFromKeys({ e: true }).blades, -1);
  assert.equal(Input.inputFromKeys({ w: true, s: true }).blades, 0);
  assert.deepEqual(Input.inputFromKeys({}), { move: 0, blades: 0 });
});

test('Dado o jogo rodando, Quando P, Então alterna a pausa e com pausa o core não avança', () => {
  const g = novo();
  const state = { paused: false };
  g.items.push({ x: 100, y: 10, vy: 0, color: 'blue', type: 'flower' });
  Input.applyAction(Input.keyAction('p', g), state, g);
  assert.equal(state.paused, true);
  const antes = JSON.stringify(g);
  Core.step(g, { move: 1, blades: 1 }, Input.nextFrame(state, 16));
  assert.equal(JSON.stringify(g), antes, 'itens, relógio, pás e energia iguais');
  Input.applyAction(Input.keyAction('P', g), state, g);
  assert.equal(state.paused, false);
  Core.step(g, 0, Input.nextFrame(state, 100));
  assert.notEqual(JSON.stringify(g), antes);
});

test('Dado over, Quando Enter, espaço ou toque, Então reinicia (best mantido, rng intocado); em playing nada', () => {
  let chamadas = 0;
  const g = criar(() => { chamadas++; return 0.5; }, { best: 4 });
  const state = { paused: false };
  g.score = 3;
  for (const k of ['Enter', ' ', 'tap']) assert.equal(Input.keyAction(k, g), null, k);
  g.status = 'over'; g.best = 9; g.score = 5;
  for (const k of ['Enter', ' ', 'tap']) assert.equal(Input.keyAction(k, g), 'restart', k);
  Input.applyAction('restart', state, g);
  assert.equal(g.status, 'playing');
  assert.equal(g.score, 0);
  assert.equal(g.lives, 3);
  assert.equal(g.best, 9);
  assert.equal(chamadas, 0);
});

test('Dado um canvas escalado, Quando touchTargetX, Então x = (clientX-left)*WIDTH/width limitado a [0, WIDTH]', () => {
  assert.equal(Input.touchTargetX(10 + 160, rect), 320);
  assert.equal(Input.touchTargetX(10 + 80, rect), 160);
  assert.equal(Input.touchTargetX(-500, rect), 0);
  assert.equal(Input.touchTargetX(5000, rect), Core.WIDTH);
});

test('Dado o x tocado, Quando touchToMove, Então a cesta vai ao x com zona morta (move -1/0/+1)', () => {
  const basket = { x: 320 };
  assert.equal(Input.touchToMove(10 + 80, rect, basket), -1);
  assert.equal(Input.touchToMove(10 + 240, rect, basket), 1);
  assert.equal(Input.touchToMove(10 + 160 + 2, rect, basket), 0, 'dentro da zona morta');
});

test('Dado dois botões de pás, Quando dedos pressionam, Então pás -1/+1; soltar = 0; só aparecem em tela de toque', () => {
  const [esq, dir] = Input.BLADE_BUTTONS;
  assert.equal(esq.dir, -1);
  assert.equal(dir.dir, 1);
  const centro = (b) => ({ clientX: rect.left + (b.x + b.w / 2) / 2, clientY: rect.top + (b.y + b.h / 2) / 2 });
  assert.equal(Input.bladesFromTouches([centro(esq)], rect), -1);
  assert.equal(Input.bladesFromTouches([centro(dir)], rect), 1);
  assert.equal(Input.bladesFromTouches([centro(esq), centro(dir)], rect), 0);
  assert.equal(Input.bladesFromTouches([], rect), 0, 'soltou');
  const state = { touch: false };
  assert.deepEqual(Input.visibleButtons(state), []);
  Input.markTouch(state);
  assert.equal(Input.visibleButtons(state).length, 2);
});

test('Dado um dt bruto em ms, Quando nextFrame, Então vira segundos limitado a [0, 0.05]', () => {
  const s = { paused: false };
  assert.equal(Input.nextFrame(s, 16), 0.016);
  assert.equal(Input.nextFrame(s, 500), 0.05);
  assert.equal(Input.nextFrame(s, -30), 0);
});

test('Dado o jogo, Quando hudLines, Então traz pontos, vidas, nível, combo e recorde; em over traz o fim e como reiniciar', () => {
  const g = novo();
  g.score = 12; g.lives = 2; g.level = 3; g.multiplier = 2; g.best = 20;
  assert.deepEqual(Input.hudLines(g), ['Pontos 12', 'Vidas 2', 'Nível 3', 'Combo x2', 'Recorde 20']);
  g.status = 'over';
  const over = Input.hudLines(g);
  assert.ok(over.includes('Fim de jogo: 12 pontos'));
  assert.ok(over.includes('Enter, espaço ou toque para reiniciar'));
});

test('Dado ready, Quando Enter, espaço ou toque, Então a ação é start e o jogo começa; P não pausa em ready', () => {
  const g = Core.createGame(() => 0.5); const state = { paused: false };
  for (const k of ['Enter', ' ', 'tap']) assert.equal(Input.keyAction(k, g), 'start', k);
  assert.equal(Input.keyAction('p', g), null);
  Input.applyAction('start', state, g);
  assert.equal(g.status, 'playing');
});
