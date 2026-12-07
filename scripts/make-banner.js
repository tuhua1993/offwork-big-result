/* 生成 TapTap 横版宣传图 1920×1080（16:9）
 * 用法：node scripts/make-banner.js
 * 产出：assets/banner-1920x1080.png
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

const shot = 'data:image/png;base64,' +
  fs.readFileSync(path.join(ROOT, 'preview', '05-crafting.png')).toString('base64');

const html = `<!doctype html>
<html><head><meta charset="utf-8">
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    width:1920px; height:1080px; overflow:hidden;
    background:#2f3640;
    font-family:"Microsoft YaHei","PingFang SC","Hiragino Sans GB",sans-serif;
    position:relative;
  }
  .glow {
    position:absolute; width:1200px; height:1200px; border-radius:50%;
    background:#3a4250; opacity:.55;
    left:-320px; top:-420px;
  }
  .glow2 {
    position:absolute; width:900px; height:900px; border-radius:50%;
    background:#39414e; opacity:.45;
    right:-260px; bottom:-360px;
  }
  .dots {
    position:absolute; inset:0;
    background-image:radial-gradient(#4a5361 1.6px, transparent 1.6px);
    background-size:44px 44px; opacity:.28;
  }
  .wrap {
    position:relative; z-index:2;
    width:100%; height:100%;
    display:flex; align-items:center;
  }
  .left { width:1080px; padding-left:120px; }
  .tag {
    display:inline-block;
    font-size:26px; letter-spacing:3px; color:#ffc93c;
    border:2px solid #ffc93c; border-radius:999px;
    padding:10px 28px; margin-bottom:46px;
  }
  h1 {
    font-size:132px; line-height:1.06; font-weight:800;
    color:#fff; letter-spacing:2px;
  }
  h1 .hl { color:#ffc93c; }
  .sub {
    font-size:44px; color:#aab3bf; margin-top:26px;
    letter-spacing:6px; font-weight:400;
  }
  ul { list-style:none; margin-top:66px; }
  li {
    font-size:35px; color:#e6eaf0; line-height:1;
    margin-bottom:34px; padding-left:44px; position:relative;
  }
  li::before {
    content:""; position:absolute; left:0; top:14px;
    width:18px; height:18px; border-radius:50%; background:#ffc93c;
  }
  .foot {
    margin-top:74px; font-size:28px; color:#8b95a3; letter-spacing:1px;
  }
  .right {
    flex:1; display:flex; align-items:center; justify-content:center;
    padding-right:120px;
  }
  .phone {
    width:468px; height:832px; border-radius:42px;
    border:11px solid #101418;
    background:#101418;
    box-shadow:0 40px 90px rgba(0,0,0,.55);
    overflow:hidden;
    position:relative;
  }
  .phone img { width:100%; height:100%; display:block; object-fit:cover; }
  .clock {
    position:absolute; right:96px; top:74px;
    font-size:30px; color:#5d6674; letter-spacing:4px;
  }
</style></head>
<body>
  <div class="glow"></div>
  <div class="glow2"></div>
  <div class="dots"></div>
  <div class="clock">18:00 打卡</div>
  <div class="wrap">
    <div class="left">
      <div class="tag">单机 · 摸鱼 · 模拟经营</div>
      <h1>下班<span class="hl">大结果</span></h1>
      <div class="sub">手搓人生大结果</div>
      <ul>
        <li>躲老板视野，别让班味爆表</li>
        <li>手搓摆针连击，摸鱼也能出作品</li>
        <li>下班开一人公司，接单交付立口碑</li>
      </ul>
      <div class="foot">30 天赛季 · 38 个大结果 · 无内购无广告</div>
    </div>
    <div class="right">
      <div class="phone"><img src="${shot}"></div>
    </div>
  </div>
</body></html>`;

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--allow-file-access-from-files']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 400));

  const file = path.join(OUT, 'banner-1920x1080.png');
  await page.screenshot({ path: file, type: 'png' });
  await browser.close();

  const kb = Math.round(fs.statSync(file).size / 1024);
  console.log('banner ok ->', file, kb + 'KB');
})();
