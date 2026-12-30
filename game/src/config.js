'use strict';
/* FROSTLINE — Aurora Curling Club. Shared constants and match data. */
window.FL = window.FL || {};

FL.W = 1280;
FL.H = 720;

/* Sheet geometry, logical pixels. The hack is on the left, house on the right. */
FL.SHEET = {
  left: 56, right: 1224, top: 104, bottom: 616,
  hackX: 176, hackY: 360,
  hogX: 452, teeX: 1016, backX: 1166,
  houseX: 1016, houseY: 360,
  rings: [150, 104, 62, 24],
  stoneR: 17
};

FL.TEAMS = [
  { id: 0, name: 'YOU · CRIMSON', short: 'CRIMSON', color: '#e23b4e', dark: '#8f1626', light: '#ffb3ba' },
  { id: 1, name: 'AURORA AI · AZURE', short: 'AZURE', color: '#1f7fd1', dark: '#0d4d84', light: '#a9dcff' }
];

/* Ice changes every end: friction (px/s^2) and how hard stones curl. */
FL.ICE = [
  { name: 'KEEN ICE', friction: 52, curl: 1.0, note: 'Fast sheet, honest curl.' },
  { name: 'HEAVY ICE', friction: 68, curl: 0.8, note: 'Slow sheet — throw with more weight.' },
  { name: 'FROSTY ICE', friction: 58, curl: 1.35, note: 'Frost bites: stones bend late and hard.' },
  { name: 'GLASS ICE', friction: 46, curl: 0.65, note: 'Slick and straight. Touch shots only.' }
];

FL.STONES_PER_END = 8;

/* Aurora Challenges: preset puzzles, each scored with up to 3 stars. */
FL.CHALLENGES = [
  {
    name: 'Button Draw', brief: 'Draw your stone onto the button.',
    stones: [], goal: 'button'
  },
  {
    name: 'Takeout', brief: 'Remove the azure stone from the house.',
    stones: [{ team: 1, x: 1016, y: 348 }], goal: 'remove'
  },
  {
    name: 'Guard the House', brief: 'Park a guard in front of your shot stone.',
    stones: [{ team: 0, x: 1010, y: 372 }, { team: 1, x: 1090, y: 300 }], goal: 'guard'
  },
  {
    name: 'The Freeze', brief: 'Freeze tight against the azure stone.',
    stones: [{ team: 1, x: 1002, y: 330 }], goal: 'freeze'
  },
  {
    name: 'Double Trouble', brief: 'One shot, two azure stones gone.',
    stones: [{ team: 1, x: 1004, y: 344 }, { team: 1, x: 1046, y: 376 }], goal: 'double'
  }
];

/* Power meter (0..100) <-> launch speed (px/s). The curve puts a draw to
   the button near 40 on the meter and a peel near the top. */
FL.powerToSpeed = function (power) {
  return 150 + Math.pow(FL.clamp(power, 0, 100) / 100, 1.35) * 510;
};
FL.speedToPower = function (speed) {
  return FL.clamp(Math.pow(Math.max(0, speed - 150) / 510, 1 / 1.35) * 100, 0, 100);
};

FL.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
FL.dist = function (ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); };
FL.lerp = function (a, b, t) { return a + (b - a) * t; };
