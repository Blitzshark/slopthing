(function (root) {
  "use strict";
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const smooth = (x) => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
  function progress(scene) {
    return scene ? clamp(1 - scene.remaining / (scene.total || 6), 0, 1) : 0;
  }
  // A temporary view transform. Saved zoom and cursor positions are never changed.
  function frame(scene, t, view, base) {
    if (!scene || !t || scene.towerId !== t.id) return { ...base };
    let focus =
      scene.kind === "singularity"
        ? t.holeCharge || t.blackHole || t
        : scene.kind === "last-rites"
          ? t.ritesCharge || t.lastRites || t
          : t;
    const f = progress(scene);
    if (scene.kind === "singularity") {
      const pan = smooth((f - 0.08) / 0.35);
      focus = {
        x: t.x + (focus.x - t.x) * pan,
        y: t.y + (focus.y - t.y) * pan,
      };
    }
    const weight = smooth(f / 0.19) * (1 - smooth((f - 0.78) / 0.22));
    const target = Math.max(
      base.z,
      Math.min(
        3.1,
        (view.usableW || view.w) / (scene.kind === "singularity" ? 420 : 260),
        (view.usableH || view.h) / (scene.kind === "singularity" ? 280 : 200),
      ),
    );
    return {
      x: base.x + (focus.x - base.x) * weight,
      y: base.y + (focus.y - 37 - base.y) * weight,
      z: base.z + (target - base.z) * weight,
    };
  }
  function pose(scene) {
    const f = progress(scene);
    return {
      progress: f,
      reveal: smooth((f - 0.12) / 0.3),
      charge: smooth((f - 0.25) / 0.4),
      release: smooth((f - 0.62) / 0.2),
      lift: Math.sin(smooth((f - 0.28) / 0.4) * Math.PI) * 5,
    };
  }
  function necroPose(scene) {
    const f = typeof scene === "number" ? clamp(scene, 0, 1) : progress(scene);
    return {
      progress: f,
      seal: smooth(f / 0.18),
      chains: 1 - smooth((f - 0.18) / 0.16),
      spine: smooth((f - 0.17) / 0.2),
      ribs: Array.from({ length: 7 }, (_, i) =>
        smooth((f - 0.22 - i * 0.035) / 0.16),
      ),
      arms: smooth((f - 0.36) / 0.23),
      skull: smooth((f - 0.48) / 0.18),
      absorb: smooth((f - 0.72) / 0.19),
      armor: smooth((f - 0.77) / 0.15),
      release: smooth((f - 0.87) / 0.13),
      lift: Math.sin(smooth((f - 0.2) / 0.6) * Math.PI) * 10,
    };
  }
  const api = { frame, progress, pose, necroPose };
  root.GridCasting = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
