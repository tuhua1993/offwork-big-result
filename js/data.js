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
    VERSION: '2.1.0'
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

  /* HR 巡逻路径：大圈，每圈只走进茶水间一次（约 38 秒一圈），看得见它来。
   * 咖啡角收益最高但正好在它的路线上；楼梯间始终在它视野外——这是设计承诺。 */
  G.HR_PATH = [
    [7, 1], [8, 1], [9, 1], [10, 1],                     // 走进茶水间（每圈一次）
    [10, 2], [10, 3], [10, 4], [10, 5], [10, 6],
    [9, 6], [8, 6], [7, 6],
    [7, 5], [7, 4], [7, 3], [7, 2], [7, 1],
    [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7],       // 上排再扫一趟
    [7, 6], [8, 6], [9, 6], [10, 6],
    [10, 5], [10, 4], [10, 3], [10, 2], [10, 1],          // 下排再扫一趟
    [10, 2], [10, 3], [10, 4], [10, 5], [10, 6],
    [9, 6], [8, 6], [7, 6], [7, 5], [7, 4], [7, 3], [7, 2]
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
      lookAround: day >= 4 ? 0.3 : 0.15,                // 拐点回头概率
      hrFrom: 12                                        // 第 12 天起 HR 常驻
    };
  };

  /* 班味 / 状态数值 */
  G.TUNE = {
    startSmell: 30,
    smellMax: 100,
    smellWork: 1.5,      // 坐工位每秒 +（原 2.2：坐 32 秒就爆表，S 级不可达）
    smellIdle: 0.4,      // 走动/站立每秒 +
    smellTea: -3.4,      // 茶水间每秒
    smellCoffee: -4.0,
    smellStairs: -2.4,
    hcTea: 2.5,          // 茶水间每秒手搓值
    hcCoffee: 2.9,
    hcStairs: 1.2,       // 楼梯间最安全但效率低
    kpiWork: 1.6,        // 坐工位每秒 KPI %（原 1.25：坐满要 80 秒，超过一局；1.8 又太松）
    caughtSmell: 14,
    caughtFreeze: 1.2,
    caughtCooldown: 2.2,
    coffeeCount: 3,
    coffeeSmell: -18,
    takeoutSmell: -20,
    /* 手搓连击 */
    swingPeriod: 1.15,   // 摆针一个来回的秒数
    perfectLo: 0.36,     // 完美区间（0~1）
    perfectHi: 0.64,
    goodLo: 0.2,
    goodHi: 0.8,
    tapCd: 0.32,         // 连点冷却
    perfectHc: 2.4,      // 完美一搓的手搓值
    perfectSmell: -1.2,  // 完美一搓降的班味
    goodHc: 1.0,
    comboMax: 10,        // 连击倍率上限（每连 +8%）
    comboDecay: 4.5      // 多久不搓连击清零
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
    { id: 'haull',     name: '快递开箱自由',   icon: '📦', desc: '单日收到 3 个快递' },
    { id: 'coffee',    name: '咖啡续命',       icon: '☕', desc: '单日喝掉 3 杯咖啡' },
    { id: 'toilet',    name: '带薪如厕',       icon: '🚽', desc: '一天在茶水间待满 20 秒' },
    { id: 'afk',       name: '会上装掉线',     icon: '📵', desc: '开会时在会议室装掉线' },
    { id: 'pie',       name: '反向画饼',       icon: '🥮', desc: '开会时选"老板说得对"3 次' },
    { id: 'pot',       name: '甩锅成功',       icon: '🍳', desc: '累计甩出 5 口锅' },
    { id: 'help',      name: '友好型同事',     icon: '🤝', desc: '累计帮同事打印 5 次' },
    { id: 'notburn',   name: '不烧心',         icon: '🥣', desc: '早餐选对一次' },
    { id: 'max',       name: '满级打工人',     icon: '🏆', desc: '任意手作升到满级' },
    { id: 'collector', name: '大结果收集家',   icon: '🗂️', desc: '收集 12 个大结果' },
    { id: 'crisp',     name: '脆皮青年',       icon: '🥨', desc: '班味爆表一次（也算）' },
    { id: 'oneperson', name: '一人公司',       icon: '🧍', desc: '撑过 30 天' },
    /* 每日事件 */
    { id: 'event5',    name: '见多识广',       icon: '🗓️', desc: '经历 5 种不同的一天' },
    { id: 'event12',   name: '老油条',         icon: '🍳', desc: '经历 12 种不同的一天' },
    { id: 'hrcatch',   name: '被 HR 约谈',     icon: '📋', desc: '被 HR 抓到一次' },
    { id: 'bosseasy',  name: '老板不在的一天', icon: '✈️', desc: '在老板出差那天拿到 S' },
    /* 手搓连击 */
    { id: 'combo10',   name: '手感来了',       icon: '🎵', desc: '手搓连击达到 10' },
    { id: 'combo30',   name: '手搓艺术家',     icon: '🎨', desc: '手搓连击达到 30' },
    { id: 'perfect20', name: '完美主义',       icon: '✨', desc: '累计 20 次完美搓' },
    /* 一人公司 */
    { id: 'firstorder', name: '开张了',        icon: '🧾', desc: '一人公司接到第一单' },
    { id: 'line3',     name: '三条产品线',     icon: '🏭', desc: '开通 3 条产品线' },
    { id: 'order10',   name: '小有口碑',       icon: '📦', desc: '完成 10 个订单' },
    { id: 'ai3',       name: 'AI 流水线',      icon: '🤖', desc: 'AI 流水线升到满级' },
    { id: 'rich',      name: '现金流自由',     icon: '💵', desc: '累计营收达到 5000' },
    { id: 'smallgood', name: '小而美',         icon: '🏡', desc: '一人公司达成「小而美」结局' }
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

  /* 每日事件：每天抽一个，直接改当天规则。mod 里的字段都是"倍率/覆盖值"，缺省即不生效。
   * w 为权重；minDay 为最早出现天数；easy 标记用于保底（连着出难日子后必给轻松日）。 */
  G.EVENTS = [
    { id: 'normal',    name: '普通的一天',   icon: '☀️', desc: '没什么特别的。', w: 10, minDay: 1 },
    { id: 'boss_out',  name: '老板出差',     icon: '✈️', desc: '老板今天不在，没人抓你。', w: 7, minDay: 2, mod: { bossOff: true } },
    { id: 'boss_in',   name: '老板巡视',     icon: '👁️', desc: '老板走得更快、看得更远。', w: 8, minDay: 3, mod: { bossMul: 1.3, visionMul: 1.25, lookAround: 0.6 } },
    { id: 'crunch',    name: '冲刺日',       icon: '🔥', desc: 'KPI 涨得飞快，但班味也涨得更快。', w: 8, minDay: 3, mod: { kpiMul: 1.6, smellMul: 1.35 } },
    { id: 'meeting',   name: '会议日',       icon: '📊', desc: '会开不完，KPI 涨得更快。', w: 7, minDay: 2, mod: { kpiMul: 1.3, bias: { meeting: 3 } } },
    { id: 'coffee',    name: '行政发咖啡',   icon: '☕', desc: '咖啡机免费，今天无限续杯。', w: 6, minDay: 2, mod: { coffeeInf: true }, easy: true },
    { id: 'aircon',    name: '空调坏了',     icon: '🌡️', desc: '闷得发慌，班味涨速 +30%。', w: 7, minDay: 4, mod: { smellMul: 1.3 } },
    { id: 'friday',    name: '周五综合征',   icon: '🍻', desc: '心早就飞了，15:00 就能打卡。', w: 6, minDay: 3, mod: { punchHour: 15 }, easy: true },
    { id: 'hr',        name: 'HR 巡查',      icon: '📋', desc: '今天多一个 HR 盯着摸鱼点。', w: 7, minDay: 5, mod: { hr: true } },
    { id: 'overtime',  name: '加班预警',     icon: '🌙', desc: '今天 17:30 就截止，迟了算加班。', w: 6, minDay: 6, mod: { endHour: 17.5 } },
    { id: 'fest',      name: '手搓节',       icon: '🧶', desc: '手搓效率 ×1.8。', w: 6, minDay: 2, mod: { hcMul: 1.8 }, easy: true },
    { id: 'rain',      name: '暴雨天',       icon: '🌧️', desc: '外卖快递堆成山，老板走得慢。', w: 6, minDay: 2, mod: { bossMul: 0.8, bias: { takeout: 3, express: 3 } } },
    { id: 'tea',       name: '下午茶',       icon: '🧁', desc: '茶水间降班味更快。', w: 6, minDay: 2, mod: { teaMul: 1.5 }, easy: true },
    { id: 'sleepy',    name: '全员犯困',     icon: '😪', desc: '老板也困，走得慢、看得近。', w: 6, minDay: 2, mod: { bossMul: 0.7, visionMul: 0.8 }, easy: true },
    { id: 'inspect',   name: '集团巡检',     icon: '🚨', desc: '老板和 HR 一起出动，盯得更紧。', w: 5, minDay: 9, mod: { hr: true, bossMul: 1.15, visionMul: 1.15 } }
  ];

  G.eventDef = function (id) {
    for (var i = 0; i < G.EVENTS.length; i++) if (G.EVENTS[i].id === id) return G.EVENTS[i];
    return G.EVENTS[0];
  };

  /* 按天数抽事件：不与昨天重复；连着出了难日子就必给轻松日 */
  G.pickEvent = function (day, lastId, hardStreak) {
    var pool = G.EVENTS.filter(function (e) { return day >= (e.minDay || 1) && e.id !== lastId; });
    if (day <= 1) return 'normal';
    if (hardStreak >= 2) {
      var easy = pool.filter(function (e) { return e.easy; });
      if (easy.length) pool = easy;
    }
    var total = 0;
    pool.forEach(function (e) { total += e.w; });
    var r = Math.random() * total;
    for (var i = 0; i < pool.length; i++) {
      r -= pool[i].w;
      if (r <= 0) return pool[i].id;
    }
    return pool[0].id;
  };

  /* 一人公司：下班后的经营层 */
  G.COMPANY = {
    unlockDay: 3,                  // 第 3 天起解锁（试用期就能看到钩子）
    startCash: 0,
    startRep: 50,
    orderSlots: 3,                 // 同时可接订单上限
    offerCount: 3,                 // 每天刷几个新订单
    injectRate: 0.5,               // 局内手搓值灌入订单的比例（其余进工坊钱包）
    lineCost: [300, 500, 800, 1200, 1700, 2300, 3000, 3800], // 第 1 条免费，其后按开通顺序递增
    aiCost: [400, 900, 1600],
    aiDaily: [0, 40, 90, 160],     // AI 每天自动产出（全部进订单）
    aiPayPenalty: [0, 0.08, 0.16, 0.24], // AI 味越重，报价越低
    adCost: 200,
    adRep: 3,
    adCd: 2,                       // 投流冷却（天）
    goalOrders: 12,
    goalRep: 75,
    goalCash: 2500
  };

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

  /* 一人公司结局 */
  G.CO_ENDING = {
    title: '小而美',
    lines: [
      '十五单，一分没拖，口碑稳在 85 以上。',
      '你没有变成流水线，也没有变成大厂。',
      '八件手作挂在小店里，AI 负责打杂，你负责手搓。',
      '有人问你一个人忙得过来吗。',
      '你说：忙得过来。因为每一件都是自己搓的。'
    ],
    btn: '继续经营'
  };
})();
