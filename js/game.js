/* 核心玩法：一天一局，摸鱼潜行 + 班味管理 + 任务打断 + 大结果收集 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var C = G.CFG, T = G.TUNE;

  var S = null;                 // 局内状态
  var input = { x: 0, y: 0 };
  var hooks = { onResult: null, onToast: null, onEnd: null };

  /* ---------- 工具 ---------- */
  function tileAt(x, y) {
    var c = Math.floor(x / C.CELL), r = Math.floor((y - C.HUD_H) / C.CELL);
    if (r < 0 || r >= G.MAP.length || c < 0 || c >= 9) return '#';
    return G.MAP[r][c];
  }
  function blocked(x, y) {
    var t = tileAt(x, y);
    return t === '#' || t === 'D';
  }
  function zoneAt(x, y) {
    var t = tileAt(x, y);
    if (t === 'W') return (x > 4 * C.CELL && x < 5 * C.CELL && y > C.HUD_H + 6 * C.CELL && y < C.HUD_H + 7 * C.CELL) ? 'desk' : null;
    if (t === 'T') return 'tea';
    if (t === 'C') return 'coffee';
    if (t === 'S') return 'stairs';
    if (t === 'M') return 'meeting';
    if (t === 'P') return 'printer';
    if (t === 'E') return 'door';
    // 打卡机上一格也算
    var c = Math.floor(x / C.CELL), r = Math.floor((y - C.HUD_H) / C.CELL);
    if (r === 10 && c === 4) return 'door';
    return null;
  }
  function hour() { return C.START_HOUR + (S.t / C.DAY_SECONDS) * (C.END_HOUR - C.START_HOUR); }
  function clockText() {
    var h = Math.min(hour(), 18.5);
    var hh = Math.floor(h), mm = Math.floor((h - hh) * 6) * 10;
    if (h >= 18) { hh = 18; mm = 0; }
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function addSmell(v) { S.smell = Math.max(0, Math.min(T.smellMax, S.smell + v)); }
  function fx(x, y, text, color) { S.fxs.push({ x: x, y: y, text: text, color: color || '#ffffff', life: 1.3 }); }
  function toast(text, kind) { if (hooks.onToast) hooks.onToast(text, kind); }

  function instant(id, quiet) {
    if (G.store.unlock(id)) {
      G.audio.result();
      if (hooks.onResult) hooks.onResult(id, !!quiet);
    }
  }

  /* 预抽今天的 event：早餐页要先显示，start() 再取用，保证同一天不换事件 */
  var peeked = null;
  function peekEvent() {
    var save = G.store.get();
    if (peeked && peeked.day === save.day) return peeked.ev;
    var ev = G.eventDef(G.pickEvent(save.day, save.stats.lastEvent, save.stats.hardStreak));
    peeked = { day: save.day, ev: ev };
    return ev;
  }

  /* ---------- 开局 ---------- */
  function makePat(kind, path, x, y, speed, vLen, vHalf, look) {
    return {
      kind: kind, path: path,
      x: x, y: y, r: kind === 'boss' ? 17 : 15,
      dir: { x: 1, y: 0 }, idx: 1, pause: 0, moving: false,
      speed: speed, vLen: vLen, vHalf: vHalf, look: look
    };
  }

  function start(opts) {
    opts = opts || {};
    var save = G.store.get();
    var st = save.stats;
    var day = save.day;
    var d = G.diff(day);
    var lv = G.store.lv;

    // 每日事件（早餐页已预抽过，同一天保持一致）
    var ev = peekEvent();
    var evId = ev.id;
    var mod = ev.mod || {};
    if (mod.bossMul) d.bossSpeed *= mod.bossMul;
    if (mod.visionMul) d.visionLen *= mod.visionMul;
    if (mod.lookAround) d.lookAround = mod.lookAround;
    if (mod.endHour) d.endHour = mod.endHour;
    st.lastEvent = evId;
    st.hardStreak = ev.easy ? 0 : (st.hardStreak || 0) + 1;
    st.eventsSeen[evId] = 1;

    var base = save.smellCarry > 0 ? save.smellCarry : T.startSmell;
    base = Math.max(0, base - 4 * lv('coaster'));

    // 巡逻者：老板 + HR
    var pats = [];
    if (!mod.bossOff) {
      pats.push(makePat('boss', G.BOSS_PATH, G.gfx.centerX(2), G.gfx.centerY(3),
        d.bossSpeed, d.visionLen, d.visionHalfW, d.lookAround));
      if (mod.hr || day >= d.hrFrom) {
        pats.push(makePat('hr', G.HR_PATH, G.gfx.centerX(6), G.gfx.centerY(10),
          d.bossSpeed * 0.7, 2.0, 0.62, d.lookAround * 0.6));
      }
    }

    S = {
      day: day,
      d: d,
      ev: ev,
      mod: mod,
      punchHour: mod.punchHour || 17,
      endHour: mod.endHour || C.END_HOUR,
      t: 0,
      smell: base,
      kpi: 0,
      hc: 0,
      clockText: '09:00',
      player: { x: G.gfx.centerX(4), y: G.gfx.centerY(6) + 12, r: 15, dir: { x: 0, y: 1 }, freeze: 0, zone: 'desk' },
      boss: pats[0] || null,
      pats: pats,
      caught: 0,
      caughtByHr: 0,
      caughtCd: 0,
      task: null,
      taskTimer: 3.2,
      tasksLeft: d.taskCount,
      lastTask: '',
      coffees: mod.coffeeInf ? 99 : T.coffeeCount,
      coffeeInf: !!mod.coffeeInf,
      coffeeCd: 0,
      takeouts: 0,
      expresses: 0,
      teaTime: 0,
      hintCd: 0,
      over: false,
      craft: { combo: 0, best: 0, perfect: 0, phase: 0, cd: 0, idle: 0, last: '' },
      fxs: [],
      flash: 0,
      flashColor: '255,70,70',
      mates: [[4, 2], [4, 4], [4, 6], [6, 2], [6, 6]]
    };

    // 早餐（静默解锁，用轻提示代替横幅，避免开局挡操作）
    if (typeof opts.breakfast === 'number') {
      var b = G.BREAKFAST[opts.breakfast];
      if (b && b.ok) { instant('notburn', true); toast('🥣 早餐选对：不烧心', 'result'); }
      else if (b && b.smell) { addSmell(b.smell); toast('早餐没吃对，班味 +' + b.smell, 'warn'); }
    }
    G.audio.unlock();
  }

  /* ---------- 玩家 ---------- */
  function movePlayer(dt) {
    var p = S.player;
    if (p.freeze > 0) { p.freeze -= dt; return; }
    var sp = 195 * (1 + 0.07 * G.store.lv('fan'));
    var dx = input.x, dy = input.y;
    if (dx === 0 && dy === 0) return;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > 1) { dx /= len; dy /= len; }
    p.dir = { x: dx / (len > 1 ? 1 : len || 1), y: dy / (len > 1 ? 1 : len || 1) };

    var nx = p.x + dx * sp * dt;
    var ny = p.y + dy * sp * dt;
    var r = p.r;
    if (!blocked(nx - r, p.y - r) && !blocked(nx + r, p.y - r) && !blocked(nx - r, p.y + r) && !blocked(nx + r, p.y + r)) p.x = nx;
    if (!blocked(p.x - r, ny - r) && !blocked(p.x + r, ny - r) && !blocked(p.x - r, ny + r) && !blocked(p.x + r, ny + r)) p.y = ny;
  }

  /* ---------- 巡逻者（老板 / HR） ---------- */
  function updatePat(b, dt) {
    b.moving = false;
    if (b.pause > 0) {
      b.pause -= dt;
      return;
    }
    var tgt = b.path[b.idx];
    var tx = G.gfx.centerX(tgt[1]), ty = G.gfx.centerY(tgt[0]);
    var dx = tx - b.x, dy = ty - b.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var step = b.speed * dt;
    if (dist <= step) {
      // 到达路径点
      var prev = b.path[(b.idx - 1 + b.path.length) % b.path.length];
      var pdx = tx - G.gfx.centerX(prev[1]), pdy = ty - G.gfx.centerY(prev[0]);
      var pl = Math.sqrt(pdx * pdx + pdy * pdy) || 1;
      b.x = tx; b.y = ty;
      b.idx = (b.idx + 1) % b.path.length;
      // 拐点有概率回头张望
      if (Math.random() < b.look) {
        b.pause = 1.4;
        b.dir = { x: -pdx / pl, y: -pdy / pl };
      }
    } else {
      var ndx = dx / dist, ndy = dy / dist;
      b.x += ndx * step;
      b.y += ndy * step;
      b.moving = true;
      // 平滑转向
      b.dir.x += (ndx - b.dir.x) * Math.min(1, dt * 10);
      b.dir.y += (ndy - b.dir.y) * Math.min(1, dt * 10);
      var l = Math.sqrt(b.dir.x * b.dir.x + b.dir.y * b.dir.y) || 1;
      b.dir.x /= l; b.dir.y /= l;
    }
  }

  /* 视野实际长度：沿中心线步进，遇到墙/老板办公室即截断（墙能挡视线） */
  function visionLenOf(b) {
    var L = b.vLen * C.CELL * (1 - 0.12 * G.store.lv('scarf'));
    for (var d = 10; d <= L; d += 10) {
      if (blocked(b.x + b.dir.x * d, b.y + b.dir.y * d)) return Math.max(20, d - 10);
    }
    return L;
  }

  function inVision(b) {
    var p = S.player;
    var L = visionLenOf(b);
    var hw = b.vHalf * C.CELL;
    var dx = p.x - b.x, dy = p.y - b.y;
    var front = dx * b.dir.x + dy * b.dir.y;
    var side = Math.abs(-dx * b.dir.y + dy * b.dir.x);
    return front > -8 && front < L && side < hw;
  }

  function checkCaught(dt) {
    if (S.caughtCd > 0) { S.caughtCd -= dt; return; }
    var z = S.player.zone;
    if (z === 'desk' || z === 'meeting' || z === 'stairs') return; // 坐着/开会/楼梯间安全
    for (var i = 0; i < S.pats.length; i++) {
      var b = S.pats[i];
      if (!inVision(b)) continue;
      S.caught++;
      if (b.kind === 'hr') { S.caughtByHr++; instant('hrcatch'); }
      S.caughtCd = T.caughtCooldown;
      S.player.freeze = T.caughtFreeze * (1 - 0.2 * G.store.lv('clay'));
      b.pause = 0.9;
      addSmell(T.caughtSmell);
      S.flash = 0.35;
      S.flashColor = '255,70,70';
      G.audio.caught();
      fx(S.player.x, S.player.y - 34, (b.kind === 'hr' ? 'HR 逮到！' : '被抓！') + '班味 +' + T.caughtSmell, '#ff6b6b');
      return;
    }
  }

  function isCraftZone(z) { return z === 'tea' || z === 'coffee' || z === 'stairs'; }
  function punchHour() { return S.mod.punchHour || 17; }
  function endHour() { return S.d.endHour || C.END_HOUR; }

  /* ---------- 状态推进 ---------- */
  function updateState(dt) {
    var p = S.player;
    p.zone = zoneAt(p.x, p.y);
    var z = p.zone;
    var mod = S.mod;
    var smellMul = mod.smellMul || 1;
    var kpiMul = mod.kpiMul || 1;
    var hcMul = mod.hcMul || 1;

    if (z === 'desk') {
      addSmell(T.smellWork * smellMul * dt);
      S.kpi = Math.min(100, S.kpi + T.kpiWork * kpiMul * (1 + 0.15 * G.store.lv('keycap')) * dt);
    } else if (isCraftZone(z)) {
      var rate = z === 'tea' ? T.smellTea * (mod.teaMul || 1) : z === 'coffee' ? T.smellCoffee : T.smellStairs;
      var hcRate = z === 'tea' ? T.hcTea : z === 'coffee' ? T.hcCoffee : T.hcStairs;
      if (z === 'tea') hcRate *= 1 + 0.3 * G.store.lv('cup');
      addSmell(rate * smellMul * dt);
      var before = Math.floor(S.hc);
      S.hc += hcRate * hcMul * dt;
      if (Math.floor(S.hc) > before && Math.floor(S.hc) % 5 === 0) G.audio.craft();
      if (z === 'tea') {
        S.teaTime += dt;
        if (S.teaTime >= 20) instant('toilet');
      }
    } else {
      addSmell(T.smellIdle * smellMul * dt);
    }

    // 手搓摆针：只有站在摸鱼点才摆
    var c = S.craft;
    if (isCraftZone(z) && p.freeze <= 0) {
      c.phase = 0.5 - 0.5 * Math.cos((S.t * 2 * Math.PI) / T.swingPeriod);
      if (c.cd > 0) c.cd -= dt;
      c.idle += dt;
      if (c.idle > T.comboDecay && c.combo > 0) c.combo = 0;
    } else {
      c.phase = 0;
      c.combo = 0;
    }

    if (S.coffeeCd > 0) S.coffeeCd -= dt;
    if (S.hintCd > 0) S.hintCd -= dt;

    // 打卡
    if (z === 'door') {
      if (hour() >= punchHour()) { finish('punch'); return; }
      if (S.hintCd <= 0) { fx(p.x, p.y - 34, punchHour() + ':00 才能打卡', '#ffd166'); S.hintCd = 2.2; }
    }

    if (S.smell >= T.smellMax) { finish('crisp'); return; }
    if (hour() >= endHour()) { finish('overtime'); return; }

    if (S.hc >= 150) instant('handcraft');
  }

  /* ---------- 手搓连击：点「搓」的时机判定 ---------- */
  function craftTap() {
    if (!S || S.over) return false;
    var z = S.player.zone;
    if (!isCraftZone(z) || S.player.freeze > 0) return false;
    var c = S.craft;
    if (c.cd > 0) return false;
    c.cd = T.tapCd;
    c.idle = 0;

    var ph = c.phase;
    var mult = 1 + Math.min(c.combo, T.comboMax) * 0.08;
    var hcMul = S.mod.hcMul || 1;
    var gain, label, color;
    if (ph >= T.perfectLo && ph <= T.perfectHi) {
      c.combo++;
      c.perfect++;
      if (c.combo > c.best) c.best = c.combo;
      gain = T.perfectHc * mult * hcMul;
      addSmell(T.perfectSmell);
      label = '完美 ×' + c.combo;
      color = '#ffd166';
      G.audio.ok();
      if (c.combo >= 10) instant('combo10');
      if (c.combo >= 30) instant('combo30');
    } else if (ph >= T.goodLo && ph <= T.goodHi) {
      gain = T.goodHc * mult * hcMul;
      label = '还行';
      color = '#a7f3d0';
      G.audio.craft();
    } else {
      // gain 必须赋值：漏了会导致 S.hc += undefined → NaN，存档货币永久损坏
      c.combo = 0;
      gain = 0;
      label = '手滑了';
      color = '#ff8a5c';
      G.audio.warn();
    }
    S.hc += gain;
    c.last = label;
    fx(S.player.x, S.player.y - 78, label + ' +' + Math.round(gain), color);
    return true;
  }

  /* ---------- 任务 ---------- */
  var WEIGHTS = [
    ['meeting', 20], ['work', 20], ['takeout', 15], ['express', 15],
    ['print', 15], ['pot', 8], ['atall', 7]
  ];

  function pickTask() {
    var bias = S.mod.bias || {};
    var total = 0;
    var ws = WEIGHTS.map(function (w) {
      var v = w[0] === S.lastTask ? 0 : w[1] * (bias[w[0]] || 1);
      total += v;
      return v;
    });
    var r = Math.random() * total;
    for (var i = 0; i < WEIGHTS.length; i++) {
      r -= ws[i];
      if (ws[i] > 0 && r <= 0) return WEIGHTS[i][0];
    }
    return 'work';
  }

  function spawnTask() {
    var type = pickTask();
    var def = G.TASKS[type];
    var time = def.time + 1.5 * G.store.lv('candle');
    S.task = { type: type, def: def, timeLeft: time, timeTotal: time, stage: 'go', tapsLeft: def.taps || 0 };
    S.lastTask = type;
    S.tasksLeft--;
    G.audio.task();
    toast('📌 ' + def.text, 'task');
  }

  function taskOk() {
    var t = S.task, def = t.def;
    addSmell(def.smellOk || 0);
    S.kpi = Math.min(100, S.kpi + (def.kpiOk || 0));
    G.audio.ok();
    fx(S.player.x, S.player.y - 34, def.good, '#4ade80');
    var st = G.store.get().stats;
    if (t.type === 'takeout') {
      S.takeouts++;
      addSmell(T.takeoutSmell);
      if (S.takeouts >= 3) instant('takeout');
    }
    if (t.type === 'express') { S.expresses++; if (S.expresses >= 3) instant('haull'); }
    if (t.type === 'print') { st.print++; if (st.print >= 5) instant('help'); }
    if (t.type === 'pot') { st.pot++; if (st.pot >= 5) instant('pot'); }
    S.task = null;
  }

  function taskFail() {
    var t = S.task, def = t.def;
    addSmell(def.smellFail || 0);
    G.audio.warn();
    fx(S.player.x, S.player.y - 34, def.bad, '#ff8a5c');
    S.flash = 0.2;
    S.flashColor = '255,140,60';
    S.task = null;
  }

  function updateTask(dt) {
    if (S.task) {
      var t = S.task;
      t.timeLeft -= dt;
      if (t.timeLeft <= 0) { taskFail(); return; }
      if (t.stage === 'go' && t.def.need === 'reach' && S.player.zone === t.def.zone) {
        if (t.type === 'meeting') { t.stage = 'choice'; G.audio.click(); }
        else taskOk();
      }
      return;
    }
    if (S.tasksLeft > 0 && hour() < 17) {
      S.taskTimer -= dt;
      if (S.taskTimer <= 0) {
        spawnTask();
        S.taskTimer = S.d.taskGapMin + Math.random() * (S.d.taskGapMax - S.d.taskGapMin);
      }
    }
  }

  /* ---------- 局内操作（供 UI 调用） ---------- */
  function taskTap() {
    if (!S.task || S.task.type !== 'pot') return;
    S.task.tapsLeft--;
    G.audio.click();
    if (S.task.tapsLeft <= 0) taskOk();
  }
  function taskReply() {
    if (!S.task || S.task.type !== 'atall') return;
    taskOk();
  }
  function taskChoice(kind) {
    if (!S.task || S.task.type !== 'meeting' || S.task.stage !== 'choice') return;
    var st = G.store.get().stats;
    if (kind === 'yes') {
      S.kpi = Math.min(100, S.kpi + 12);
      addSmell(3);
      st.pie++;
      if (st.pie >= 3) instant('pie');
      fx(S.player.x, S.player.y - 34, '老板很满意，KPI +12', '#ffd166');
    } else {
      addSmell(-8);
      fx(S.player.x, S.player.y - 34, '灵魂出窍，班味 -8', '#7dd3fc');
      instant('afk');
    }
    G.audio.ok();
    S.task = null;
  }
  function drinkCoffee() {
    if (S.over || S.coffeeCd > 0) return false;
    if (!S.coffeeInf && S.coffees <= 0) return false;
    if (!S.coffeeInf) S.coffees--;
    S.coffeeCd = 0.8;
    addSmell(T.coffeeSmell);
    G.audio.ok();
    fx(S.player.x, S.player.y - 34, '咖啡续命，班味 ' + T.coffeeSmell, '#c084fc');
    if (!S.coffeeInf && S.coffees === 0) instant('coffee');
    return true;
  }

  /* ---------- 结算 ---------- */
  function grade(total) {
    // S 只给完美局：准时打卡(40) + 班味<20(30) + KPI 100(30) = 100。
    // 阈值不能定在 92——那正好等于「准时 + 班味<40 + KPI 100」，会卡线，
    // 实测手残玩家也能天天 S。96 保证只有满分能拿 S。
    return total >= 96 ? 'S' : total >= 72 ? 'A' : total >= 52 ? 'B' : total >= 32 ? 'C' : 'D';
  }

  function finish(kind) {
    if (S.over) return;
    S.over = true;
    var save = G.store.get();
    var st = save.stats;
    var h = hour();
    var ph = punchHour();
    var score = 0;
    var timeScore = kind === 'punch' ? (h < ph + 0.5 ? 40 : 32) : kind === 'overtime' ? 5 : 0;
    var smellScore = kind === 'crisp' ? 0 : S.smell < 20 ? 30 : S.smell < 40 ? 22 : S.smell < 60 ? 14 : S.smell < 80 ? 6 : 0;
    var kpiScore = S.kpi >= 100 ? 30 : S.kpi >= 70 ? 20 : S.kpi >= 40 ? 10 : 3;
    score = timeScore + smellScore + kpiScore;
    var g = grade(score);

    var hcDay = Math.floor(S.hc);
    var reward = Math.round((20 + score * 0.8) * (1 + 0.2 * G.store.lv('stool')));
    if (kind === 'crisp') reward = Math.round(reward * 0.5);

    // 大结果
    var got = [];
    function chk(id) { if (G.store.unlock(id)) got.push(id); }
    if (kind === 'punch') {
      chk('ontime');
      if (h < ph + 0.5) chk('early');
      if (S.smell < 20) chk('smooth');
      if (S.smell <= 0.5) chk('fresh');
      st.ontimeStreak++;
      if (st.ontimeStreak >= 3) chk('sleep');
      if (st.ontimeStreak >= 5) chk('ticket');
    } else {
      st.ontimeStreak = 0;
    }
    if (S.kpi >= 100) chk('salary');
    if (S.caught === 0) chk('ghost');
    if (g === 'S') {
      chk('boom');
      if (S.ev.id === 'boss_out') chk('bosseasy');
    }
    if (hcDay >= 150) chk('handcraft');
    if (kind === 'crisp') chk('crisp');
    if (S.day >= 5) chk('friday');
    if (S.day >= C.DAYS && kind !== 'crisp') { chk('oneperson'); save.ended = true; }
    if (G.store.resultCount() >= 12) chk('collector');

    // 事件 / 连击相关
    var seen = Object.keys(st.eventsSeen).length;
    if (seen >= 5) chk('event5');
    if (seen >= 12) chk('event12');
    st.perfect = (st.perfect || 0) + S.craft.perfect;
    st.comboBest = Math.max(st.comboBest || 0, S.craft.best);
    if (st.perfect >= 20) chk('perfect20');
    if (S.craft.best >= 10) chk('combo10');
    if (S.craft.best >= 30) chk('combo30');

    // 一人公司：灌订单 + 到期结算
    var crep = G.Company.deliver(hcDay);

    // 写入存档
    st.played++;
    st.bestDay = Math.max(st.bestDay, S.day);
    if (!st.bestGrade || 'SABCD'.indexOf(g) < 'SABCD'.indexOf(st.bestGrade)) st.bestGrade = g;
    save.lastSmell = Math.round(S.smell);
    save.smellCarry = kind === 'crisp' ? 50 : Math.round(S.smell * 0.6);
    var total = crep.wallet + reward;
    G.store.addHc(total);
    var endedNow = false;
    if (save.ended && S.day >= C.DAYS && !save._endShown) { endedNow = true; save._endShown = true; }
    save.day = S.day + 1;
    G.store.save();

    if (got.length || crep.settled.length) G.audio.result();
    if (kind === 'crisp' || kind === 'overtime') G.audio.fail();

    if (hooks.onEnd) {
      hooks.onEnd({
        kind: kind, day: S.day, clock: clockText(), smell: Math.round(S.smell),
        kpi: Math.round(S.kpi), hcDay: hcDay, reward: reward, total: total,
        grade: g, score: score, timeScore: timeScore, smellScore: smellScore, kpiScore: kpiScore,
        got: got, caught: S.caught, endedNow: endedNow,
        ev: S.ev, combo: S.craft.best, perfect: S.craft.perfect, co: crep
      });
    }
  }

  /* ---------- 主循环 ---------- */
  function update(dt) {
    if (!S || S.over) return;
    dt = Math.min(dt, 0.05);
    S.t += dt;
    S.clockText = clockText();
    movePlayer(dt);
    for (var i = 0; i < S.pats.length; i++) updatePat(S.pats[i], dt);
    checkCaught(dt);
    updateState(dt);
    if (!S.over) updateTask(dt);
    for (var i = S.fxs.length - 1; i >= 0; i--) {
      S.fxs[i].life -= dt;
      S.fxs[i].y -= 26 * dt;
      if (S.fxs[i].life <= 0) S.fxs.splice(i, 1);
    }
    if (S.flash > 0) S.flash -= dt;
  }

  /* 地板矩形列表（用于裁剪视野，避免画到墙上） */
  var floorRects = null;
  function buildFloorRects() {
    floorRects = [];
    for (var r = 0; r < G.MAP.length; r++) {
      var c = 0;
      while (c < 9) {
        var ch = G.MAP[r][c];
        if (ch === '#' || ch === 'D') { c++; continue; }
        var start = c;
        while (c < 9 && G.MAP[r][c] !== '#' && G.MAP[r][c] !== 'D') c++;
        floorRects.push([start * C.CELL, C.HUD_H + r * C.CELL, (c - start) * C.CELL, C.CELL]);
      }
    }
  }

  /* ---------- 绘制 ---------- */
  function draw(ctx) {
    if (!S) return;
    var g = G.gfx, COL = g.COL;
    g.drawStatic(ctx);

    // 任务目标区域高亮
    var tgt = null;
    if (S.task && S.task.stage === 'go' && S.task.def.zone) tgt = S.task.def.zone;
    if (tgt) {
      var pulse = 0.35 + 0.25 * Math.sin(S.t * 7);
      ctx.fillStyle = 'rgba(255, 209, 102,' + pulse + ')';
      G.ZONES[tgt].cells.forEach(function (c) {
        ctx.fillRect(g.cellX(c[1]), g.cellY(c[0]), C.CELL, C.CELL);
      });
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      var zc = G.ZONES[tgt].cells;
      var r0 = zc[0][0], r1 = zc[zc.length - 1][0];
      var c0 = zc[0][1], c1 = zc[0][1];
      zc.forEach(function (c) { r0 = Math.min(r0, c[0]); r1 = Math.max(r1, c[0]); c0 = Math.min(c0, c[1]); c1 = Math.max(c1, c[1]); });
      g.rr(ctx, g.cellX(c0) + 3, g.cellY(r0) + 3, (c1 - c0 + 1) * C.CELL - 6, (r1 - r0 + 1) * C.CELL - 6, 8);
      ctx.stroke();
    }

    // 打卡时间后打卡机闪烁
    if (hour() >= punchHour()) {
      var a = 0.3 + 0.25 * Math.sin(S.t * 9);
      ctx.fillStyle = 'rgba(255, 209, 102,' + a + ')';
      ctx.fillRect(g.cellX(4), g.cellY(11), C.CELL, C.CELL);
      ctx.fillRect(g.cellX(4), g.cellY(10), C.CELL, C.CELL);
    }

    // 巡逻者视野（裁剪到地板，墙和老板办公室不显示）
    var p = S.player;
    if (!floorRects) buildFloorRects();
    S.pats.forEach(function (b) {
      var L = visionLenOf(b);
      var hw = b.vHalf * C.CELL;
      ctx.save();
      ctx.beginPath();
      floorRects.forEach(function (f) { ctx.rect(f[0], f[1], f[2], f[3]); });
      ctx.clip();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.dir.y, b.dir.x));
      ctx.fillStyle = b.kind === 'hr' ? 'rgba(255, 120, 90, 0.24)' : COL.vision;
      g.rr(ctx, -10, -hw, L + 10, hw * 2, 12);
      ctx.fill();
      ctx.strokeStyle = b.kind === 'hr' ? 'rgba(255, 90, 60, 0.75)' : COL.visionEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    });

    // 同事
    S.mates.forEach(function (m) {
      g.person(ctx, g.centerX(m[1]), g.centerY(m[0]) + 14, 13, COL.mate, '#7f8b98', { hair: '#4a4a4a' });
    });

    // 巡逻者
    S.pats.forEach(function (b) {
      if (b.kind === 'hr') {
        g.person(ctx, b.x, b.y, b.r, '#4a6fa5', '#2f4f7f', { dir: b.dir, hair: '#5a3a2a' });
        g.tag(ctx, b.pause > 0 ? '张望中' : 'HR', b.x, b.y - 32, '#2f4f7f', '#ffffff');
      } else {
        g.person(ctx, b.x, b.y, b.r, COL.boss, COL.bossDark, { glasses: true, dir: b.dir, hair: '#3a2a22' });
        g.tag(ctx, b.pause > 0 ? '张望中' : '老板', b.x, b.y - 34, '#7c4a3a', '#ffffff');
      }
    });

    // 玩家
    g.person(ctx, p.x, p.y, p.r, COL.player, COL.playerDark, { dir: p.dir });
    var st = '走动';
    var bg = '#2563eb';
    if (p.freeze > 0) { st = '被留住'; bg = '#dc2626'; }
    else if (p.zone === 'desk') { st = '搬砖'; bg = '#059669'; }
    else if (p.zone === 'tea' || p.zone === 'coffee' || p.zone === 'stairs') { st = '手搓中'; bg = '#7c3aed'; }
    else if (p.zone === 'meeting') { st = '开会'; bg = '#0284c7'; }
    g.tag(ctx, st, p.x, p.y - 34, bg, '#ffffff');

    // 指向目标的箭头
    if (tgt) {
      var zc2 = G.ZONES[tgt].cells;
      var tx = 0, ty = 0;
      zc2.forEach(function (c) { tx += g.centerX(c[1]); ty += g.centerY(c[0]); });
      tx /= zc2.length; ty /= zc2.length;
      var dx = tx - p.x, dy = ty - p.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 70) {
        var ang = Math.atan2(dy, dx);
        var ax = p.x + Math.cos(ang) * 46, ay = p.y + Math.sin(ang) * 46;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(12, 0); ctx.lineTo(-6, -8); ctx.lineTo(-2, 0); ctx.lineTo(-6, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 飘字
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px "PingFang SC","Microsoft YaHei",sans-serif';
    S.fxs.forEach(function (f) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(30,30,40,0.75)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    });
    ctx.globalAlpha = 1;

    // 手搓摆针：站在摸鱼点时显示，针落在中间亮区时点「搓」= 完美
    if (isCraftZone(p.zone) && p.freeze <= 0 && !S.over) {
      var bw = 76, bh = 11;
      var bx = Math.max(4, Math.min(C.W - bw - 4, p.x - bw / 2));
      var by = p.y - 58;
      ctx.fillStyle = 'rgba(30,34,42,0.85)';
      g.rr(ctx, bx - 2, by - 2, bw + 4, bh + 4, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      g.rr(ctx, bx, by, bw, bh, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(167,243,208,0.55)';
      ctx.fillRect(bx + bw * T.goodLo, by, bw * (T.goodHi - T.goodLo), bh);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(bx + bw * T.perfectLo, by, bw * (T.perfectHi - T.perfectLo), bh);
      var nx = bx + bw * S.craft.phase;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(nx - 1.5, by - 3, 3, bh + 6);
      if (S.craft.combo > 0) {
        ctx.font = 'bold 12px "PingFang SC","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(30,30,40,0.8)';
        ctx.strokeText('连击 ' + S.craft.combo, bx + bw + 6, by + bh / 2);
        ctx.fillStyle = '#ffd166';
        ctx.fillText('连击 ' + S.craft.combo, bx + bw + 6, by + bh / 2);
      }
    }

    g.hud(ctx, S);
    drawFooter(ctx);

    if (S.flash > 0) {
      ctx.fillStyle = 'rgba(' + S.flashColor + ',' + (S.flash * 0.6) + ')';
      ctx.fillRect(0, C.HUD_H, C.W, C.H - C.HUD_H);
    }
  }

  /* 底部状态栏：当前目标 + 所在区域效果 */
  function drawFooter(ctx) {
    var y = C.HUD_H + G.MAP.length * C.CELL;
    ctx.fillStyle = '#2f3640';
    ctx.fillRect(0, y, C.W, C.H - y);
    ctx.fillStyle = '#454f5c';
    ctx.fillRect(0, y, C.W, 3);

    var msg = '目标：' + punchHour() + ':00 后去打卡机下班';
    var color = '#ffffff';
    var sub = '坐工位涨班味 · 摸鱼手搓降班味';
    if (S.smell >= 80) { msg = '班味快爆了！快去摸鱼'; color = '#ff8a8a'; }
    else if (hour() >= punchHour()) { msg = '打卡机已开放，快跑！'; color = '#ffd166'; }

    var z = S.player.zone;
    if (z === 'desk') sub = '搬砖中：KPI ↑  班味 ↑';
    else if (z === 'tea') sub = '茶水间手搓：班味 ↓↓↓  手搓值 ↑↑';
    else if (z === 'coffee') sub = '咖啡角手搓：班味 ↓↓↓  手搓值 ↑↑↑';
    else if (z === 'stairs') sub = '楼梯间：老板看不见，但手搓慢';
    else if (z === 'meeting') sub = '会议室：开会中，老板不会抓你';
    else if (z === 'door') sub = hour() >= punchHour() ? '打卡中…' : '还没到 ' + punchHour() + ':00';
    else if (S.player.freeze > 0) sub = '被老板留住了…';
    if (isCraftZone(z) && S.player.freeze <= 0) sub = '看头顶摆针：针到亮区点「搓」= 完美连击';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(msg, C.W / 2 - 30, y + 30);
    ctx.font = '13px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillStyle = '#aab4c0';
    ctx.fillText(sub, C.W / 2 - 30, y + 56);
  }

  G.Game = {
    start: start,
    update: update,
    draw: draw,
    input: input,
    hooks: hooks,
    taskTap: taskTap,
    taskReply: taskReply,
    taskChoice: taskChoice,
    drinkCoffee: drinkCoffee,
    craftTap: craftTap,
    peekEvent: peekEvent,
    isCraftZone: isCraftZone,
    get state() { return S; },
    zoneAt: zoneAt,
    hour: hour
  };
})();
