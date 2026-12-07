/* 冒烟测试：用系统 Edge 跑完整流程 + 截图。
 * 覆盖：键盘 / 真实触摸 / 按钮点击三路输入 + 每日事件 + 手搓连击 + 一人公司全链路。
 * 用法：node scripts/smoke.js
 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
].find((p) => fs.existsSync(p));

const OUT = path.join(__dirname, '..', 'preview');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ORIGIN = { x: 270, y: 500 };

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 2, hasTouch: true });
  const cdp = await page.createCDPSession();

  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });

  const url = 'file://' + path.join(__dirname, '..', 'index.html').replace(/\\/g, '/');
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  await sleep(400);
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });

  async function keyUntil(key, pred, maxMs) {
    await page.keyboard.down(key);
    const t0 = Date.now();
    while (Date.now() - t0 < (maxMs || 3500)) {
      if (await page.evaluate(pred)) break;
      await sleep(40);
    }
    await page.keyboard.up(key);
    await sleep(60);
  }
  async function touchUntil(dx, dy, pred, maxMs) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ORIGIN.x, y: ORIGIN.y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ORIGIN.x + dx * 30, y: ORIGIN.y + dy * 30 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ORIGIN.x + dx * 44, y: ORIGIN.y + dy * 44 }] });
    const t0 = Date.now();
    while (Date.now() - t0 < (maxMs || 3500)) {
      if (await page.evaluate(pred)) break;
      await sleep(40);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(80);
  }
  const st = () => page.evaluate(() => {
    const s = G.Game.state;
    if (!s) return null;
    return {
      ev: s.ev.id, zone: s.player.zone, x: Math.round(s.player.x), y: Math.round(s.player.y),
      smell: Math.round(s.smell), hc: Math.floor(s.hc), kpi: Math.round(s.kpi),
      combo: s.craft.combo, best: s.craft.best, perfect: s.craft.perfect,
      pats: s.pats.map((p) => p.kind).join('+'),
      t: +s.t.toFixed(1), clock: s.clockText, task: s.task ? s.task.type + '/' + s.task.stage : '-',
      caught: s.caught, over: s.over, cur: G.UI.current
    };
  });

  await shot('01-menu');

  // 教程 → 早餐（应显示今日事件）
  await page.click('#btn-start');
  await sleep(200);
  await shot('02-tutor');
  for (let i = 0; i < 8; i++) {
    if (await page.evaluate(() => G.UI.current !== 'tutor')) break;
    await page.click('#tutor-next');
    await sleep(120);
  }
  await sleep(300);
  await shot('03-breakfast');
  console.log('早餐页事件  ', await page.evaluate(() => document.getElementById('bf-event').textContent));
  await page.click('[data-bf="0"]');
  await sleep(900);
  await shot('04-game-start');
  console.log('开局        ', JSON.stringify(await st()));

  // 【键盘】去咖啡角手搓
  await keyUntil('a', () => G.Game.state.player.x < 80);
  await keyUntil('s', () => G.Game.state.player.zone === 'coffee');
  console.log('键盘到咖啡角', JSON.stringify(await st()));

  // 手搓连击：等摆针进完美区再点「搓」
  let taps = 0;
  for (let i = 0; i < 60; i++) {
    const ph = await page.evaluate(() => G.Game.state.craft.phase);
    const cd = await page.evaluate(() => G.Game.state.craft.cd);
    if (ph >= 0.4 && ph <= 0.6 && cd <= 0) {
      await page.click('#btn-craft');
      taps++;
      if (taps === 3) await shot('05-crafting');
      if (taps >= 12) break;
    }
    await sleep(45);
  }
  console.log('连击 ' + taps + ' 次   ', JSON.stringify(await st()));
  await page.keyboard.press('Space');
  await sleep(100);

  // 等任务出现
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(() => !!G.Game.state.task)) break;
    await sleep(100);
  }
  await sleep(200);
  await shot('06-task');

  // 【触摸】推到打卡时间，去打卡
  await page.evaluate(() => { G.Game.state.t = 98; });
  await sleep(300);
  await touchUntil(0, -1, () => G.Game.state.player.y < 745);
  await touchUntil(1, 0, () => G.Game.state.player.zone === 'door' || G.Game.state.over);
  await sleep(900);
  await shot('08-result');
  console.log('打卡后      ', JSON.stringify(await st()));

  const res = await page.evaluate(() => ({
    screen: G.UI.current,
    grade: document.getElementById('res-grade').textContent,
    day: G.store.get().day,
    hc: G.store.get().hc,
    results: Object.keys(G.store.get().results),
    co: document.getElementById('res-co').textContent
  }));
  console.log('结算        ', JSON.stringify(res));

  await page.click('#res-next');
  await sleep(300);

  // ---------- 一人公司全链路 ----------
  await page.evaluate(() => {
    const s = G.store.get();
    s.day = 4;
    s.co.cash = 1200;
    s.co.rep = 60;
    G.store.save();
    G.UI.renderMenu();
  });
  await sleep(200);
  await shot('09-menu-co');
  console.log('公司按钮    ', await page.evaluate(() => document.getElementById('btn-co').textContent));

  await page.click('#btn-co');
  await sleep(300);
  await shot('10-co-empty');

  await page.click('[data-line="coaster"]');
  await sleep(150);
  await page.click('[data-line="cup"]');
  await sleep(200);
  const offers = await page.evaluate(() => G.store.get().co.offer.map((o) => o.id));
  console.log('可选订单    ', offers.length, '个');
  for (const id of offers.slice(0, 2)) await page.evaluate((i) => G.Company.accept(i), id);
  await page.click('#co-back');
  await sleep(150);
  await page.click('#btn-co');
  await sleep(300);
  await shot('11-co-orders');
  console.log('公司状态    ', JSON.stringify(await page.evaluate(() => {
    const c = G.store.get().co;
    return { cash: c.cash, rep: c.rep, lines: Object.keys(c.lines), orders: c.orders.length, offers: c.offer.length, ai: c.ai };
  })));

  await page.click('[data-ai="1"]');
  await sleep(150);
  await page.click('[data-ad="1"]');
  await sleep(200);
  await shot('12-co-ops');

  // 模拟第二天：手搓值灌入订单 + 交付
  const rep2 = await page.evaluate(() => G.Company.deliver(300));
  console.log('次日交付    ', JSON.stringify(rep2));
  console.log('交付后      ', JSON.stringify(await page.evaluate(() => {
    const c = G.store.get().co;
    return { cash: c.cash, rep: c.rep, done: c.done, failed: c.failed, orders: c.orders.length };
  })));

  // 违约路径
  const bad = await page.evaluate(() => {
    const s = G.store.get();
    s.co.orders.push({ id: 'x1', craft: 'coaster', need: 500, got: 0, pay: 400, penalty: 160, dueDay: s.day, made: s.day });
    const r = G.Company.deliver(10);
    return { settled: r.settled, rep: s.co.rep, cash: s.co.cash, failed: s.co.failed };
  });
  console.log('违约测试    ', JSON.stringify(bad));

  // 小而美结局
  const win = await page.evaluate(() => {
    const c = G.store.get().co;
    c.done = 15; c.rep = 90; c.earned = 5200; c.orders = [];
    const r = G.Company.deliver(0);
    return { unlocked: r.unlocked, ended: c.ended, has: G.store.has('smallgood') };
  });
  console.log('小而美      ', JSON.stringify(win));

  await page.click('#co-back');
  await sleep(200);
  await page.click('#btn-book');
  await sleep(300);
  await shot('13-book');
  console.log('图鉴        ', await page.evaluate(() => document.getElementById('book-n').textContent + ' / ' + document.getElementById('book-total').textContent));

  console.log(errors.length ? '❌ 报错:\n' + errors.join('\n') : '✅ 无 JS 报错');
  await browser.close();
})();
