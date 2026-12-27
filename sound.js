// The music and close-mic Foley are original Sound recordings. One audio graph
// drives both the live game and the offline capture, including combo pitch.
(() => {
  'use strict';
  const urls = ['audio/overtime.mp3', 'audio/paper.mp3'];
  const local = location.protocol === 'file:';
  const files = local ? [] : urls.map(url => fetch(url)
    .then(response => response.ok ? response.arrayBuffer() : null)
    .catch(() => null));

  function mixer(ctx) {
    const output = ctx.createGain();
    output.gain.value = 0.9;
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.knee.value = 6;
    limit.ratio.value = 12;
    limit.attack.value = 0.002;
    limit.release.value = 0.1;
    limit.connect(output).connect(ctx.destination);
    let music, foley, current = null, startedAt = 0, running = false;
    const bus = ctx.createGain();
    bus.connect(limit);
    // A separate random stream keeps audio variation from changing a replay.
    let seed = 8717;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const wave = noise.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = random() * 2 - 1;

    // Preload independently so the first slice needn't wait for the soundtrack.
    const ready = Promise.all(files.map(async (file, i) => {
      const bytes = await file;
      if (!bytes) return;
      const audio = await ctx.decodeAudioData(bytes.slice(0));
      if (i === 0) {
        music = audio;
        if (running) start(ctx.currentTime, ctx.currentTime - startedAt);
      } else {
        foley = audio;
      }
    })).catch(() => {});

    function stop(t) {
      running = false;
      if (!current) return;
      const {source, gain} = current;
      current = null;
      gain.gain.setTargetAtTime(0, t, 0.035);
      source.stop(t + 0.2);
    }

    function start(t, offset = 0) {
      if (current) return;
      running = true;
      startedAt = t - offset;
      if (!music) return;
      const source = ctx.createBufferSource();
      source.buffer = music;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.40, t + 0.035);
      source.connect(gain).connect(bus);
      source.start(t, offset % music.duration);
      current = {source, gain};
    }

    function duck(t, gain, duration) {
      bus.gain.cancelScheduledValues(t);
      bus.gain.setTargetAtTime(gain, t, 0.012);
      bus.gain.setTargetAtTime(1, t + duration, 0.1);
    }

    function fx(name, strength = 1, now = ctx.currentTime) {
      const level = Math.min(10, Math.max(1, Number(strength) || 1)) - 1;
      const pitch = 1 + level * 0.052;
      const detune = 0.94 + random() * 0.12;

      function envelope(input, time, duration, volume, attack) {
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(volume, time + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
        input.connect(gain).connect(limit);
      }

      // Rapid glissandi and filtered noise add attack to the recorded paper.
      function sweep(delay, a, b, length, volume, shape = 'sine', attack = 0.003) {
        const osc = ctx.createOscillator();
        const t = now + delay;
        osc.type = shape;
        osc.frequency.setValueAtTime(a, t);
        osc.frequency.exponentialRampToValueAtTime(b, t + length);
        envelope(osc, t, length, volume, attack);
        osc.start(t);
        osc.stop(t + length);
      }
      function rush(delay, a, b, length, volume, attack = 0.005, q = 0.7) {
        const src = ctx.createBufferSource();
        src.buffer = noise;
        const t = now + delay;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = q;
        filter.frequency.setValueAtTime(a, t);
        filter.frequency.exponentialRampToValueAtTime(b, t + length);
        src.connect(filter);
        envelope(filter, t, length, volume, attack);
        src.start(t, random() * (1 - length), length);
      }
      function clip(start, end, volume, rate = 1, delay = 0) {
        if (!foley) return;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = foley;
        src.playbackRate.value = rate;
        const duration = (end - start) / rate;
        const t = now + delay;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(volume, t + 0.002);
        gain.gain.setValueAtTime(volume, t + duration * 0.84);
        gain.gain.linearRampToValueAtTime(0, t + duration);
        src.connect(gain).connect(limit);
        src.start(t, start, end - start);
      }

      switch (name) {
        case 'tap':
          sweep(0, 570, 215, 0.07, 0.23, 'triangle');
          sweep(0.025, 760, 1300, 0.09, 0.12);
          rush(0, 4500, 900, 0.04, 0.23);
          break;
        case 'throw':
          clip(0.035, 0.5, 0.29, 0.8 * detune);
          rush(0, 520, 5300, 0.24, 0.1, 0.06);
          sweep(0.02, 158, 710, 0.22, 0.09);
          break;
        case 'slash':
          clip(0.062, 0.47, 0.37, 1.45 * detune);
          rush(0, 1100 * detune, 10500, 0.12, 0.19, 0.024);
          rush(0.02, 7200, 550, 0.19, 0.15, 0.025);
          break;
        case 'hit':
          clip(0.544, 0.8, 0.67, pitch * detune);
          rush(0, 7100, 420, 0.19, 0.49, 0.004);
          sweep(0, 300 * detune, 68, 0.16, 0.36);
          sweep(0.005, 930 * pitch, 580 * pitch, 0.21, 0.12, 'triangle');
          sweep(0.01, 2070 * pitch, 1990 * pitch, 0.16, 0.054);
          break;
        case 'bad':
          clip(0.843, 1.25, 0.42, 1.23, 0.05);
          duck(now, 0.46, 0.2);
          sweep(0, 186, 63, 0.46, 0.18, 'sawtooth');
          sweep(0, 254, 84, 0.43, 0.16, 'triangle');
          rush(0, 2300, 375, 0.14, 0.24);
          break;
        case 'warn':
          for (const d of [0, 0.18]) {
            sweep(d, 595, 990, 0.19, 0.15, 'triangle', 0.035);
            sweep(d, 600, 994, 0.18, 0.065, 'sawtooth', 0.028);
          }
          break;
        case 'boss':
          clip(0.843, 1.25, 0.85, 0.67, 0.042);
          duck(now, 0.3, 0.48);
          sweep(0, 138, 48, 0.9, 0.34, 'triangle');
          sweep(0, 115, 40, 0.78, 0.12, 'sawtooth');
          rush(0, 3800, 120, 0.85, 0.32, 0.08);
          break;
        case 'chop':
          clip(0.544, 0.8, 0.63, 0.72 * pitch);
          sweep(0, 262 * pitch, 47, 0.23, 0.44);
          sweep(0, 1400 * pitch, 820 * pitch, 0.12, 0.1, 'triangle');
          rush(0, 3800, 136, 0.19, 0.54);
          break;
        case 'boom':
          clip(1.27, 2.25, 0.64, 0.68);
          duck(now, 0.42, 0.28);
          rush(0, 2400, 90, 0.95, 0.68);
          sweep(0, 224, 31, 0.65, 0.58);
          for (let i = 0; i < 9; i++) {
            rush(0.07 + i * 0.038, 4700 * random() + 1500, 610, 0.08, 0.17);
          }
          break;
        case 'bonus':
          sweep(0, 825, 2150, 0.22, 0.14);
          sweep(0, 1630, 4130, 0.23, 0.045);
          break;
        case 'win':
          clip(1.27, 2.25, 0.72, 1, 0.06);
          rush(0, 2200, 9500, 0.48, 0.2, 0.14);
          // Cash-register bell, with inharmonic resonances.
          sweep(0.11, 1260, 1250, 1, 0.17);
          sweep(0.11, 3150, 3141, 0.8, 0.06);
          sweep(0.11, 4820, 4810, 0.43, 0.035);
          break;
        case 'lose':
          clip(0.843, 1.25, 0.62, 0.73, 0.51);
          sweep(0, 430, 48, 0.96, 0.18, 'triangle', 0.15);
          sweep(0, 433, 52, 0.96, 0.09, 'sawtooth', 0.16);
          rush(0.49, 1400, 220, 0.22, 0.42);
          sweep(0.49, 158, 48, 0.25, 0.23);
          break;
      }
    }

    return {start, stop, fx, ready, mute: flag => output.gain.setTargetAtTime(flag ? 0 : 0.9, ctx.currentTime, 0.01)};
  }

  const Context = window.AudioContext || window.webkitAudioContext;
  let ctx, live, media, playing = false, paused = false, muted = false;
  const throttle = {slash: 0.079, throw: 0.065, hit: 0.023, chop: 0.034, bad: 0.1, warn: 0.34};
  const lastPlay = Object.create(null);

  function unlock() {
    if (!Context) return;
    if (!live) {
      try {
        ctx = new Context({latencyHint: 'interactive'});
        live = mixer(ctx);
        live.mute(muted);
        // A zero sample primes older iOS versions during the unlocking gesture.
        const blank = ctx.createBufferSource();
        blank.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        blank.connect(ctx.destination);
        blank.start();
        if (local) {
          media = new Audio(urls[0]);
          media.loop = true;
          media.volume = 0.36;
          media.muted = muted;
        }
      } catch { return; }
    }
    if (!paused && ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  function resume() {
    paused = false;
    unlock();
    if (playing && media && media.paused) media.play().catch(() => {});
  }

  window.audioFX = {
    unlock,
    start() {
      resume();
      if (!live || playing) return;
      playing = true;
      live.start(ctx.currentTime);
      if (media) media.play().catch(() => {});
    },
    stop() {
      playing = false;
      if (live) live.stop(ctx.currentTime);
      if (media) {
        media.pause();
        media.currentTime = 0;
      }
    },
    pause() {
      paused = true;
      if (ctx) ctx.suspend().catch(() => {});
      if (media) media.pause();
    },
    resume,
    mute(flag) {
      muted = !!flag;
      if (live) live.mute(muted);
      if (media) media.muted = muted;
    },
    play(name, strength = 1) {
      if (!live || paused || muted) return;
      const t = ctx.currentTime;
      if (t - lastPlay[name] < throttle[name]) return;
      lastPlay[name] = t;
      live.fx(name, strength, t);
    },

    // Render a gameplay capture from sorted [seconds, cue, strength] events.
    async render(events, duration, rate = 48000) {
      const offline = new OfflineAudioContext(2, Math.ceil(duration * rate), rate);
      const engine = mixer(offline);
      await engine.ready;
      const prev = Object.create(null);
      for (const [time, name, strength] of events) {
        if (time < 0 || time >= duration) continue;
        if (name === 'start') engine.start(time);
        else if (name === 'stop') engine.stop(time);
        else if (!(time - prev[name] < throttle[name])) {
          engine.fx(name, strength, time);
          prev[name] = time;
        }
      }
      return offline.startRendering();
    }
  };
})();
