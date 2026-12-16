(function (root) {
  "use strict";
  let ctx,
    enabled = true,
    bed;
  function context() {
    if (!ctx) {
      const Type = root.AudioContext || root.webkitAudioContext;
      if (!Type) return null;
      ctx = new Type();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  function noise(c, duration) {
    const b = c.createBuffer(
        1,
        Math.ceil(c.sampleRate * duration),
        c.sampleRate,
      ),
      data = b.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < data.length; i++) {
      prev = 0.5 * prev + (Math.random() * 2 - 1) * 0.5;
      data[i] = prev;
    }
    return b;
  }
  function set(on) {
    enabled = !!on;
    if (bed && ctx)
      bed.gain.setTargetAtTime(enabled ? 0.022 : 0, ctx.currentTime, 0.3);
  }
  function unlock() {
    const c = context();
    if (!c || bed) return;
    const src = c.createBufferSource();
    src.buffer = noise(c, 4);
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 230;
    bed = c.createGain();
    bed.gain.value = enabled ? 0.022 : 0;
    src.connect(filter);
    filter.connect(bed);
    bed.connect(c.destination);
    src.start();
  }
  function play(type, { volume = 1, pan = 0 } = {}) {
    if (!enabled) return;
    const c = context();
    if (!c) return;
    const t = c.currentTime,
      g = c.createGain(),
      out = c.createStereoPanner?.();
    g.gain.value = volume;
    if (out) {
      out.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(out);
      out.connect(c.destination);
    } else g.connect(c.destination);
    const shot = ["akm", "pistol", "shotgun"].includes(type),
      blast = type === "explosion",
      step = type === "step",
      duration = blast
        ? 1.1
        : shot
          ? 0.28
          : type === "reload"
            ? 0.13
            : step
              ? 0.11
              : 0.17;
    if (shot || blast || step || type === "reload" || type === "impact") {
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        env = c.createGain();
      src.buffer = noise(c, duration);
      filter.type = step ? "lowpass" : shot ? "highpass" : "lowpass";
      filter.frequency.value = step ? 380 : shot ? 140 : 850;
      env.gain.setValueAtTime(shot ? 0.7 : blast ? 0.9 : step ? 0.16 : 0.14, t);
      env.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      src.connect(filter);
      filter.connect(env);
      env.connect(g);
      src.start();
      src.stop(t + duration);
      if (shot || blast) {
        const o = c.createOscillator(),
          gain = c.createGain();
        o.frequency.setValueAtTime(blast ? 65 : 145, t);
        o.frequency.exponentialRampToValueAtTime(35, t + 0.16);
        gain.gain.setValueAtTime(blast ? 0.3 : 0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(gain);
        gain.connect(g);
        o.start();
        o.stop(t + 0.21);
      }
      return;
    }
    const o = c.createOscillator(),
      env = c.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(
      type === "warning"
        ? 740
        : type === "hit"
          ? 1000
          : type === "loot"
            ? 520
            : 300,
      t,
    );
    o.frequency.exponentialRampToValueAtTime(
      type === "warning" ? 950 : 200,
      t + 0.15,
    );
    env.gain.setValueAtTime(0.035, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(env);
    env.connect(g);
    o.start();
    o.stop(t + 0.18);
  }
  function suspend(hidden) {
    if (bed && ctx)
      bed.gain.setTargetAtTime(
        !hidden && enabled ? 0.022 : 0,
        ctx.currentTime,
        0.2,
      );
  }
  root.RaidAudio = { set, unlock, play, suspend };
})(globalThis);
