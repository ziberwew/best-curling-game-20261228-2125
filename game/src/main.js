'use strict';
/* FROSTLINE game state machine: match flow, turns, sweeping, challenges,
   replay and the shot-call advisor. */
window.FL = window.FL || {};

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var G = {
    mode: 'match', phase: 'menu',
    stones: [], aimStone: null, movingStone: null,
    end: 1, totalEnds: 4, scores: [0, 0], endScores: [],
    hammer: 0, turnTeam: 0, thrown: [0, 0],
    ice: FL.ICE[0], aimAngle: 0, power: 40, powerDir: 1, spin: 0.8,
    ghostOn: true, ghost: null, plan: null,
    sweeping: false, mouseSteer: 0, mouse: { x: 640, y: 360 }, keys: {},
    trail: [], particles: [], message: '', banner: '', flash: null,
    timer: 0, preShot: null, shotInfo: null, touched: false,
    challengeIdx: 0, stars: {}, lastReplay: null, replayIdx: 0, savedStones: null,
    stats: { shots: 0, takeouts: 0, drawsInHouse: 0, sweptShots: 0 },
    mouseDown: false, spaceDown: false, sweepTickT: 0, trailT: 0
  };
  window.__frostline = G; /* handy for debugging in the console */

  function el(id) { return document.getElementById(id); }
  function show(id, on) { el(id).style.display = on ? 'flex' : 'none'; }
  function flash(text) { G.flash = { text: text, until: performance.now() + 1500 }; }

  function newMatch(ends) {
    G.mode = 'match'; G.totalEnds = ends; G.end = 1;
    G.scores = [0, 0]; G.endScores = []; G.hammer = 0;
    G.stats = { shots: 0, takeouts: 0, drawsInHouse: 0, sweptShots: 0 };
    show('menu', false); show('banner', false);
    startEnd();
  }

  function startEnd() {
    G.stones = []; G.thrown = [0, 0]; G.trail = []; G.particles = [];
    G.ice = FL.ICE[(G.end - 1) % FL.ICE.length];
    G.lastReplay = null;
    flash('END ' + G.end);
    nextTurn();
  }

  function startChallenge(idx) {
    G.mode = 'challenge'; G.challengeIdx = idx;
    var ch = FL.CHALLENGES[idx];
    G.ice = FL.ICE[idx % FL.ICE.length];
    G.scores = [0, 0]; G.hammer = 0; G.thrown = [0, 0];
    G.stones = ch.stones.map(function (s) {
      var st = FL.makeStone(s.team, s.x, s.y); st.thrown = true; return st;
    });
    G.trail = []; G.particles = []; G.lastReplay = null;
    show('menu', false); show('banner', false);
    beginPlayerAim(ch.name + ': ' + ch.brief + ' Aim with mouse, hold to charge, release to throw.');
    G.banner = 'CHALLENGE: ' + ch.name.toUpperCase();
  }

  function nextTurn() {
    var total = G.thrown[0] + G.thrown[1];
    if (total >= FL.STONES_PER_END * 2) { finishEnd(); return; }
    G.turnTeam = (total % 2 === 0) ? (1 - G.hammer) : G.hammer;
    var left = FL.STONES_PER_END - G.thrown[G.turnTeam];
    G.plan = FL.planShot(G.stones, G.turnTeam, G.ice, left, G.hammer === G.turnTeam);
    if (G.turnTeam === 0) {
      beginPlayerAim('Your stone ' + (G.thrown[0] + 1) + ' of 8. ' + G.plan.reason +
        ' Mouse aims · Q/E handle · hold mouse or SPACE to charge, release to throw.');
      G.banner = 'END ' + G.end + ' · CRIMSON TO PLAY' + (G.hammer === 0 ? ' · HAMMER' : '');
    } else {
      G.phase = 'aiAim'; G.timer = 1.25;
      G.aimAngle = G.plan.angle; G.spin = G.plan.spin;
      G.power = FL.speedToPower(G.plan.speed);
      G.aimStone = FL.makeStone(1, FL.SHEET.hackX, FL.SHEET.hackY);
      G.message = 'Aurora AI is reading the ice… shot call: ' + G.plan.label + '.';
      G.banner = 'END ' + G.end + ' · AZURE TO PLAY' + (G.hammer === 1 ? ' · HAMMER' : '');
    }
  }

  function beginPlayerAim(message) {
    G.phase = 'aim'; G.turnTeam = 0;
    if (!G.plan || G.mode === 'challenge') {
      G.plan = FL.planShot(G.stones, 0, G.ice, 1, true);
    }
    G.aimAngle = G.plan.angle; G.spin = G.plan.spin;
    G.power = FL.speedToPower(G.plan.speed); G.powerDir = 1;
    G.aimStone = FL.makeStone(0, FL.SHEET.hackX, FL.SHEET.hackY);
    G.message = message;
  }

  function deliver(team, angle, speed, spin, kind) {
    G.preShot = FL.snapshot(G.stones);
    var s = FL.makeStone(team, FL.SHEET.hackX, FL.SHEET.hackY);
    s.vx = Math.cos(angle) * speed; s.vy = Math.sin(angle) * speed;
    s.spin = spin; s.thrown = true;
    G.stones.push(s);
    G.movingStone = s; G.aimStone = null;
    G.thrown[team]++;
    G.phase = 'sliding'; G.touched = false; G.sweeping = false;
    G.shotInfo = { team: team, kind: kind, swept: false, removedOpp: 0, removedOwn: 0 };
    G.lastReplay = { frames: [], team: team };
    G.stats.shots += (team === 0 ? 1 : 0);
    FL.Audio.release();
    G.message = team === 0
      ? 'Stone away! Hold mouse / SPACE to SWEEP — sweeping carries it farther and straightens the curl. A/D or mouse side steers.'
      : 'Azure stone away…';
    G.banner = '';
  }

  function finishShot() {
    var s = G.movingStone, info = G.shotInfo;
    G.sweeping = false;
    /* Hog-line violation: a delivered stone that stops short and touched
       nothing is removed. */
    if (s && s.active && s.x < FL.SHEET.hogX && !G.touched) {
      s.active = false;
      flash('HOG LINE!');
      FL.Audio.hogWhistle();
      G.message = 'Hog-line violation — the stone never crossed and touched nothing, so it comes off.';
    }
    /* Free-guard-zone: with five or fewer stones thrown, an opponent guard
       may not be removed; restore the position if it was. */
    var total = G.thrown[0] + G.thrown[1];
    if (G.mode === 'match' && total <= 5 && G.preShot) {
      var violated = G.preShot.some(function (p) {
        if (!p.active || p.team === info.team) return false;
        var now = G.stones.filter(function (x) { return x.id === p.id; })[0];
        var wasGuard = p.x > FL.SHEET.hogX && p.x < FL.SHEET.houseX - FL.SHEET.rings[0] &&
          Math.abs(p.y - FL.SHEET.houseY) < 190;
        return wasGuard && now && !now.active;
      });
      if (violated) {
        G.stones = FL.restore(G.preShot);
        flash('FREE GUARD ZONE');
        G.message = 'Free-guard-zone rule: that guard was protected this early, so the stones are restored.';
      }
    }
    if (info.team === 0) {
      G.stats.takeouts += info.removedOpp;
      if (s && s.active && FL.inHouse(s) && info.kind === 'draw') G.stats.drawsInHouse++;
      if (info.swept) G.stats.sweptShots++;
    }
    G.movingStone = null;
    if (G.mode === 'challenge') { finishChallenge(s); return; }
    G.phase = 'pause'; G.timer = 1.0;
  }

  function finishEnd() {
    var result = FL.scoreEnd(G.stones);
    G.endScores.push(result);
    var title, body;
    if (result.team === -1) {
      title = 'BLANK END';
      body = 'No stones in the house. ' + FL.TEAMS[G.hammer].short + ' keeps the hammer.';
    } else {
      G.scores[result.team] += result.points;
      title = FL.TEAMS[result.team].short + ' SCORES ' + result.points;
      body = (result.team === 0 ? 'You take the end.' : 'Aurora AI takes the end.') +
        ' Hammer passes to ' + FL.TEAMS[1 - result.team].short + '.';
      G.hammer = 1 - result.team;
      FL.Audio.score(result.team === 0);
    }
    G.phase = 'endBanner';
    G.banner = 'END ' + G.end + ' COMPLETE';
    el('banner-title').textContent = title;
    el('banner-body').innerHTML = body + scoreTable();
    el('banner-next').textContent = G.end >= G.totalEnds ? 'SEE FINAL RESULT' : 'START END ' + (G.end + 1);
    show('banner', true);
  }

  function scoreTable() {
    var rows = G.endScores.map(function (r, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + (r.team === 0 ? r.points : '·') +
        '</td><td>' + (r.team === 1 ? r.points : '·') + '</td></tr>';
    }).join('');
    return '<table class="score-table"><tr><th>END</th><th>CRIMSON</th><th>AZURE</th></tr>' + rows +
      '<tr class="total"><td>TOTAL</td><td>' + G.scores[0] + '</td><td>' + G.scores[1] + '</td></tr></table>';
  }

  function finishMatch() {
    G.phase = 'matchOver';
    var won = G.scores[0] > G.scores[1], tied = G.scores[0] === G.scores[1];
    el('banner-title').textContent = tied ? 'A DRAW ON THE ICE' : (won ? '🏆 CRIMSON WINS THE MATCH' : 'AZURE WINS THE MATCH');
    el('banner-body').innerHTML =
      'Final: CRIMSON ' + G.scores[0] + ' — ' + G.scores[1] + ' AZURE.<br>' +
      'Your shots: ' + G.stats.shots + ' · takeouts made: ' + G.stats.takeouts +
      ' · draws into the house: ' + G.stats.drawsInHouse + ' · swept shots: ' + G.stats.sweptShots + '.' +
      scoreTable();
    el('banner-next').textContent = 'PLAY AGAIN';
    show('banner', true);
    if (won) FL.Audio.fanfare(); else FL.Audio.score(false);
  }

  function finishChallenge(s) {
    var ch = FL.CHALLENGES[G.challengeIdx];
    var stars = 0, note = '';
    var oppLeft = G.stones.filter(function (x) { return x.active && x.team === 1; }).length;
    var dButton = s && s.active ? FL.dist(s.x, s.y, FL.SHEET.houseX, FL.SHEET.houseY) : 999;
    if (ch.goal === 'button') {
      stars = dButton < 30 ? 3 : dButton < 70 ? 2 : dButton < 150 ? 1 : 0;
      note = 'Your stone finished ' + Math.round(dButton) + ' px from the button.';
    } else if (ch.goal === 'remove') {
      stars = oppLeft === 0 ? (s && s.active && FL.inHouse(s) ? 3 : 2) : 0;
      note = oppLeft === 0 ? 'Azure stone gone.' : 'The azure stone is still counting.';
    } else if (ch.goal === 'guard') {
      var guarding = s && s.active && FL.isGuard(s) && Math.abs(s.y - 372) < 55;
      stars = guarding ? (Math.abs(s.y - 372) < 26 ? 3 : 2) : (s && s.active ? 1 : 0);
      note = guarding ? 'Guard parked on the centre line.' : 'The guard is not covering your shot stone.';
    } else if (ch.goal === 'freeze') {
      var opp = G.stones.filter(function (x) { return x.team === 1; })[0];
      var gap = (s && s.active && opp && opp.active) ? FL.dist(s.x, s.y, opp.x, opp.y) - 34 : 999;
      stars = gap < 8 ? 3 : gap < 34 ? 2 : gap < 90 ? 1 : 0;
      note = 'Gap to the azure stone: ' + Math.max(0, Math.round(gap)) + ' px.';
    } else if (ch.goal === 'double') {
      stars = oppLeft === 0 ? 3 : oppLeft === 1 ? 1 : 0;
      note = oppLeft === 0 ? 'Both azure stones removed — a proper double!' : oppLeft + ' azure stone(s) remain.';
    }
    G.stars[G.challengeIdx] = Math.max(G.stars[G.challengeIdx] || 0, stars);
    try { localStorage.setItem('frostline-stars', JSON.stringify(G.stars)); } catch (e) { /* private mode */ }
    G.phase = 'challengeDone';
    el('banner-title').textContent = ch.name.toUpperCase() + '  ' + '★'.repeat(stars) + '☆'.repeat(3 - stars);
    el('banner-body').textContent = note + (stars === 3 ? ' Perfect shot, skip.' : ' Retry for more stars, or move on.');
    el('banner-next').textContent = G.challengeIdx + 1 < FL.CHALLENGES.length ? 'NEXT CHALLENGE' : 'BACK TO MENU';
    show('banner', true);
    FL.Audio.score(stars >= 2);
  }

  function startReplay() {
    if (!G.lastReplay || !G.lastReplay.frames.length) {
      G.message = 'No shot to replay yet — throw one first.';
      return;
    }
    if (G.phase === 'sliding' || G.phase === 'replay') return;
    G.savedStones = G.stones;
    G.savedPhase = G.phase;
    G.phase = 'replay'; G.replayIdx = 0;
    show('banner', false);
    G.message = 'Replaying the last shot… (R)';
  }

  /* ---- input actions ---- */
  var actions = {
    press: function () {
      G.mouseDown = true;
      if (G.phase === 'aim') { G.phase = 'charge'; G.power = 0; G.powerDir = 1; }
    },
    release: function () {
      var wasDown = G.mouseDown; G.mouseDown = false;
      if (G.phase === 'charge' && wasDown && !G.spaceDown) throwPlayer();
    },
    key: function (code, down) {
      if (code === 'Space') {
        G.spaceDown = down;
        if (down && G.phase === 'aim') { G.phase = 'charge'; G.power = 0; G.powerDir = 1; }
        if (!down && G.phase === 'charge' && !G.mouseDown) throwPlayer();
      }
      if (!down) return;
      if (code === 'KeyQ') G.spin = FL.clamp(G.spin - 0.25, -1, 1);
      if (code === 'KeyE') G.spin = FL.clamp(G.spin + 0.25, -1, 1);
      if (code === 'KeyG') { G.ghostOn = !G.ghostOn; G.message = 'Ghost line ' + (G.ghostOn ? 'ON — dotted amber is the predicted path.' : 'OFF — throwing by feel now.'); }
      if (code === 'KeyM') G.message = FL.Audio.toggleMute() ? 'Sound off.' : 'Sound on.';
      if (code === 'KeyR') startReplay();
      if (code === 'Escape') toMenu();
      if (code === 'ArrowUp') G.aimAngle = FL.clamp(G.aimAngle - 0.006, -0.38, 0.38);
      if (code === 'ArrowDown') G.aimAngle = FL.clamp(G.aimAngle + 0.006, -0.38, 0.38);
    }
  };

  function throwPlayer() {
    var speed = FL.powerToSpeed(G.power);
    deliver(0, G.aimAngle, speed, G.spin, G.plan ? G.plan.kind : 'draw');
  }

  function toMenu() {
    G.phase = 'menu'; G.mode = 'match';
    show('banner', false); show('menu', true);
    demoStones();
    G.message = 'Pick a match or a challenge to begin.';
    G.banner = '';
  }

  function demoStones() {
    G.stones = [
      FL.makeStone(0, 1006, 344), FL.makeStone(1, 1048, 392),
      FL.makeStone(0, 940, 300), FL.makeStone(1, 820, 402),
      FL.makeStone(0, 1096, 322), FL.makeStone(1, 700, 330)
    ];
    G.stones.forEach(function (s) { s.thrown = true; s.angle = Math.random() * 3; });
    G.thrown = [3, 3]; G.scores = [2, 1]; G.end = 3; G.hammer = 0;
  }

  /* ---- update ---- */
  var last = performance.now(), replayAcc = 0;
  function update(dt) {
    /* Fade trail + particles. */
    G.trail.forEach(function (p) { p.life -= dt * 0.22; });
    G.trail = G.trail.filter(function (p) { return p.life > 0; });
    G.particles.forEach(function (p) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt * 1.6;
    });
    G.particles = G.particles.filter(function (p) { return p.life > 0; });

    if (G.phase === 'charge') {
      G.power += G.powerDir * dt * 78;
      if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
      if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
    }
    if (G.phase === 'aim' || G.phase === 'charge' || G.phase === 'aiAim') {
      G.ghost = FL.predictPath({ x: FL.SHEET.hackX, y: FL.SHEET.hackY }, G.aimAngle,
        FL.powerToSpeed(Math.max(4, G.power)), G.spin, G.ice, G.stones, false);
    }
    if (G.phase === 'aiAim') {
      G.timer -= dt;
      if (G.timer <= 0) {
        var pressure = (G.thrown[0] + G.thrown[1]) / 16;
        var d = FL.aiDelivery(G.plan, pressure);
        deliver(1, d.angle, d.speed, d.spin, G.plan.kind);
      }
    }
    if (G.phase === 'pause') {
      G.timer -= dt;
      if (G.timer <= 0) nextTurn();
    }
    if (G.phase === 'replay') {
      replayAcc += dt;
      while (replayAcc > 1 / 30 && G.replayIdx < G.lastReplay.frames.length) {
        replayAcc -= 1 / 30; G.replayIdx++;
      }
      var frame = G.lastReplay.frames[Math.min(G.replayIdx, G.lastReplay.frames.length - 1)];
      G.stones = frame.map(function (f) {
        var s = FL.makeStone(f.team, f.x, f.y);
        s.angle = f.angle; s.active = f.active; return s;
      });
      if (G.replayIdx >= G.lastReplay.frames.length) {
        G.stones = G.savedStones;
        G.phase = G.savedPhase === 'replay' ? 'aim' : G.savedPhase;
        if (G.phase === 'endBanner' || G.phase === 'challengeDone' || G.phase === 'matchOver') show('banner', true);
        G.message = 'Replay done.';
      }
    }
    if (G.phase === 'sliding') updateSliding(dt);
  }

  function updateSliding(dt) {
    var s = G.movingStone;
    var wantSweep = false, steer = 0;
    if (s && s.team === 0) {
      wantSweep = G.mouseDown || G.spaceDown || G.keys['KeyS'];
      if (G.keys['KeyA'] || G.keys['ArrowLeft']) steer = -1;
      if (G.keys['KeyD'] || G.keys['ArrowRight']) steer = 1;
      if (!steer && wantSweep) steer = G.mouseSteer;
    } else if (s && s.team === 1) {
      /* Aurora sweeps its draws when the stone starts to die early. */
      wantSweep = G.shotInfo.kind !== 'takeout' && FL.speedOf(s) < 190 && s.x < FL.SHEET.houseX - 60;
    }
    G.sweeping = !!(wantSweep && s && s.active && FL.speedOf(s) > 12);
    if (G.sweeping) {
      G.shotInfo.swept = true;
      G.trailT -= dt; G.sweepTickT -= dt;
      if (G.trailT <= 0) {
        G.trailT = 0.045;
        var sp = Math.max(1, FL.speedOf(s));
        G.trail.push({
          x: s.x + s.vx / sp * 30, y: s.y + s.vy / sp * 30,
          ang: Math.atan2(s.vy, s.vx), life: 1
        });
        if (G.trail.length > 220) G.trail.shift();
      }
      if (G.sweepTickT <= 0) { G.sweepTickT = 0.14; FL.Audio.sweepTick(); }
    }
    var events = FL.stepStones(G.stones, dt, G.ice,
      { on: G.sweeping, steer: steer, stone: s });
    events.forEach(function (ev) {
      if (ev.removed) {
        if (G.shotInfo && ev.removed !== s) {
          if (ev.removed.team !== G.shotInfo.team) G.shotInfo.removedOpp++;
          else G.shotInfo.removedOwn++;
        }
        return;
      }
      if (ev.a === s || ev.b === s) G.touched = true;
      if (ev.speed > 24) {
        FL.Audio.clack(ev.speed);
        for (var i = 0; i < 10; i++) {
          G.particles.push({
            x: ev.x, y: ev.y, vx: (Math.random() - 0.5) * 190, vy: (Math.random() - 0.5) * 190,
            r: 1 + Math.random() * 2.4, life: 0.7
          });
        }
      }
    });
    if (G.lastReplay) {
      G.lastReplay.frames.push(G.stones.map(function (x) {
        return { team: x.team, x: x.x, y: x.y, angle: x.angle, active: x.active };
      }));
      if (G.lastReplay.frames.length > 60 * 14) G.lastReplay.frames.shift();
    }
    var fastest = 0;
    G.stones.forEach(function (x) { if (x.active) fastest = Math.max(fastest, FL.speedOf(x)); });
    FL.Audio.slide(fastest, G.sweeping);
    if (!FL.anyMoving(G.stones)) {
      FL.Audio.slide(0, false);
      finishShot();
    }
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    FL.drawScene(ctx, G, now / 1000);
    requestAnimationFrame(frame);
  }

  /* ---- DOM wiring ---- */
  el('btn-match').addEventListener('click', function () {
    FL.Audio.unlock(); FL.Audio.ui();
    newMatch(parseInt(el('ends-select').value, 10) || 4);
  });
  el('btn-challenge').addEventListener('click', function () {
    FL.Audio.unlock(); FL.Audio.ui(); startChallenge(0);
  });
  el('banner-next').addEventListener('click', function () {
    FL.Audio.ui(); show('banner', false);
    if (G.phase === 'endBanner') {
      if (G.end >= G.totalEnds) {
        if (G.scores[0] === G.scores[1]) { G.totalEnds++; G.end++; flash('EXTRA END'); startEnd(); }
        else finishMatch();
      } else { G.end++; startEnd(); }
    } else if (G.phase === 'challengeDone') {
      if (G.challengeIdx + 1 < FL.CHALLENGES.length) startChallenge(G.challengeIdx + 1);
      else toMenu();
    } else if (G.phase === 'matchOver') newMatch(G.totalEnds);
  });
  el('banner-retry').addEventListener('click', function () {
    FL.Audio.ui();
    if (G.mode === 'challenge') startChallenge(G.challengeIdx);
    else if (G.phase === 'matchOver') toMenu();
    else { show('banner', false); startReplay(); }
  });
  el('btn-ghost').addEventListener('click', function () { actions.key('KeyG', true); });
  el('btn-replay').addEventListener('click', function () { startReplay(); });
  el('btn-sound').addEventListener('click', function () { actions.key('KeyM', true); });
  el('btn-menu').addEventListener('click', function () { toMenu(); });

  FL.attachInput(canvas, G, actions);

  /* ---- boot: menu demo, or a staged scene for screenshots (?scene=) ---- */
  try { G.stars = JSON.parse(localStorage.getItem('frostline-stars') || '{}'); } catch (e) { G.stars = {}; }
  var scene = new URLSearchParams(location.search).get('scene');
  if (scene) stageScene(scene);
  else toMenu();
  requestAnimationFrame(frame);

  function stageScene(name) {
    show('menu', false); show('banner', false);
    G.mode = 'match'; G.end = 3; G.totalEnds = 4; G.scores = [2, 1]; G.hammer = 0;
    G.ice = FL.ICE[2];
    G.stones = [
      FL.makeStone(0, 1002, 338), FL.makeStone(1, 1052, 396),
      FL.makeStone(0, 946, 306), FL.makeStone(1, 812, 404),
      FL.makeStone(0, 1100, 330), FL.makeStone(1, 968, 430)
    ];
    G.stones.forEach(function (s) { s.thrown = true; });
    G.thrown = [3, 3];
    if (name === 'aim') {
      G.plan = FL.planShot(G.stones, 0, G.ice, 5, true);
      beginPlayerAim('Your stone 4 of 8. Mouse aims · Q/E handle · hold to charge, release to throw. Ghost line shows the predicted path.');
      G.banner = 'END 3 · CRIMSON TO PLAY · HAMMER';
    } else if (name === 'score') {
      G.phase = 'endBanner'; G.thrown = [8, 8];
      G.banner = 'END 3 COMPLETE';
      G.message = 'Crimson counts two. Hammer passes to Azure for end 4.';
      G.plan = null;
    } else { /* cover / sweep: a crimson draw being swept into the house */
      var s = FL.makeStone(0, 640, 352);
      s.vx = 205; s.vy = 14; s.spin = 0.8; s.thrown = true;
      G.stones.push(s);
      G.movingStone = s; G.phase = 'sliding'; G.turnTeam = 0;
      G.shotInfo = { team: 0, kind: 'draw', swept: true, removedOpp: 0, removedOwn: 0 };
      G.sweeping = true; G.mouseDown = true;
      G.lastReplay = { frames: [], team: 0 };
      for (var i = 0; i < 26; i++) {
        G.trail.push({ x: 640 - i * 15, y: 352 - i * 1.6, ang: 0.07, life: 1 - i * 0.028 });
      }
      G.banner = 'END 3 · CRIMSON SWEEPING';
      G.message = 'Sweeping! Hold mouse / SPACE to sweep — it carries the stone farther and straightens the curl. A/D steers.';
      G.power = 44;
    }
  }
})();
