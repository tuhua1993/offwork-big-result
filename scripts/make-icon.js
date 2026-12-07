/* 生成应用图标 PNG（512x512 商店图标 + 1024x1024 高清版）。
 * 图标源文件：assets/icon.svg（纯矢量自绘，无版权素材）
 * 用法：node scripts/make-icon.js
 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');

const EDGE = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe'
].find((p) => fs.existsSync(p));

const svg = path.join(__dirname, '..', 'assets', 'icon.svg');
const out = path.join(__dirname, '..', 'assets');

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  for (const size of [512, 1024]) {
    const page = await browser.newPage();
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.goto('file://' + svg.replace(/\\/g, '/'));
    await page.screenshot({ path: path.join(out, `icon-${size}.png`), omitBackground: true });
    await page.close();
  }
  await browser.close();
  console.log('生成完成: assets/icon-512.png, assets/icon-1024.png');
})();
