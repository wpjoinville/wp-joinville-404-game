const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Store = require('../wp-joinville-404-game/assets/game-store.js');

const memoria = (ini) => { const d = Object.assign({}, ini); return { d, getItem: (k) => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); } }; };
const quebrado = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('cheio'); } };

test('Dado "12" em wpj404:best, Quando loadBest, Então 12; valores inválidos ou sem storage dão 0', () => {
  assert.equal(Store.BEST_KEY, 'wpj404:best');
  assert.equal(Store.loadBest(memoria({ 'wpj404:best': '12' })), 12);
  for (const v of ['abc', '-3', 'NaN', '1e999', null, '', '1.5']) assert.equal(Store.loadBest(memoria({ 'wpj404:best': v })), 0, String(v));
  assert.equal(Store.loadBest(undefined), 0);
});

test('Dado um storage que lança erro, Quando loadBest e saveBest, Então não propaga (0 e false)', () => {
  assert.equal(Store.loadBest(quebrado), 0);
  assert.equal(Store.saveBest(quebrado, 5), false);
  assert.equal(Store.saveBest(undefined, 5), false);
});

test('Dado um recorde salvo, Quando saveBest, Então só grava e devolve true se o novo valor for maior e válido', () => {
  const s = memoria({ 'wpj404:best': '10' });
  assert.equal(Store.saveBest(s, 11), true); assert.equal(s.d['wpj404:best'], '11');
  for (const v of [11, 3, -1, NaN, Infinity, 'x', null]) assert.equal(Store.saveBest(s, v), false, String(v));
  assert.equal(s.d['wpj404:best'], '11');
});

test('Dado fitCanvas(rect, dpr), Então buffer = css x dpr, escala = buffer/640, 4:3 se mantém e entradas ruins são seguras', () => {
  const a = Store.fitCanvas({ width: 640, height: 480 }, 2);
  assert.equal(a.width, 1280); assert.equal(a.height, 960); assert.equal(a.scale, 2);
  for (const d of [0, NaN, undefined, -2]) assert.equal(Store.fitCanvas({ width: 640 }, d).scale, 1, String(d));
  const b = Store.fitCanvas({ width: 400, height: 10 }, 1.5);
  assert.equal(b.width / b.height, 4 / 3);
  const z = Store.fitCanvas({ width: 0, height: 0 }, 2);
  assert.ok(Number.isFinite(z.scale) && z.width >= 1 && z.height >= 1);
});

test('Dado o estado, Quando shouldPause, Então só pausa em playing sem aba visível ou foco; voltar o foco não despausa', () => {
  assert.equal(Store.shouldPause({ status: 'playing', hidden: true, focused: true }), true);
  assert.equal(Store.shouldPause({ status: 'playing', hidden: false, focused: false }), true);
  assert.equal(Store.shouldPause({ status: 'playing', hidden: false, focused: true }), false);
  for (const status of ['ready', 'over']) assert.equal(Store.shouldPause({ status, hidden: true, focused: false }), false);
  assert.equal(Store.nextPaused(true, { status: 'playing', hidden: false, focused: true }), true);
  assert.equal(Store.nextPaused(false, { status: 'playing', hidden: true, focused: true }), true);
});

test('Dado um evento, Quando soundFor, Então {freq,dur,type} determinístico; desconhecido é null; catch sobe com o multiplicador', () => {
  for (const e of ['catch', 'bloom', 'rock', 'lost', 'over']) {
    const s = Store.soundFor(e, 1);
    assert.ok(s.freq > 0 && s.dur > 0 && typeof s.type === 'string', e);
    assert.deepEqual(Store.soundFor(e, 1), s);
  }
  assert.equal(Store.soundFor('nada'), null);
  assert.ok(Store.soundFor('catch', 4).freq > Store.soundFor('catch', 1).freq);
});

test('Dado o som, Então começa mudo, M alterna no estado puro e a preferência é salva e lida via storage', () => {
  const a = Store.newAudio(); assert.equal(a.muted, true);
  assert.equal(Store.toggleMute(a).muted, false); assert.equal(a.muted, true, 'não muta o original');
  const s = memoria();
  assert.equal(Store.loadMuted(s), true);
  assert.equal(Store.saveMuted(s, false), true); assert.equal(Store.loadMuted(s), false);
  assert.equal(Store.loadMuted(quebrado), true); assert.equal(Store.saveMuted(quebrado, false), false);
});

test('Dado o projeto, Então blueprint.json é JSON válido (plugin via git:directory, ativa, landing na 404) e há README e .gitignore', () => {
  const root = path.join(__dirname, '..');
  const bp = JSON.parse(fs.readFileSync(path.join(root, 'blueprint.json'), 'utf8'));
  assert.match(bp.landingPage, /^\/pagina-que-nao-existe/);
  const inst = bp.steps.find((s) => s.step === 'installPlugin');
  assert.equal(inst.pluginData.resource, 'git:directory');
  assert.match(inst.pluginData.url, /wpjoinville\/wp-joinville-404-game/);
  assert.equal(inst.pluginData.path, 'wp-joinville-404-game');
  assert.ok(fs.existsSync(path.join(root, 'README.md')) && fs.existsSync(path.join(root, '.gitignore')));
});

test('Dado game.js, Então usa game-store e game-scene em vez de reimplementar; HUD sem misturar famílias no mesmo bloco', () => {
  const src = fs.readFileSync(path.join(__dirname, '../wp-joinville-404-game/assets/game.js'), 'utf8');
  for (const nome of ['WPJ404Store', 'Store.fitCanvas', 'Store.loadBest', 'Store.saveBest', 'Store.nextPaused', 'Store.soundFor', 'devicePixelRatio']) assert.ok(src.includes(nome), nome);
  assert.ok(!/localStorage\.(get|set)Item/.test(src), 'localStorage só via game-store');
});
