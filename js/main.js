/* 启动：自适应缩放 / 主循环 / 触摸摇杆 + 键盘 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var C = G.CFG;

  var stage = document.getElementById('stage');
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var stick = document.getElementById('stick');
  var knob = document.getElementById('stick-knob');
  var scale = 1;

  /* ---------- 自适应 ---------- */
  // 探测刘海屏安全区（Android 15 强制 edge-to-edge，状态栏会压在画面上）
  function safeInset(name) {
    try {
      var el = document.createElement('div');
      el.style.cssText = 'position:fixed;left:0;top:0;width:0;pointer-events:none;visibility:hidden;' +
        'box-sizing:content-box;height:env(safe-area-inset-' + name + ',0px);';
      document.body.appendChild(el);
      var v = parseFloat(window.getComputedStyle(el).height) || 0;
      document.body.removeChild(el);
      return v;
    } catch (e) { return 0; }
  }

  function fit() {
    var viewport = window.visualViewport;
    var sat = safeInset('top'), sab = safeInset('bottom');
    var sal = safeInset('left'), sar = safeInset('right');
    var w = (viewport ? viewport.width : window.innerWidth) - sal - sar;
    var h = (viewport ? viewport.height : window.innerHeight) - sat - sab;
    if (w <= 0 || h <= 0) return;
    scale = Math.min(w / C.W, h / C.H);
    var left = (viewport ? viewport.offsetLeft : 0) + sal + (w - C.W * scale) / 2;
    var top = (viewport ? viewport.offsetTop : 0) + sat + (h - C.H * scale) / 2;
    stage.style.transform = 'translate(' + left + 'px,' + top + 'px) scale(' + scale + ')';
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

  /* ---------- 摇杆 ---------- */
  var activeId = null, ox = 0, oy = 0;
  var R = 44; // 摇杆有效半径（逻辑像素）

  function toLocal(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (G.UI.current !== '') return;         // 只有局内才响应
    if (activeId !== null && e.pointerId !== activeId) return; // 已有手指在操作
    G.audio.unlock();
    activeId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    var p = toLocal(e);
    ox = p.x; oy = p.y;
    stick.style.left = ox + 'px';
    stick.style.top = oy + 'px';
    stick.classList.remove('hidden');
    knob.style.transform = 'translate(0px,0px)';
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerId !== activeId) return;
    var p = toLocal(e);
    var dx = p.x - ox, dy = p.y - oy;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > R) { dx = dx / len * R; dy = dy / len * R; len = R; }
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    if (len < 8) { G.Game.input.x = 0; G.Game.input.y = 0; }
    else { G.Game.input.x = dx / R; G.Game.input.y = dy / R; }
    e.preventDefault();
  });

  function endStick(e) {
    if (e && e.pointerId !== undefined && e.pointerId !== activeId) return;
    activeId = null;
    G.Game.input.x = 0; G.Game.input.y = 0;
    stick.classList.add('hidden');
  }
  canvas.addEventListener('pointerup', endStick);
  canvas.addEventListener('pointercancel', endStick);
  canvas.addEventListener('lostpointercapture', endStick);
  // 兜底：事件丢失 / 切后台时清理，避免摇杆卡死
  window.addEventListener('pointerup', endStick, true);
  window.addEventListener('pointercancel', endStick, true);
  window.addEventListener('blur', function () { keys = {}; endStick(); });

  /* ---------- 键盘 ---------- */
  var keys = {};
  window.addEventListener('keydown', function (e) {
    keys[e.key.toLowerCase()] = true;
    if ((e.key === ' ' || e.code === 'Space') && G.UI.current === '') {
      G.Game.craftTap();
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

  function keyboardInput() {
    if (activeId !== null) return;
    var x = 0, y = 0;
    if (keys['a'] || keys['arrowleft']) x -= 1;
    if (keys['d'] || keys['arrowright']) x += 1;
    if (keys['w'] || keys['arrowup']) y -= 1;
    if (keys['s'] || keys['arrowdown']) y += 1;
    G.Game.input.x = x; G.Game.input.y = y;
  }

  /* ---------- 主循环 ---------- */
  var last = 0;
  var hudTimer = 0;

  document.addEventListener('visibilitychange', function () {
    keys = {};
    endStick();
    last = 0;
    if (!document.hidden) fit();
  });

  function frame(ts) {
    if (document.hidden) {
      window.requestAnimationFrame(frame);
      return;
    }
    var dt = (ts - last) / 1000;
    last = ts;
    if (!(dt > 0)) dt = 0.016;
    if (dt > 0.1) dt = 0.1;

    var inGame = G.UI.current === '' && G.Game.state;
    if (inGame) {
      keyboardInput();
      if (!G.UI.bannerBusy) G.Game.update(dt);
      G.Game.draw(ctx);
      hudTimer += dt;
      if (hudTimer > 0.1) { hudTimer = 0; G.UI.syncHud(false); }
    } else if (G.Game.state && G.UI.current === 'pause') {
      G.Game.draw(ctx);
    }
    window.requestAnimationFrame(frame);
  }

  /* ---------- 启动 ---------- */
  G.store.load();
  fit();
  G.UI.bind();
  G.UI.renderMenu();
  G.UI.show('menu');
  // 预热静态地图层
  G.gfx.drawStatic(ctx);
  window.requestAnimationFrame(frame);

  // 调试入口：?debug 直接跳到第 N 天
  var m = /[?&]day=(\d+)/.exec(window.location.search);
  if (m && document.body.getAttribute('data-edition') !== 'taptap-h5') {
    var s = G.store.get();
    s.day = parseInt(m[1], 10);
    s.tutorialDone = true;
    G.store.save();
    G.UI.renderMenu();
  }
})();
