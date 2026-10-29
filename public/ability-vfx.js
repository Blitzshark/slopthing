import * as T from "three";
// Shared geometry and bounded emitters keep effects predictable during firefights.
export const ABILITY_LOOKS = {
  cluster: [0xff9045, "fragment"],
  lock: [0xffb65c, "reticle"],
  burn: [0xff641e, "flame"],
  pierce: [0x64e9ff, "beam"],
  breach: [0xffae65, "shockwave"],
  reveal: [0x71ffba, "radar"],
  blink: [0x66bfff, "rift"],
  chain: [0x81dfff, "electric"],
  overdrive: [0xffcf54, "speed"],
  decoys: [0x6eacff, "hologram"],
  cloak: [0x9394ff, "smoke"],
  shield: [0x55e8e1, "barrier"],
  heal: [0x94ff98, "helix"],
  orbital: [0xff7252, "strike"],
  salvo: [0xffbf82, "rockets"],
  coins: [0xffdb69, "orbit"],
  gravity: [0xb174ff, "vortex"],
  frost: [0xb8eeff, "crystal"],
  chrono: [0x9bafff, "clock"],
};
export function createAbilityVFX(scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d"),
    gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.12, "#ffffffcc");
  gradient.addColorStop(0.4, "#ffffff33");
  gradient.addColorStop(1, "#ffffff00");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const flare = new T.CanvasTexture(canvas);
  const active = [],
    ring = new T.TorusGeometry(1, 0.012, 5, 64),
    point = new T.IcosahedronGeometry(0.045, 0);
  const dummy = new T.Object3D(),
    materials = new Map();
  const mat = (color) => {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.8,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
    return materials.get(color);
  };
  function spawn(event, now, low = false) {
    const [color, motif] = ABILITY_LOOKS[event.kind] || [0x9edfff, "orbit"];
    while (active.length >= 12) remove(active.shift());
    const group = new T.Group(),
      pos =
        event.kind === "orbital" || event.kind === "gravity"
          ? event.target
          : event.pos;
    if (!pos) return;
    group.position.set(pos.x, pos.y || 0.1, pos.z);
    const rings = [];
    const count = low ? 1 : motif === "barrier" ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const mesh = new T.Mesh(ring, mat(color));
      mesh.rotation.x = motif === "barrier" ? 0 : Math.PI / 2;
      mesh.rotation.y = motif === "rift" ? Math.PI / 2 : i * 0.6;
      group.add(mesh);
      rings.push(mesh);
    }
    const particles = new T.InstancedMesh(point, mat(color), low ? 12 : 40);
    particles.frustumCulled = false;
    group.add(particles);
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: flare,
        color,
        blending: T.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    glow.scale.set(3, 3, 1);
    glow.position.y = 0.8;
    group.add(glow);
    scene.add(group);
    active.push({
      glow,
      group,
      rings,
      particles,
      motif,
      born: now,
      life: motif === "shockwave" ? 0.85 : 2.3,
    });
  }
  function remove(effect) {
    scene.remove(effect.group);
    effect.particles.dispose();
    effect.glow.material.dispose();
  }
  function update(now) {
    for (let i = active.length - 1; i >= 0; i--) {
      const e = active[i],
        age = now - e.born,
        u = age / e.life;
      if (u >= 1) {
        remove(e);
        active.splice(i, 1);
        continue;
      }
      e.glow.material.opacity = (1 - u) * 0.42;
      e.glow.scale.setScalar(2 + Math.sin(u * Math.PI) * 2);
      const radius =
        e.motif === "shockwave"
          ? 1 + age * 9
          : e.motif === "vortex"
            ? 2 - u
            : 1 + Math.sin(u * Math.PI) * 0.8;
      e.rings.forEach((m, j) => {
        m.scale.setScalar(radius * (1 + j * 0.25));
        m.rotation.z = age * (j ? -0.9 : 0.9);
        m.position.y = e.motif === "helix" ? j * 0.8 : 0;
      });
      for (let n = 0; n < e.particles.count; n++) {
        const f = n / e.particles.count,
          a = f * Math.PI * 12 + age * (e.motif === "vortex" ? -4 : 2.5);
        const r = radius * (0.5 + f * 0.5),
          y =
            e.motif === "flame"
              ? age * 2 + f
              : e.motif === "crystal"
                ? f * 2
                : e.motif === "helix"
                  ? f * 3
                  : Math.sin(a * 2) * 0.3 + u;
        const radial = ["radar", "shockwave", "clock", "fragment"].includes(
          e.motif,
        );
        const beam = [
          "beam",
          "electric",
          "speed",
          "strike",
          "rockets",
        ].includes(e.motif);
        dummy.position.set(
          e.motif === "barrier"
            ? Math.cos(a) * r
            : beam
              ? Math.sin(a) * 0.15
              : Math.cos(a) * r,
          radial
            ? 0.04 + f * 0.08
            : e.motif === "barrier"
              ? Math.sin(a) * r + 1
              : beam
                ? f * 5 * (1 - u)
                : y,
          e.motif === "barrier"
            ? -0.5
            : beam
              ? Math.cos(a) * 0.15
              : Math.sin(a) * r,
        );
        dummy.rotation.set(a, a * 0.4, 0);
        dummy.scale.setScalar((1 - u) * (e.motif === "crystal" ? 1.8 : 1));
        dummy.updateMatrix();
        e.particles.setMatrixAt(n, dummy.matrix);
      }
      e.particles.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    spawn,
    update,
    dispose() {
      active.forEach(remove);
      active.length = 0;
      flare.dispose();
      ring.dispose();
      point.dispose();
      materials.forEach((m) => m.dispose());
    },
  };
}
