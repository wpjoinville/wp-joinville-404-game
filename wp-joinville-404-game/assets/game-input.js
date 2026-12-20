(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./game-core.js'));
  else root.WPJ404Input = factory(root.WPJ404Core);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  var MAX_DT = 0.05;
  var DEAD_ZONE = 8;
  var BLADE_BUTTONS = [
    { dir: -1, x: 8, y: 340, w: 64, h: 64 },
    { dir: 1, x: 568, y: 340, w: 64, h: 64 }
  ];

  function down(keys, names) {
    return Object.keys(keys).some(function (k) { return keys[k] && names.indexOf(k.toLowerCase()) !== -1; });
  }

  function axis(keys, minus, plus) {
    return (down(keys, plus) ? 1 : 0) - (down(keys, minus) ? 1 : 0);
  }

  function inputFromKeys(keys) {
    return {
      move: axis(keys, ['arrowleft', 'a'], ['arrowright', 'd']),
      blades: axis(keys, ['s', 'e'], ['w', 'q'])
    };
  }

  // Ações: 'start' (Enter, espaço ou toque em 'ready'), 'pause' (tecla P), 'restart' (Enter, espaço ou toque, só com status 'over').
  function keyAction(key, game) {
    var k = String(key).toLowerCase();
    if (game.status === 'ready') return k === 'enter' || k === ' ' || k === 'tap' ? 'start' : null;
    if (k === 'p' && game.status !== 'over') return 'pause';
    if ((k === 'enter' || k === ' ' || k === 'tap') && game.status === 'over') return 'restart';
    return null;
  }

  function applyAction(action, state, game) {
    if (action === 'pause') state.paused = !state.paused;
    if (action === 'start') Core.startGame(game);
    if (action === 'restart') { Core.restart(game); Core.startGame(game); state.paused = false; }
  }

  // dtRaw em milissegundos; devolve segundos limitados, ou 0 em pausa.
  function nextFrame(state, dtRaw) {
    if (state.paused) return 0;
    return Math.min(Math.max(dtRaw, 0) / 1000, MAX_DT);
  }

  function touchTargetX(clientX, rect) {
    var x = (clientX - rect.left) * Core.WIDTH / rect.width;
    return Math.min(Math.max(x, 0), Core.WIDTH);
  }

  // Decisão: o toque define um x alvo; a cesta anda até ele, com zona morta (sem tremer).
  function touchToMove(clientX, rect, basket) {
    var dx = touchTargetX(clientX, rect) - basket.x;
    return Math.abs(dx) <= DEAD_ZONE ? 0 : Math.sign(dx);
  }

  function bladesFromTouches(points, rect) {
    var dirs = {};
    points.forEach(function (p) {
      var x = (p.clientX - rect.left) * Core.WIDTH / rect.width;
      var y = (p.clientY - rect.top) * Core.HEIGHT / rect.height;
      BLADE_BUTTONS.forEach(function (b) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) dirs[b.dir] = true;
      });
    });
    return (dirs[1] ? 1 : 0) - (dirs[-1] ? 1 : 0);
  }

  function markTouch(state) { state.touch = true; }
  function visibleButtons(state) { return state.touch ? BLADE_BUTTONS : []; }

  function hudLines(game) {
    var lines = ['Pontos ' + game.score, 'Vidas ' + game.lives, 'Nível ' + game.level,
      'Combo x' + game.multiplier, 'Recorde ' + game.best];
    if (game.status === 'over') {
      lines.push('Fim de jogo: ' + game.score + ' pontos', 'Enter, espaço ou toque para reiniciar');
    }
    return lines;
  }

  return {
    inputFromKeys: inputFromKeys, keyAction: keyAction, applyAction: applyAction, nextFrame: nextFrame,
    touchTargetX: touchTargetX, touchToMove: touchToMove, bladesFromTouches: bladesFromTouches,
    markTouch: markTouch, visibleButtons: visibleButtons, hudLines: hudLines,
    BLADE_BUTTONS: BLADE_BUTTONS, MAX_DT: MAX_DT, DEAD_ZONE: DEAD_ZONE
  };
});
