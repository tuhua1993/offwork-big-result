/* 构建 Web 产物：把要打进 APK 的文件拷到 www/（Capacitor 的 webDir）。
 * 用法：node scripts/build-web.js
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'www');

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dest, name);
    if (fs.statSync(s).isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

rmrf(out);
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(root, 'index.html'), path.join(out, 'index.html'));
copyDir(path.join(root, 'css'), path.join(out, 'css'));
copyDir(path.join(root, 'js'), path.join(out, 'js'));
copyDir(path.join(root, 'assets'), path.join(out, 'assets'));

// 体积自检：APK 里不该出现 node_modules / 脚本 / 截图
const size = (dir) => {
  let n = 0;
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    n += fs.statSync(p).isDirectory() ? size(p) : fs.statSync(p).size;
  }
  return n;
};
console.log('www 构建完成，约 ' + (size(out) / 1024).toFixed(1) + ' KB');
