/* 绘制：全部图形由代码生成，无任何外部图片素材（零版权风险） */
(function () {
  'use strict';
  var G = (window.G = window.G || {});
  var C = G.CFG;

  var COL = {
    floor: '#f4efe6',
    floorLine: '#e7e0d3',
    wall: '#59636f',
    wallTop: '#6b7684',
    bossRoom: '#ecdfd2',
    meeting: '#dde8ec',
    tea: '#d7ebe2',
    coffee: '#eadcc8',
    stairs: '#dddbe9',
    printer: '#cfd8e3',
    door: '#ffe7a6',
    desk: '#c8b49b',
    deskDark: '#a8927a',
    screen: '#3d4a5c',
    player: '#3b82f6',
    playerDark: '#2563eb',
    boss: '#7c4a3a',
    bossDark: '#5c3528',
    mate: '#9aa6b2',
    skin: '#f6d3b0',
    hair: '#2c2c2c',
    vision: 'rgba(255, 196, 0, 0.26)',
    visionEdge: 'rgba(255, 170, 0, 0.75)',
    danger: 'rgba(255, 70, 70, 0.85)'
  };

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function cellX(c) { return c * C.CELL; }
  function cellY(r) { return C.HUD_H + r * C.CELL; }
  function centerX(c) { return c * C.CELL + C.CELL / 2; }
  function centerY(r) { return C.HUD_H + r * C.CELL + C.CELL / 2; }

  var staticLayer = null;

  function zoneColor(ch) {
    switch (ch) {
      case 'D': return COL.bossRoom;
      case 'M': return COL.meeting;
      case 'T': return COL.tea;
      case 'C': return COL.coffee;
      case 'S': return COL.stairs;
      case 'P': return COL.printer;
      case 'E': return COL.door;
      default: return COL.floor;
    }
  }

  function buildStatic() {
    var cv = document.createElement('canvas');
    cv.width = C.W;
    cv.height = C.H;
    var ctx = cv.getContext('2d');

    ctx.fillStyle = '#ece6da';
    ctx.fillRect(0, 0, C.W, C.H);

    for (var r = 0; r < G.MAP.length; r++) {
      for (var c = 0; c < G.MAP[r].length; c++) {
        var ch = G.MAP[r][c];
        var x = cellX(c), y = cellY(r);
        if (ch === '#') {
          ctx.fillStyle = COL.wall;
          ctx.fillRect(x, y, C.CELL, C.CELL);
          ctx.fillStyle = COL.wallTop;
          ctx.fillRect(x, y, C.CELL, 6);
          continue;
        }
        ctx.fillStyle = zoneColor(ch);
        ctx.fillRect(x, y, C.CELL, C.CELL);
        ctx.strokeStyle = COL.floorLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, C.CELL - 1, C.CELL - 1);

        if (ch === 'W') drawDesk(ctx, x, y, r === 6 && c === 4);
        if (ch === 'P' && r === 8) drawPrinter(ctx, x, y);
        if (ch === 'E') drawClock(ctx, x, y);
        if (ch === 'T' && r === 8) drawTea(ctx, x, y);
        if (ch === 'C') drawCoffee(ctx, x, y);
        if (ch === 'S') drawStairs(ctx, x, y);
      }
    }

    // 区域文字标签
    ctx.font = 'bold 15px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    label(ctx, '老板办公室', centerX(2), centerY(1) - 6, '#8a6a55');
    label(ctx, '会议室', centerX(6), centerY(1) - 6, '#4f7488');
    label(ctx, '茶水间', centerX(1) + 30, centerY(9), '#3f7a66');
    label(ctx, '咖啡角', centerX(1), centerY(12), '#8a6634');
    label(ctx, '楼梯间', centerX(7), centerY(12), '#5b5488');
    label(ctx, '打印', centerX(7), centerY(9), '#4d6077');
    label(ctx, '打卡机', centerX(4), centerY(12), '#96700a');

    staticLayer = cv;
  }

  function label(ctx, text, x, y, color) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    var w = ctx.measureText(text).width + 12;
    rr(ctx, x - w / 2, y - 11, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + 1);
  }

  function drawDesk(ctx, x, y, mine) {
    ctx.fillStyle = COL.desk;
    rr(ctx, x + 6, y + 10, C.CELL - 12, 30, 6);
    ctx.fill();
    ctx.fillStyle = COL.deskDark;
    rr(ctx, x + 6, y + 34, C.CELL - 12, 6, 3);
    ctx.fill();
    ctx.fillStyle = COL.screen;
    rr(ctx, x + 20, y + 14, 20, 12, 2);
    ctx.fill();
    if (mine) {
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      rr(ctx, x + 3, y + 6, C.CELL - 6, 42, 8);
      ctx.stroke();
    }
  }

  function drawPrinter(ctx, x, y) {
    ctx.fillStyle = '#8f9cae';
    rr(ctx, x + 12, y + 10, C.CELL - 24, 26, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 18, y + 6, C.CELL - 36, 8);
    ctx.fillStyle = '#4d6077';
    ctx.fillRect(x + 18, y + 28, 8, 3);
  }

  function drawClock(ctx, x, y) {
    ctx.fillStyle = '#f5b921';
    rr(ctx, x + 12, y + 6, C.CELL - 24, 28, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    rr(ctx, x + 19, y + 11, C.CELL - 38, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#96700a';
    ctx.fillRect(x + 26, y + 16, 10, 3);
  }

  function drawTea(ctx, x, y) {
    ctx.fillStyle = '#ffffff';
    rr(ctx, x + 16, y + 8, 12, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#7fbf9f';
    rr(ctx, x + 32, y + 10, 12, 12, 3);
    ctx.fill();
  }

  function drawCoffee(ctx, x, y) {
    ctx.fillStyle = '#6b4a2f';
    rr(ctx, x + 22, y + 6, 16, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#fff5e6';
    rr(ctx, x + 24, y + 4, 12, 5, 2);
    ctx.fill();
  }

  function drawStairs(ctx, x, y) {
    ctx.strokeStyle = '#8f88b5';
    ctx.lineWidth = 3;
    for (var i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 12 + i * 4, y + 8 + i * 6);
      ctx.lineTo(x + C.CELL - 12 - i * 4, y + 8 + i * 6);
      ctx.stroke();
    }
  }

  /* 小人 */
  function person(ctx, x, y, r, body, bodyDark, opt) {
    opt = opt || {};
    // 阴影
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.85, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // 身体
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bodyDark;
    ctx.beginPath();
    ctx.arc(x, y + r * 0.25, r, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.fill();
    // 头
    var hr = r * 0.62;
    ctx.fillStyle = COL.skin;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.55, hr, 0, Math.PI * 2);
    ctx.fill();
    // 头发
    ctx.fillStyle = opt.hair || COL.hair;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.62, hr, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    // 眼镜（老板）
    if (opt.glasses) {
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x - hr * 0.42, y - r * 0.5, hr * 0.28, 0, Math.PI * 2);
      ctx.moveTo(x + hr * 0.7, y - r * 0.5);
      ctx.arc(x + hr * 0.42, y - r * 0.5, hr * 0.28, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 眼神
    if (opt.dir) {
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(x + opt.dir.x * hr * 0.35, y - r * 0.5 + opt.dir.y * hr * 0.25, 1.8, 0, Math.PI * 2);
      ctx.arc(x + opt.dir.x * hr * 0.35 + hr * 0.4, y - r * 0.5 + opt.dir.y * hr * 0.25, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function tag(ctx, text, x, y, bg, fg) {
    ctx.font = 'bold 12px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width + 10;
    ctx.fillStyle = bg;
    rr(ctx, x - w / 2, y - 9, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(text, x, y + 1);
  }

  /* 顶部 HUD */
  function hud(ctx, s) {
    ctx.fillStyle = '#2f3640';
    ctx.fillRect(0, 0, C.W, C.HUD_H);

    // 天数 + 时钟
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(s.clockText, 14, 26);
    ctx.font = '13px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillStyle = '#aab4c0';
    ctx.fillText('第 ' + s.day + ' 天', 100, 27);

    // 今日事件
    if (s.ev) {
      var et = s.ev.icon + ' ' + s.ev.name;
      ctx.font = 'bold 12px "PingFang SC","Microsoft YaHei",sans-serif';
      var ew = ctx.measureText(et).width + 12;
      ctx.textAlign = 'left';
      ctx.fillStyle = s.ev.easy ? 'rgba(74,222,128,0.22)' : 'rgba(255,209,102,0.22)';
      rr(ctx, 168, 15, ew, 22, 11);
      ctx.fill();
      ctx.fillStyle = s.ev.easy ? '#86efac' : '#ffd166';
      ctx.fillText(et, 174, 27);
    }

    // 手搓值
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 18px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('🧶 ' + Math.floor(s.hc), C.W - 14, 26);

    // 班味条
    bar(ctx, 14, 48, 240, 16, s.smell / 100, s.smell >= 80 ? '#ff5d5d' : '#b085f5', '班味 ' + Math.round(s.smell));
    // KPI 条
    bar(ctx, 286, 48, 240, 16, Math.min(1, s.kpi / 100), '#4ade80', 'KPI ' + Math.round(s.kpi) + '%');

    // 进度时间轴
    ctx.fillStyle = '#454f5c';
    rr(ctx, 14, 76, C.W - 28, 8, 4);
    ctx.fill();
    var p = Math.max(0, Math.min(1, s.t / C.DAY_SECONDS));
    ctx.fillStyle = p > 0.9 ? '#ff9f43' : '#5ec8f8';
    rr(ctx, 14, 76, Math.max(8, (C.W - 28) * p), 8, 4);
    ctx.fill();
    // 打卡时间提示线（默认 17:00，事件会改）
    var ph = s.punchHour || 17;
    var x17 = 14 + (C.W - 28) * ((ph - C.START_HOUR) / (C.END_HOUR - C.START_HOUR));
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x17, 73, 2, 14);
  }

  function bar(ctx, x, y, w, h, ratio, color, text) {
    ctx.fillStyle = '#454f5c';
    rr(ctx, x, y, w, h, h / 2);
    ctx.fill();
    var fw = Math.max(0, Math.min(1, ratio)) * w;
    if (fw > 2) {
      ctx.fillStyle = color;
      rr(ctx, x, y, Math.max(h, fw), h, h / 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 8, y + h / 2 + 1);
  }

  G.gfx = {
    COL: COL,
    rr: rr,
    cellX: cellX,
    cellY: cellY,
    centerX: centerX,
    centerY: centerY,
    person: person,
    tag: tag,
    hud: hud,
    drawStatic: function (ctx) {
      if (!staticLayer) buildStatic();
      ctx.drawImage(staticLayer, 0, 0);
    }
  };
})();
