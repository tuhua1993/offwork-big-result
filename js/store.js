/* 存档：纯 localStorage，单机无联网、无账号、无隐私收集 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var KEY = 'offwork_big_result_save_v1';

  function blankCo() {
    return {
      unlocked: false,
      cash: 0,            // 营收
      earned: 0,          // 累计营收（用于「现金流自由」）
      rep: 50,            // 口碑 0~100
      ai: 0,              // AI 流水线等级 0~3
      lines: {},          // 已开通产品线 craftId -> true
      orders: [],         // 进行中订单
      offer: [],          // 今日可选订单
      offerDay: 0,        // 上次刷新订单的天
      adCd: 0,            // 投流冷却剩余天数
      hcHist: [],         // 近 3 天局内手搓值（用于订单"预计交期"提示）
      done: 0,            // 完成订单数
      failed: 0,          // 违约数
      ended: false        // 是否已达成小而美
    };
  }

  function blank() {
    var crafts = {};
    G.CRAFTS.forEach(function (c) { crafts[c.id] = 0; });
    return {
      v: 1,
      day: 1,
      hc: 0,                 // 手搓值（货币）
      smellCarry: 0,         // 昨日结转班味
      crafts: crafts,
      results: {},           // id -> 解锁天数
      stats: {
        pot: 0, print: 0, pie: 0, ontimeStreak: 0, played: 0, bestGrade: '', bestDay: 0,
        perfect: 0, comboBest: 0, eventsSeen: {}, lastEvent: '', hardStreak: 0
      },
      settings: { sound: true },
      tutorialDone: false,
      ended: false,
      lastSmell: 0,
      co: blankCo()
    };
  }

  /* 清洗：早期版本"手滑"分支漏赋值会让货币变 NaN（存进 localStorage 变成 null），
   * 这里统一修回 0，避免老存档永久损坏。 */
  function sanitize(d) {
    var numKeys = ['day', 'hc', 'smellCarry', 'lastSmell'];
    for (var i = 0; i < numKeys.length; i++) {
      var k = numKeys[i];
      if (typeof d[k] !== 'number' || !isFinite(d[k])) d[k] = 0;
    }
    if (d.day < 1) d.day = 1;
    var coKeys = ['cash', 'earned', 'rep', 'ai', 'adCd', 'done', 'failed'];
    for (var j = 0; j < coKeys.length; j++) {
      var ck = coKeys[j];
      if (typeof d.co[ck] !== 'number' || !isFinite(d.co[ck])) d.co[ck] = 0;
    }
    d.co.rep = Math.max(0, Math.min(100, d.co.rep));
    d.co.ai = Math.max(0, Math.min(G.COMPANY.aiCost.length, d.co.ai));
    var stKeys = ['pot', 'print', 'pie', 'ontimeStreak', 'played', 'perfect', 'comboBest', 'hardStreak'];
    for (var m = 0; m < stKeys.length; m++) {
      var sk = stKeys[m];
      if (typeof d.stats[sk] !== 'number' || !isFinite(d.stats[sk])) d.stats[sk] = 0;
    }
    for (var c in d.crafts) {
      if (typeof d.crafts[c] !== 'number' || !isFinite(d.crafts[c])) d.crafts[c] = 0;
    }
    return d;
  }

  var data = blank();

  /* 补齐缺失字段（老存档平滑升级，不丢进度） */
  function merge(base, d) {
    for (var k in base) {
      if (!(k in d)) { d[k] = base[k]; continue; }
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) &&
          d[k] && typeof d[k] === 'object' && !Array.isArray(d[k])) {
        merge(base[k], d[k]);
      }
    }
    return d;
  }

  G.store = {
    get: function () { return data; },

    load: function () {
      try {
        var raw = window.localStorage.getItem(KEY);
        if (raw) {
          var d = JSON.parse(raw);
          if (d && d.v === 1) {
            data = merge(blank(), d);
            sanitize(data);
          }
        }
      } catch (e) { data = blank(); }
      return data;
    },

    save: function () {
      try { window.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 隐私模式下忽略 */ }
    },

    reset: function () { data = blank(); G.store.save(); },

    /* 升到某等级后某手作的效果倍率 */
    lv: function (id) { return data.crafts[id] || 0; },

    /* 手搓值（防御 NaN / 非数字） */
    addHc: function (n) {
      var v = (typeof data.hc === 'number' && isFinite(data.hc) ? data.hc : 0) +
              (typeof n === 'number' && isFinite(n) ? n : 0);
      data.hc = Math.max(0, Math.round(v));
    },

    /* 解锁大结果，返回是否为首次 */
    unlock: function (id) {
      if (data.results[id]) return false;
      data.results[id] = data.day;
      return true;
    },

    has: function (id) { return !!data.results[id]; },

    resultCount: function () { return Object.keys(data.results).length; },

    /* 购买/升级手作 */
    upgrade: function (id) {
      var def = null;
      for (var i = 0; i < G.CRAFTS.length; i++) if (G.CRAFTS[i].id === id) def = G.CRAFTS[i];
      if (!def) return false;
      var lv = data.crafts[id] || 0;
      if (lv >= def.cost.length) return false;
      var price = def.cost[lv];
      if (data.hc < price) return false;
      data.hc -= price;
      data.crafts[id] = lv + 1;
      G.store.save();
      return true;
    }
  };
})();
