'use strict';
/* Stone physics: ice friction, handle curl, sweeping and stone collisions. */
window.FL = window.FL || {};

FL.makeStone = function (team, x, y) {
  return { team: team, x: x, y: y, vx: 0, vy: 0, spin: 0, angle: 0, active: true, thrown: false, id: Math.random().toString(36).slice(2, 8) };
};

FL.speedOf = function (s) { return Math.sqrt(s.vx * s.vx + s.vy * s.vy); };
FL.anyMoving = function (stones) {
  for (var i = 0; i < stones.length; i++) if (stones[i].active && FL.speedOf(stones[i]) > 0) return true;
  return false;
};

/* Launch speed that stops a stone after travelling d pixels on this ice. */
FL.speedForDistance = function (d, ice) { return Math.sqrt(2 * ice.friction * Math.max(0, d)); };

function stepOne(s, dt, ice, sweep) {
  var sp = FL.speedOf(s);
  if (sp <= 0) return;
  var ux = s.vx / sp, uy = s.vy / sp;
  var friction = ice.friction;
  var curlScale = 1;
  if (sweep && sweep.on) { friction *= 0.72; curlScale = 0.42; }
  /* Curl: lateral acceleration that grows as the stone slows, the way a
     real stone bends most in the last third of its run. */
  var late = FL.clamp(190 / (sp + 70), 0.4, 1.7);
  var curlA = s.spin * 5.6 * ice.curl * late * curlScale;
  var steerA = (sweep && sweep.on) ? (sweep.steer || 0) * 11 : 0;
  var px = -uy, py = ux; /* right-hand side of travel */
  s.vx += (px * (curlA + steerA) - ux * friction) * dt;
  s.vy += (py * (curlA + steerA) - uy * friction) * dt;
  var nsp = FL.speedOf(s);
  if (nsp < 5 || (sp - friction * dt) <= 0 && nsp < 14) { s.vx = 0; s.vy = 0; }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.spin * dt * 1.4;
}

function collide(a, b, events) {
  var dx = b.x - a.x, dy = b.y - a.y;
  var min = FL.SHEET.stoneR * 2;
  var d2 = dx * dx + dy * dy;
  if (d2 >= min * min || d2 === 0) return;
  var d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  var overlap = (min - d) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  var rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  var rel = rvx * nx + rvy * ny;
  if (rel >= 0) return;
  var restitution = 0.94;
  var impulse = -(1 + restitution) * rel / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  /* A whisper of tangential friction and spin transfer on contact. */
  var tx = -ny, ty = nx;
  var tang = (rvx * tx + rvy * ty) * 0.04;
  a.vx += tang * tx; a.vy += tang * ty;
  b.vx -= tang * tx; b.vy -= tang * ty;
  b.spin = FL.clamp(b.spin + a.spin * 0.25, -1, 1);
  a.spin *= 0.7;
  events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, speed: Math.abs(rel), a: a, b: b });
}

FL.outOfPlay = function (s) {
  var S = FL.SHEET;
  return s.x > S.backX + 14 || s.x < S.left - 6 || s.y < S.top + 4 || s.y > S.bottom - 4;
};

/* Advance every stone. sweep = {on, steer, stone} applies to the delivered
   stone only, and only while it is still travelling. Returns hit events. */
FL.stepStones = function (stones, dt, ice, sweep) {
  var events = [];
  var sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  var h = dt / sub;
  for (var k = 0; k < sub; k++) {
    for (var i = 0; i < stones.length; i++) {
      var s = stones[i];
      if (!s.active) continue;
      var sw = (sweep && sweep.stone === s) ? sweep : null;
      stepOne(s, h, ice, sw);
    }
    for (var a = 0; a < stones.length; a++) {
      if (!stones[a].active) continue;
      for (var b = a + 1; b < stones.length; b++) {
        if (stones[b].active) collide(stones[a], stones[b], events);
      }
    }
    for (var j = 0; j < stones.length; j++) {
      var st = stones[j];
      if (st.active && FL.speedOf(st) > 0 && FL.outOfPlay(st)) {
        st.active = false; st.vx = 0; st.vy = 0;
        events.push({ removed: st, x: st.x, y: st.y, speed: 0 });
      }
    }
  }
  return events;
};

/* Ghost-line prediction: simulate the delivery alone until it stops, leaves
   play, or first touches another stone. */
FL.predictPath = function (start, angle, speed, spin, ice, stones, sweeping) {
  var ghost = FL.makeStone(0, start.x, start.y);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  var points = [{ x: ghost.x, y: ghost.y }];
  var hit = null;
  var dt = 1 / 120;
  for (var i = 0; i < 120 * 9; i++) {
    stepOne(ghost, dt, ice, sweeping ? { on: true, steer: 0 } : null);
    if (i % 5 === 0) points.push({ x: ghost.x, y: ghost.y });
    for (var j = 0; j < stones.length; j++) {
      var o = stones[j];
      if (!o.active) continue;
      if (FL.dist(ghost.x, ghost.y, o.x, o.y) < FL.SHEET.stoneR * 2) { hit = o; break; }
    }
    if (hit || FL.speedOf(ghost) <= 0 || FL.outOfPlay(ghost)) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return { points: points, end: { x: ghost.x, y: ghost.y }, hit: hit };
};

FL.inHouse = function (s) {
  return s.active && FL.dist(s.x, s.y, FL.SHEET.houseX, FL.SHEET.houseY) <= FL.SHEET.rings[0] + FL.SHEET.stoneR;
};
FL.isGuard = function (s) {
  return s.active && s.x > FL.SHEET.hogX && s.x < FL.SHEET.houseX - FL.SHEET.rings[0] &&
    Math.abs(s.y - FL.SHEET.houseY) < 190 && !FL.inHouse(s);
};

/* Curling scoring: only the team owning the closest stone scores, one point
   per stone closer than the opponent's best. */
FL.scoreEnd = function (stones) {
  var ranked = stones.filter(FL.inHouse).map(function (s) {
    return { stone: s, d: FL.dist(s.x, s.y, FL.SHEET.houseX, FL.SHEET.houseY) };
  }).sort(function (a, b) { return a.d - b.d; });
  if (!ranked.length) return { team: -1, points: 0, ranked: ranked };
  var team = ranked[0].stone.team, points = 0;
  for (var i = 0; i < ranked.length; i++) {
    if (ranked[i].stone.team === team) points++; else break;
  }
  return { team: team, points: points, ranked: ranked };
};

/* Where a stone sits, in curling language, for messages and the advisor. */
FL.stoneZone = function (s) {
  if (!s.active) return 'out of play';
  var d = FL.dist(s.x, s.y, FL.SHEET.houseX, FL.SHEET.houseY);
  if (d <= FL.SHEET.rings[3]) return 'on the button';
  if (d <= FL.SHEET.rings[2]) return 'in the 4-foot';
  if (d <= FL.SHEET.rings[1]) return 'in the 8-foot';
  if (FL.inHouse(s)) return 'in the 12-foot';
  if (FL.isGuard(s)) return 'guarding';
  return 'in play';
};

FL.snapshot = function (stones) {
  return stones.map(function (s) {
    return { team: s.team, x: s.x, y: s.y, spin: s.spin, angle: s.angle, active: s.active, thrown: s.thrown, id: s.id };
  });
};
FL.restore = function (snap) {
  return snap.map(function (s) {
    var st = FL.makeStone(s.team, s.x, s.y);
    st.spin = s.spin; st.angle = s.angle; st.active = s.active; st.thrown = s.thrown; st.id = s.id;
    return st;
  });
};
