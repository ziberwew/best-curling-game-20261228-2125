'use strict';
/* Shot planning, shared by the Aurora AI opponent and the player's
   shot-call advisor. It picks a target, then iteratively corrects the aim
   line against the ghost prediction so curl is accounted for. */
window.FL = window.FL || {};

function bestStone(stones, team) {
  var best = null, bd = 1e9;
  stones.forEach(function (s) {
    if (s.active && s.team === team && FL.inHouse(s)) {
      var d = FL.dist(s.x, s.y, FL.SHEET.houseX, FL.SHEET.houseY);
      if (d < bd) { bd = d; best = s; }
    }
  });
  return best;
}

function guardInFront(stones, target, team) {
  return stones.some(function (s) {
    return s.active && s.team === team && FL.isGuard(s) &&
      s.x < target.x - 40 && Math.abs(s.y - target.y) < 46;
  });
}

/* Correct the aim angle until the predicted line passes through the target. */
function refineAim(target, speed, spin, ice, stones, stopAtTarget) {
  var S = FL.SHEET;
  var angle = Math.atan2(target.y - S.hackY, target.x - S.hackX);
  for (var i = 0; i < 4; i++) {
    var pred = FL.predictPath({ x: S.hackX, y: S.hackY }, angle, speed, spin, ice, stones, false);
    var end = pred.end;
    /* Lateral miss at the target's x, approximated from the path end. */
    var missY;
    if (stopAtTarget) missY = end.y - target.y;
    else {
      var pts = pred.points, missY = 0, bestDx = 1e9;
      for (var j = 0; j < pts.length; j++) {
        var dx = Math.abs(pts[j].x - target.x);
        if (dx < bestDx) { bestDx = dx; missY = pts[j].y - target.y; }
      }
    }
    var dist = Math.max(200, target.x - S.hackX);
    angle -= Math.atan2(missY, dist) * 0.9;
    if (Math.abs(missY) < 2) break;
  }
  return angle;
}

FL.planShot = function (stones, team, ice, stonesLeftForTeam, hasHammer) {
  var S = FL.SHEET;
  var mine = bestStone(stones, team);
  var theirs = bestStone(stones, 1 - team);
  var kind, target, carry, spin, label, reason;

  if (theirs && (!mine || FL.dist(theirs.x, theirs.y, S.houseX, S.houseY) <
      FL.dist(mine.x, mine.y, S.houseX, S.houseY))) {
    if (!guardInFront(stones, theirs, 1 - team)) {
      kind = 'takeout'; target = { x: theirs.x, y: theirs.y }; carry = 300; spin = 0.35;
      label = 'TAKEOUT'; reason = 'They are counting. Hit it square and roll out.';
    } else {
      kind = 'freeze'; target = { x: theirs.x - 38, y: theirs.y }; carry = 4; spin = 0.8;
      label = 'FREEZE'; reason = 'Their shot stone is guarded — freeze tight against it.';
    }
  } else if (mine && !guardInFront(stones, mine, team) && stonesLeftForTeam > 1) {
    kind = 'guard';
    target = { x: Math.max(S.hogX + 60, mine.x - 215), y: mine.y };
    carry = 0; spin = 0.55;
    label = 'GUARD'; reason = 'You are counting. Park a guard on the centre line.';
  } else if (mine && stonesLeftForTeam === 1 && hasHammer) {
    kind = 'draw';
    target = { x: S.houseX - 46, y: S.houseY + (mine.y <= S.houseY ? 44 : -44) };
    carry = 6; spin = 0.85;
    label = 'DRAW FOR TWO, LAST ROCK';
    reason = 'Last stone with hammer: bury a second counter.';
  } else if (mine) {
    kind = 'draw';
    target = { x: S.houseX + 34, y: S.houseY + (mine.y <= S.houseY ? 52 : -52) };
    carry = 6; spin = 0.85;
    label = 'DRAW FOR TWO'; reason = 'Add a second counter behind cover.';
  } else {
    kind = 'draw';
    target = { x: S.houseX - 8, y: S.houseY + (hasHammer ? 0 : 26) };
    carry = 6; spin = 0.85;
    label = hasHammer ? 'DRAW TO THE BUTTON' : 'DRAW, TOP OF THE HOUSE';
    reason = hasHammer ? 'Hammer in hand — sit on the button.' : 'No hammer: get one in early.';
  }

  if (target.y < S.houseY) spin = Math.abs(spin); else spin = -Math.abs(spin);
  var dist = FL.dist(S.hackX, S.hackY, target.x, target.y);
  var speed = FL.speedForDistance(dist + carry, ice);
  var angle = refineAim(target, speed, spin, ice, stones, kind !== 'takeout');
  return { kind: kind, label: label, reason: reason, target: target, angle: angle, speed: speed, spin: spin };
};

/* Aurora AI throws the plan with human-ish error that shrinks late in an end. */
FL.aiDelivery = function (plan, pressure) {
  var err = 1 - pressure * 0.45;
  return {
    angle: plan.angle + (Math.random() - 0.5) * 0.016 * err,
    speed: plan.speed * (1 + (Math.random() - 0.5) * 0.055 * err),
    spin: FL.clamp(plan.spin + (Math.random() - 0.5) * 0.2, -1, 1)
  };
};
