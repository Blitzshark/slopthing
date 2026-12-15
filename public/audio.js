(function (root) {
  "use strict";
  let ctx = null,
    enabled = true;
  function set(on) {
    enabled = !!on;
  }
  function play(type, rarity = 0) {
    if (!enabled) return;
    try {
      const C = root.AudioContext || root.webkitAudioContext;
      if (!C) return;
      if (!ctx) ctx = new C();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const notes =
        type === "drop"
          ? [196, 246.94, 293.66, rarity >= 78 ? 392 : 329.63]
          : type === "purchase"
            ? [329.63, 493.88, 659.25]
            : type === "error"
              ? [164.81]
              : [293.66];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator(),
          g = ctx.createGain(),
          t = ctx.currentTime + i * 0.065;
        o.type = "sine";
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(
          type === "error" ? 0.012 : 0.025,
          t + 0.012,
        );
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.32);
      });
    } catch {}
  }
  root.DeepAudio = { set, play };
})(globalThis);
