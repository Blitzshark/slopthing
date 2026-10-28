import * as T from "/vendor/three.js";
export function createEffects(scene, capacity = 320) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d"),
    pixels = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const dx = (x - 63.5) / 63.5,
        dy = (y - 63.5) / 63.5,
        r = Math.hypot(dx, dy);
      const cloud =
        0.76 +
        0.12 * Math.sin(x * 0.13 + y * 0.07) +
        0.12 * Math.sin(x * 0.05 - y * 0.17);
      const alpha = Math.pow(Math.max(0, 1 - r * r), 2.4) * cloud;
      const i = (y * 128 + x) * 4;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 255;
      pixels.data[i + 3] = Math.round(alpha * 255);
    }
  ctx.putImageData(pixels, 0, 0);
  const texture = new T.CanvasTexture(canvas);
  const geometry = new T.PlaneGeometry(2, 2),
    opacity = new T.InstancedBufferAttribute(new Float32Array(capacity), 1);
  geometry.setAttribute("particleOpacity", opacity);
  const material = new T.MeshBasicMaterial({
    transparent: true,
    map: texture,
    depthWrite: false,
    vertexColors: true,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float particleOpacity; varying float vParticleOpacity;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvParticleOpacity=particleOpacity;",
      );
    shader.fragmentShader =
      "varying float vParticleOpacity;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.a*=vParticleOpacity;",
      );
  };
  const batch = new T.InstancedMesh(geometry, material, capacity);
  batch.frustumCulled = false;
  batch.count = 0;
  batch.renderOrder = 2;
  scene.add(batch);
  const pool = [],
    dummy = new T.Object3D(),
    color = new T.Color();
  let cursor = 0;
  function emit({
    x,
    y,
    z,
    vx = 0,
    vy = 0,
    vz = 0,
    radius = 0.05,
    growth = 0,
    life = 0.3,
    color: hex = "#c4b48d",
    gravity = 5,
    drag = 1,
    alpha = 1,
  }) {
    const p = pool[cursor] || (pool[cursor] = {});
    Object.assign(p, {
      x,
      y,
      z,
      vx,
      vy,
      vz,
      radius,
      growth,
      life,
      max: life,
      color: hex,
      gravity,
      drag,
      alpha,
    });
    cursor = (cursor + 1) % capacity;
  }
  function impact(point, normal = { x: 0, y: 1, z: 0 }, metal = false) {
    for (let i = 0; i < 8; i++) {
      const spread = metal ? 3.5 : 1.3;
      emit({
        x: point.x,
        y: point.y,
        z: point.z,
        vx: normal.x + (Math.random() - 0.5) * spread,
        vy: normal.y + Math.random() * 2,
        vz: normal.z + (Math.random() - 0.5) * spread,
        radius: i < 3 ? 0.028 : 0.06,
        growth: i < 3 ? 0 : 0.1,
        life: 0.15 + Math.random() * 0.25,
        color: i < 3 ? "#ffd3a0" : "#9e9787",
        gravity: i < 3 ? 9 : 1,
        drag: 0.96,
        alpha: 0.8,
      });
    }
  }
  function explosion(e) {
    emit({
      x: e.x,
      y: e.y,
      z: e.z,
      radius: 0.4,
      growth: e.radius * 2,
      life: 0.16,
      color: "#ffe6bd",
      alpha: 1,
      gravity: 0,
    });
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2,
        s = 2 + Math.random() * e.radius;
      emit({
        x: e.x,
        y: e.y,
        z: e.z,
        vx: Math.cos(a) * s,
        vy: 1 + Math.random() * 7,
        vz: Math.sin(a) * s,
        radius: i < 10 ? 0.04 : 0.2 + Math.random() * 0.2,
        growth: i < 10 ? 0 : 0.9,
        life: i < 10 ? 0.3 + Math.random() * 0.3 : 1.1 + Math.random() * 0.4,
        color: i < 10 ? "#ffd39b" : i % 2 ? "#686c69" : "#a39a88",
        gravity: i < 10 ? 14 : -0.3,
        drag: 0.97,
        alpha: i < 10 ? 1 : 0.5,
      });
    }
  }
  function update(dt, camera) {
    let count = 0;
    for (const p of pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      const drag = Math.pow(p.drag, dt * 60);
      p.vx *= drag;
      p.vz *= drag;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      dummy.position.set(p.x, p.y, p.z);
      if (camera) dummy.quaternion.copy(camera.quaternion);
      dummy.rotateZ((p.max - p.life) * 0.3);
      dummy.scale.setScalar(p.radius + p.growth * (p.max - p.life));
      dummy.updateMatrix();
      batch.setMatrixAt(count, dummy.matrix);
      color.set(p.color);
      batch.setColorAt(count, color);
      opacity.setX(count, p.alpha * Math.pow(p.life / p.max, 0.8));
      count++;
    }
    batch.count = count;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
    opacity.needsUpdate = true;
  }
  return {
    emit,
    impact,
    explosion,
    update,
    batch,
    clear() {
      for (const p of pool) p.life = 0;
      batch.count = 0;
    },
  };
}
