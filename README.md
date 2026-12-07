# 下班大结果

把「准时下班」当成人生大结果来通关的**单机解压游戏**。摸鱼潜行 + 班味管理 + 大结果收集。

- 纯 HTML5（Canvas + 原生 JS），**零依赖、零外部素材**，美术和音效全部代码生成
- 纯单机：不联网、无内购、无广告、不收集任何个人信息、无任何权限
- 竖屏 9:16，一局 108 秒，30 天一个赛季，通关解锁「一人公司」结局

## 选题依据

2026 年 12 月 1 日《咬文嚼字》发布年度十大流行语，本作对应其中四个：

| 热词 | 在游戏里的落点 |
| --- | --- |
| **大结果** | 核心收集系统：25 个大结果图鉴（准时下班、睡个好觉、凑满外卖满减……） |
| **手搓** | 核心成长系统：手搓工坊 8 件手作，件件加属性 |
| **去班味** | 核心数值：「班味值」，坐工位涨、摸鱼手搓降，涨满变「脆皮青年」 |
| **一人公司** | 结局：撑过 30 天后解锁 |

## 玩法

- **目标**：熬到 17:00，跑到最下面中间的**打卡机**下班。18:00 没打卡 = 被迫加班。
- **班味**：坐工位搬砖会涨班味（涨满 100 今天报废），去茶水间 / 咖啡角 / 楼梯间站着不动 = **手搓**，降班味并攒手搓值。
- **老板**：老板前方的黄色区域是视野，被扫到且你不在工位上 = 被抓（班味 +12 + 定身）。**墙能挡视线**，楼梯间老板看不见。
- **任务**：7 类随机任务打断节奏（开会、加需求、拿外卖、收快递、打印、甩锅、@全体）。
- **成长**：下班后用手搓值升级 8 件手作。
- **收集**：25 个大结果，30 天赛季。

操作：手机按住屏幕任意位置拖动；电脑 WASD / 方向键。

## 运行

```bash
# 直接双击 index.html 就能玩（无需构建、无需服务器）
# 或者
npx serve .
```

调试入口：`index.html?day=15` 直接跳到第 15 天。

## 目录

```
index.html            入口
css/style.css         界面样式
js/data.js            所有数值与文案配置（改平衡性只动这里）
js/store.js           localStorage 存档
js/audio.js           WebAudio 合成音效
js/gfx.js             代码绘制（地图、人物、HUD）
js/game.js            核心玩法（移动、老板 AI、班味、任务、结算）
js/ui.js              菜单 / 教程 / 结算 / 工坊 / 图鉴 / 设置 / 结局
js/main.js            自适应缩放、主循环、摇杆 + 键盘输入
assets/               图标源文件（SVG）与导出 PNG
scripts/              冒烟测试、构建、图标生成
www/                  构建产物（Capacitor 打包用）
android/              Android 工程（Capacitor 生成）
preview/              9:16 游戏截图（1080x1920，可直接上传 TapTap）
docs/                 上架清单、隐私政策
```

## 打包 APK

### 推荐：GitHub Actions 云端打包（本地零安装）

不需要 Android Studio / Android SDK，推送代码自动出包。完整步骤见 **[docs/云端打包指南.md](docs/云端打包指南.md)**。

```bash
git push                                   # 推送即触发
# 或在 GitHub → Actions → Build APK → Run workflow 手动触发
# 产物：Actions 运行页底部 Artifacts → app-release.apk
```

签名密钥通过 GitHub Secrets 注入（`KEYSTORE_BASE64` / `KEYSTORE_PASSWORD` / `KEY_ALIAS` / `KEY_PASSWORD`），未配置时自动回退 debug 签名。

### 备选：本地打包

需要 Node 18+、JDK 17、Android Studio（Android SDK API 35 + Build-Tools）。

```bash
npm install
npm run icon                          # 生成 assets/icon-512.png（商店图标）
npm run cap:init                      # 首次：生成 android 工程
node scripts/make-android-icons.js    # 写入各密度图标
npm run cap:sync                      # 每次改代码后同步
npm run apk:debug                     # android/app/build/outputs/apk/debug/
npm run apk:release                   # 需先配置签名，见 docs/云端打包指南.md
```

## 测试

```bash
npm run smoke   # 用系统 Edge 跑完整流程（键盘 + 真实触摸 + 按钮），产出 preview/*.png
```

## 已实现的合规要点

- **零外部素材**：无图片、无音频、无字体文件，不存在版权风险
- **零权限**：AndroidManifest 不申请任何权限（含 INTERNET）
- **零数据收集**：只写本机 localStorage，`allowBackup=false`
- **内容**：自嘲式职场幽默，不涉政治、不涉真实企业/品牌、不含暴力色情赌博
- **防沉迷**：纯单机无联网无付费，TapTap 走「开放试玩」通道

## 后续迭代建议

1. 每周加 2-3 个新大结果（保持收集新鲜感）
2. 第 2 赛季主题：换办公室地图（格子间 → 开放式工位 → 远程办公）
3. 老板类型：加「卷王主管」等不同行为模式
4. 手搓品类扩充：漆扇、绒花、扎染等非遗手作
5. 排行榜/分享需联网，**会触发版号与 ICP 备案要求，建议不要加**
