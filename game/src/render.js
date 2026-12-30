'use strict';
/* All canvas drawing: arena, ice sheet, house, stones, brush trail, HUD. */
window.FL = window.FL || {};

var iceCanvas = null;
function buildIce() {
  iceCanvas = document.createElement('canvas');
  iceCanvas.width = FL.W; iceCanvas.height = FL.H;
  var c = iceCanvas.getContext('2d');
  var S = FL.SHEET;
  var g = c.createLinearGradient(0, S.top, 0, S.bottom);
  g.addColorStop(0, '#eef6fb'); g.addColorStop(0.5, '#ddeef7'); g.addColorStop(1, '#cfe4f2');
  c.fillStyle = g;
  roundRect(c, S.left, S.top, S.right - S.left, S.bottom - S.top, 18); c.fill();
  /* Pebbled ice speckle, denser near the house. */
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for (var i = 0; i < 2600; i++) {
    var x = S.left + rnd() * (S.right - S.left);
    var y = S.top + rnd() * (S.bottom - S.top);
    c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,180,205,0.28)';
    c.beginPath(); c.arc(x, y, 0.8 + rnd() * 1.5, 0, 7); c.fill();
  }
  /* Faint skate arcs and lane sheen. */
  c.strokeStyle = 'rgba(255,255,255,0.20)'; c.lineWidth = 6;
  for (var a = 0; a < 7; a++) {
    c.beginPath();
    c.moveTo(S.left + 40, S.top + 60 + a * 68);
    c.bezierCurveTo(480, S.top + 20 + a * 74, 820, S.bottom - 30 - a * 66, S.right - 30, S.top + 70 + a * 64);
    c.stroke();
  }
  /* Centre line, hog line, tee line, back line. */
  c.strokeStyle = 'rgba(30,90,140,0.45)'; c.lineWidth = 2;
  line(c, S.left + 14, S.houseY, S.right - 14, S.houseY);
  c.strokeStyle = 'rgba(200,40,60,0.85)'; c.lineWidth = 7;
  line(c, S.hogX, S.top + 8, S.hogX, S.bottom - 8);
  c.fillStyle = 'rgba(160,30,50,0.8)'; c.font = '700 13px system-ui, sans-serif';
  c.fillText('HOG LINE', S.hogX - 34, S.top + 26);
  c.strokeStyle = 'rgba(30,90,140,0.55)'; c.lineWidth = 3;
  line(c, S.teeX, S.top + 8, S.teeX, S.bottom - 8);
  line(c, S.backX, S.top + 8, S.backX, S.bottom - 8);
  c.fillStyle = 'rgba(30,90,140,0.75)';
  c.fillText('BACK LINE', S.backX - 38, S.top + 26);
  /* House rings: 12ft blue, 8ft white, 4ft red, button. */
  var ringColors = ['#2b6cb0', '#f4f9fc', '#d53a4a', '#f4f9fc'];
  for (var r = 0; r < 4; r++) {
    c.fillStyle = ringColors[r];
    c.beginPath(); c.arc(S.houseX, S.houseY, S.rings[r], 0, 7); c.fill();
    c.strokeStyle = 'rgba(20,60,100,0.35)'; c.lineWidth = 1.5; c.stroke();
  }
  c.fillStyle = '#2b6cb0';
  c.beginPath(); c.arc(S.houseX, S.houseY, 7, 0, 7); c.fill();
  /* Hack: two footholds. */
  c.fillStyle = '#33566e';
  roundRect(c, S.hackX - 26, S.hackY - 30, 34, 12, 5); c.fill();
  roundRect(c, S.hackX - 26, S.hackY + 18, 34, 12, 5); c.fill();
  c.fillStyle = 'rgba(30,90,140,0.75)'; c.font = '700 13px system-ui, sans-serif';
  c.fillText('HACK', S.hackX - 20, S.hackY - 44);
  /* Sheet border boards. */
  c.strokeStyle = '#7fb2d4'; c.lineWidth = 5;
  roundRect(c, S.left, S.top, S.right - S.left, S.bottom - S.top, 18); c.stroke();
}
function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
FL.roundRect = roundRect;

