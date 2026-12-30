'use strict';
/* Mouse and keyboard input, translated into game actions. */
window.FL = window.FL || {};

FL.attachInput = function (canvas, G, actions) {
  function toLogical(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) / r.width * FL.W,
      y: (e.clientY - r.top) / r.height * FL.H
    };
  }

  canvas.addEventListener('mousemove', function (e) {
    var p = toLogical(e);
    G.mouse.x = p.x; G.mouse.y = p.y;
    if (G.phase === 'aim' || G.phase === 'charge') {
      var S = FL.SHEET;
      var ang = Math.atan2(p.y - S.hackY, Math.max(60, p.x - S.hackX));
      G.aimAngle = FL.clamp(ang, -0.38, 0.38);
    }
    /* While sweeping, which side of the stone the mouse is on steers it. */
    if (G.movingStone) {
      G.mouseSteer = p.y < G.movingStone.y - 24 ? -1 : (p.y > G.movingStone.y + 24 ? 1 : 0);
    }
  });

  canvas.addEventListener('mousedown', function (e) {
    FL.Audio.unlock();
    var p = toLogical(e); G.mouse.x = p.x; G.mouse.y = p.y;
    actions.press();
  });
  window.addEventListener('mouseup', function () { actions.release(); });
  canvas.addEventListener('touchstart', function (e) {
    FL.Audio.unlock(); actions.press(); e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', function (e) { actions.release(); e.preventDefault(); }, { passive: false });

  /* Mouse wheel trims the handle while aiming. */
  canvas.addEventListener('wheel', function (e) {
    if (G.phase === 'aim' || G.phase === 'charge') {
      G.spin = FL.clamp(G.spin + (e.deltaY > 0 ? -0.1 : 0.1), -1, 1);
      e.preventDefault();
    }
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (e.repeat && e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
    G.keys[e.code] = true;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
    FL.Audio.unlock();
    actions.key(e.code, true);
  });
  window.addEventListener('keyup', function (e) {
    G.keys[e.code] = false;
    actions.key(e.code, false);
  });
};
