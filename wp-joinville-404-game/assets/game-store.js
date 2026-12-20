(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WPJ404Store = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var BEST_KEY = 'wpj404:best';
  var MUTED_KEY = 'wpj404:muted';
  var WIDTH = 640;
  var RATIO = 3 / 4;

  function read(storage, key) {
    try { return storage ? storage.getItem(key) : null; } catch (e) { return null; }
  }
  function write(storage, key, value) {
    try { if (!storage) return false; storage.setItem(key, String(value)); return true; } catch (e) { return false; }
  }

  function loadBest(storage) {
    var raw = read(storage, BEST_KEY);
    if (typeof raw !== 'string' || !/^\d+$/.test(raw)) return 0;
    var n = Number(raw);
    return Number.isSafeInteger(n) ? n : 0;
  }

  function saveBest(storage, value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= loadBest(storage)) return false;
    return write(storage, BEST_KEY, Math.floor(value));
  }

  function loadMuted(storage) { return read(storage, MUTED_KEY) !== '0'; }
  function saveMuted(storage, muted) { return write(storage, MUTED_KEY, muted ? '1' : '0'); }
  function newAudio() { return { muted: true }; }
  function toggleMute(audio) { return { muted: !audio.muted }; }

  // rect em px CSS; devolve o buffer em px físicos e a escala do desenho (buffer / 640).
  function fitCanvas(rect, dpr) {
    var d = typeof dpr === 'number' && isFinite(dpr) && dpr > 0 ? dpr : 1;
    var w = rect && rect.width > 0 ? rect.width : 1;
    var width = Math.max(1, Math.round(w * d));
    var height = Math.max(1, Math.round(w * RATIO * d));
    return { width: width, height: height, cssWidth: w, cssHeight: w * RATIO, scale: width / WIDTH };
  }

  function shouldPause(s) { return s.status === 'playing' && (!!s.hidden || !s.focused); }
  function nextPaused(paused, s) { return paused || shouldPause(s); }

  var SOUNDS = {
    bloom: { freq: 880, dur: 0.3, type: 'triangle' },
    rock: { freq: 140, dur: 0.2, type: 'sawtooth' },
    lost: { freq: 220, dur: 0.25, type: 'square' },
    over: { freq: 110, dur: 0.6, type: 'sawtooth' }
  };
  function soundFor(event, multiplier) {
    if (event === 'catch') return { freq: 440 + 110 * ((multiplier || 1) - 1), dur: 0.12, type: 'sine' };
    var s = SOUNDS[event];
    return s ? { freq: s.freq, dur: s.dur, type: s.type } : null;
  }

  return {
    BEST_KEY: BEST_KEY, MUTED_KEY: MUTED_KEY, loadBest: loadBest, saveBest: saveBest,
    loadMuted: loadMuted, saveMuted: saveMuted, newAudio: newAudio, toggleMute: toggleMute,
    fitCanvas: fitCanvas, shouldPause: shouldPause, nextPaused: nextPaused, soundFor: soundFor
  };
});
