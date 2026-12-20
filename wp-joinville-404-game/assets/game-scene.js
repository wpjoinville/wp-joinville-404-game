(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WPJ404Scene = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var TAU = Math.PI * 2;
  var ITEM_RADIUS = 14;
  var palette = { bg: '#EFF2FF', text: '#1E1E1E', blue: '#3858E9', navy: '#204184', teal: '#89D0C0' };
  // Cores de apoio (fora do tema): pedra, vime da cesta, madeira clara.
  var accents = { stone: '#8A8F9C', wicker: '#C99A5B', white: '#FFFFFF' };
  var fonts = {
    sans: 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
    serif: '"EB Garamond", Georgia, "Times New Roman", serif',
    mono: '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace'
  };
  var SPIN_BASE = 0.8;
  var SPIN_WIND = 2.4;
  var RIVER_MIN = 392;
  var RIVER_MAX = 408;
  var HORIZON = 372;
  var HOUSE_W = 96;
  var BLOOM_LIFE = 1.2;
  var BLOOM_COUNT = 12;
  var BLOOM_SPEED = 90;

  // Ângulo ganho em t segundos: sopro (angle) muda a velocidade e até o sentido.
  function windmillAngle(game, t) { return (SPIN_BASE + SPIN_WIND * game.blades.angle) * t; }

  function bladeTips(cx, cy, r, angle) {
    var tips = [];
    for (var k = 0; k < 4; k++) {
      var a = angle + k * TAU / 4;
      tips.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
    return tips;
  }

  function houseLayout(width) {
    var n = Math.max(2, Math.floor(width / 160));
    var slot = width / n;
    var w = Math.min(HOUSE_W, slot - 16);
    var houses = [];
    for (var k = 0; k < n; k++) {
      var h = k % 2 ? 64 : 80;
      houses.push({ x: k * slot + (slot - w) / 2, y: HORIZON - h, w: w, h: h });
    }
    return houses;
  }

  function riverY(t, x) {
    var mid = (RIVER_MIN + RIVER_MAX) / 2, amp = (RIVER_MAX - RIVER_MIN) / 2;
    return mid + amp * Math.sin(t * 1.5 + (x || 0) / 40);
  }

  function bloomParticles(game, t) {
    if (!game.blooms || t < 0 || t >= BLOOM_LIFE) return [];
    var out = [];
    for (var i = 0; i < BLOOM_COUNT; i++) {
      var a = i * TAU / BLOOM_COUNT;
      out.push({
        x: game.basket.x + Math.cos(a) * BLOOM_SPEED * t,
        y: game.basket.y + Math.sin(a) * BLOOM_SPEED * t,
        alpha: 1 - t / BLOOM_LIFE
      });
    }
    return out;
  }

  function flowerPetals(item) {
    var petals = [];
    for (var k = 0; k < 5; k++) {
      var a = -Math.PI / 2 + k * TAU / 5;
      petals.push({ x: Math.cos(a) * ITEM_RADIUS * 0.55, y: Math.sin(a) * ITEM_RADIUS * 0.55, r: ITEM_RADIUS * 0.45 });
    }
    return { petals: petals, fill: palette[item.color], center: palette.bg };
  }

  return {
    palette: palette, accents: accents, fonts: fonts,
    windmillAngle: windmillAngle, bladeTips: bladeTips, houseLayout: houseLayout,
    riverY: riverY, bloomParticles: bloomParticles, flowerPetals: flowerPetals,
    RIVER_MIN: RIVER_MIN, RIVER_MAX: RIVER_MAX, HORIZON: HORIZON, BLOOM_LIFE: BLOOM_LIFE
  };
});
