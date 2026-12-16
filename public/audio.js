(function (root) {
  "use strict";
  let ctx = null,
    enabled = true,
    ambience = true,
    bed = null;
  function context() {
    if (!ctx) {
      const C = root.AudioContext || root.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  function set(sound, ambient) {
    enabled = !!sound;
    ambience = !!ambient;
    if (bed)
      bed.gain.setTargetAtTime(
        enabled && ambience ? 0.012 : 0,
        ctx.currentTime,
        0.5,
      );
  }
  function unlock() {
    const c = context();
    if (!c || bed) return;
    const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
      data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.04) / 1.025;
      data[i] = last;
    }
    const source = c.createBufferSource(),
      filter = c.createBiquadFilter();
    bed = c.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = 500;
    bed.gain.value = enabled && ambience ? 0.012 : 0;
    source.connect(filter);
    filter.connect(bed);
    bed.connect(c.destination);
    source.start();
  }
  function play(type, tier = 0) {
    if (!enabled) return;
    const c = context();
    if (!c) return;
    if (["rifle", "speargun", "repeater", "swing", "impact"].includes(type)) {
      const shot = type === "rifle",
        duration = shot ? 0.16 : type === "impact" ? 0.09 : 0.19;
      const source = c.createBufferSource(),
        buffer = c.createBuffer(
          1,
          Math.ceil(c.sampleRate * duration),
          c.sampleRate,
        ),
        data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] =
          (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, shot ? 3 : 2);
      source.buffer = buffer;
      const filter = c.createBiquadFilter(),
        gain = c.createGain();
      filter.type = shot ? "lowpass" : "bandpass";
      filter.frequency.value = shot ? 1800 : type === "impact" ? 470 : 1100;
      filter.Q.value = 0.7;
      gain.gain.value = shot ? 0.13 : 0.065;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      source.start();
      source.stop(c.currentTime + duration);
      return;
    }
    const tones =
      type === "bite"
        ? [523.25, 659.25]
        : type === "catch"
          ? [293.66, 369.99, 440, tier > 1 ? 587.33 : 493.88]
          : type === "sale" || type === "commission"
            ? [392, 493.88, 659.25]
            : type === "lost"
              ? [196, 164.81]
              : type === "cast"
                ? [220, 261.63]
                : type === "upgrade"
                  ? [329.63, 440, 659.25]
                  : [293.66];
    tones.forEach((f, i) => {
      const o = c.createOscillator(),
        g = c.createGain(),
        t = c.currentTime + i * 0.07;
      o.type = "sine";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      o.connect(g);
      g.connect(c.destination);
      o.start(t);
      o.stop(t + 0.34);
    });
  }
  function suspend(on) {
    if (bed && ctx)
      bed.gain.setTargetAtTime(
        !on && enabled && ambience ? 0.012 : 0,
        ctx.currentTime,
        0.4,
      );
  }
  root.TideAudio = { set, unlock, play, suspend };
})(globalThis);
