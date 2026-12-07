/* 冒烟测试：用系统 Edge 跑完整流程 + 截图。
 * 覆盖三路输入：键盘（WASD）/ 真实触摸（CDP touch 事件）/ 按钮点击。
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

  // 键盘按住直到条件成立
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
  // 真实触摸按住直到条件成立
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
      zone: s.player.zone, x: Math.round(s.player.x), y: Math.round(s.player.y),
      smell: Math.round(s.smell), hc: Math.floor(s.hc), kpi: Math.round(s.kpi),
      t: +s.t.toFixed(1), clock: s.clockText, task: s.task ? s.task.type + '/' + s.task.stage : '-',
      caught: s.caught, over: s.over, cur: G.UI.current
    };
  });

  await shot('01-menu');

  // 教程 → 早餐
  await page.click('#btn-start');
  await sleep(200);
  await shot('02-tutor');
  await page.click('#tutor-next');
  await page.click('#tutor-next');
  await page.click('#tutor-next');
  await sleep(300);
  await shot('03-breakfast');
  await page.click('[data-bf="0"]');
  await sleep(900);
  await shot('04-game-start');
  console.log('开局        ', JSON.stringify(await st()));

  // 【键盘】去咖啡角手搓
  await keyUntil('a', () => G.Game.state.player.x < 80);
  await keyUntil('s', () => G.Game.state.player.zone === 'coffee');
  console.log('键盘到咖啡角', JSON.stringify(await st()));
  await sleep(2500);
  await shot('05-crafting');
  console.log('手搓 2.5s 后', JSON.stringify(await st()));

  // 等任务出现
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate(() => !!G.Game.state.task)) break;
    await sleep(100);
  }
  await sleep(200);
  await shot('06-task');
  console.log('任务出现    ', JSON.stringify(await st()));

  // 【触摸】推到 17:10，去打卡
  await page.evaluate(() => { G.Game.state.t = 98; });
  await sleep(300);
  await shot('07-1700');
  await touchUntil(0, -1, () => G.Game.state.player.y < 745);
  await touchUntil(1, 0, () => G.Game.state.player.zone === 'door' || G.Game.state.over);
  await sleep(700);
  await shot('08-result');
  console.log('打卡后      ', JSON.stringify(await st()));

  const res = await page.evaluate(() => ({
    screen: G.UI.current,
    grade: document.getElementById('res-grade').textContent,
    verdict: document.getElementById('res-verdict').textContent,
    day: G.store.get().day,
    hc: G.store.get().hc,
    results: Object.keys(G.store.get().results)
  }));
  console.log('结算        ', JSON.stringify(res));

  if (res.screen === 'result') {
    await page.click('#res-next');
    await sleep(300);
    await shot('09-menu2');
    await page.click('#btn-shop');
    await sleep(300);
    await shot('10-shop');
    await page.click('#shop-back');
    await page.click('#btn-book');
    await sleep(300);
    await shot('11-book');
  }

  console.log(errors.length ? '❌ 报错:\n' + errors.join('\n') : '✅ 无 JS 报错');
  await browser.close();
})();
