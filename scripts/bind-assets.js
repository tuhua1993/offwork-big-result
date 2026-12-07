/* 生成 save-changes 的 changes 文件（素材 + 标题 + 简介）
 * 依赖：assets.json（素材库查询结果）、basic.json（basic-info 模块）
 * 用法：node scripts/bind-assets.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const rawAssets = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets.json'), 'utf8'));
const basic = JSON.parse(fs.readFileSync(path.join(ROOT, 'basic.json'), 'utf8'));

const scenes = rawAssets.data.result.results || [];
const byId = new Map();
scenes.forEach((s) => (s.list || []).forEach((a) => byId.set(a.asset_id, a)));

const pick = (id) => {
  const a = byId.get(id);
  if (!a) throw new Error('asset not found: ' + id);
  return {
    url: a.url,
    info: {
      size: a.size,
      format: a.format,
      width: a.width,
      height: a.height,
      image_ave: { rgb: a.image_ave.rgb }
    }
  };
};

const bf = basic.data.result.fields;
const SHOT_ORDER = [1267686, 1267688, 1267695, 1267696, 1267699, 1267687];

const DESC = `你是一个只想准时下班的打工人。

每天 9:00 到 18:00，你要做三件事：不被老板抓到、别让班味爆表、17:00 之后冲到打卡机。

【摸鱼潜行】老板前面那片黄色是视野。被扫到时你只要不在工位上，就算被抓——班味 +12，还会被留住一两秒。墙能挡视线，楼梯间最安全。第 12 天起，HR 也会来巡逻。

【班味管理】坐工位搬砖 KPI 会涨，班味也会涨。涨满 100 直接变「脆皮青年」，今天报废。去茶水间、咖啡角、楼梯间就是「手搓」，降班味还能攒手搓值。

【手搓连击】站在摸鱼点时头顶有根摆针，针走到中间亮区时点「搓」= 完美。连击越高手搓越快，点歪了连击清零。

【每日事件】每天抽一个「今日状况」直接改规则：老板出差没人抓、冲刺日 KPI 翻倍、周五 15:00 就能跑、空调坏了班味飙升、手搓节效率 ×1.8……15 种，30 天不重样。

【一人公司】下班后开自己的公司：接订单，每天手搓值自动灌进去，交齐拿营收，违约赔钱掉口碑。营收用来开通 8 条产品线、升级 AI 流水线、投流涨口碑。目标是「小而美」。

【大结果收集】38 个大结果等你到手：准时下班、提前跑路、睡个好觉、凑满外卖满减、抢到票了、会上装掉线、手搓艺术家……

撑过 30 天，解锁结局「一人公司」。

一局 108 秒，纯单机，无内购无广告。`;

const changes = [
  {
    field_id: 'title',
    expected: bf.title.current_value,
    value: '下班大结果'
  },
  {
    field_id: 'description',
    expected: null,
    value: DESC
  },
  {
    field_id: 'icon',
    expected: bf.icon.current_value,
    value: pick(1267683)
  },
  {
    field_id: 'banner_4',
    expected: null,
    value: pick(1267726)
  },
  {
    field_id: 'screenshots',
    op: 'replace',
    expected: [],
    value: SHOT_ORDER.map(pick)
  }
];

fs.writeFileSync(path.join(ROOT, 'changes.json'), JSON.stringify({ changes }, null, 2));
console.log('changes.json ok:', changes.map((c) => c.field_id).join(', '));
