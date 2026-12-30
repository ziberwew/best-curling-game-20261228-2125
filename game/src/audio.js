'use strict';
/* Synthesised sound: sliding granite, stone clacks, broom swishes, a small
   crowd. No audio files — everything is WebAudio. */
window.FL = window.FL || {};

FL.Audio = (function () {
  var ctx = null, master = null, slideGain = null, slideFilter = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    /* Looping filtered noise = granite on pebbled ice. */
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    slideFilter = ctx.createBiquadFilter(); slideFilter.type = 'bandpass';
    slideFilter.frequency.value = 900; slideFilter.Q.value = 0.7;
    slideGain = ctx.createGain(); slideGain.gain.value = 0;
    src.connect(slideFilter); slideFilter.connect(slideGain); slideGain.connect(master);
    src.start();
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  function noiseBurst(dur, freq, vol, q) {
    if (!ensure()) return;
    var t = ctx.currentTime;
    var len = Math.ceil(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    var g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }

  return {
    unlock: function () { ensure(); },
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    isMuted: function () { return muted; },
    /* speed 0..650 -> slide volume/pitch; sweeping adds a brighter hiss. */
    slide: function (speed, sweeping) {
      if (!ctx || !slideGain) return;
      var v = FL.clamp(speed / 650, 0, 1);
      var target = speed > 6 ? 0.05 + v * 0.30 + (sweeping ? 0.10 : 0) : 0;
      slideGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      slideFilter.frequency.setTargetAtTime(650 + v * 1100 + (sweeping ? 500 : 0), ctx.currentTime, 0.1);
    },
    clack: function (strength) {
      var v = FL.clamp(strength / 320, 0.08, 1);
      tone(1900 + Math.random() * 500, 0.09, 'triangle', 0.22 * v, 900);
      noiseBurst(0.05, 3200, 0.20 * v, 2);
    },
    release: function () { noiseBurst(0.16, 700, 0.16, 0.8); tone(180, 0.18, 'sine', 0.10, 90); },
    sweepTick: function () { noiseBurst(0.09, 2400, 0.07, 0.7); },
    hogWhistle: function () { tone(2200, 0.22, 'square', 0.05, 2100); tone(2200, 0.22, 'square', 0.05, 2100, 0.28); },
    ui: function () { tone(660, 0.07, 'sine', 0.08, 880); },
    score: function (good) {
      var notes = good ? [523, 659, 784, 1047] : [392, 330, 262];
      for (var i = 0; i < notes.length; i++) tone(notes[i], 0.34, 'triangle', 0.14, null, i * 0.11);
      if (good) noiseBurst(0.7, 1200, 0.05, 0.4); /* crowd swell */
    },
    fanfare: function () {
      var notes = [523, 659, 784, 1047, 784, 1047, 1319];
      for (var i = 0; i < notes.length; i++) tone(notes[i], 0.42, 'triangle', 0.16, null, i * 0.14);
      noiseBurst(1.2, 1100, 0.07, 0.4);
    }
  };
})();
