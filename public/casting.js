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
    const f = progress(scene),
      weight = smooth(f / 0.19) * (1 - smooth((f - 0.78) / 0.22));
    const target = Math.max(
      base.z,
      Math.min(
        3.1,
        (view.usableW || view.w) / 260,
        (view.usableH || view.h) / 200,
      ),
    );
    return {
      x: base.x + (t.x - base.x) * weight,
      y: base.y + (t.y - 37 - base.y) * weight,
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
  const api = { frame, progress, pose };
  root.GridCasting = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
