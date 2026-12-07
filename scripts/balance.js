/* 平衡性验证：用一个"会玩的人"策略跑 30 天，看评级分布、公司经济、结局可达性。
 * 用法：node scripts/balance.js
 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DAYS = Number(process.argv[2] || 30);
const SLOPPY = process.argv[3] === 'sloppy';   // 手残玩家：掐点 55% 准、接单不看预计、偶尔摸鱼过头

(async () => {
  const b = await puppeteer.launch({
    executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: 'new', args: ['--no-sandbox', '--disable-gpu']
  });
  const p = await b.newPage();
  await p.setViewport({ width: 540, height: 960 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/'));
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await sleep(300);

  const out = await p.evaluate((DAYS, SLOPPY) => {
    const log = [];
    const s = G.store.get();
    s.tutorialDone = true;

    // 简单寻路：沿格子走 BFS，绕开墙和老板办公室
    // BFS 返回格子坐标序列
    function bfs(sr, sc, tr, tc) {
      const q = [[sr, sc, []]], seen = { [sr + ',' + sc]: 1 };
      while (q.length) {
        const [r, c, path] = q.shift();
        if (r === tr && c === tc) return path.concat([[r, c]]);
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc, k = nr + ',' + nc;
          if (nr < 0 || nr >= G.MAP.length || nc < 0 || nc >= 9 || seen[k]) continue;
          const ch = G.MAP[nr][nc];
          if (ch === '#' || ch === 'D') continue;
          seen[k] = 1;
          q.push([nr, nc, path.concat([[r, c]])]);
        }
      }
      return [];
    }

    // 逐格走到目标格（每格先对齐另一个轴，再推进主轴），逐帧驱动游戏
    function walkTo(tr, tc) {
      const st = G.Game.state, p = st.player;
      const sr = Math.floor((p.y - G.CFG.HUD_H) / G.CFG.CELL), sc = Math.floor(p.x / G.CFG.CELL);
      const route = bfs(sr, sc, tr, tc);
      for (const [r, c] of route) {
        const tx = G.gfx.centerX(c), ty = G.gfx.centerY(r);
        for (let guard = 0; guard < 600; guard++) {
          if (st.over) { G.Game.input.x = 0; G.Game.input.y = 0; return; }
          const dx = tx - p.x, dy = ty - p.y;
          if (Math.abs(dx) < 2 && Math.abs(dy) < 2) break;
          // 优先走偏差大的轴，避免卡墙角
          if (Math.abs(dx) >= Math.abs(dy)) { G.Game.input.x = Math.sign(dx); G.Game.input.y = 0; }
          else { G.Game.input.x = 0; G.Game.input.y = Math.sign(dy); }
          G.Game.update(1 / 60);
        }
      }
      G.Game.input.x = 0; G.Game.input.y = 0;
    }

    function stand(sec) {
      const st = G.Game.state;
      for (let i = 0; i < sec * 60 && !st.over; i++) G.Game.update(1 / 60);
    }

    // 搓到"完美"就点。SLOPPY 模式下只有 55% 的时候掐准，其余随手乱点（会断连击）
    function craftFor(sec) {
      const st = G.Game.state;
      let decided = false, willHit = true;
      for (let i = 0; i < sec * 60 && !st.over; i++) {
        const ph = st.craft.phase;
        if (st.craft.cd <= 0) {
          if (!decided) { decided = true; willHit = !SLOPPY || Math.random() < 0.55; }
          if (willHit) {
            if (ph >= G.TUNE.perfectLo + 0.06 && ph <= G.TUNE.perfectHi - 0.06) { G.Game.craftTap(); decided = false; }
          } else if (ph > 0.05 && ph < 0.95) {
            G.Game.craftTap(); decided = false;      // 随手点，多半手滑
          }
        }
        G.Game.update(1 / 60);
      }
    }

    // 处理当前任务；返回是否完成
    function doTask() {
      const st = G.Game.state;
      if (!st.task) return true;
      const t = st.task, def = t.def;
      if (t.stage === 'choice') { G.Game.taskChoice(0); return true; }
      if (def.need === 'reach') {
        const cells = G.ZONES[def.zone].cells;
        const c = cells[0];
        walkTo(c[0], c[1]);
        stand(0.1);
      } else if (def.need === 'tap') {
        for (let i = 0; i < 30 && st.task; i++) G.Game.taskTap();
      } else if (def.need === 'reply') {
        G.Game.taskReply();
      }
      return !st.task;
    }

    let lastEnd = null;
    G.Game.hooks.onEnd = (r) => { lastEnd = r; };

    for (let day = 1; day <= DAYS; day++) {
      lastEnd = null;
      G.Game.start({ breakfast: 0 });
      const st = G.Game.state;
      G.UI.show(null);

      // 策略：会玩的人 —— KPI 没满且班味可控就搬砖；班味过线就去咖啡角搓；
      // KPI 满后专心搓到低班味；17:00 打卡
      let guard = 0, atCoffee = false;
      while (!st.over && guard++ < 3000) {
        if (st.task) { doTask(); atCoffee = false; continue; }
        const h = G.Game.hour();
        if (h >= st.punchHour) { walkTo(11, 4); continue; }

        const needKpi = st.kpi < 100;
        const hi = needKpi ? (SLOPPY ? 68 : 55) : (SLOPPY ? 30 : 14);     // 班味上限：搬砖期容忍 55，KPI 满后压到 14（留出打卡余量）
        if (st.smell >= hi) {
          if (!atCoffee) { walkTo(11, 1); atCoffee = true; }
          craftFor(0.6);
        } else if (needKpi) {
          if (atCoffee || st.player.zone !== 'desk') { walkTo(6, 4); atCoffee = false; }
          stand(0.8);
        } else {
          if (!atCoffee) { walkTo(11, 1); atCoffee = true; }
          craftFor(0.6);
        }
      }

      // 结算后处理公司：有钱先开线，再接能交得上的单
      const c = s.co;
      if (G.Company.unlocked()) {
        G.Company.refreshOffers();
        while (G.Company.lineCount() < 8 && c.cash >= G.Company.nextLineCost()) {
          const ids = G.CRAFTS.map((x) => x.id).filter((id) => !c.lines[id]);
          if (!G.Company.buyLine(ids[0])) break;
        }
        // 接单：按真实日均入单量判断（和玩家看到的"预计交期"同一口径）
        G.Company.refreshOffers();
        const avg = G.Company.injectAvg();
        for (const o of c.offer.slice()) {
          if (c.orders.length >= G.COMPANY.orderSlots) break;
          const remain = o.dueDay - s.day;
          // 已有订单要占掉一部分产能
          let committed = 0;
          c.orders.forEach((x) => { committed += (x.need - x.got); });
          const spare = Math.max(0, remain * avg - committed);
          // 手残玩家不看预计交期：只要看着不太离谱就接
          if (SLOPPY ? (o.need <= remain * avg * 1.6) : (o.need <= spare)) {
            if (G.Company.accept(o.id)) committed += o.need;
          }
        }
        if (c.cash >= 400 && c.ai < 3 && G.Company.lineCount() >= 2) G.Company.buyAi();
        // 钱包有钱就升级手作（和玩家一样会花）
        for (const cr of G.CRAFTS) {
          while (s.hc >= cr.cost[s.crafts[cr.id] || 0] && s.crafts[cr.id] < (SLOPPY ? 2 : 3)) {
            if (!G.store.upgrade(cr.id)) break;
          }
        }
      }

      log.push({
        day, ev: st.ev.id, kind: lastEnd ? lastEnd.kind : 'stuck',
        grade: lastEnd ? lastEnd.grade : '?', score: lastEnd ? lastEnd.score : 0,
        smell: Math.round(st.smell), kpi: Math.round(st.kpi),
        hcDay: Math.floor(st.hc), combo: st.craft.best, perfect: st.craft.perfect,
        caught: st.caught,
        cash: c.cash, earned: c.earned, rep: c.rep, done: c.done, failed: c.failed,
        lines: Object.keys(c.lines).length, ai: c.ai, wallet: s.hc
      });
    }
    return { log, final: JSON.parse(JSON.stringify(s)) };
  }, DAYS, SLOPPY);

  const rows = out.log;
  console.log('day ev          kind  grade score smell kpi  hc  combo perf caught | cash earned rep done fail lines ai wallet');
  rows.forEach((r) => console.log(
    String(r.day).padStart(3) + ' ' + r.ev.padEnd(11) + ' ' + String(r.kind).padEnd(9) + ' ' +
    String(r.grade).padEnd(5) + String(r.score).padStart(5) +
    String(r.smell).padStart(5) + String(r.kpi).padStart(5) + String(r.hcDay).padStart(5) +
    String(r.combo).padStart(5) + String(r.perfect).padStart(5) + String(r.caught).padStart(5) + ' |' +
    String(r.cash).padStart(6) + String(r.earned).padStart(7) + String(r.rep).padStart(5) +
    String(r.done).padStart(5) + String(r.failed).padStart(5) + String(r.lines).padStart(5) + String(r.ai).padStart(3) +
    String(r.wallet).padStart(7)
  ));

  const c = out.final.co, st = out.final.stats;
  console.log('\n=== 汇总 ===');
  console.log('公司: 营收', c.cash, '累计', c.earned, '口碑', c.rep, '完成', c.done, '违约', c.failed, '产品线', Object.keys(c.lines).length, 'AI', c.ai);
  const K = await p.evaluate(() => G.COMPANY);
  console.log('小而美达成:', c.ended, `(目标 ${K.goalOrders}单/口碑${K.goalRep}/累计${K.goalCash})`);
  const missing = await p.evaluate(() => G.RESULTS.filter((r) => !G.store.has(r.id)).map((r) => r.id + '(' + r.name + ')'));
  console.log('未解锁图鉴 (' + missing.length + '):', missing.join(', '));
  console.log('图鉴:', Object.keys(out.final.results).length, '/', G_RESULTS_COUNT = 38);
  console.log('工坊钱包:', out.final.hc, '手作总等级:', Object.values(out.final.crafts).reduce((a, b) => a + b, 0), '/ 24');
  const dist = {};
  rows.forEach((r) => { dist[r.grade] = (dist[r.grade] || 0) + 1; });
  const kinds = {};
  rows.forEach((r) => { kinds[r.kind] = (kinds[r.kind] || 0) + 1; });
  console.log('评级分布:', JSON.stringify(dist), ' 结束方式:', JSON.stringify(kinds));
  console.log('完美搓累计:', st.perfect, '最高连击:', st.comboBest, '事件种类:', Object.keys(st.eventsSeen).length);
  console.log(errs.length ? '❌ JS 报错: ' + errs.join(' | ') : '✅ 无 JS 报错');
  await b.close();
})();