function drawArena(c, t) {
  var g = c.createLinearGradient(0, 0, 0, FL.H);
  g.addColorStop(0, '#0a1626'); g.addColorStop(0.55, '#10253c'); g.addColorStop(1, '#0a1a2c');
  c.fillStyle = g; c.fillRect(0, 0, FL.W, FL.H);
  /* Aurora ribbons over the rink. */
  var bands = [
    { col: 'rgba(64,224,170,0.20)', y: 26, amp: 16, sp: 0.35 },
    { col: 'rgba(90,160,255,0.16)', y: 48, amp: 22, sp: 0.22 },
    { col: 'rgba(190,110,255,0.12)', y: 70, amp: 13, sp: 0.5 }
  ];
  bands.forEach(function (b, bi) {
    c.fillStyle = b.col;
    c.beginPath(); c.moveTo(0, 0);
    for (var x = 0; x <= FL.W; x += 32) {
      c.lineTo(x, b.y + Math.sin(x * 0.006 + t * b.sp + bi * 2) * b.amp);
    }
    c.lineTo(FL.W, 0); c.closePath(); c.fill();
  });
  /* Crowd silhouettes along the far boards. */
  for (var i = 0; i < 90; i++) {
    var x = 24 + i * 14 + Math.sin(i * 12.9898) * 4;
    var y = 88 + Math.abs(Math.sin(i * 78.233)) * 8;
    c.fillStyle = 'rgba(160,200,235,' + (0.10 + (i % 5) * 0.035) + ')';
    c.beginPath(); c.arc(x, y, 4.6, 0, 7); c.fill();
  }
}

FL.drawStone = function (c, s, opts) {
  opts = opts || {};
  var team = FL.TEAMS[s.team], r = FL.SHEET.stoneR;
  c.save();
  c.translate(s.x, s.y);
  if (opts.ghost) c.globalAlpha = 0.45;
  /* Shadow + granite body. */
  c.fillStyle = 'rgba(20,50,80,0.28)';
  c.beginPath(); c.ellipse(3, 5, r, r * 0.92, 0, 0, 7); c.fill();
  var g = c.createRadialGradient(-6, -7, 3, 0, 0, r + 2);
  g.addColorStop(0, '#f2f5f7'); g.addColorStop(0.55, '#c3ccd2'); g.addColorStop(1, '#79868f');
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = 'rgba(40,60,75,0.55)'; c.lineWidth = 1.4; c.stroke();
  /* Running band. */
  c.strokeStyle = 'rgba(90,110,125,0.5)'; c.lineWidth = 2.5;
  c.beginPath(); c.arc(0, 0, r - 3.5, 0, 7); c.stroke();
  /* Coloured handle, rotated by the stone's spin angle. */
  c.rotate(s.angle || 0);
  c.fillStyle = team.color;
  roundRect(c, -11, -4.5, 22, 9, 4.5); c.fill();
  c.fillStyle = team.dark;
  c.beginPath(); c.arc(0, 0, 4.6, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath(); c.arc(-6, -1.6, 2.1, 0, 7); c.fill();
  c.restore();
  if (opts.ring) {
    c.strokeStyle = opts.ring; c.lineWidth = 2.5;
    c.setLineDash([5, 4]);
    c.beginPath(); c.arc(s.x, s.y, r + 6, 0, 7); c.stroke();
    c.setLineDash([]);
  }
};

function drawBroom(c, x, y, t, team) {
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 22) * 0.5);
  c.strokeStyle = '#8a5a33'; c.lineWidth = 5; c.lineCap = 'round';
  line(c, 0, 0, 34, -52);
  c.fillStyle = FL.TEAMS[team].color;
  roundRect(c, -20, -6, 40, 13, 5); c.fill();
  c.strokeStyle = 'rgba(240,220,170,0.9)'; c.lineWidth = 2;
  for (var i = -16; i <= 16; i += 6) line(c, i, 6, i + Math.sin(t * 22) * 4, 14);
  c.restore();
}

