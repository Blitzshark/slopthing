import * as T from "three";
import { SPELLS } from "./spells.js";
const timeUniform = { value: 0 },
  coreGeo = new T.IcosahedronGeometry(1, 2),
  shardGeo = new T.OctahedronGeometry(1),
  ringGeo = new T.TorusGeometry(1, 0.016, 5, 64),
  beamGeo = new T.CylinderGeometry(1, 1, 1, 10),
  materials = new Map();
const c = document.createElement("canvas");
c.width = c.height = 64;
const cx = c.getContext("2d"),
  g = cx.createRadialGradient(32, 32, 0, 32, 32, 32);
g.addColorStop(0, "#fff");
g.addColorStop(0.15, "#ffffffa0");
g.addColorStop(0.5, "#ffffff20");
g.addColorStop(1, "#ffffff00");
cx.fillStyle = g;
cx.fillRect(0, 0, 64, 64);
const glow = new T.CanvasTexture(c);
function material(color) {
  if (!materials.has(color))
    materials.set(
      color,
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
  return materials.get(color);
}
function sprite(color, size) {
  const s = new T.Sprite(
    new T.SpriteMaterial({
      color,
      map: glow,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  s.scale.setScalar(size);
  return s;
}
const fireMaterial = new T.ShaderMaterial({
  uniforms: { time: timeUniform },
  vertexShader:
    "varying vec3 p;varying vec3 n;uniform float time;void main(){p=position;n=normal;vec3 v=position+normal*sin(position.y*12.+position.x*8.-time*9.)*.06;gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);}",
  fragmentShader:
    "uniform float time;varying vec3 p;varying vec3 n;void main(){float v=sin(p.x*13.+p.z*9.+sin(p.y*11.-time*7.));float f=smoothstep(-.7,.8,v);gl_FragColor=vec4(mix(vec3(1.,.18,.025),vec3(1.,.95,.65),f),1.);}",
});
export function createShot(spell, dragon = false) {
  const root = new T.Group(),
    freeze = ["freeze", "icelance"].includes(spell),
    fiery = ["fireball", "rocket"].includes(spell),
    gun = ["pistol", "shotgun"].includes(spell),
    color = SPELLS[spell].color,
    core = new T.Mesh(
      freeze ? shardGeo : coreGeo,
      freeze ? material(0xc7f5ff) : fiery ? fireMaterial : material(color),
    );
  core.scale.set(
    freeze ? 0.12 : 0.2,
    freeze ? 0.38 : 0.21,
    freeze ? 0.12 : 0.21,
  );
  if (gun) core.scale.set(0.035, 0.035, 0.28);
  if (spell === "rocket") core.scale.set(0.22, 0.22, 0.6);
  if (spell === "icelance") core.scale.set(0.12, 0.7, 0.12);
  if (spell === "golem") core.scale.setScalar(0.35);
  root.add(core);
  if (["chain", "vines", "silence"].includes(spell))
    for (let i = 0; i < 4; i++) {
      const link = new T.Mesh(ringGeo, material(color));
      link.position.z = i * 0.18;
      link.scale.setScalar(spell === "chain" ? 0.16 : 0.28);
      link.rotation.y = ((i % 2) * Math.PI) / 2;
      root.add(link);
    }
  if (spell === "poison")
    for (let i = 0; i < 4; i++) {
      const bubble = new T.Mesh(coreGeo, material(color));
      bubble.scale.setScalar(0.1);
      bubble.position.set(Math.sin(i) * 0.2, Math.cos(i) * 0.2, 0);
      root.add(bubble);
    }

  const aura = sprite(color, gun ? 0.45 : freeze ? 1.1 : dragon ? 1.8 : 1.6);
  root.add(aura);
  const orbit = [];
  if (freeze)
    for (let i = 0; i < 3; i++) {
      const s = new T.Mesh(shardGeo, material(0x97e8ff));
      s.scale.set(0.045, 0.13, 0.045);
      root.add(s);
      orbit.push(s);
    }
  const tailGeometry = new T.BufferGeometry();
  const tailPositions = new Float32Array(18 * 3);
  tailGeometry.setAttribute(
    "position",
    new T.BufferAttribute(tailPositions, 3),
  );
  const tail = new T.Line(
    tailGeometry,
    new T.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.75,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  tail.frustumCulled = false;
  root.add(tail);
  const history = [];
  return {
    root,
    update(t) {
      history.unshift(root.position.clone());
      if (history.length > 18) history.pop();
      for (let i = 0; i < 18; i++) {
        const p = history[Math.min(i, history.length - 1)];
        tailPositions[i * 3] = p.x - root.position.x;
        tailPositions[i * 3 + 1] = p.y - root.position.y;
        tailPositions[i * 3 + 2] = p.z - root.position.z;
      }
      tailGeometry.attributes.position.needsUpdate = true;

      if (!gun && spell !== "rocket") core.rotation.set(t * 3, t * 4, 0);
      for (let i = 0; i < orbit.length; i++) {
        const a = t * 7 + i * 2.1;
        orbit[i].position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
        orbit[i].rotation.z = a;
      }
    },
    dispose() {
      aura.material.dispose();
      tailGeometry.dispose();
      tail.material.dispose();
    },
  };
}
export function createEffects(scene) {
  const particles = [],
    effects = [],
    dummy = new T.Object3D(),
    color = new T.Color(),
    particleGeo = new T.IcosahedronGeometry(0.045, 0),
    cloud = new T.InstancedMesh(
      particleGeo,
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      600,
    );
  cloud.frustumCulled = false;
  cloud.count = 0;
  cloud.instanceColor = new T.InstancedBufferAttribute(
    new Float32Array(600 * 3).fill(1),
    3,
  );
  scene.add(cloud);
  let low = false;
  function spawn(x, y, z, tint, count = 20, speed = 2) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= (low ? 150 : 600)) particles.shift();
      const a = i * 2.39996,
        r = 0.5 + Math.random() * speed;
      particles.push({
        x,
        y,
        z,
        vx: Math.sin(a) * r,
        vy: (Math.random() - 0.25) * speed * 2,
        vz: Math.cos(a) * r,
        life: 0.4 + Math.random() * 0.65,
        color: tint,
        scale: 0.7 + Math.random(),
      });
    }
  }
  function add(effect) {
    while (effects.length >= 24) remove(effects.shift());
    scene.add(effect.root);
    effects.push(effect);
  }
  function remove(e) {
    scene.remove(e.root);
    for (const m of e.owned) m.dispose();
    e.glyphGeometry?.dispose();
    for (const shell of e.shells || []) shell.geometry.dispose();
  }
  function event(e) {
    const spell = e.type === "reflect" ? "shield" : e.spell || "illusion",
      tint = SPELLS[spell]?.color || 0xcbb2ff;
    if (e.type === "death") {
      spawn(e.x, e.y + 1, e.z, 0xd5b5ff, low ? 20 : 80, 4);
      return;
    }
    if (!["cast", "impact", "reflect", "muzzle", "revive"].includes(e.type))
      return;
    const root = new T.Group();
    root.position.set(e.x, e.y, e.z);
    root.scale.setScalar(e.scale || 1);
    const owned = [],
      rings = [],
      shards = [];
    let life = 1.1;
    const shells = [];
    const shellMaterial = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: {
        tint: { value: new T.Color(tint) },
        fade: { value: 1 },
        time: timeUniform,
      },
      vertexShader:
        "varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "varying vec3 n,v;uniform vec3 tint;uniform float fade,time;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.5);float bands=.7+.3*sin(n.y*35.-time*10.);gl_FragColor=vec4(tint,rim*fade*bands*.8);}",
    });
    owned.push(shellMaterial);
    if (e.type === "impact" || spell === "dragon" || spell === "shield") {
      const shell = new T.Mesh(new T.SphereGeometry(1, 24, 16), shellMaterial);
      root.add(shell);
      shells.push(shell);
    }
    // Distinct angular sigils accompany each cast, without covering the target.
    const glyphGeometry = new T.BufferGeometry(),
      glyphPoints = [];
    const sides =
      spell === "freeze"
        ? 6
        : spell === "shield"
          ? 3
          : spell === "dragon"
            ? 9
            : spell === "illusion"
              ? 8
              : 5;
    for (let i = 0; i < sides; i++) {
      const a = (i * Math.PI * 2) / sides,
        b = ((i + 2) * Math.PI * 2) / sides;
      glyphPoints.push(
        Math.cos(a),
        Math.sin(a),
        0,
        Math.cos(b),
        Math.sin(b),
        0,
      );
    }
    glyphGeometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(glyphPoints, 3),
    );
    const glyphMaterial = material(tint).clone(),
      glyph = new T.LineSegments(glyphGeometry, glyphMaterial);
    glyph.scale.setScalar(spell === "dragon" ? 1.5 : 0.55);
    if (spell === "dragon" || spell === "illusion") {
      glyph.rotation.x = -Math.PI / 2;
      glyph.position.y = 0.04;
    }
    root.add(glyph);
    owned.push(glyphMaterial);

    const flare = sprite(tint, e.type === "impact" ? 4 : 2);
    root.add(flare);
    owned.push(flare.material);
    const addRing = (radius, rotX, y = 0) => {
      const m = new T.Mesh(ringGeo, material(tint).clone());
      owned.push(m.material);
      m.scale.setScalar(radius);
      m.rotation.x = rotX;
      m.position.y = y;
      root.add(m);
      rings.push(m);
    };
    if (spell === "fireball") {
      if (e.type === "impact") {
        spawn(e.x, e.y, e.z, 0xffb35a, low ? 24 : 70, 5);
        spawn(e.x, e.y, e.z, 0xffe3b1, low ? 8 : 24, 2);
        addRing(0.25, Math.PI / 2);
        addRing(0.15, 0);
        flare.scale.setScalar(7);
        life = 0.85;
      } else {
        spawn(e.x, e.y, e.z, tint, low ? 8 : 22, 1.3);
        addRing(0.4, 0);
      }
    }
    if (spell === "freeze") {
      spawn(e.x, e.y, e.z, 0xc2f2ff, low ? 15 : 44, 2.5);
      addRing(0.6, Math.PI / 2, -0.8);
      for (let i = 0; i < (low ? 5 : 12); i++) {
        const a = i * 2.39996,
          m = new T.Mesh(
            shardGeo,
            material(i % 2 ? 0x9beaff : 0xe0ffff).clone(),
          );
        owned.push(m.material);
        m.position.set(Math.cos(a) * 0.6, -0.7, Math.sin(a) * 0.6);
        m.scale.set(0.06, 0.3 + Math.random() * 0.35, 0.06);
        m.rotation.z = Math.sin(a) * 0.35;
        root.add(m);
        shards.push(m);
      }
      life = 1.35;
    }
    if (spell === "shield") {
      spawn(e.x, e.y, e.z, 0x91f5cb, low ? 12 : 30, 2);
      for (let i = 0; i < 3; i++) addRing(0.5 + i * 0.2, (i * Math.PI) / 3);
      life = e.type === "reflect" ? 0.6 : 1.2;
    }
    if (spell === "illusion") {
      spawn(e.x, e.y, e.z, 0xc3a0ff, low ? 20 : 60, 3.2);
      for (let i = 0; i < 3; i++)
        addRing(0.5 + i * 0.2, Math.PI / 2, -0.9 + i * 0.08);
      life = 1.3;
    }
    if (spell === "dragon") {
      root.position.y = 0.08;
      flare.scale.setScalar(8);
      for (let i = 0; i < 3; i++) addRing(1 + i * 0.35, Math.PI / 2, i * 0.06);
      for (let i = 0; i < (low ? 8 : 18); i++) {
        const a = i * 2.39996,
          m = new T.Mesh(shardGeo, material(0xffd878).clone());
        owned.push(m.material);
        m.position.set(Math.cos(a) * 1.5, 0.3, Math.sin(a) * 1.5);
        m.scale.set(0.07, 0.2, 0.07);
        root.add(m);
        shards.push(m);
      }
      spawn(e.x, 2, e.z, 0xffdf9c, low ? 20 : 65, 2.6);
      life = 2.2;
    }
    if (
      !["fireball", "freeze", "shield", "illusion", "dragon"].includes(spell)
    ) {
      const strength = SPELLS[spell]?.tier || 1;
      spawn(
        e.x,
        e.y,
        e.z,
        tint,
        low ? 10 : 20 + strength * 6,
        spell === "meteor" ? 7 : 2,
      );
      if (["icelance", "vines", "poison"].includes(spell))
        for (let i = 0; i < 8; i++) {
          const s = new T.Mesh(shardGeo, material(tint).clone());
          owned.push(s.material);
          s.position.set(
            Math.sin(i * 2.4) * 0.7,
            -0.6,
            Math.cos(i * 2.4) * 0.7,
          );
          s.scale.set(0.08, 0.5, 0.08);
          root.add(s);
          shards.push(s);
        }
      for (let i = 0; i < Math.min(4, strength); i++)
        addRing(
          0.3 + i * 0.2,
          spell === "lifesteal" ? 0 : Math.PI / 2,
          i * 0.15,
        );
      if (["meteor", "blackhole", "phoenix"].includes(spell)) {
        flare.scale.setScalar(9);
        life = 1.8;
      }
      if (e.type === "muzzle") {
        flare.scale.setScalar(2);
        life = 0.18;
      }
    }
    add({
      root,
      owned,
      rings,
      shards,
      flare,
      spell,
      shells,
      shellMaterial,
      glyph,
      glyphGeometry,
      age: 0,
      life,
    });
  }
  return {
    setLow(v) {
      low = v;
      if (low && particles.length > 150)
        particles.splice(0, particles.length - 150);
    },
    spawn,
    event,
    trail(b, dt) {
      if (Math.random() < (low ? 0.2 : 0.65)) {
        const tint = ["freeze", "icelance"].includes(b.spell)
          ? 0x9beaff
          : SPELLS[b.spell]?.color || 0xff864b;
        spawn(b.x, b.y, b.z, tint, 1, 0.55);
      }
    },
    update(dt, time = 0) {
      timeUniform.value = time;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 3 * dt;
      }
      particles.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.life * 2, p.life * 3, 0);
        dummy.scale.setScalar(Math.min(1, p.life * 2) * p.scale);
        dummy.updateMatrix();
        cloud.setMatrixAt(i, dummy.matrix);
        cloud.setColorAt(i, color.setHex(p.color));
      });
      cloud.count = particles.length;
      cloud.instanceMatrix.needsUpdate = true;
      cloud.instanceColor.needsUpdate = true;
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i];
        e.age += dt;
        const u = e.age / e.life;
        if (u >= 1) {
          remove(e);
          effects.splice(i, 1);
          continue;
        }
        e.shellMaterial.uniforms.fade.value = (1 - u) * (1 - u);
        e.shells.forEach((m) =>
          m.scale.setScalar(0.2 + u * (e.spell === "fireball" ? 4.5 : 2.6)),
        );
        e.glyph.material.opacity = (1 - u) * 0.9;
        e.glyph.rotation.z += dt * 0.35;
        e.glyph.scale.multiplyScalar(1 + dt * 0.2);
        e.flare.material.opacity = (1 - u) * 0.75;
        e.rings.forEach((m, j) => {
          m.material.opacity = (1 - u) * 0.85;
          m.scale.setScalar(
            e.spell === "dragon"
              ? 1 + j * 0.35 + Math.sin(u * Math.PI) * 0.1
              : 0.4 + j * 0.25 + u * (e.spell === "fireball" ? 3 : 1),
          );
          m.rotation.z += dt * (j % 2 ? -0.8 : 0.8);
        });
        e.shards.forEach((m, j) => {
          m.material.opacity = 1 - u;
          if (e.spell === "dragon") {
            m.position.y = 0.3 + u * 3.5;
            m.rotation.y += dt * 2;
          } else m.scale.y = Math.max(0.01, Math.sin(u * Math.PI) * 0.7);
        });
      }
    },
    get particleCount() {
      return particles.length;
    },
    get emitterCount() {
      return effects.length;
    },
  };
}
