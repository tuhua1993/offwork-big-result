/* 生成 TapTap 横版宣传图 1920×1080（16:9）
 * 用法：node scripts/make-banner.js [--square]
 * 产出：assets/banner-1920x1080.png 或 assets/banner-1440x1440.png
 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
].find((p) => fs.existsSync(p));

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'assets');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });

const square = process.argv.includes('--square');
const width = square ? 1440 : 1920;
const height = square ? 1440 : 1080;

const html = `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    width:${width}px; height:${height}px; overflow:hidden;
    background:#162733;
    font-family:"Microsoft YaHei","PingFang SC","Hiragino Sans GB",sans-serif;
    position:relative;
  }
  canvas { position:absolute; inset:0; }
  h1 {
    position:absolute; left:240px; top:315px;
    color:#fff2d5; font-size:154px; line-height:.99; font-weight:900;
    letter-spacing:-6px; transform:rotate(-6deg);
    paint-order:stroke fill; -webkit-text-stroke:8px #19232e;
    text-shadow:0 12px #172630, 0 20px 34px #172630;
  }
  h1 span { display:block; color:#ffd05a; margin-left:56px; }
  .square h1 { left:280px; top:240px; font-size:171px; }
</style></head>
<body class="${square ? 'square' : ''}">
  <canvas id="art" width="${width}" height="${height}"></canvas>
  <h1>下班<span>大结果</span></h1>
</body></html>`;

function drawScene({ width, height, square }) {
  const ctx = document.getElementById('art').getContext('2d');
  const { COL, person, rr } = window.G.gfx;
  function shape(points, fill) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function line(points, color, width, dash = []) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.setLineDash(dash);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function rect(x, y, w, h, r, color) {
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function actor(x, y, size, body, shadow, glasses = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 15, size / 15);
    person(ctx, 0, 0, 15, body, shadow, { dir: { x: glasses ? -0.7 : 1, y: 0 }, glasses });
    ctx.restore();
  }

  const sky = ctx.createLinearGradient(0, height, width, 0);
  sky.addColorStop(0, '#192633');
  sky.addColorStop(0.58, '#244451');
  sky.addColorStop(1, '#47717a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  shape([[0, height * .64], [width, height * .13], [width, height * .48], [0, height]], '#203440');
  line([[0, height * .64], [width, height * .13]], '#648a8b', 2);

  ctx.translate(square ? 721 : 1140, square ? 944 : 644);
  const sceneScale = square ? 1.34 : 1.42;
  ctx.scale(sceneScale, sceneScale);
  const corners = [[-380, 9], [25, -212], [410, -31], [6, 190]];
  const offset = (points, y) => points.map(([x, py]) => [x, py + y]);
  shape(offset(corners, 35), '#172833');
  shape([corners[0], corners[3], ...offset([corners[3], corners[0]], 24)], '#52707a');
  shape([corners[3], corners[2], ...offset([corners[2], corners[3]], 24)], '#3c616c');
  shape(corners, COL.floor);
  const blend = ([ax, ay], [bx, by], t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    line([blend(corners[0], corners[1], t), blend(corners[3], corners[2], t)], '#d7dcd1', 1.5);
    line([blend(corners[0], corners[3], t), blend(corners[1], corners[2], t)], '#d7dcd1', 1.5);
  }

  // The patrol cone and a path to the punch clock tell the game's story without UI.
  shape([[157, -71], [-85, 70], [186, 113], [326, 0]], 'rgba(255,180,48,.38)');
  line([[-85, 70], [186, 113], [326, 0]], '#db9e28', 2.5);
  line([[-222, 75], [-120, 130], [47, 121], [260, 37]], '#2c6cbb', 4, [3, 13]);
  circleClock(274, 20);
  desk(-53, -71);
  desk(46, -128);
  desk(186, -151);
  actor(157, -72, 39, COL.boss, COL.bossDark, true);
  actor(-216, 57, 54, COL.player, COL.playerDark);
  line([[-310, 68], [-272, 47]], '#ffd05a', 5);
  line([[-289, 98], [-251, 78]], '#ffd05a', 4);

  function desk(x, y) {
    ctx.save();
    ctx.translate(x, y);
    shape([[-43, 12], [4, -11], [54, 9], [8, 37]], '#9faaa7');
    shape([[-43, -4], [4, -28], [54, -7], [8, 18]], COL.desk);
    shape([[-43, -4], [8, 18], [8, 27], [-43, 5]], COL.deskDark);
    shape([[8, 18], [54, -7], [54, 2], [8, 27]], '#8d7e6b');
    rect(-11, -36, 44, 26, 5, COL.screen);
    rect(-5, -31, 32, 15, 3, '#739ba2');
    ctx.restore();
  }
  function circleClock(x, y) {
    ctx.save();
    ctx.translate(x, y);
    rect(-23, -18, 46, 47, 8, '#946934');
    rect(-23, -25, 46, 47, 8, '#ffc754');
    rect(-12, -15, 24, 17, 4, '#fff0d2');
    line([[0, -12], [0, -7], [5, -7]], '#8b5e2b', 2.5);
    ctx.restore();
  }
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files']
  });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.addScriptTag({ path: path.join(ROOT, 'js', 'data.js') });
  await page.addScriptTag({ path: path.join(ROOT, 'js', 'gfx.js') });
  await page.evaluate(drawScene, { width, height, square });
  await page.evaluate(() => document.fonts.ready);

  const file = path.join(OUT, `banner-${width}x${height}.png`);
  await page.screenshot({ path: file, type: 'png' });
  await browser.close();

  const kb = Math.round(fs.statSync(file).size / 1024);
  console.log('banner ok ->', file, kb + 'KB');
})();
