/* 界面：菜单 / 教程 / 早餐 / 局内 HUD / 结算 / 工坊 / 图鉴 / 设置 / 结局 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var C = G.CFG;
  var $ = function (id) { return document.getElementById(id); };

  var SCREENS = ['menu', 'breakfast', 'result', 'shop', 'book', 'help', 'tutor', 'pause', 'set', 'ending'];
  var current = 'menu';
  var bannerQueue = [];
  var bannerBusy = false;
  var sessionGot = [];      // 本局解锁的大结果（含局内即时解锁）
  var toastTimer = 0;
  var lastTaskKey = '';
  var tutorStep = 0;
  var fromScreen = 'menu';  // 工坊/图鉴/说明/设置的返回目标

  function show(name) {
    SCREENS.forEach(function (s) { $('scr-' + s).classList.add('hidden'); });
    if (name) $('scr-' + name).classList.remove('hidden');
    current = name || '';
    var inGame = !name;
    $('hud').classList.toggle('hidden', !inGame);
    if (!inGame) $('stick').classList.add('hidden');
  }

  function resultDef(id) {
    for (var i = 0; i < G.RESULTS.length; i++) if (G.RESULTS[i].id === id) return G.RESULTS[i];
    return null;
  }

  /* ---------- 菜单 ---------- */
  function renderMenu() {
    var s = G.store.get();
    var day = s.day;
    var seasonDay = Math.min(day, C.DAYS);
    $('m-day').textContent = '第 ' + day + ' 天';
    $('m-season').textContent = s.ended
      ? '一人公司 · 无尽模式'
      : (day <= 7 ? '试用期' : day <= 15 ? '转正期' : day <= 25 ? '骨干期' : '最后冲刺') + ' · 第 ' + seasonDay + ' / ' + C.DAYS + ' 天';
    $('m-prog').style.width = Math.min(100, (seasonDay - 1) / C.DAYS * 100 + 3) + '%';
    $('m-hc').textContent = s.hc;
    $('btn-start').textContent = day === 1 && s.stats.played === 0 ? '开始上班' : '上班';

    var wish = G.RESULTS.filter(function (r) { return !s.results[r.id]; });
    var pick = wish.slice(0, 3);
    var html = '';
    pick.forEach(function (r) {
      html += '<div class="wish"><span>' + r.icon + '</span><span>' + r.name + '：' + r.desc + '</span></div>';
    });
    $('m-wish').innerHTML = html || '<div class="wish">🎉 全部大结果已到手</div>';
  }

  /* ---------- 教程 ---------- */
  var TUTOR = [
    { icon: '🏃', title: '17:00 之后，去打卡', text: '熬到下午 17:00，跑到最下面中间的「打卡机」，今天的班就算下完了。18:00 还没打卡 = 被迫加班。' },
    { icon: '🧶', title: '坐工位涨班味，摸鱼手搓', text: '坐工位 = 搬砖，KPI 会涨，但班味也涨。班味到 100 直接变「脆皮青年」，今天报废。去茶水间、咖啡角、楼梯间站着不动 = 手搓，降班味还能攒手搓值。' },
    { icon: '👀', title: '别让老板看见你', text: '老板前面那片黄色是视野。被扫到时你只要不在工位上，就算被抓：班味 +12，还会被留住一两秒。楼梯间老板看不见。' }
  ];

  function renderTutor() {
    var t = TUTOR[tutorStep];
    $('tutor-step').textContent = '入职培训 ' + (tutorStep + 1) + '/' + TUTOR.length;
    $('tutor-icon').textContent = t.icon;
    $('tutor-title').textContent = t.title;
    $('tutor-text').textContent = t.text;
    $('tutor-next').textContent = tutorStep === TUTOR.length - 1 ? '培训完毕，吃早餐' : '下一步';
  }

  /* ---------- 早餐 ---------- */
  var BF_ICON = ['🥣', '🧊', '🍙'];
  function renderBreakfast() {
    var html = '';
    G.BREAKFAST.forEach(function (b, i) {
      html += '<button class="btn bf-item" type="button" data-bf="' + i + '"><em>' + BF_ICON[i] + '</em><span>' + b.text + '</span></button>';
    });
    $('bf-list').innerHTML = html;
  }

  function startGame(breakfastIdx) {
    sessionGot = [];
    lastTaskKey = '';
    bannerQueue = [];
    bannerBusy = false;
    G.Game.start({ breakfast: breakfastIdx });
    show(null);
    syncHud(true);
  }

  /* ---------- 局内 HUD ---------- */
  function syncHud(force) {
    var s = G.Game.state;
    if (!s) return;
    $('coffee-n').textContent = s.coffees;
    $('btn-coffee').style.opacity = s.coffees > 0 ? '1' : '0.5';

    var t = s.task;
    var card = $('taskcard');
    if (!t) {
      if (lastTaskKey !== '') { card.classList.add('hidden'); lastTaskKey = ''; }
      return;
    }
    var key = t.type + '|' + t.stage + '|' + t.tapsLeft;
    if (key !== lastTaskKey || force) {
      lastTaskKey = key;
      card.classList.remove('hidden');
      $('tc-text').textContent = '📌 ' + t.def.text;
      var act = $('tc-actions');
      act.innerHTML = '';
      if (t.type === 'pot') {
        act.innerHTML = '<button class="tc-btn" type="button" data-act="tap">🍳 甩锅（再点 ' + t.tapsLeft + ' 下）</button>';
      } else if (t.type === 'atall') {
        act.innerHTML = '<button class="tc-btn" type="button" data-act="reply">回复「收到」</button>';
      } else if (t.type === 'meeting' && t.stage === 'choice') {
        act.innerHTML = '<button class="tc-btn" type="button" data-act="yes">老板说得对</button>' +
          '<button class="tc-btn alt" type="button" data-act="afk">装掉线</button>';
      }
    }
    var ratio = Math.max(0, t.timeLeft / t.timeTotal);
    $('tc-fill').style.width = (ratio * 100) + '%';
    $('tc-fill').style.background = ratio < 0.35 ? '#ef4444' : '#f59e0b';
  }

  function toast(text, kind) {
    var el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1500);
    if (kind === 'task') G.audio.task();
  }

  function showBanner() {
    if (bannerBusy || !bannerQueue.length) { bannerBusy = false; return; }
    bannerBusy = true;
    var id = bannerQueue.shift();
    var r = resultDef(id);
    if (!r) { bannerBusy = false; showBanner(); return; }
    $('bn-icon').textContent = r.icon;
    $('bn-name').textContent = r.name;
    $('bn-desc').textContent = r.desc;
    var el = $('banner');
    el.classList.remove('hidden');
    setTimeout(function () {
      el.classList.add('hidden');
      bannerBusy = false;
      setTimeout(showBanner, 220);
    }, 1500);
  }

  function pushResult(id, quiet) {
    sessionGot.push(id);
    if (quiet) return;
    bannerQueue.push(id);
    showBanner();
  }

  /* ---------- 结算 ---------- */
  function renderResult(r) {
    var verdict;
    if (r.kind === 'crisp') verdict = '脆皮青年，班味爆表了';
    else if (r.kind === 'overtime') verdict = '被迫加班，班味腌入味了';
    else if (r.grade === 'S') verdict = '夯爆了！这就是你的大结果';
    else if (r.grade === 'A') verdict = '准时下班，今天赢了';
    else if (r.grade === 'B') verdict = '班味有点重，但人走掉了';
    else if (r.grade === 'C') verdict = '人是走了，魂还在工位';
    else verdict = '……至少打卡了';

    $('res-head').textContent = '第 ' + r.day + ' 天 · ' + r.clock;
    var g = $('res-grade');
    g.textContent = r.grade;
    g.className = 'grade ' + r.grade;
    $('res-verdict').textContent = verdict;

    var rows = [
      ['打卡时间', r.kind === 'punch' ? r.clock + '（+' + r.timeScore + '）' : r.kind === 'overtime' ? '没打卡（+0）' : '没撑住（+0）'],
      ['班味', r.smell + '（+' + r.smellScore + '）'],
      ['KPI', r.kpi + '%（+' + r.kpiScore + '）'],
      ['被抓次数', r.caught + ' 次'],
      ['今日手搓', '+' + r.hcDay],
      ['结算奖励', '+' + r.reward]
    ];
    var html = '';
    rows.forEach(function (x) { html += '<div class="stat-row"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; });
    html += '<div class="stat-row total"><span>到手手搓值</span><b>🧶 +' + r.total + '</b></div>';
    $('res-stats').innerHTML = html;

    var all = {};
    sessionGot.forEach(function (id) { all[id] = 1; });
    r.got.forEach(function (id) { all[id] = 1; });
    var gh = '';
    Object.keys(all).forEach(function (id) {
      var d = resultDef(id);
      if (d) gh += '<div class="got-item"><em>' + d.icon + '</em><div><b>' + d.name + '</b><br><span>' + d.desc + '</span></div></div>';
    });
    $('res-got').innerHTML = gh ? '<div class="dim small">今日到手大结果</div>' + gh : '';
    $('res-next').textContent = r.endedNow ? '查看结局' : '明天继续';
    show('result');
  }

  /* ---------- 工坊 ---------- */
  function renderShop() {
    var s = G.store.get();
    $('shop-hc').textContent = s.hc;
    var html = '';
    G.CRAFTS.forEach(function (c) {
      var lv = s.crafts[c.id] || 0;
      var max = c.cost.length;
      var stars = '';
      for (var i = 0; i < max; i++) stars += i < lv ? '★' : '☆';
      var btn;
      if (lv >= max) btn = '<button class="btn small shop-btn" type="button" disabled>满级</button>';
      else {
        var price = c.cost[lv];
        btn = '<button class="btn small primary shop-btn" type="button" data-up="' + c.id + '"' +
          (s.hc < price ? ' disabled' : '') + '>🧶 ' + price + '</button>';
      }
      html += '<div class="shop-item">' +
        '<div class="shop-icon">' + c.icon + '</div>' +
        '<div class="shop-info"><div class="shop-name">' + c.name + ' <span class="shop-lv">' + stars + '</span></div>' +
        '<div class="shop-desc">' + c.desc + ' / 级</div></div>' + btn + '</div>';
    });
    $('shop-list').innerHTML = html;
  }

  /* ---------- 图鉴 ---------- */
  function renderBook() {
    var s = G.store.get();
    var n = G.store.resultCount();
    $('book-n').textContent = n;
    var html = '';
    G.RESULTS.forEach(function (r) {
      var on = !!s.results[r.id];
      html += '<div class="book-item' + (on ? ' on' : '') + '">' +
        '<div class="bi-icon">' + r.icon + '</div>' +
        '<div class="bi-name">' + r.name + '</div>' +
        '<div class="bi-desc">' + (on ? '第 ' + s.results[r.id] + ' 天到手' : r.desc) + '</div></div>';
    });
    $('book-grid').innerHTML = html;
  }

  /* ---------- 结局 ---------- */
  function renderEnding() {
    $('end-title').textContent = G.ENDING.title;
    $('end-lines').innerHTML = G.ENDING.lines.map(function (l) { return '<p>' + l + '</p>'; }).join('');
    $('end-go').textContent = G.ENDING.btn;
    show('ending');
  }

  /* ---------- 设置 ---------- */
  function renderSet() {
    $('set-sound').textContent = G.store.get().settings.sound ? '开' : '关';
  }

  /* ---------- 事件绑定 ---------- */
  function bind() {
    function on(id, fn) { $(id).addEventListener('click', function (e) { G.audio.unlock(); G.audio.click(); fn(e); }); }

    on('btn-start', function () {
      var s = G.store.get();
      if (!s.tutorialDone) { tutorStep = 0; renderTutor(); show('tutor'); return; }
      renderBreakfast(); show('breakfast');
    });
    on('btn-shop', function () { fromScreen = 'menu'; renderShop(); show('shop'); });
    on('btn-book', function () { fromScreen = 'menu'; renderBook(); show('book'); });
    on('btn-help', function () { fromScreen = 'menu'; show('help'); });
    on('btn-set', function () { fromScreen = 'menu'; renderSet(); show('set'); });

    on('shop-back', function () { renderMenu(); show('menu'); });
    on('book-back', function () { renderMenu(); show('menu'); });
    on('help-back', function () { renderMenu(); show('menu'); });
    on('set-back', function () { renderMenu(); show('menu'); });

    on('tutor-next', function () {
      if (tutorStep < TUTOR.length - 1) { tutorStep++; renderTutor(); return; }
      G.store.get().tutorialDone = true;
      if (G.store.unlock('newcomer')) { G.audio.result(); pushResult('newcomer'); }
      G.store.save();
      renderBreakfast(); show('breakfast');
    });

    $('bf-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bf]');
      if (!b) return;
      G.audio.click();
      startGame(parseInt(b.getAttribute('data-bf'), 10));
    });
    on('bf-back', function () { renderMenu(); show('menu'); });

    // 局内任务卡片按钮
    $('tc-actions').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      e.stopPropagation();
      var act = b.getAttribute('data-act');
      if (act === 'tap') G.Game.taskTap();
      else if (act === 'reply') G.Game.taskReply();
      else if (act === 'yes') G.Game.taskChoice('yes');
      else if (act === 'afk') G.Game.taskChoice('afk');
      syncHud(true);
    });

    on('btn-coffee', function (e) { e.stopPropagation(); G.Game.drinkCoffee(); syncHud(true); });
    on('btn-pause', function (e) { e.stopPropagation(); show('pause'); });
    on('pause-go', function () { show(null); });
    on('pause-quit', function () { renderMenu(); show('menu'); });

    on('res-next', function () {
      if (current === 'result' && $('res-next').textContent === '查看结局') { renderEnding(); return; }
      renderMenu(); show('menu');
    });
    on('res-shop', function () { renderMenu(); renderShop(); show('shop'); });
    on('end-go', function () { renderMenu(); show('menu'); });

    // 工坊升级
    $('shop-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-up]');
      if (!b) return;
      var id = b.getAttribute('data-up');
      if (G.store.upgrade(id)) {
        G.audio.craft();
        var def = null;
        G.CRAFTS.forEach(function (c) { if (c.id === id) def = c; });
        if (def && G.store.lv(id) >= def.cost.length && G.store.unlock('max')) {
          G.audio.result(); pushResult('max');
        }
        if (G.store.resultCount() >= 12 && G.store.unlock('collector')) pushResult('collector');
        renderShop();
      }
    });

    on('set-sound', function () {
      var s = G.store.get().settings;
      s.sound = !s.sound;
      G.store.save();
      renderSet();
    });

    var resetArmed = false;
    on('set-reset', function () {
      if (!resetArmed) {
        resetArmed = true;
        $('set-reset').textContent = '再点一次确认清空';
        setTimeout(function () { resetArmed = false; $('set-reset').textContent = '清空存档'; }, 3000);
        return;
      }
      resetArmed = false;
      G.store.reset();
      $('set-reset').textContent = '清空存档';
      renderMenu(); renderSet();
    });

    // 游戏回调
    G.Game.hooks.onToast = toast;
    G.Game.hooks.onResult = pushResult;
    G.Game.hooks.onEnd = function (r) { renderResult(r); };
  }

  G.UI = {
    show: show,
    bind: bind,
    renderMenu: renderMenu,
    syncHud: syncHud,
    get current() { return current; },
    get bannerBusy() { return bannerBusy || bannerQueue.length > 0; }
  };
})();
