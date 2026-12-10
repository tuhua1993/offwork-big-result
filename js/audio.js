/* 音效：全部用 WebAudio 实时合成，无任何外部音频素材（零版权风险） */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var ctx = null;

  function ensure() {
    if (!G.store.get().settings.sound) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try { ctx.resume().catch(function () {}); } catch (e) { /* noop */ }
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    var c = ensure();
    if (!c) return;
    var t0 = c.currentTime + (delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  G.audio = {
    unlock: function () { ensure(); },
    click:   function () { tone(660, 0.07, 'triangle', 0.09); },
    ok:      function () { tone(523, 0.09, 'triangle', 0.1); tone(784, 0.14, 'triangle', 0.1, null, 0.08); },
    warn:    function () { tone(320, 0.16, 'sawtooth', 0.09, 180); tone(240, 0.2, 'sawtooth', 0.09, 150, 0.14); },
    caught:  function () { tone(200, 0.28, 'square', 0.08, 90); },
    task:    function () { tone(880, 0.08, 'sine', 0.1); tone(1175, 0.1, 'sine', 0.09, null, 0.07); },
    tick:    function () { tone(1400, 0.03, 'square', 0.04); },
    craft:   function () { tone(392, 0.07, 'triangle', 0.07); tone(523, 0.09, 'triangle', 0.07, null, 0.06); },
    result:  function () { tone(523, 0.1, 'triangle', 0.11); tone(659, 0.1, 'triangle', 0.11, null, 0.09); tone(784, 0.1, 'triangle', 0.11, null, 0.18); tone(1047, 0.28, 'triangle', 0.11, null, 0.27); },
    fail:    function () { tone(392, 0.18, 'triangle', 0.1, 262); tone(262, 0.3, 'triangle', 0.1, 180, 0.16); },
    punch:   function () { tone(720, 0.06, 'square', 0.07); tone(300, 0.1, 'square', 0.07, null, 0.05); },
    win:     function () { [523, 587, 659, 784, 880, 1047].forEach(function (f, i) { tone(f, 0.16, 'triangle', 0.1, null, i * 0.09); }); }
  };
})();
