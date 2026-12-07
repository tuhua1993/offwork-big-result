/* 生成 Android 各密度图标并写入 res/mipmap-*。
 * 源文件：assets/icon.svg（完整图标）、assets/icon-foreground.svg（自适应图标前景层）
 * 用法：node scripts/make-android-icons.js
 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
].find((p) => fs.existsSync(p));

const root = path.join(__dirname, '..');
const res = path.join(root, 'android', 'app', 'src', 'main', 'res');

const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const TASKS = [
  { svg: 'icon.svg', name: 'ic_launcher.png', dp: 48 },
  { svg: 'icon.svg', name: 'ic_launcher_round.png', dp: 48 },
  { svg: 'icon-foreground.svg', name: 'ic_launcher_foreground.png', dp: 108 }
];

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  for (const t of TASKS) {
    const url = 'file://' + path.join(root, 'assets', t.svg).replace(/\\/g, '/');
    for (const [density, k] of Object.entries(DENSITY)) {
      const size = Math.round(t.dp * k);
      const page = await browser.newPage();
      await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
      await page.goto(url);
      const dir = path.join(res, 'mipmap-' + density);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: path.join(dir, t.name), omitBackground: true });
      await page.close();
    }
    console.log('✔ ' + t.name);
  }
  await browser.close();
  console.log('Android 图标已写入 android/app/src/main/res/mipmap-*');
})();
