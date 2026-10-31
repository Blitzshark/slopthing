import * as T from "three";
import { SPELLS } from "./spells.js";
let templates = {};
export async function loadGuns() {
  await Promise.all(
    ["pistol", "shotgun", "rocket"].map(async (id) => {
      const r = await fetch("/models/guns/" + id + ".json");
      if (!r.ok) throw Error("Summon model unavailable");
      templates[id] = await new T.ObjectLoader().parseAsync(await r.json());
    }),
  );
}
export function createGun(id) {
  const root = new T.Group(),
    model = templates[id].clone(true);
  root.add(model);
  return {
    root,
    update(age) {
      model.rotation.x =
        -Math.max(0, Math.sin(age * 22)) * Math.exp(-age * 2) * 0.13;
      model.position.z = Math.sin(age * 22) * Math.exp(-age * 2) * 0.06;
    },
    dispose() {},
  };
}
export function createField(f) {
  const root = new T.Group(),
    tint = SPELLS[f.spell].color,
    parts = [],
    animated = [];
  const solid = new T.MeshStandardMaterial({
    color: tint,
    roughness: 0.55,
    metalness: 0.2,
  });
  const glow = new T.MeshBasicMaterial({
    color: tint,
    transparent: true,
    opacity: 0.75,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
  });
  function mesh(g, m = glow, x = 0, y = 0, z = 0, s = 1) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.scale.setScalar(s);
    root.add(o);
    parts.push(o);
    return o;
  }
  function ring(r, y = 0, tilt = Math.PI / 2) {
    const o = mesh(new T.TorusGeometry(r, 0.025, 6, 80), glow, 0, y);
    o.rotation.x = tilt;
    return o;
  }
  const floor = ring(f.spell === "blackhole" ? 2 : 2.8, 0.045);
  const glyph = new T.BufferGeometry(),
    points = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    points.push(
      Math.cos(a) * 2.65,
      0.06,
      Math.sin(a) * 2.65,
      Math.cos(a) * 2.35,
      0.06,
      Math.sin(a) * 2.35,
    );
  }
  glyph.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  const ticks = new T.LineSegments(
    glyph,
    new T.LineBasicMaterial({ color: tint, transparent: true, opacity: 0.8 }),
  );
  root.add(ticks);
  const spell = f.spell;
  if (["lightning", "storm"].includes(spell)) {
    for (let i = 0; i < 7; i++) {
      const cloud = mesh(
        new T.SphereGeometry(1, 12, 8),
        new T.MeshStandardMaterial({ color: 0x586781, roughness: 1 }),
        Math.sin(i * 2) * 1.5,
        8 + Math.cos(i) * 0.4,
        Math.cos(i * 2) * 0.7,
      );
      cloud.scale.set(1.5, 0.6, 1);
    }
    for (let i = 0; i < 3; i++) {
      const p = [];
      for (let j = 0; j < 12; j++)
        p.push(
          Math.sin(j * 6.7 + i) * 0.4,
          8 - j * 0.64,
          Math.cos(j * 5 + i) * 0.25,
        );
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      const bolt = new T.Line(
        g,
        new T.LineBasicMaterial({
          color: 0xe8efff,
          transparent: true,
          opacity: 1,
          blending: T.AdditiveBlending,
        }),
      );
      root.add(bolt);
      animated.push({ kind: "bolt", o: bolt });
    }
  }
  if (spell === "meteor") {
    const rock = mesh(
      new T.IcosahedronGeometry(1.4, 2),
      new T.MeshStandardMaterial({
        color: 0x3c201a,
        roughness: 0.9,
        emissive: 0xff5511,
        emissiveIntensity: 1,
      }),
      0,
      20,
    );
    animated.push({ kind: "meteor", o: rock });
    for (let i = 0; i < 5; i++) {
      const tail = mesh(new T.ConeGeometry(0.7, 4, 12), glow, 0, 20 + i * 0.7);
      animated.push({ kind: "tail", o: tail, i });
    }
  }
  if (spell === "tornado") {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { time: { value: 0 } },
      vertexShader:
        "varying vec2 v;uniform float time;void main(){v=uv;vec3 p=position;p.x+=sin(p.y*2.+time*3.)*.15;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
      fragmentShader:
        "varying vec2 v;uniform float time;void main(){float sw=pow(max(0.,sin(v.x*32.+v.y*22.-time*9.)),6.);gl_FragColor=vec4(.65,.9,.9,sw*(1.-v.y)*.5);}",
    });
    mesh(new T.CylinderGeometry(2.7, 0.2, 6, 48, 1, true), m, 0, 3);
    animated.push({ kind: "shader", o: { material: m } });
    for (let i = 0; i < 12; i++) {
      const o = mesh(new T.OctahedronGeometry(0.1), solid);
      animated.push({ kind: "debris", o, i });
    }
  }
  if (spell === "blackhole") {
    mesh(
      new T.SphereGeometry(1, 32, 24),
      new T.MeshBasicMaterial({ color: 0x020109 }),
    );
    for (let i = 0; i < 4; i++) {
      const o = ring(1.3 + i * 0.3, 0, 0.3 + i * 0.4);
      animated.push({ kind: "orbit", o, i });
    }
    const disk = mesh(
      new T.RingGeometry(1.05, 2.8, 80),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        uniforms: { time: { value: 0 } },
        vertexShader:
          "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 p;uniform float time;void main(){float r=length(p),a=atan(p.y,p.x);float f=pow(max(0.,sin(r*30.-a*3.+time*5.)),4.);gl_FragColor=vec4(.75,.38,1.,f*max(0.,1.-r/3.)*.8);}",
      }),
    );
    disk.rotation.x = 1.1;
    animated.push({ kind: "shader", o: disk });
  }
  if (spell === "golem") {
    const stone = new T.MeshStandardMaterial({ color: 0x726e67, roughness: 1 });
    for (const [x, y, z, s] of [
      [0, 1.2, 0, 0.7],
      [0, 2.2, 0, 0.45],
      [-0.9, 1.3, 0, 0.35],
      [0.9, 1.3, 0, 0.35],
      [-0.4, 0.3, 0, 0.35],
      [0.4, 0.3, 0, 0.35],
    ])
      mesh(new T.DodecahedronGeometry(s), stone, x, y, z);
    for (const x of [-0.17, 0.17])
      mesh(new T.SphereGeometry(0.06, 8, 6), glow, x, 2.3, -0.4);
  }
  if (spell === "phoenix") {
    const bird = new T.Group();
    bird.position.y = 3;
    root.add(bird);
    const body = mesh(new T.SphereGeometry(0.28, 12, 8), glow);
    root.remove(body);
    bird.add(body);
    for (const side of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const feather = new T.Mesh(
          new T.ConeGeometry(0.12, 1.4 - i * 0.09, 6),
          glow,
        );
        feather.position.set(side * (0.25 + i * 0.16), -0.05 - i * 0.04, 0);
        feather.rotation.z = side * (0.8 + i * 0.08);
        bird.add(feather);
      }
    animated.push({ kind: "bird", o: bird });
  }
  if (spell === "heal")
    for (let i = 0; i < 6; i++) {
      const cross = new T.Group();
      for (const s of [
        [0.3, 0.07, 0.07],
        [0.07, 0.3, 0.07],
      ]) {
        const m = new T.Mesh(new T.BoxGeometry(...s), glow);
        cross.add(m);
      }
      root.add(cross);
      animated.push({ kind: "heal", o: cross, i });
    }
  if (spell === "prism") {
    const crystal = mesh(
      new T.IcosahedronGeometry(1.55, 0),
      new T.MeshBasicMaterial({
        color: tint,
        wireframe: true,
        transparent: true,
        opacity: 0.65,
      }),
      0,
      1.3,
    );
    animated.push({ kind: "orbit", o: crystal, i: 0 });
  }
  if (spell === "blink")
    for (let i = 0; i < 2; i++) {
      const portal = ring(0.8, 1.4, 0);
      portal.position.x = i ? 1 : -1;
      portal.scale.y = 1.6;
      animated.push({ kind: "portal", o: portal, i });
    }
  return {
    root,
    update(state, time) {
      const age = time - state.born,
        remaining = state.until - time;
      glow.opacity = Math.min(0.75, Math.max(0, remaining) * 0.75);
      floor.rotation.z = age * 0.15;
      ticks.rotation.y = -age * 0.2;
      for (const { kind, o, i = 0 } of animated) {
        if (kind === "shader") o.material.uniforms.time.value = time;
        if (kind === "meteor" || kind === "tail") {
          o.position.y =
            1.5 +
            20 *
              (1 -
                Math.min(
                  1,
                  age / Math.max(0.1, state.triggerAt - state.born),
                )) +
            (kind === "tail" ? i * 0.7 : 0);
          o.rotation.y = age * 2;
        }
        if (kind === "bolt")
          o.visible =
            spell === "lightning"
              ? time > state.triggerAt - 0.2 && time < state.triggerAt + 0.35
              : time >= state.triggerAt &&
                (time - state.triggerAt) % state.interval < 0.3;
        if (kind === "debris") {
          const a = time * 3 + i * 0.7;
          o.position.set(
            Math.cos(a) * (1 + i * 0.1),
            0.5 + ((age * 0.7 + i * 0.4) % 5),
            Math.sin(a) * (1 + i * 0.1),
          );
        }
        if (kind === "orbit") {
          o.rotation.y = time * 0.5;
          o.rotation.z = time * (i % 2 ? -0.3 : 0.3);
        }
        if (kind === "bird") {
          o.position.y = 3 + Math.sin(time * 2) * 0.2;
          o.rotation.z = Math.sin(time * 6) * 0.08;
          o.rotation.y = age * 0.6;
        }
        if (kind === "heal") {
          const a = time + (i * Math.PI) / 3;
          o.position.set(
            Math.cos(a) * 1.3,
            0.4 + ((age * 0.5 + i * 0.4) % 2.5),
            Math.sin(a) * 1.3,
          );
          o.rotation.y = -a;
        }
        if (kind === "portal") o.rotation.z = time * (i ? 1 : -1);
      }
    },
    dispose() {
      const geos = new Set(),
        mats = new Set();
      root.traverse((o) => {
        if (o.geometry) geos.add(o.geometry);
        if (o.material) mats.add(o.material);
      });
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      solid.dispose();
      glow.dispose();
    },
  };
}
