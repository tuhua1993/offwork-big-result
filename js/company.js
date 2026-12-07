/* 一人公司：下班后的经营层。
 * 局内手搓值 → 一半灌进订单（交付换营收），一半进工坊钱包（升级手作）。
 * 核心取舍：接大单可能违约，接小单赚得慢；开 AI 流水线能自动交货，但会压低所有报价。
 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var K = G.COMPANY;
  var hooks = { onResult: null, onToast: null };
  var seq = 1;

  function co() { return G.store.get().co; }
  function clampRep(v) { return Math.max(0, Math.min(100, Math.round(v))); }
  function craftDef(id) {
    for (var i = 0; i < G.CRAFTS.length; i++) if (G.CRAFTS[i].id === id) return G.CRAFTS[i];
    return null;
  }
  function lineCount() { return Object.keys(co().lines).length; }
  function toast(t, k) { if (hooks.onToast) hooks.onToast(t, k); }
  function unlock(id) {
    if (G.store.unlock(id)) {
      G.audio.result();
      if (hooks.onResult) hooks.onResult(id);
      return true;
    }
    return false;
  }

  /* ---------- 解锁 ---------- */
  function unlocked() {
    var s = G.store.get();
    if (!s.co.unlocked && s.day >= K.unlockDay) { s.co.unlocked = true; }
    return s.co.unlocked;
  }

  /* ---------- 订单生成 ---------- */
  function makeOrder(day) {
    var c = co();
    var ids = Object.keys(c.lines);
    if (!ids.length) return null;
    var craft = ids[Math.floor(Math.random() * ids.length)];
    // 口碑越高单越大、单价越好
    var repK = 0.7 + c.rep / 120;
    var need = Math.round((40 + Math.random() * 90) * repK * (1 + Math.min(day, 30) * 0.03) / 5) * 5;
    var unit = (0.9 + Math.random() * 0.7) * (1 - K.aiPayPenalty[c.ai]) * (0.7 + c.rep / 250);
    var pay = Math.max(10, Math.round(need * unit));
    var due = day + 1 + Math.floor(Math.random() * 3);
    return {
      id: 'o' + (seq++) + '_' + day,
      craft: craft,
      need: need,
      got: 0,
      pay: pay,
      penalty: Math.max(10, Math.round(pay * 0.4)),
      dueDay: due,
      made: day
    };
  }

  function refreshOffers() {
    var c = co(), s = G.store.get();
    if (c.offerDay === s.day && c.offer.length) return;
    c.offer = [];
    c.offerDay = s.day;
    if (!unlocked()) return;
    for (var i = 0; i < K.offerCount; i++) {
      var o = makeOrder(s.day);
      if (o) c.offer.push(o);
    }
  }

  /* ---------- 接单 ---------- */
  function accept(orderId) {
    var c = co();
    if (c.orders.length >= K.orderSlots) { toast('订单已满，先交付或等过期', 'warn'); return false; }
    for (var i = 0; i < c.offer.length; i++) {
      if (c.offer[i].id === orderId) {
        var o = c.offer.splice(i, 1)[0];
        c.orders.push(o);
        G.audio.click();
        unlock('firstorder');
        G.store.save();
        return true;
      }
    }
    return false;
  }

  function dropOrder(orderId) {
    var c = co();
    for (var i = 0; i < c.orders.length; i++) {
      if (c.orders[i].id === orderId) {
        var o = c.orders.splice(i, 1)[0];
        // 主动弃单：赔一半违约金，口碑小跌
        c.cash = Math.max(0, c.cash - Math.round(o.penalty * 0.5));
        c.rep = clampRep(c.rep - 4);
        c.failed++;
        G.audio.warn();
        toast('弃单：违约金 -' + Math.round(o.penalty * 0.5) + '，口碑 -4', 'warn');
        G.store.save();
        return true;
      }
    }
    return false;
  }

  /* ---------- 交付与结算 ---------- */
  /* 每天结算时调用：hcDay = 局内手搓值。返回本次经营报告。 */
  function deliver(hcDay) {
    var c = co(), s = G.store.get();
    var rep = { injected: 0, wallet: 0, ai: 0, settled: [], unlocked: false };
    if (!unlocked()) { rep.wallet = hcDay; return rep; }

    var pool = Math.round(hcDay * K.injectRate);
    var aiOut = K.aiDaily[c.ai] || 0;
    rep.ai = aiOut;
    pool += aiOut;

    // 先到期先灌
    c.orders.sort(function (a, b) { return a.dueDay - b.dueDay; });
    c.orders.forEach(function (o) {
      if (pool <= 0) return;
      var room = o.need - o.got;
      if (room <= 0) return;
      var put = Math.min(room, pool);
      o.got += put;
      pool -= put;
      rep.injected += put;
    });
    // 灌不进去的（没单或单满了）退回钱包
    rep.wallet = hcDay - Math.round(hcDay * K.injectRate) + pool;

    // 到期结算
    var today = s.day;
    for (var i = c.orders.length - 1; i >= 0; i--) {
      var o = c.orders[i];
      if (o.dueDay > today) continue;
      c.orders.splice(i, 1);
      if (o.got >= o.need) {
        c.cash += o.pay;
        c.earned += o.pay;
        c.rep = clampRep(c.rep + 5);
        c.done++;
        rep.settled.push({ ok: true, craft: o.craft, pay: o.pay, rep: 5 });
      } else {
        c.cash = Math.max(0, c.cash - o.penalty);
        c.rep = clampRep(c.rep - 8);
        c.failed++;
        rep.settled.push({ ok: false, craft: o.craft, pay: -o.penalty, rep: -8, short: o.need - o.got });
      }
    }

    // 记录近 3 天局内手搓值，用于订单卡片上的"预计交期"提示。
    // 注意：不能记录"实际灌入量"——手上没单时灌入量是 0，会把产能估成 0，
    // 结果每张订单都显示"赶不上"，新手会以为公司接不了单。
    c.hcHist = (c.hcHist || []).concat([hcDay]).slice(-3);

    if (c.adCd > 0) c.adCd--;

    // 大结果
    if (c.done >= 10) unlock('order10');
    if (c.earned >= K.goalCash) unlock('rich');
    if (lineCount() >= 3) unlock('line3');
    if (!c.ended && c.done >= K.goalOrders && c.rep >= K.goalRep && c.earned >= K.goalCash) {
      c.ended = true;
      unlock('smallgood');
      rep.unlocked = true;
    }

    refreshOffers();
    G.store.save();
    return rep;
  }

  /* 预计每天能入单多少：近 3 天日均手搓值 × 注入比例 + AI 流水线产出。
   * 样本不足时按保守值估（每天约 110 手搓值）。 */
  function injectAvg() {
    var h = co().hcHist || [];
    var avgHc = h.length ? 0 : 110;
    if (h.length) {
      var sum = 0;
      for (var i = 0; i < h.length; i++) sum += h[i];
      avgHc = sum / h.length;
    }
    return Math.max(20, Math.round(avgHc * K.injectRate + (K.aiDaily[co().ai] || 0)));
  }

  /* 预计还要几天交齐；返回 {days, risky} */
  function etaOf(o) {
    var left = o.need - o.got;
    var days = Math.ceil(left / injectAvg());
    var s = G.store.get();
    var remain = o.dueDay - s.day;
    return { days: days, remain: remain, risky: days > remain };
  }

  /* ---------- 投资 ---------- */
  /* 第一条产品线免费：营收只能从订单来，订单又必须先有产品线，不免费就是死锁 */
  function nextLineCost() {
    var n = lineCount();
    if (n === 0) return 0;
    return K.lineCost[Math.min(n - 1, K.lineCost.length - 1)];
  }

  function buyLine(craftId) {
    var c = co();
    if (c.lines[craftId]) return false;
    var price = nextLineCost();
    if (c.cash < price) { toast('营收不够，还差 ' + (price - c.cash), 'warn'); return false; }
    c.cash -= price;
    c.lines[craftId] = true;
    G.audio.craft();
    if (lineCount() >= 3) unlock('line3');
    refreshOffers();
    G.store.save();
    return true;
  }

  function buyAi() {
    var c = co();
    if (c.ai >= K.aiCost.length) return false;
    var price = K.aiCost[c.ai];
    if (c.cash < price) { toast('营收不够，还差 ' + (price - c.cash), 'warn'); return false; }
    c.cash -= price;
    c.ai++;
    G.audio.craft();
    if (c.ai >= K.aiCost.length) unlock('ai3');
    G.store.save();
    return true;
  }

  function runAd() {
    var c = co();
    if (c.adCd > 0) { toast('投流冷却中，还要 ' + c.adCd + ' 天', 'warn'); return false; }
    if (c.cash < K.adCost) { toast('营收不够，还差 ' + (K.adCost - c.cash), 'warn'); return false; }
    c.cash -= K.adCost;
    c.rep = clampRep(c.rep + K.adRep);
    c.adCd = K.adCd;
    G.audio.ok();
    refreshOffers();
    G.store.save();
    return true;
  }

  function progress() {
    var c = co();
    return {
      orders: Math.min(1, c.done / K.goalOrders),
      rep: Math.min(1, c.rep / K.goalRep),
      cash: Math.min(1, c.earned / K.goalCash)
    };
  }

  G.Company = {
    hooks: hooks,
    unlocked: unlocked,
    refreshOffers: refreshOffers,
    accept: accept,
    dropOrder: dropOrder,
    deliver: deliver,
    buyLine: buyLine,
    buyAi: buyAi,
    runAd: runAd,
    nextLineCost: nextLineCost,
    injectAvg: injectAvg,
    etaOf: etaOf,
    lineCount: lineCount,
    progress: progress,
    craftDef: craftDef
  };
})();
