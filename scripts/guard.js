/* 回归防护：专测那些"看起来没事、实际会毁存档"的坑。
 * 用法：node scripts/guard.js
 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

  let fail = 0;
  const check = (name, ok, detail) => {
    console.log((ok ? '  ✅ ' : '  ❌ ') + name + (detail ? '  ' + detail : ''));
    if (!ok) fail++;
  };

  // 1) 手滑（点歪）不得让手搓值变 NaN —— 曾导致存档货币永久损坏
  const r1 = await p.evaluate(() => {
    const s = G.store.get();
    s.tutorialDone = true;
    G.Game.start({ breakfast: 0 });
    const st = G.Game.state;
    G.UI.show(null);
    st.player.x = G.gfx.centerX(1); st.player.y = G.gfx.centerY(11);   // 咖啡角
    G.Game.update(0.016);
    // 强行在"手滑"区间点 10 次
    for (let i = 0; i < 10; i++) {
      st.craft.phase = 0.05;
      st.craft.cd = 0;
      G.Game.craftTap();
    }
    return { hc: st.hc, isNum: typeof st.hc === 'number' && isFinite(st.hc), combo: st.craft.combo };
  });
  check('手滑 10 次后手搓值仍是合法数字', r1.isNum, JSON.stringify(r1));

  // 2) 整局跑完，钱包不得出现 NaN / null
  const r2 = await p.evaluate(() => {
    const st = G.Game.state;
    for (let i = 0; i < 60 * 120 && !st.over; i++) { st.craft.phase = 0.05; G.Game.update(1 / 60); }
    const s = G.store.get();
    return { over: st.over, hc: s.hc, day: s.day, ok: typeof s.hc === 'number' && isFinite(s.hc) };
  });
  check('整局结束钱包合法', r2.ok, JSON.stringify(r2));

  // 3) 被 NaN 污染的老存档能被清洗回来
  const r3 = await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('offwork_big_result_save_v1'));
    raw.hc = null; raw.co.cash = null; raw.co.rep = null; raw.day = null; raw.crafts.coaster = null;
    localStorage.setItem('offwork_big_result_save_v1', JSON.stringify(raw));
    const d = G.store.load();
    return {
      hc: d.hc, cash: d.co.cash, rep: d.co.rep, day: d.day, coaster: d.crafts.coaster,
      ok: [d.hc, d.co.cash, d.co.rep, d.day, d.crafts.coaster].every((v) => typeof v === 'number' && isFinite(v))
    };
  });
  check('NaN 污染存档被清洗', r3.ok, JSON.stringify(r3));

  // 4) 第一条产品线必须免费（否则 startCash=0 → 永远接不到第一单的死锁）
  const r4 = await p.evaluate(() => {
    const s = G.store.get();
    s.day = 5; s.co.unlocked = true; s.co.cash = 0; s.co.lines = {};
    const price = G.Company.nextLineCost();
    const bought = G.Company.buyLine('coaster');
    G.Company.refreshOffers();
    return { price, bought, lines: Object.keys(s.co.lines).length, offers: s.co.offer.length };
  });
  check('零资金也能开出第一条产品线', r4.price === 0 && r4.bought && r4.offers > 0, JSON.stringify(r4));

  // 5) 没订单时的"预计交期"不得把产能估成 0（否则每单都显示赶不上）
  const r5 = await p.evaluate(() => {
    const s = G.store.get();
    s.co.hcHist = [];
    return { avg: G.Company.injectAvg(), ok: G.Company.injectAvg() >= 40 };
  });
  check('无历史数据时产能估算合理', r5.ok, JSON.stringify(r5));

  // 6) 图鉴里每个 id 都必须有解锁入口（防漏接线）
  const fs = require('fs');
  const src = ['js/data.js', 'js/game.js', 'js/company.js', 'js/ui.js', 'js/store.js']
    .map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
  const ids = await p.evaluate(() => G.RESULTS.map((r) => r.id));
  const orphan = ids.filter((id) => !src.includes("'" + id + "'"));
  check('38 个图鉴全部有解锁入口', orphan.length === 0, orphan.length ? '漏: ' + orphan.join(',') : ids.length + ' 个');

  // 7) 目标配置与文案一致
  const r7 = await p.evaluate(() => {
    G.UI.show('co');
    const K = G.COMPANY;
    return {
      goal: [K.goalOrders, K.goalRep, K.goalCash],
      txt: ['co-go1', 'co-go2', 'co-go3'].map((id) => document.getElementById(id).textContent)
    };
  });
  check('目标数字与配置一致',
    JSON.stringify(r7.goal) === JSON.stringify(r7.txt.map(Number)), JSON.stringify(r7));

  // 8) AndroidManifest 零权限（纯单机承诺）
  const mf = fs.readFileSync(path.join(__dirname, '..', 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  const perms = (mf.match(/uses-permission/g) || []).length;
  check('AndroidManifest 零权限', perms === 0, perms + ' 个');

  console.log(errs.length ? '\n❌ JS 报错: ' + errs.join(' | ') : '\n✅ 无 JS 报错');
  console.log(fail ? `\n❌ ${fail} 项未通过` : '\n✅ 全部通过');
  await b.close();
  process.exit(fail || errs.length ? 1 : 0);
})();
