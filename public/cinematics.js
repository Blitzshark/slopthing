import * as T from "three";
export const CINEMATIC_DURATION = Object.freeze({
  meteor: 5.7,
  blackhole: 6.9,
  phoenix: 4.3,
  dragon: 4.6,
  golem: 4.1,
  storm: 4.8,
  rocket: 3.4,
});
export function cinematicPose(spell, age, side, z) {
  const sign = side ? -1 : 1;
  if (["dragon", "golem", "storm", "rocket"].includes(spell)) {
    if (age < 0.8)
      return {
        position: [3.1, 2.4, z - sign * 3],
        target: [0, 1.6, z],
        fov: 46,
      };
    if (spell === "dragon")
      return {
        position: [8 + Math.sin(age) * 2, 6, z - sign * 8],
        target: [0, 4.5, z - sign * 4],
        fov: 65,
      };
    if (spell === "golem")
      return {
        position: [-7, 2.8 + age * 0.35, z - sign * 5],
        target: [-2.3, 2.5, z],
        fov: 59,
      };
    if (spell === "storm")
      return {
        position: [9, 6 + age * 0.7, -z + sign * 10],
        target: [0, 6, -z],
        fov: 70,
      };
    return {
      position: [5, 3.6, z - sign * (3 + age * 2.5)],
      target: [0, 1.4, z - sign * (4 + age * 3)],
      fov: 62,
    };
  }
  if (spell === "meteor") {
    if (age < 1)
      return {
        position: [3.4, 2.7, z - sign * 3],
        target: [0, 1.7, z],
        fov: 47,
      };
    if (age < 3.6)
      return {
        position: [14 - Math.sin(age) * 2, 12, sign * 5],
        target: [5, 16 - age * 2, -z * 0.8],
        fov: 68,
      };
    return {
      position: [7, 4.4, -z + sign * 8],
      target: [0, 1.8, -z],
      fov: 58,
      shake: age > 4.5 ? Math.max(0, 1 - (age - 4.5) / 0.55) * 0.045 : 0,
    };
  }
  if (spell === "blackhole") {
    if (age < 1)
      return {
        position: [-3.5, 2.5, z - sign * 3],
        target: [0, 1.6, z],
        fov: 48,
      };
    if (age < 4.5)
      return {
        position: [
          Math.sin(age * 0.4) * 14,
          7 + age * 0.4,
          Math.cos(age * 0.4) * sign * 13,
        ],
        target: [0, 8, 0],
        fov: 69,
        roll: Math.sin(age) * 0.025,
      };
    if (age < 5.5)
      return {
        position: [5, 5, sign * 8],
        target: [0, 8, 0],
        fov: 76,
        roll: (age - 4.5) * 0.08,
      };
    return {
      position: [13, 9, sign * 23],
      target: [0, 5, 0],
      fov: 64,
      shake: Math.max(0, 1 - (age - 5.5) / 0.65) * 0.035,
    };
  }
  if (age < 1)
    return { position: [3.5, 2.6, z - sign * 3], target: [0, 1.8, z], fov: 48 };
  if (age < 2.7)
    return { position: [6, 5, z + sign * 7], target: [0, 5, z], fov: 62 };
  return { position: [8, 7, z + sign * 10], target: [0, 3.5, z], fov: 65 };
}
export function createSpectacle(scene) {
  const active = new Map(),
    seen = new Set(),
    dummy = new T.Object3D();
  let low = false;
  function remove(key) {
    const e = active.get(key);
    if (!e) return;
    scene.remove(e.root);
    const geos = new Set(),
      mats = new Set();
    e.root.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.material) mats.add(o.material);
      if (o.isInstancedMesh) o.dispose();
    });
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    active.delete(key);
  }
  function create(key, spell, owner, x, z, born, triggerAt, revive = false) {
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 150) seen.delete(seen.values().next().value);
    while (active.size >= 3) remove(active.keys().next().value);
    const root = new T.Group(),
      parts = {},
      tint =
        spell === "blackhole"
          ? 0xb785ff
          : spell === "phoenix"
            ? 0xffd77f
            : 0xff9564;
    function basic(color, opacity = 1) {
      return new T.MeshBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      });
    }
    function mesh(g, m, pos = [0, 0, 0]) {
      const o = new T.Mesh(g, m);
      o.position.set(...pos);
      root.add(o);
      return o;
    }
    function ring(radius, pos, tilt = 0) {
      const o = mesh(
        new T.TorusGeometry(radius, 0.012, 6, 80),
        basic(tint, 0.7),
        pos,
      );
      o.rotation.x = tilt;
      return o;
    }
    const atmosphere = new T.ShaderMaterial({
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        strength: { value: 0 },
        tint: { value: new T.Color(tint) },
        mode: { value: spell === "blackhole" ? 1 : 0 },
      },
      vertexShader:
        "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 p;uniform float time,strength,mode;uniform vec3 tint;void main(){vec3 d=normalize(p);float a=atan(d.z,d.x);float veins=pow(max(0.,sin(a*19.+sin(d.y*29.+time*.8)*1.5)),28.);float rift=pow(max(0.,1.-abs(d.y-.38-sin(a*3.+time*.15)*.09)*14.),3.);float stars=pow(max(0.,sin(a*137.+d.y*92.)*sin(d.y*173.-a*51.)),32.);float alpha=(rift*.55+veins*.11+stars*.4)*strength;vec3 c=mix(tint,vec3(.2,.05,.4),mode*.3);gl_FragColor=vec4(c,alpha);}`,
    });
    parts.sky = mesh(new T.SphereGeometry(165, 40, 20), atmosphere);
    parts.sky.renderOrder = -1;
    const shardMaterial = new T.MeshStandardMaterial({
      color:
        spell === "blackhole"
          ? 0x40345a
          : spell === "phoenix"
            ? 0xffce6e
            : 0x5b3d36,
      roughness: 0.85,
      emissive: tint,
      emissiveIntensity: 0.25,
    });
    const chunks = new T.InstancedMesh(
      new T.IcosahedronGeometry(0.35, 0),
      shardMaterial,
      240,
    );
    chunks.frustumCulled = false;
    root.add(chunks);
    parts.chunks = chunks;
    if (spell === "meteor") {
      parts.planet = mesh(
        new T.IcosahedronGeometry(2.5, 3),
        new T.ShaderMaterial({
          uniforms: { time: { value: 0 } },
          vertexShader:
            "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:
            "varying vec3 p;uniform float time;void main(){float n=sin(p.x*9.+sin(p.z*8.+time))*sin(p.y*11.-time*.5);float cracks=pow(1.-abs(n),12.);gl_FragColor=vec4(mix(vec3(.07,.025,.02),vec3(1.,.46,.08),cracks),1.);}",
        }),
      );
      parts.halo = mesh(
        new T.SphereGeometry(2.7, 24, 16),
        basic(0xffa26b, 0.13),
      );
      parts.tail = mesh(
        new T.ConeGeometry(2.3, 16, 24, 1, true),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          uniforms: { time: { value: 0 }, fade: { value: 1 } },
          vertexShader:
            "varying vec2 v;uniform float time;void main(){v=uv;vec3 p=position;p.x+=sin(p.y*1.7-time*5.)*.12;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
          fragmentShader:
            "varying vec2 v;uniform float time,fade;void main(){float flame=.55+.45*sin(v.x*45.+sin(v.y*12.-time*7.)*3.);float edge=pow(max(0.,sin(v.x*3.14159)),.7)*pow(1.-v.y,1.4);gl_FragColor=vec4(mix(vec3(1.,.15,.015),vec3(1.,.68,.16),flame),edge*flame*.65*fade);}",
        }),
      );
      parts.rings = [
        ring(1, [0, 0.15, z], Math.PI / 2),
        ring(1, [0, 0.4, z], Math.PI / 2),
      ];
    } else if (spell === "blackhole") {
      parts.void = mesh(
        new T.SphereGeometry(2.3, 48, 32),
        new T.MeshBasicMaterial({ color: 0x010008 }),
        [0, 9, 0],
      );
      parts.disk = mesh(
        new T.RingGeometry(2.4, 7, 96),
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
          uniforms: { time: { value: 0 }, fade: { value: 1 } },
          vertexShader:
            "varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:
            "varying vec2 p;uniform float time,fade;void main(){float r=length(p),a=atan(p.y,p.x);float streak=pow(.5+.5*sin(r*24.-a*5.+time*4.),3.);float edge=smoothstep(2.4,3.,r)*(1.-smoothstep(5.,7.,r));vec3 c=mix(vec3(.45,.08,.9),vec3(1.,.46,.08),.5+.5*sin(a+r*.6));gl_FragColor=vec4(c,(.18+streak*.55)*edge*fade);}",
        }),
        [0, 9, 0],
      );
      parts.disk.rotation.x = 1.05;
      parts.rings = Array.from({ length: 5 }, (_, i) =>
        ring(2.7 + i * 0.42, [0, 9, 0], 0.45 + i * 0.12),
      );
      const planet = mesh(
        new T.IcosahedronGeometry(3.2, 2),
        new T.MeshStandardMaterial({ color: 0x6b70aa, roughness: 0.9 }),
        [16, 15, -15],
      );
      parts.planet = planet;
      parts.shock = ring(1, [0, 3, 0], Math.PI / 2);
    } else {
      const bird = new T.Group();
      bird.position.set(x, 5, z);
      root.add(bird);
      parts.bird = bird;
      const core = new T.Mesh(
        new T.SphereGeometry(0.6, 20, 12),
        new T.MeshBasicMaterial({
          color: 0xffdc87,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      );
      core.scale.set(0.5, 1.2, 0.5);
      bird.add(core);
      parts.wings = [];
      for (const side of [-1, 1]) {
        const wing = new T.Group();
        bird.add(wing);
        parts.wings.push(wing);
        for (let i = 0; i < 14; i++) {
          const feather = new T.Mesh(
            new T.ConeGeometry(0.15, 2.3 - i * 0.08, 6),
            new T.MeshBasicMaterial({
              color: i % 2 ? 0xff8a2f : 0xffd274,
              transparent: true,
              opacity: 0.88,
              depthWrite: false,
              side: T.DoubleSide,
            }),
          );
          feather.position.set(side * (0.4 + i * 0.24), -0.1 - i * 0.045, 0);
          feather.rotation.z = side * (0.7 + i * 0.045);
          wing.add(feather);
        }
      }
      parts.beam = mesh(
        new T.CylinderGeometry(0.15, 1.7, 14, 24, 1, true),
        basic(0xffd47b, 0.18),
        [x, 7, z],
      );
      parts.rings = [
        ring(1, [x, 0.15, z], Math.PI / 2),
        ring(1, [x, 3, z], Math.PI / 2),
      ];
    }
    scene.add(root);
    active.set(key, {
      root,
      spell,
      owner,
      x,
      z,
      born,
      triggerAt,
      parts,
      revive,
      duration: revive ? 3.2 : CINEMATIC_DURATION[spell],
    });
  }
  return {
    setLow(v) {
      low = v;
    },
    sync(fields, time) {
      for (const f of fields)
        if (["meteor", "blackhole", "phoenix"].includes(f.spell))
          create(f.id, f.spell, f.owner, f.x, f.z, f.born, f.triggerAt);
    },
    revive(e, time) {
      create(
        "revive-" + e.owner + "-" + time,
        "phoenix",
        e.owner,
        e.x,
        e.z,
        time,
        time,
        true,
      );
    },
    clear() {
      for (const key of [...active.keys()]) remove(key);
      seen.clear();
    },
    update(time) {
      for (const [key, e] of active) {
        const age = time - e.born;
        if (age < 0) continue;
        if (age > e.duration) {
          remove(key);
          continue;
        }
        const p = e.parts,
          fade = Math.min(1, age * 1.8, Math.max(0, e.duration - age) * 1.6);
        p.sky.material.uniforms.time.value = time;
        p.sky.material.uniforms.strength.value = fade * (low ? 0.45 : 0.85);
        const impact = e.triggerAt - e.born;
        let center = new T.Vector3(e.x, 3, e.z);
        if (e.spell === "meteor") {
          const u = Math.min(1, age / Math.max(1, impact)),
            pos = new T.Vector3(
              14 * (1 - u),
              2 + 34 * (1 - u),
              e.z + (e.z > 0 ? 1 : -1) * 28 * (1 - u),
            );
          p.planet.position.copy(pos);
          p.planet.rotation.set(age * 0.4, age * 0.7, 0);
          p.planet.material.uniforms.time.value = time;
          p.planet.visible = age < impact + 0.15;
          p.halo.position.copy(pos);
          p.halo.visible = p.planet.visible;
          p.halo.material.opacity = 0.12 * fade;
          const direction = new T.Vector3(
            14,
            34,
            e.z > 0 ? 28 : -28,
          ).normalize();
          p.tail.position.copy(pos).addScaledVector(direction, 8);
          p.tail.quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            direction,
          );
          p.tail.material.uniforms.time.value = time;
          p.tail.material.uniforms.fade.value =
            fade * Math.max(0, 1 - (age - impact) * 4);
          center.set(e.x, 1.5, e.z);
          p.rings.forEach((r, i) => {
            const a = Math.max(0, age - impact);
            r.scale.setScalar(
              age < impact
                ? 0.9 + Math.sin(age * 4) * 0.1
                : 1 + a * (12 + i * 6),
            );
            r.material.opacity =
              age < impact ? 0.3 : Math.max(0, 0.8 - a * 0.6);
          });
        } else if (e.spell === "blackhole") {
          const grow = Math.min(1, age * 0.6),
            collapse =
              age < impact ? 1 : Math.max(0.01, 1 - (age - impact) * 5);
          p.void.scale.setScalar(grow * collapse);
          p.disk.scale.setScalar(grow * collapse);
          p.disk.rotation.z = age * 0.15;
          p.disk.material.uniforms.time.value = time;
          p.disk.material.uniforms.fade.value = fade;
          p.planet.position.set(
            16 * (1 - Math.min(1, age / impact)),
            15 - age,
            -15 * (1 - Math.min(1, age / impact)),
          );
          p.planet.scale.setScalar(Math.max(0.01, 1 - age / (impact + 0.1)));
          p.planet.rotation.y = age;
          p.rings.forEach((r, i) => {
            r.scale.setScalar(grow * collapse);
            r.rotation.z = time * (i % 2 ? -0.4 : 0.4);
            r.rotation.y = Math.sin(age * 0.4 + i) * 0.2;
            r.material.opacity = fade * 0.65;
          });
          p.shock.scale.setScalar(1 + Math.max(0, age - impact) * 28);
          p.shock.material.opacity =
            age >= impact ? Math.max(0, 1 - (age - impact)) : 0;
          center.set(0, 9, 0);
        } else {
          const size = Math.sin(Math.min(1, age / e.duration) * Math.PI) * 1.5;
          p.bird.scale.setScalar(Math.max(0.01, size));
          p.bird.position.y = 3 + age * 1.2;
          p.bird.rotation.y = Math.sin(age * 0.5) * 0.2;
          p.wings.forEach(
            (w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(age * 3) * 0.18),
          );
          p.beam.material.opacity = fade * 0.16;
          p.beam.scale.x = p.beam.scale.z =
            0.4 + Math.sin((age * Math.PI) / e.duration) * 1.1;
          p.rings.forEach((r, i) => {
            r.scale.setScalar(1 + age * (i ? 2.4 : 4));
            r.material.opacity = fade * 0.6;
          });
          center.set(e.x, 2 + age, e.z);
        }
        const count = low ? 64 : 240;
        p.chunks.count = count;
        for (let i = 0; i < count; i++) {
          const a = i * 2.39996,
            v = (i % 19) / 19,
            theta = i * 0.41;
          if (e.spell === "meteor") {
            const t = Math.max(0, age - impact),
              r = age < impact ? 2 + (i % 4) * 0.25 : 2 + t * (3 + v * 11);
            dummy.position.set(
              center.x + Math.cos(a) * r,
              center.y +
                (age < impact
                  ? 12 + v * 10
                  : Math.sin(theta) * r * 0.6 - t * t * 3),
              center.z + Math.sin(a) * r,
            );
            dummy.scale.setScalar((0.2 + v * 0.8) * fade);
          } else if (e.spell === "blackhole") {
            const t =
                age < impact
                  ? 1 - Math.min(0.92, age / impact)
                  : Math.min(1, (age - impact) * 2),
              r = age < impact ? 4 + v * 25 * t : 2 + t * (5 + v * 25);
            dummy.position.set(
              Math.cos(a + age * 1.1) * r,
              9 + Math.sin(theta) * r * 0.4,
              Math.sin(a + age * 1.1) * r,
            );
            dummy.scale.setScalar((0.15 + v * 0.6) * fade);
          } else {
            const r = 0.7 + v * age * 4;
            dummy.position.set(
              center.x + Math.cos(a) * r,
              center.y + Math.sin(theta) * r,
              center.z + Math.sin(a) * r,
            );
            dummy.scale.setScalar((0.1 + v * 0.35) * fade);
          }
          dummy.rotation.set(age + i, age * 0.7, i);
          dummy.updateMatrix();
          p.chunks.setMatrixAt(i, dummy.matrix);
        }
        p.chunks.instanceMatrix.needsUpdate = true;
      }
    },
    get shardCount() {
      return [...active.values()].reduce((n, e) => n + e.parts.chunks.count, 0);
    },
    get count() {
      return active.size;
    },
  };
}