function drawTrail(c, G) {
  /* Swept-ice shine: the polished path the brooms left behind. */
  G.trail.forEach(function (p) {
    var a = FL.clamp(p.life, 0, 1);
    c.fillStyle = 'rgba(255,255,255,' + (0.34 * a) + ')';
    c.beginPath(); c.ellipse(p.x, p.y, 26, 15, p.ang || 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(120,190,230,' + (0.5 * a) + ')'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(p.x - 18, p.y - 7); c.lineTo(p.x + 18, p.y + 7); c.stroke();
    c.beginPath(); c.moveTo(p.x - 18, p.y + 7); c.lineTo(p.x + 18, p.y - 7); c.stroke();
  });
  G.particles.forEach(function (p) {
    c.fillStyle = 'rgba(255,255,255,' + FL.clamp(p.life, 0, 1) * 0.9 + ')';
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill();
  });
}

function drawGhost(c, G) {
  if (!G.ghostOn || !G.ghost) return;
  var pts = G.ghost.points;
  c.save();
  for (var i = 2; i < pts.length; i += 2) {
    var a = 0.85 * (1 - i / pts.length) + 0.15;
    c.fillStyle = 'rgba(255,190,60,' + a + ')';
    c.beginPath(); c.arc(pts[i].x, pts[i].y, 3.4, 0, 7); c.fill();
  }
  var end = G.ghost.end;
  c.strokeStyle = G.ghost.hit ? '#e23b4e' : '#f0a020'; c.lineWidth = 2.5;
  c.setLineDash([6, 5]);
  c.beginPath(); c.arc(end.x, end.y, FL.SHEET.stoneR, 0, 7); c.stroke();
  c.setLineDash([]);
  if (G.ghost.hit) {
    c.fillStyle = '#e23b4e'; c.font = '800 14px system-ui, sans-serif';
    c.fillText('CONTACT', end.x - 34, end.y - 30);
  }
  c.restore();
}

function pill(c, x, y, w, h, fill) {
  c.fillStyle = fill; roundRect(c, x, y, w, h, h / 2); c.fill();
}

function drawHUD(c, G) {
  var S = FL.SHEET;
  c.save();
  c.textBaseline = 'middle';
  /* Title + ice condition. */
  c.fillStyle = '#eaf6ff'; c.font = '900 27px system-ui, sans-serif';
  c.fillText('FROSTLINE', 30, 34);
  c.fillStyle = '#8fd8c0'; c.font = '700 13px system-ui, sans-serif';
  c.fillText('AURORA CURLING CLUB · ' + G.ice.name, 31, 60);
  /* End + hammer + score board. */
  var bx = 452;
  pill(c, bx, 14, 376, 66, 'rgba(8,26,44,0.82)');
  c.strokeStyle = 'rgba(140,200,240,0.5)'; c.lineWidth = 1.5;
  roundRect(c, bx, 14, 376, 66, 33); c.stroke();
  c.textAlign = 'center';
  c.fillStyle = '#9fc6e4'; c.font = '800 13px system-ui, sans-serif';
  c.fillText(G.mode === 'challenge' ? 'CHALLENGE ' + (G.challengeIdx + 1) + ' / ' + FL.CHALLENGES.length
    : 'END ' + G.end + ' OF ' + G.totalEnds, bx + 188, 30);
  c.font = '900 30px system-ui, sans-serif';
  c.fillStyle = FL.TEAMS[0].light;
  c.fillText('CRIMSON ' + G.scores[0], bx + 96, 58);
  c.fillStyle = '#eaf6ff'; c.fillText('—', bx + 188, 58);
  c.fillStyle = FL.TEAMS[1].light;
  c.fillText(G.scores[1] + ' AZURE', bx + 282, 58);
  c.textAlign = 'left';
  /* Hammer indicator. */
  var hx = 852;
  pill(c, hx, 18, 196, 34, FL.TEAMS[G.hammer].dark);
  c.fillStyle = '#fff'; c.font = '900 16px system-ui, sans-serif';
  c.fillText('⚒ HAMMER: ' + FL.TEAMS[G.hammer].short, hx + 16, 36);
  /* Stones remaining pips, one row per team under the hammer pill. */
  pill(c, hx, 56, 196, 40, 'rgba(8,26,44,0.72)');
  [0, 1].forEach(function (team) {
    var left = G.mode === 'challenge' ? (team === 0 ? 1 : 0) : FL.STONES_PER_END - G.thrown[team];
    var rowY = 67 + team * 18;
    c.fillStyle = FL.TEAMS[team].light; c.font = '800 11px system-ui, sans-serif';
    c.fillText(FL.TEAMS[team].short, hx + 14, rowY);
    for (var i = 0; i < left; i++) {
      c.fillStyle = FL.TEAMS[team].color;
      c.beginPath(); c.arc(hx + 82 + i * 13, rowY, 5, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 1; c.stroke();
    }
  });
  /* Turn banner. */
  var turnText = G.banner || '';
  if (turnText) {
    c.font = '900 19px system-ui, sans-serif';
    var w = c.measureText(turnText).width + 44;
    pill(c, FL.W / 2 - w / 2, S.top + 10, w, 30, 'rgba(8,26,44,0.78)');
    c.fillStyle = '#ffe9a8'; c.textAlign = 'center';
    c.fillText(turnText, FL.W / 2, S.top + 26);
    c.textAlign = 'left';
  }
  c.restore();
}

function drawBottomPanel(c, G) {
  var y = 632;
  c.save(); c.textBaseline = 'middle';
  pill(c, 24, y, 1232, 76, 'rgba(8,26,44,0.86)');
  c.strokeStyle = 'rgba(140,200,240,0.4)'; c.lineWidth = 1.5;
  roundRect(c, 24, y, 1232, 76, 38); c.stroke();
  /* Message / instructions. */
  c.fillStyle = '#eaf6ff'; c.font = '700 17px system-ui, sans-serif';
  wrapText(c, G.message || '', 48, y + 24, 560, 21);
  /* Advisor card. */
  if (G.plan && (G.phase === 'aim' || G.phase === 'charge')) {
    c.fillStyle = '#8fd8c0'; c.font = '900 14px system-ui, sans-serif';
    c.fillText('SHOT CALL: ' + G.plan.label, 48, y + 60);
  }
  /* Power meter with shot-weight zones. */
  var mx = 660, mw = 380, my = y + 34;
  c.fillStyle = '#9fc6e4'; c.font = '800 13px system-ui, sans-serif';
  c.fillText('WEIGHT', mx, my - 20);
  var zones = [
    { to: 0.30, col: '#3d7ea6', label: 'GUARD' },
    { to: 0.52, col: '#37b58a', label: 'DRAW' },
    { to: 0.72, col: '#f0a020', label: 'HIT' },
    { to: 1.0, col: '#e23b4e', label: 'PEEL' }
  ];
  var from = 0;
  zones.forEach(function (z) {
    c.fillStyle = z.col;
    c.fillRect(mx + from * mw, my, (z.to - from) * mw - 2, 18);
    c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = '800 10px system-ui, sans-serif';
    c.fillText(z.label, mx + from * mw + 5, my + 9);
    from = z.to;
  });
  var p = FL.clamp(G.power / 100, 0, 1);
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(mx + p * mw, my - 7); c.lineTo(mx + p * mw - 7, my - 17); c.lineTo(mx + p * mw + 7, my - 17);
  c.closePath(); c.fill();
  c.fillRect(mx + p * mw - 1.5, my - 4, 3, 26);
  /* Spin / handle indicator. */
  var sx = 1084;
  c.fillStyle = '#9fc6e4'; c.font = '800 13px system-ui, sans-serif';
  c.fillText('HANDLE', sx, my - 20);
  c.strokeStyle = 'rgba(160,210,245,0.6)'; c.lineWidth = 2;
  c.beginPath(); c.arc(sx + 42, my + 9, 17, 0, 7); c.stroke();
  var ang = G.spin * 2.2;
  c.strokeStyle = '#ffd166'; c.lineWidth = 4; c.lineCap = 'round';
  line(c, sx + 42 - Math.cos(ang) * 13, my + 9 - Math.sin(ang) * 13,
          sx + 42 + Math.cos(ang) * 13, my + 9 + Math.sin(ang) * 13);
  c.fillStyle = '#ffd166'; c.font = '800 12px system-ui, sans-serif';
  c.fillText(G.spin > 0.15 ? 'IN-TURN ↷' : (G.spin < -0.15 ? 'OUT-TURN ↶' : 'STRAIGHT'), sx + 68, my + 9);
  c.restore();
}

function wrapText(c, text, x, y, maxW, lh) {
  var words = String(text).split(' '), lineTxt = '', yy = y;
  words.forEach(function (w) {
    if (c.measureText(lineTxt + w).width > maxW && lineTxt) {
      c.fillText(lineTxt, x, yy); yy += lh; lineTxt = '';
    }
    lineTxt += w + ' ';
  });
  if (lineTxt) c.fillText(lineTxt, x, yy);
}

FL.drawScene = function (c, G, t) {
  if (!iceCanvas) buildIce();
  drawArena(c, t);
  c.drawImage(iceCanvas, 0, 0);
  drawTrail(c, G);
  /* Aim line from the hack. */
  if ((G.phase === 'aim' || G.phase === 'charge') && G.aimStone) {
    var S = FL.SHEET;
    c.save();
    c.strokeStyle = 'rgba(255,209,102,0.85)'; c.lineWidth = 2.5; c.setLineDash([9, 7]);
    line(c, S.hackX, S.hackY, S.hackX + Math.cos(G.aimAngle) * 300, S.hackY + Math.sin(G.aimAngle) * 300);
    c.setLineDash([]);
    c.restore();
    drawGhost(c, G);
  }
  /* Counting stone marker. */
  var scored = FL.scoreEnd(G.stones);
  G.stones.forEach(function (s) {
    if (!s.active) return;
    var isShot = scored.ranked.length && scored.ranked[0].stone === s;
    FL.drawStone(c, s, isShot ? { ring: '#ffd166' } : null);
  });
  if (G.aimStone && (G.phase === 'aim' || G.phase === 'charge')) {
    FL.drawStone(c, G.aimStone, { ring: 'rgba(255,255,255,0.85)' });
  }
  /* Brooms on the moving stone while sweeping. */
  if (G.sweeping && G.movingStone && G.movingStone.active) {
    var ms = G.movingStone;
    var sp = Math.max(1, FL.speedOf(ms));
    var fx = ms.x + ms.vx / sp * 34, fy = ms.y + ms.vy / sp * 34;
    drawBroom(c, fx - 16, fy - 14, t, ms.team);
    drawBroom(c, fx + 18, fy + 16, t + 0.4, ms.team);
    c.fillStyle = '#0d4d84'; c.font = '900 17px system-ui, sans-serif';
    c.fillText('SWEEP!', fx - 30, fy - 46);
  }
  drawHUD(c, G);
  drawBottomPanel(c, G);
  if (G.flash && G.flash.until > performance.now()) {
    c.save();
    c.globalAlpha = FL.clamp((G.flash.until - performance.now()) / 900, 0, 1);
    c.fillStyle = '#fff'; c.font = '900 44px system-ui, sans-serif'; c.textAlign = 'center';
    c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 14;
    c.fillText(G.flash.text, FL.W / 2, 250);
    c.restore();
  }
};
