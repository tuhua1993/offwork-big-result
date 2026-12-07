/* 界面：菜单 / 教程 / 早餐 / 局内 HUD / 结算 / 工坊 / 图鉴 / 设置 / 结局 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var C = G.CFG;
  var $ = function (id) { return document.getElementById(id); };

  var SCREENS = ['menu', 'breakfast', 'result', 'shop', 'book', 'help', 'tutor', 'pause', 'set', 'ending', 'co', 'cend'];
  var current = 'menu';
  var bannerQueue = [];
  var bannerBusy = false;
  var sessionGot = [];      // 本局解锁的大结果（含局内即时解锁）
  var toastTimer = 0;
  var lastTaskKey = '';
  var tutorStep = 0;
  var fromScreen = 'menu';  // 工坊/图鉴/说明/设置的返回目标
  var lastCoWin = false;    // 本次结算是否触发了一人公司结局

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

    var coBtn = $('btn-co');
    if (G.Company.unlocked()) {
      var c = s.co;
      coBtn.disabled = false;
      coBtn.textContent = '🧍 一人公司　💵 ' + c.cash + (c.orders.length ? '　📦 ' + c.orders.length + ' 单在身' : '');
    } else {
      coBtn.disabled = true;
      coBtn.textContent = '🔒 一人公司（第 ' + G.COMPANY.unlockDay + ' 天解锁）';
    }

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
    { icon: '👀', title: '别让老板看见你', text: '老板前面那片黄色是视野。被扫到时你只要不在工位上，就算被抓：班味 +12，还会被留住一两秒。楼梯间老板看不见。第 12 天起 HR 也会来巡逻。' },
    { icon: '🎵', title: '手搓要掐点', text: '站在摸鱼点时，头顶有根摆针。针走到中间亮区时点左下角的「搓」= 完美，连击越高手搓越快；点歪了连击清零。' },
    { icon: '🧍', title: '下班后开一人公司', text: '第 3 天起解锁。接订单，每天手搓值的一半自动灌进去，交齐拿营收。营收能开通产品线、升级 AI 流水线、投流。接单要量力——违约会赔钱掉口碑。' }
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
    var ev = G.Game.peekEvent();
    $('bf-event').className = 'ev-card' + (ev.easy ? ' easy' : '');
    $('bf-event').innerHTML = '<em>' + ev.icon + '</em>' +
      '<div style="flex:1;min-width:0"><b>' + ev.name + '</b><span>' + ev.desc + '</span></div>' +
      (ev.id !== 'normal' ? '<span class="ev-tag">' + (ev.easy ? '轻松' : '留意') + '</span>' : '');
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
    $('coffee-n').textContent = s.coffeeInf ? '∞' : s.coffees;
    $('btn-coffee').style.opacity = (s.coffeeInf || s.coffees > 0) ? '1' : '0.5';
    var canCraft = G.Game.isCraftZone(s.player.zone) && s.player.freeze <= 0 && !s.over;
    $('btn-craft').classList.toggle('hidden', !canCraft);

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
      ['今日状况', r.ev ? r.ev.icon + ' ' + r.ev.name : '-'],
      ['打卡时间', r.kind === 'punch' ? r.clock + '（+' + r.timeScore + '）' : r.kind === 'overtime' ? '没打卡（+0）' : '没撑住（+0）'],
      ['班味', r.smell + '（+' + r.smellScore + '）'],
      ['KPI', r.kpi + '%（+' + r.kpiScore + '）'],
      ['被抓次数', r.caught + ' 次'],
      ['手搓连击', '最高 ' + r.combo + '（完美 ' + r.perfect + ' 次）'],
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
    $('res-co').innerHTML = coReportHtml(r.co);
    lastCoWin = !!(r.co && r.co.unlocked);
    $('res-next').textContent = (r.co && r.co.unlocked) || r.endedNow ? '查看结局' : '明天继续';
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
    $('book-total').textContent = G.RESULTS.length;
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

  /* ---------- 一人公司 ---------- */
  function coReportHtml(rep) {
    if (!rep || (!rep.injected && !rep.ai && !rep.settled.length)) return '';
    var h = '<div class="dim small" style="margin-top:2px">🧍 一人公司</div><div class="co-report">';
    h += '<div class="cr"><span>手搓灌入订单</span><b>+' + rep.injected + '</b></div>';
    if (rep.ai) h += '<div class="cr"><span>AI 流水线产出</span><b>+' + rep.ai + '</b></div>';
    rep.settled.forEach(function (x) {
      var d = G.Company.craftDef(x.craft);
      if (x.ok) {
        h += '<div class="cr good"><span>' + (d ? d.icon + ' ' + d.name : '订单') + ' 交付</span><b>💵 +' + x.pay + '　口碑 +' + x.rep + '</b></div>';
      } else {
        h += '<div class="cr bad"><span>' + (d ? d.icon + ' ' + d.name : '订单') + ' 违约（差 ' + x.short + '）</span><b>💵 -' + (-x.pay) + '　口碑 ' + x.rep + '</b></div>';
      }
    });
    h += '</div>';
    return h;
  }

  function renderCo() {
    var s = G.store.get();
    var c = s.co;
    var K = G.COMPANY;
    G.Company.refreshOffers();

    $('co-cash').textContent = c.cash;
    $('co-rep').textContent = c.rep;
    $('co-done').textContent = c.done;
    $('co-fail').textContent = c.failed;
    $('co-ai').textContent = c.ai;
    $('co-go1').textContent = K.goalOrders;
    $('co-go2').textContent = K.goalRep;
    $('co-go3').textContent = K.goalCash;
    var pr = G.Company.progress();
    $('co-g1').style.width = (pr.orders * 100) + '%';
    $('co-g2').style.width = (pr.rep * 100) + '%';
    $('co-g3').style.width = (pr.cash * 100) + '%';

    // 进行中订单
    var oh = '';
    c.orders.forEach(function (o) {
      var d = G.Company.craftDef(o.craft);
      var e = G.Company.etaOf(o);
      var pct = Math.min(100, Math.round(o.got / o.need * 100));
      var etaTxt = e.days <= 0 ? '已交齐' : '约 ' + e.days + ' 天交齐';
      var dueTxt = e.remain <= 0 ? '今天截止' : '还剩 ' + e.remain + ' 天';
      oh += '<div class="co-order' + (e.risky ? ' warn' : '') + '">' +
        '<div class="co-ic">' + (d ? d.icon : '📦') + '</div>' +
        '<div class="co-mid"><div class="co-t">' + (d ? d.name : '订单') + ' ×' + o.need + '　💵 ' + o.pay + '</div>' +
        '<div class="co-s">' + o.got + ' / ' + o.need + '　' + dueTxt + '　违约金 ' + o.penalty + '</div>' +
        '<div class="co-s ' + (e.risky ? 'risky' : 'ok') + '">' + etaTxt +
        (e.risky ? '　⚠️ 赶不上，要违约' : '') + '</div>' +
        '<div class="co-pbar"><i style="width:' + pct + '%"></i></div></div>' +
        '<button class="btn small" type="button" data-drop="' + o.id + '">弃单</button></div>';
    });
    $('co-orders').innerHTML = oh || '<div class="co-empty">手上没单。接一单，明天手搓的值会自动灌进来。</div>';

    // 今日新订单
    var fh = '';
    var full = c.orders.length >= K.orderSlots;
    var avg = G.Company.injectAvg();
    c.offer.forEach(function (o) {
      var d = G.Company.craftDef(o.craft);
      var e = G.Company.etaOf(o);
      fh += '<div class="co-order' + (e.risky ? ' warn' : '') + '">' +
        '<div class="co-ic">' + (d ? d.icon : '📦') + '</div>' +
        '<div class="co-mid"><div class="co-t">' + (d ? d.name : '订单') + ' ×' + o.need + '　💵 ' + o.pay + '</div>' +
        '<div class="co-s">' + e.remain + ' 天内交齐　违约金 ' + o.penalty + '</div>' +
        '<div class="co-s ' + (e.risky ? 'risky' : 'ok') + '">按你近期日均入单 ' + avg + '，约需 ' + e.days + ' 天' +
        (e.risky ? '　⚠️ 赶不上' : '') + '</div></div>' +
        '<button class="btn small primary" type="button" data-accept="' + o.id + '"' + (full ? ' disabled' : '') + '>' +
        (full ? '已满' : '接单') + '</button></div>';
    });
    $('co-offers').innerHTML = fh || '<div class="co-empty">' +
      (G.Company.lineCount() ? '今天的单被接完了，明天再来。' : '还没有产品线。往下拉，<b>第一条免费开通</b>，开通后才有订单可接。') + '</div>';

    // 产品线
    var lh = '';
    var price = G.Company.nextLineCost();
    G.CRAFTS.forEach(function (cr) {
      var on = !!c.lines[cr.id];
      lh += '<div class="co-line' + (on ? ' on' : '') + '">' +
        '<div class="co-ic">' + cr.icon + '</div><div class="co-n">' + cr.name + '</div>' +
        (on ? '<span class="dim small">已开通</span>'
            : '<button class="btn small primary" type="button" data-line="' + cr.id + '"' +
              (c.cash < price ? ' disabled' : '') + '>' + (price ? '💵 ' + price : '免费开通') + '</button>') + '</div>';
    });
    $('co-lines').innerHTML = lh;

    // 运营
    var ops = '';
    var aiMax = c.ai >= K.aiCost.length;
    var aiPrice = aiMax ? 0 : K.aiCost[c.ai];
    ops += '<div class="co-op"><div class="co-mid"><div class="co-t">🤖 AI 流水线　Lv.' + c.ai + ' / ' + K.aiCost.length + '</div>' +
      '<div class="co-s">每天自动产出 ' + K.aiDaily[c.ai] + ' 手搓值全进订单；' +
      (c.ai < K.aiCost.length ? '升到 ' + (c.ai + 1) + ' 级：每天 ' + K.aiDaily[c.ai + 1] + '，但所有报价 -' + Math.round(K.aiPayPenalty[c.ai + 1] * 100) + '%' : '已满级') + '</div></div>' +
      (aiMax ? '<button class="btn small" type="button" disabled>满级</button>'
             : '<button class="btn small primary" type="button" data-ai="1"' + (c.cash < aiPrice ? ' disabled' : '') + '>💵 ' + aiPrice + '</button>') + '</div>';
    ops += '<div class="co-op"><div class="co-mid"><div class="co-t">📣 投流</div>' +
      '<div class="co-s">口碑 +' + K.adRep + '，订单更大更贵。' + (c.adCd > 0 ? '冷却中，还要 ' + c.adCd + ' 天。' : '') + '</div></div>' +
      '<button class="btn small primary" type="button" data-ad="1"' + (c.adCd > 0 || c.cash < K.adCost ? ' disabled' : '') + '>💵 ' + K.adCost + '</button></div>';
    $('co-ops').innerHTML = ops;
  }

  function renderCoEnding() {
    $('cend-title').textContent = G.CO_ENDING.title;
    $('cend-lines').innerHTML = G.CO_ENDING.lines.map(function (l) { return '<p>' + l + '</p>'; }).join('');
    $('cend-go').textContent = G.CO_ENDING.btn;
    show('cend');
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
    on('btn-co', function () { fromScreen = 'menu'; renderCo(); show('co'); });
    on('co-back', function () { renderMenu(); show('menu'); });
    on('cend-go', function () { renderMenu(); renderCo(); show('co'); });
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
    on('btn-craft', function (e) { e.stopPropagation(); G.Game.craftTap(); syncHud(true); });
    on('btn-pause', function (e) { e.stopPropagation(); show('pause'); });
    on('pause-go', function () { show(null); });
    on('pause-quit', function () { renderMenu(); show('menu'); });

    on('res-next', function () {
      if (current === 'result' && $('res-next').textContent === '查看结局') {
        if (lastCoWin) { renderCoEnding(); return; }
        renderEnding(); return;
      }
      renderMenu(); show('menu');
    });
    on('res-shop', function () { renderMenu(); renderShop(); show('shop'); });
    on('end-go', function () { renderMenu(); show('menu'); });

    // 一人公司操作
    $('scr-co').addEventListener('click', function (e) {
      var b = e.target.closest('[data-accept],[data-drop],[data-line],[data-ai],[data-ad]');
      if (!b) return;
      var el = b;
      if (el.hasAttribute('data-accept')) G.Company.accept(el.getAttribute('data-accept'));
      else if (el.hasAttribute('data-drop')) G.Company.dropOrder(el.getAttribute('data-drop'));
      else if (el.hasAttribute('data-line')) G.Company.buyLine(el.getAttribute('data-line'));
      else if (el.hasAttribute('data-ai')) G.Company.buyAi();
      else if (el.hasAttribute('data-ad')) G.Company.runAd();
      renderCo();
      renderMenu();
    });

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
    G.Company.hooks.onResult = function (id) { pushResult(id); };
    G.Company.hooks.onToast = toast;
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
