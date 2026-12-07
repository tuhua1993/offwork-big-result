/* 《下班大结果》数据配置
 * 所有可调数值集中在这里，方便后续平衡性调整与版本迭代。
 * 文案遵循：自嘲式幽默，不涉政治、不涉真实企业/品牌、不攻击任何群体。
 */
(function () {
  'use strict';
  var G = (window.G = window.G || {});

  /* 旧版 Android WebView 兼容垫片 */
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (sel) {
      var el = this;
      while (el && el.nodeType === 1) {
        if (el.matches ? el.matches(sel) : el.msMatchesSelector(sel)) return el;
        el = el.parentElement;
      }
      return null;
    };
  }
  if (!Element.prototype.matches) {
    Element.prototype.matches = Element.prototype.msMatchesSelector || Element.prototype.webkitMatchesSelector;
  }

  G.CFG = {
    W: 540,          // 逻辑分辨率（竖屏 9:16）
    H: 960,
    CELL: 60,        // 单格像素
    HUD_H: 96,       // 顶部 HUD 高度
    DAY_SECONDS: 108, // 一天 9:00-18:00 对应的真实秒数
    START_HOUR: 9,
    END_HOUR: 18,
    DAYS: 30,        // 一个赛季天数，通关后进入"一人公司"结局
    VERSION: '1.0.0'
  };

  /* 办公室地图：9 列 x 13 行
   * # 墙  . 地板  W 工位  D 老板办公室  M 会议室
   * T 茶水间  P 打印机  C 咖啡角  S 楼梯间  E 打卡机
   */
  G.MAP = [
    '#########',
    '#DDD#MMM#',
    '#DDD#MMM#',
    '#.......#',
    '#.W.W.W.#',
    '#.......#',
    '#.W.W.W.#',
    '#.......#',
    '#TT#.#.#P#',
    '#TT#.#.#P#',
    '#.......#',
    '#C#.E.#S#',
    '#########'
  ];

  /* 区域定义：cells 为 [row, col] */
  G.ZONES = {
    desk:    { name: '工位',   cells: [[6, 4]] },
    tea:     { name: '茶水间', cells: [[8, 1], [8, 2], [9, 1], [9, 2]] },
    coffee:  { name: '咖啡角', cells: [[11, 1]] },
    stairs:  { name: '楼梯间', cells: [[11, 7]] },
    meeting: { name: '会议室', cells: [[1, 5], [1, 6], [1, 7], [2, 5], [2, 6], [2, 7]] },
    printer: { name: '打印机', cells: [[8, 7], [9, 7]] },
    door:    { name: '打卡机', cells: [[11, 4], [10, 4]] }
  };

  /* 老板巡逻路径（格子序列，循环） */
  G.BOSS_PATH = [
    [3, 2], [3, 3], [3, 4], [3, 5], [3, 6], [3, 7],
    [4, 7], [5, 7], [5, 6], [5, 5], [5, 4], [5, 3], [5, 2], [5, 1],
    [6, 1], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7],
    [8, 6], [9, 6], [10, 6], [10, 5], [10, 4], [10, 3], [10, 2], [10, 1],
    [10, 2], [10, 3], [10, 4], [10, 5], [10, 6],
    [9, 6], [8, 6], [7, 7], [7, 6], [7, 5], [7, 4], [7, 3], [7, 2], [7, 1],
    [6, 1], [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7],
    [4, 7], [3, 7], [3, 6], [3, 5], [3, 4], [3, 3], [3, 2]
  ];

  /* 每日难度曲线 */
  G.diff = function (day) {
    return {
      bossSpeed: Math.min(70 + day * 2.2, 140),          // px/s
      visionLen: Math.min(2.5 + day * 0.035, 3.4),       // 格
      visionHalfW: 0.62,                                 // 格（半宽）
      taskCount: Math.min(4 + Math.floor(day / 5), 9),
      taskGapMin: Math.max(12 - day * 0.15, 7.5),
      taskGapMax: Math.max(15 - day * 0.15, 9.5),
      lookAround: day >= 4 ? 0.3 : 0.15                 // 拐点回头概率
    };
  };

  /* 班味 / 状态数值 */
  G.TUNE = {
    startSmell: 30,
    smellMax: 100,
    smellWork: 2.2,      // 坐工位每秒 +
    smellIdle: 0.4,      // 走动/站立每秒 +
    smellTea: -3.0,      // 茶水间每秒
    smellCoffee: -3.4,
    smellStairs: -2.4,
    hcTea: 2.5,          // 茶水间每秒手搓值
    hcCoffee: 2.9,
    hcStairs: 1.2,       // 楼梯间最安全但效率低
    kpiWork: 1.25,       // 坐工位每秒 KPI %
    caughtSmell: 12,
    caughtFreeze: 1.2,
    caughtCooldown: 2.2,
    coffeeCount: 3,
    coffeeSmell: -18,
    takeoutSmell: -20
  };

  /* 手搓工坊：8 件手作 x 3 级 */
  G.CRAFTS = [
    { id: 'coaster', name: '钩织杯垫', icon: '🧶', desc: '每天初始班味 -4', cost: [60, 140, 300] },
    { id: 'cup',     name: '手搓陶杯', icon: '🏺', desc: '茶水间手搓效率 +30%', cost: [80, 180, 380] },
    { id: 'scarf',   name: '编织围巾', icon: '🧣', desc: '老板视野缩短 12%', cost: [100, 220, 450] },
    { id: 'fan',     name: '手作漆扇', icon: '🪭', desc: '移动速度 +7%', cost: [80, 170, 360] },
    { id: 'candle',  name: '手搓香薰蜡烛', icon: '🕯️', desc: '任务时限 +1.5 秒', cost: [90, 200, 420] },
    { id: 'clay',    name: '手捏黏土摆件', icon: '🪆', desc: '被抓定身时间 -20%', cost: [70, 160, 340] },
    { id: 'keycap',  name: '手搓键帽', icon: '⌨️', desc: '搬砖 KPI 效率 +15%', cost: [110, 240, 480] },
    { id: 'stool',   name: '木工小凳', icon: '🪑', desc: '结算手搓值 +20%', cost: [120, 260, 520] }
  ];

  /* 大结果图鉴：25 个 */
  G.RESULTS = [
    { id: 'newcomer',  name: '新大众',         icon: '🪪', desc: '完成入职培训' },
    { id: 'ontime',    name: '准时下班',       icon: '🕕', desc: '18:00 前打卡下班' },
    { id: 'early',     name: '提前跑路',       icon: '🏃', desc: '17:30 前打卡下班' },
    { id: 'smooth',    name: '丝滑跑路',       icon: '🧈', desc: '打卡时班味低于 20' },
    { id: 'fresh',     name: '班味清零',       icon: '🫧', desc: '打卡时班味为 0' },
    { id: 'sleep',     name: '睡个好觉',       icon: '😴', desc: '连续 3 天准时下班' },
    { id: 'ticket',    name: '抢到票了',       icon: '🎫', desc: '连续 5 天准时下班' },
    { id: 'friday',    name: '周五不加班',     icon: '🍻', desc: '撑过第 5 天' },
    { id: 'salary',    name: '工资到账',       icon: '💰', desc: '单日 KPI 达到 100%' },
    { id: 'ghost',     name: '工位隐身',       icon: '👻', desc: '一整天没被老板看见' },
    { id: 'boom',      name: '夯爆了',         icon: '💥', desc: '单日评级拿到 S' },
    { id: 'handcraft', name: '手搓大师',       icon: '🪡', desc: '单日手搓值达到 150' },
    { id: 'takeout',   name: '凑满外卖满减',   icon: '🧋', desc: '单日拿到 3 份外卖' },
    { id: 'haull',     name: '中国购物开箱',   icon: '📦', desc: '单日收到 3 个快递' },
    { id: 'coffee',    name: '咖啡续命',       icon: '☕', desc: '单日喝掉 3 杯咖啡' },
    { id: 'toilet',    name: '带薪拉屎',       icon: '🚽', desc: '一天在茶水间待满 20 秒' },
    { id: 'afk',       name: '会上装掉线',     icon: '📵', desc: '开会时在会议室装掉线' },
    { id: 'pie',       name: '反向画饼',       icon: '🥮', desc: '开会时选"老板说得对"3 次' },
    { id: 'pot',       name: '甩锅成功',       icon: '🍳', desc: '累计甩出 5 口锅' },
    { id: 'help',      name: '友好型同事',     icon: '🤝', desc: '累计帮同事打印 5 次' },
    { id: 'notburn',   name: '不烧心',         icon: '🥣', desc: '早餐选对一次' },
    { id: 'max',       name: '满级打工人',     icon: '🏆', desc: '任意手作升到满级' },
    { id: 'collector', name: '大结果收集家',   icon: '🗂️', desc: '收集 12 个大结果' },
    { id: 'crisp',     name: '脆皮青年',       icon: '🥨', desc: '班味爆表一次（也算）' },
    { id: 'oneperson', name: '一人公司',       icon: '🧍', desc: '撑过 30 天' }
  ];

  /* 任务池 */
  G.TASKS = {
    meeting: { zone: 'meeting', text: '开会！', need: 'reach', time: 9,  good: '摸到了会', bad: '缺席，班味 +20', smellFail: 20, kpiOk: 10, smellOk: 5 },
    work:    { zone: 'desk',    text: '加需求，回工位搬砖', need: 'reach', time: 8, good: '需求搞定', bad: '需求延期，班味 +15', smellFail: 15, kpiOk: 15, smellOk: 0 },
    takeout: { zone: 'door',    text: '外卖到了，去门口拿', need: 'reach', time: 8, good: '外卖到手', bad: '外卖凉了', smellFail: 6, kpiOk: 0, smellOk: 0 },
    express: { zone: 'door',    text: '快递到了，去门口拿', need: 'reach', time: 8, good: '快递到手', bad: '快递被退回', smellFail: 6, kpiOk: 0, smellOk: 0 },
    print:   { zone: 'printer', text: '帮同事打印文件', need: 'reach', time: 8, good: '好人卡 +1', bad: '同事失望，班味 +8', smellFail: 8, kpiOk: 8, smellOk: 0 },
    pot:     { zone: null,      text: '有人甩锅！连点甩回去', need: 'tap', taps: 6, time: 6, good: '锅甩回去了', bad: '锅背稳了，班味 +12', smellFail: 12, kpiOk: 5, smellOk: 0 },
    atall:   { zone: null,      text: '群里 @全体成员', need: 'reply', time: 4, good: '回复"收到"', bad: '装死失败，班味 +10', smellFail: 10, kpiOk: 3, smellOk: 0 }
  };

  /* 早餐（每天开场三选一，选对触发"不烧心"） */
  G.BREAKFAST = [
    { text: '热豆浆配油条', ok: true },
    { text: '冰美式空腹', ok: false, smell: 6 },
    { text: '隔夜冷饭团', ok: false, smell: 10 }
  ];

  /* 结局文案 */
  G.ENDING = {
    title: '一人公司',
    lines: [
      '第 30 天，你把工牌放回了前台。',
      '没有欢送会，也没有交接文档——只有一箱手搓的杯垫、陶杯和歪歪扭扭的漆扇。',
      '你在家里支起一张桌子，注册了一个只有一个人的公司。',
      'AI 负责批量生产，你负责手搓。',
      '有人问你图什么。你说：图一个自己的大结果。'
    ],
    btn: '继续无尽打工'
  };
})();
