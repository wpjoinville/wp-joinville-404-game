// Só DOM, Canvas, teclado, toque e loop. Regras ficam em game-core.js e game-input.js.
(function () {
  'use strict';
  var canvas = document.getElementById('wpj404-canvas');
  var Core = window.WPJ404Core;
  var Input = window.WPJ404Input;
  var Scene = window.WPJ404Scene;
  var Store = window.WPJ404Store;
  if (!canvas || !Core || !Input || !Scene || !Store) return;
  var ctx = canvas.getContext('2d');
  var storage = null;
  try { storage = window.localStorage; } catch (e) { storage = null; }
  var game = Core.createGame(Math.random, { best: Store.loadBest(storage) });
  var state = { paused: false, touch: false };
  var audio = { muted: Store.loadMuted(storage) };
  var focused = true;
  var audioCtx = null;
  var keys = {};
  var touchX = null;
  var touchPoints = [];
  var last = 0;

  function action(key) {
    var a = Input.keyAction(key, game);
    if (a) Input.applyAction(a, state, game);
    return a;
  }

  function beep(event) {
    var s = Store.soundFor(event, game.multiplier);
    if (!s || audio.muted) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = s.type; o.frequency.value = s.freq; g.gain.value = 0.05;
      o.connect(g); g.connect(audioCtx.destination);
      o.start(); o.stop(audioCtx.currentTime + s.dur);
    } catch (err) { /* som é opcional */ }
  }

  function fit() {
    var f = Store.fitCanvas(canvas.getBoundingClientRect(), window.devicePixelRatio);
    if (canvas.width !== f.width || canvas.height !== f.height) { canvas.width = f.width; canvas.height = f.height; }
    ctx.setTransform(f.scale, 0, 0, f.scale, 0, 0);
  }
  window.addEventListener('resize', fit);
  window.addEventListener('blur', function () { focused = false; });
  window.addEventListener('focus', function () { focused = true; });

  window.addEventListener('keydown', function (e) {
    if (e.key.toLowerCase() === 'm') {
      audio = Store.toggleMute(audio); Store.saveMuted(storage, audio.muted); beep('catch'); return;
    }
    keys[e.key] = true;
    if (action(e.key) || e.key.indexOf('Arrow') === 0 || e.key === ' ') e.preventDefault();
  });
  window.addEventListener('keyup', function (e) { delete keys[e.key]; });

  function readTouches(e) {
    state.touch = true;
    touchPoints = Array.prototype.slice.call(e.touches);
    var rect = canvas.getBoundingClientRect();
    var blades = Input.bladesFromTouches(touchPoints, rect);
    var onButton = touchPoints.filter(function (p) { return Input.bladesFromTouches([p], rect) === 0; });
    touchX = onButton.length ? onButton[0].clientX : null;
    if (e.type === 'touchstart') action('tap');
    e.preventDefault();
    return blades;
  }
  ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (t) {
    canvas.addEventListener(t, readTouches, { passive: false });
  });

  function currentInput() {
    var input = Input.inputFromKeys(keys);
    var rect = canvas.getBoundingClientRect();
    if (touchX !== null) input.move = Input.touchToMove(touchX, rect, game.basket);
    var tb = Input.bladesFromTouches(touchPoints, rect);
    if (tb) input.blades = tb;
    return input;
  }

  var P = Scene.palette;
  var A = Scene.accents;
  var F = Scene.fonts;
  var W = Core.WIDTH;
  var H = Core.HEIGHT;
  var spin = 0;
  var clock = 0;
  var bloomsSeen = 0;
  var bloomStart = -99;

  function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); }

  function drawRiver() {
    ctx.fillStyle = P.blue;
    ctx.beginPath(); ctx.moveTo(0, H);
    for (var x = 0; x <= W; x += 16) ctx.lineTo(x, Scene.riverY(clock, x));
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.teal; ctx.lineWidth = 3; ctx.beginPath();
    for (var x2 = 0; x2 <= W; x2 += 16) {
      var y = Scene.riverY(clock, x2) + 14;
      if (x2) ctx.lineTo(x2, y); else ctx.moveTo(x2, y);
    }
    ctx.stroke(); ctx.lineWidth = 1;
  }

  function drawHouses() {
    Scene.houseLayout(W).slice(0, 3).forEach(function (h) {
      ctx.lineWidth = 3; ctx.strokeStyle = P.navy;
      ctx.fillStyle = A.white; ctx.fillRect(h.x, h.y, h.w, h.h); ctx.strokeRect(h.x, h.y, h.w, h.h);
      ctx.fillStyle = P.teal; ctx.fillRect(h.x + h.w * 0.12, h.y + h.h * 0.15, h.w * 0.22, h.h * 0.25);
      ctx.fillRect(h.x + h.w * 0.66, h.y + h.h * 0.15, h.w * 0.22, h.h * 0.25);
      ctx.fillStyle = P.blue; ctx.fillRect(h.x + h.w * 0.4, h.y + h.h * 0.55, h.w * 0.2, h.h * 0.45);
      ctx.beginPath(); ctx.moveTo(h.x, h.y + h.h * 0.5); ctx.lineTo(h.x + h.w, h.y + h.h * 0.5);
      ctx.moveTo(h.x + h.w / 2, h.y); ctx.lineTo(h.x + h.w / 2, h.y + h.h * 0.5);
      ctx.moveTo(h.x, h.y + h.h * 0.5); ctx.lineTo(h.x + h.w * 0.4, h.y + h.h * 0.15);
      ctx.moveTo(h.x + h.w, h.y + h.h * 0.5); ctx.lineTo(h.x + h.w * 0.6, h.y + h.h * 0.15);
      ctx.stroke();
      ctx.fillStyle = P.navy;
      ctx.beginPath(); ctx.moveTo(h.x - 8, h.y); ctx.lineTo(h.x + h.w / 2, h.y - 30); ctx.lineTo(h.x + h.w + 8, h.y); ctx.closePath(); ctx.fill();
    });
    ctx.lineWidth = 1;
  }

  function drawWindmill() {
    var cx = 540, cy = 130, r = 62;
    ctx.fillStyle = P.navy; ctx.strokeStyle = P.text; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx - 34, Scene.HORIZON); ctx.lineTo(cx - 16, cy + 6); ctx.lineTo(cx + 16, cy + 6); ctx.lineTo(cx + 34, Scene.HORIZON); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.blue; ctx.beginPath(); ctx.moveTo(cx - 22, cy + 6); ctx.lineTo(cx, cy - 26); ctx.lineTo(cx + 22, cy + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = P.teal; ctx.fillRect(cx - 8, Scene.HORIZON - 30, 16, 30);
    var tips = Scene.bladeTips(cx, cy, r, spin);
    tips.forEach(function (t) {
      var side = { x: -(t.y - cy) * 0.22, y: (t.x - cx) * 0.22 };
      ctx.fillStyle = P.blue; ctx.strokeStyle = P.navy; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(t.x + side.x, t.y + side.y); ctx.lineTo(t.x - side.x, t.y - side.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    circle(cx, cy, 15, P.bg); ctx.strokeStyle = P.navy; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = P.navy; ctx.font = 'bold 15px ' + F.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('W', cx, cy + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineWidth = 1;
  }

  function drawFlower(it) {
    var f = Scene.flowerPetals(it);
    f.petals.forEach(function (p) { circle(it.x + p.x, it.y + p.y, p.r, f.fill); });
    circle(it.x, it.y, 4, f.center);
  }

  function drawRock(it) {
    ctx.fillStyle = A.stone; ctx.strokeStyle = P.text;
    ctx.beginPath(); ctx.moveTo(it.x - 13, it.y + 8); ctx.lineTo(it.x - 8, it.y - 10); ctx.lineTo(it.x + 6, it.y - 12); ctx.lineTo(it.x + 14, it.y + 4); ctx.lineTo(it.x + 6, it.y + 11); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Fritz e a cesta em proporção a BASKET_WIDTH; cabe inteiro acima do fim do mapa (BASKET_Y + 34k <= HEIGHT).
  function drawFritz() {
    var x = game.basket.x, y = game.basket.y, hw = Core.BASKET_WIDTH / 2, k = Core.BASKET_WIDTH / 72;
    ctx.fillStyle = P.teal; ctx.strokeStyle = P.navy; ctx.lineWidth = 2;
    ctx.fillRect(x - hw - 8 * k, y + 14 * k, Core.BASKET_WIDTH + 16 * k, 20 * k); ctx.strokeRect(x - hw - 8 * k, y + 14 * k, Core.BASKET_WIDTH + 16 * k, 20 * k);
    ctx.fillStyle = P.navy;
    for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x - hw + i * 16 * k, y + 14 * k); ctx.lineTo(x - hw + i * 16 * k + 6 * k, y + 8 * k); ctx.lineTo(x - hw + i * 16 * k + 12 * k, y + 14 * k); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = P.teal; ctx.fillRect(x + hw - 4 * k, y + 18 * k, 26 * k, 14 * k); ctx.strokeRect(x + hw - 4 * k, y + 18 * k, 26 * k, 14 * k);
    circle(x + hw + 4 * k, y + 16 * k, 6 * k, P.bg); circle(x + hw + 5 * k, y + 16 * k, 2.5 * k, P.text);
    ctx.fillStyle = P.navy; ctx.fillRect(x + hw + 16 * k, y + 23 * k, 4 * k, 2 * k);
    ctx.fillStyle = A.wicker; ctx.strokeStyle = P.text;
    ctx.beginPath(); ctx.moveTo(x - hw, y); ctx.lineTo(x + hw, y); ctx.lineTo(x + hw - 8 * k, y + 16 * k); ctx.lineTo(x - hw + 8 * k, y + 16 * k); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - hw + 3 * k, y + 7 * k); ctx.lineTo(x + hw - 3 * k, y + 7 * k); ctx.stroke();
    ctx.lineWidth = 1;
  }

  function drawPrediction() {
    ctx.strokeStyle = P.text; ctx.setLineDash([4, 6]);
    game.items.forEach(function (it) {
      if (it.type === 'rock') return;
      var p = Core.predictLanding(game, it, game.blades.angle);
      if (!p) return;
      ctx.beginPath(); ctx.moveTo(it.x, it.y);
      (p.points || []).forEach(function (q) { ctx.lineTo(q.x, q.y); });
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  // HUD: uma família por tipo. Rótulo em Inter, número em IBM Plex Mono, cada um no seu bloco de texto.
  function labelValue(line, x, y) {
    var cut = line.lastIndexOf(' ');
    var label = line.slice(0, cut + 1), value = line.slice(cut + 1);
    ctx.font = '600 14px ' + F.sans; ctx.fillText(label, x, y);
    var w = ctx.measureText(label).width;
    ctx.font = '600 14px ' + F.mono; ctx.fillText(value, x + w, y);
  }

  function banner(title, hint) {
    ctx.fillStyle = P.bg; ctx.globalAlpha = 0.9; ctx.fillRect(0, H / 2 - 60, W, 120); ctx.globalAlpha = 1;
    ctx.fillStyle = P.navy; ctx.textAlign = 'center';
    ctx.font = 'italic 32px ' + F.serif; ctx.fillText(title, W / 2, H / 2 - 8);
    ctx.font = '15px ' + F.sans; ctx.fillText(hint, W / 2, H / 2 + 28);
    ctx.textAlign = 'left';
  }

  function drawHud() {
    ctx.fillStyle = P.text;
    var lines = Input.hudLines(game);
    lines.slice(0, 5).forEach(function (line, i) { labelValue(line, 12, 24 + i * 18); });
    ctx.fillStyle = P.teal; ctx.fillRect(12, H - 14, 100, 6);
    ctx.fillStyle = P.blue; ctx.fillRect(12, H - 14, 100 * game.blades.energy, 6);
    ctx.strokeStyle = P.navy; ctx.strokeRect(12, H - 14, 100, 6);
    ctx.fillStyle = P.text; ctx.font = '12px ' + F.sans; ctx.fillText(audio.muted ? 'Som desligado (M)' : 'Som ligado (M)', 124, H - 7);
    Input.visibleButtons(state).forEach(function (b) {
      ctx.fillStyle = P.navy; ctx.globalAlpha = 0.85; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.globalAlpha = 1;
      ctx.fillStyle = P.bg; ctx.font = 'bold 28px ' + F.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.dir < 0 ? '\u21B6' : '\u21B7', b.x + b.w / 2, b.y + b.h / 2); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    });
    if (game.status === 'ready') banner('Moinho de Ventos', 'Toque, Enter ou espaço para começar');
    else if (state.paused) banner('Pausado', 'Pressione P para continuar');
    else if (game.status === 'over') banner(lines[5], lines[6]);
  }

  function draw() {
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
    drawWindmill();
    drawHouses();
    drawRiver();
    drawPrediction();
    game.items.forEach(function (it) { if (it.type === 'rock') drawRock(it); else drawFlower(it); });
    drawFritz();
    ctx.fillStyle = P.teal;
    Scene.bloomParticles(game, clock - bloomStart).forEach(function (p) {
      ctx.globalAlpha = p.alpha; circle(p.x, p.y, 4, P.blue); ctx.globalAlpha = 1;
    });
    drawHud();
  }

  function frame(now) {
    var dt = Input.nextFrame(state, last ? now - last : 0);
    last = now;
    var before = game.status, score0 = game.score, lives0 = game.lives, blooms0 = game.blooms;
    state.paused = Store.nextPaused(state.paused, { status: game.status, hidden: document.hidden, focused: focused });
    Core.step(game, currentInput(), dt);
    if (game.blooms > blooms0) beep('bloom'); else if (game.score > score0) beep('catch');
    if (game.lives < lives0) beep(game.status === 'over' ? 'over' : 'lost');
    clock += dt;
    spin += Scene.windmillAngle(game, dt);
    if (game.blooms > bloomsSeen) bloomStart = clock;
    bloomsSeen = game.blooms;
    if (before === 'playing' && game.status === 'over') Store.saveBest(storage, game.best);
    draw();
    requestAnimationFrame(frame);
  }
  fit();
  requestAnimationFrame(frame);
})();
