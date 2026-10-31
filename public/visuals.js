import * as T from "three";
import { PLATFORMS, MAPS } from "./world.js";
import { clone as cloneSkeleton } from "/vendor/skeleton.js";
import { RUNES, resample } from "./gestures.js";
import { createWandMount } from "./wands.js";
import { DEFAULT_WAND, WIZARD_MODEL_YAW, WANDS } from "./cosmetics.js";
import { addLandmarks } from "./landscapes.js";
import { SPELLS } from "./spells.js";
const sphere = new T.SphereGeometry(1, 12, 8),
  cone = new T.ConeGeometry(1, 1, 10),
  cylinder = new T.CylinderGeometry(1, 1, 1, 12),
  box = new T.BoxGeometry(1, 1, 1),
  octa = new T.OctahedronGeometry(1),
  ring = new T.TorusGeometry(1, 0.014, 5, 48);
const materials = new Map();
const mat = (color, basic = false) => {
  const key = color + ":" + basic;
  if (!materials.has(key))
    materials.set(
      key,
      basic
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({
            color,
            roughness: 0.78,
            metalness: 0.07,
          }),
    );
  return materials.get(key);
};
function mesh(parent, geometry, color, size, pos = [0, 0, 0], basic = false) {
  const o = new T.Mesh(geometry, mat(color, basic));
  o.scale.set(...size);
  o.position.set(...pos);
  o.castShadow = o.receiveShadow = !basic;
  parent.add(o);
  return o;
}
function softTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d"),
    g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#ffffffff");
  g.addColorStop(0.12, "#ffffffbb");
  g.addColorStop(0.4, "#ffffff30");
  g.addColorStop(1, "#ffffff00");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
const glow = softTexture(),
  spriteMaterials = new Map();
function glowSprite(parent, color, size) {
  if (!spriteMaterials.has(color))
    spriteMaterials.set(
      color,
      new T.SpriteMaterial({
        map: glow,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.75,
      }),
    );
  const s = new T.Sprite(spriteMaterials.get(color));
  s.scale.setScalar(size);
  parent.add(s);
  return s;
}
function floorTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d");
  x.fillStyle = "#89939a";
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = "#565e7344";
  x.lineWidth = 2;
  for (let y = 0; y <= 512; y += 64) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(512, y);
    x.stroke();
    for (let a = 0; a < 512; a += 96) {
      x.beginPath();
      x.moveTo(a + (y % 128 ? 48 : 0), y);
      x.lineTo(a + (y % 128 ? 48 : 0), y + 64);
      x.stroke();
    }
  }
  for (let i = 0; i < 2500; i++) {
    x.fillStyle = i % 2 ? "#ffffff08" : "#00000008";
    x.fillRect((i * 191) % 512, (i * 277) % 512, 1, 1);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(4, 4);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function buildArena(scene) {
  const cache = new Map();
  let current = "sky",
    active;
  function build(id) {
    const info = MAPS[id],
      group = new T.Group();
    scene.add(group);
    for (const p of PLATFORMS) {
      const stone = new T.MeshStandardMaterial({
        color: info.stone,
        map: floorTexture(),
        roughness: 0.86,
      });
      const top = new T.Mesh(
        new T.CylinderGeometry(p.r, p.r * 0.94, 1, 64),
        stone,
      );
      top.position.set(p.x, -0.5, p.z);
      top.receiveShadow = true;
      group.add(top);
      const rock = mesh(
        group,
        cone,
        id === "volcano" ? 0x332c3c : 0x485871,
        [p.r * 0.96, 7, p.r * 0.96],
        [p.x, -4.3, p.z],
      );
      rock.rotation.z = Math.PI;
      for (const r of [p.r - 0.18, p.r - 0.4, 2.1]) {
        const line = mesh(
          group,
          ring,
          info.accent,
          [r, r, r],
          [p.x, 0.025, p.z],
          true,
        );
        line.rotation.x = Math.PI / 2;
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const mark = mesh(
          group,
          box,
          info.accent,
          [0.04, 0.018, 0.35],
          [p.x + Math.sin(a) * 3.3, 0.03, p.z + Math.cos(a) * 3.3],
          true,
        );
        mark.rotation.y = a;
      }
    }
    if (id === "sky") {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
          r = 40 + (i % 3) * 3;
        const rock = mesh(
          group,
          octa,
          0x4b5b79,
          [3 + (i % 2), 5 + (i % 3) * 2, 3],
          [Math.sin(a) * r, -7, Math.cos(a) * r],
        );
        rock.rotation.set(i, 0.4 * i, 0);
        if (i % 2 === 0) {
          for (const dx of [-1, 1])
            mesh(
              group,
              cylinder,
              0x6c7d99,
              [0.55, 8, 0.55],
              [Math.sin(a) * r + dx * 1.5, 0.5, Math.cos(a) * r],
            );
          mesh(
            group,
            box,
            0x7f8e9e,
            [4.4, 0.6, 1.8],
            [Math.sin(a) * r, 4.7, Math.cos(a) * r],
          );
        }
      }
      const moon = mesh(
        group,
        sphere,
        0xd8dded,
        [4.3, 4.3, 4.3],
        [-16, 22, -65],
        true,
      );
      moon.material.fog = false;
    } else if (id === "volcano") {
      const lava = new T.Mesh(
        new T.CircleGeometry(100, 64),
        new T.ShaderMaterial({
          uniforms: { time: { value: 0 } },
          vertexShader:
            "varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader:
            "uniform float time;varying vec2 uv0;void main(){vec2 p=uv0*28.;float v=sin(p.x+sin(p.y*1.7+time*.25))*sin(p.y+cos(p.x*1.3-time*.2));float cracks=pow(1.-abs(v),12.);gl_FragColor=vec4(mix(vec3(.17,.035,.045),vec3(1.,.34,.035),cracks),1.);}",
        }),
      );
      lava.rotation.x = -Math.PI / 2;
      lava.position.y = -10;
      group.add(lava);
      group.userData.lava = lava;
      for (let i = 0; i < 14; i++) {
        const a = i * 2.39996,
          r = 40 + (i % 4) * 4;
        const peak = mesh(
          group,
          cone,
          0x423443,
          [5 + (i % 3), 14 + (i % 5), 5 + (i % 3)],
          [Math.sin(a) * r, -4, Math.cos(a) * r],
        );
        for (let j = 0; j < 2; j++)
          mesh(
            group,
            octa,
            0xffaa65,
            [0.1, 1.5, 0.1],
            [Math.sin(a) * r + Math.cos(j + i) * 2, 2 + j, Math.cos(a) * r],
            true,
          );
      }
    } else if (id === "forest") {
      const water = mesh(group, cylinder, 0x244e58, [90, 0.2, 90], [0, -8, 0]);
      for (let i = 0; i < 28; i++) {
        const a = i * 2.39996,
          r = 32 + (i % 5) * 3,
          x = Math.sin(a) * r,
          z = Math.cos(a) * r;
        mesh(group, cylinder, 0x39474a, [0.5, 9, 0.5], [x, -3, z]);
        const top = mesh(
          group,
          cone,
          i % 2 ? 0x315a55 : 0x385b69,
          [3.2, 8, 3.2],
          [x, 4, z],
        );
        if (i % 3 === 0) {
          const stem = mesh(
            group,
            cylinder,
            0x8ca8a1,
            [0.25, 3, 0.25],
            [x - 2, -4, z + 1],
          );
          const cap = mesh(
            group,
            sphere,
            i % 2 ? 0x91dfc9 : 0xa2afff,
            [1.5, 0.65, 1.5],
            [x - 2, -2.5, z + 1],
            true,
          );
        }
      }
      const moon = mesh(
        group,
        sphere,
        0xb4c6db,
        [4, 4, 4],
        [17, 24, -48],
        true,
      );
      moon.material.fog = false;
    }
    decorateEnvironment(group, id, info);
    addLandmarks(group, id, info);
    const points = [],
      colors = [];
    for (let i = 0; i < 150; i++) {
      const a = i * 2.39996,
        r = 12 + (i % 13) * 2;
      points.push(Math.sin(a) * r, 2 + (i % 17), Math.cos(a) * r);
      const c = new T.Color(info.accent);
      colors.push(c.r, c.g, c.b);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const motes = new T.Points(
      geometry,
      new T.PointsMaterial({
        size: id === "volcano" ? 0.085 : 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        fog: false,
      }),
    );
    group.add(motes);
    group.userData.motes = motes;
    cache.set(id, group);
    return group;
  }
  return {
    setMap(id) {
      if (!MAPS[id] || (id === current && active)) return;
      current = id;
      for (const group of cache.values()) group.visible = false;
      active = cache.get(id) || build(id);
      active.visible = true;
      scene.fog.color.setHex(MAPS[id].fog);
      scene.userData.theme = id;
    },
    update(time) {
      if (!active) this.setMap(current);
      active.userData.motes.rotation.y = time * 0.015;
      for (const o of active.userData.animated || [])
        o.material.uniforms.time.value = time;
      if (active.userData.lava)
        active.userData.lava.material.uniforms.time.value = time;
    },
  };
}
let wizardTemplate;
export async function loadWizard() {
  const response = await fetch("/models/wizard.json");
  if (!response.ok) throw Error("Wizard model unavailable");
  wizardTemplate = await new T.ObjectLoader().parseAsync(await response.json());
  wizardTemplate.updateMatrixWorld(true);
  wizardTemplate.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return wizardTemplate;
}
export function createWizard(color, ghost = false) {
  if (!wizardTemplate) throw Error("Wizard model has not loaded.");
  const root = new T.Group(),
    body = cloneSkeleton(wizardTemplate),
    owned = new Set(),
    baseY = body.position.y;
  body.rotation.y = WIZARD_MODEL_YAW;
  root.add(body);
  const heldWand = createWandMount(root, { ghost });
  const rest = new Map();
  body.traverse((o) => {
    if (o.isBone) rest.set(o, o.quaternion.clone());
    if (o.isMesh && ghost) {
      o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(
        (m) => {
          const copy = m.clone();
          copy.transparent = true;
          copy.opacity = 0.38;
          copy.depthWrite = false;
          copy.color.lerp(new T.Color(0xbb99ff), 0.25);
          owned.add(copy);
          return copy;
        },
      );
    }
  });
  const joints = ["L", "R"].map((side) => ({
    upper: body.getObjectByName("DEF-ARM" + side),
    lower: body.getObjectByName("DEF-FOREARM" + side),
    hand: body.getObjectByName("DEF-HAND" + side),
  }));
  function aimArm(joint, amount) {
    if (!joint.upper || !joint.lower) return;
    const a = joint.upper.getWorldPosition(new T.Vector3()),
      b = joint.lower.getWorldPosition(new T.Vector3()),
      sign = Math.sign(root.worldToLocal(a.clone()).x) || 1,
      current = b.sub(a).normalize(),
      desired = new T.Vector3(
        sign * 0.13,
        -0.5 + amount * 0.25,
        -0.18 - amount * 0.4,
      )
        .normalize()
        .applyQuaternion(root.getWorldQuaternion(new T.Quaternion())),
      q = joint.upper
        .getWorldQuaternion(new T.Quaternion())
        .premultiply(new T.Quaternion().setFromUnitVectors(current, desired));
    joint.upper.quaternion.copy(
      joint.upper.parent
        .getWorldQuaternion(new T.Quaternion())
        .invert()
        .multiply(q),
    );
    joint.upper.updateMatrixWorld(true);
  }
  const ward = new T.Mesh(
    sphere,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time: { value: 0 }, pulse: { value: 0 } },
      vertexShader:
        "varying vec3 n;varying vec3 v;varying vec2 uv0;void main(){uv0=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "uniform float time,pulse;varying vec3 n;varying vec3 v;varying vec2 uv0;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),2.5);vec2 p=uv0*vec2(34.,19.);p.x+=mod(floor(p.y),2.)*.5;vec2 f=abs(fract(p)-.5);float grid=smoothstep(.44,.49,max(f.x,f.y))*.09;float sweep=pow(max(0.,sin(uv0.y*20.-time*3.)),18.)*.12;gl_FragColor=vec4(.43,.96,.76,clamp(rim*.65+grid+sweep+pulse,.0,.8));}",
    }),
  );
  ward.scale.set(1.5, 1.55, 1.5);
  ward.position.y = 1.25;
  ward.visible = false;
  root.add(ward);
  owned.add(ward.material);
  const ice = mesh(root, octa, 0x9eeaff, [0.8, 1.3, 0.75], [0, 1.25, 0]);
  ice.material = new T.MeshBasicMaterial({
    color: 0xa9ecff,
    transparent: true,
    opacity: 0.16,
    wireframe: false,
    depthWrite: false,
  });
  ice.visible = false;
  owned.add(ice.material);
  const drawCanvas = document.createElement("canvas");
  drawCanvas.width = drawCanvas.height = 128;
  const drawContext = drawCanvas.getContext("2d"),
    texture = new T.CanvasTexture(drawCanvas),
    runeMaterial = new T.SpriteMaterial({
      map: texture,
      color: 0xffad6e,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    rune = new T.Sprite(runeMaterial);
  rune.position.set(0.3, 1.5, -0.7);
  rune.scale.set(1.2, 1.2, 1.2);
  root.add(rune);
  let drawSignature = "";
  return {
    root,
    model: body,
    update(p, time) {
      root.visible = p.health > 0;
      body.position.y = baseY + Math.sin(time * 2.5) * 0.015;
      for (const [bone, q] of rest) bone.quaternion.copy(q);
      root.updateMatrixWorld(true);
      const drawing = !!p.drawing,
        amount = drawing ? 0.75 : Math.max(0, 1 - (time - p.castAt) / 0.45);
      for (const j of joints) aimArm(j, amount);
      heldWand.set(p.wand || DEFAULT_WAND);
      const hand = joints[1].hand;
      if (hand) {
        root.updateMatrixWorld(true);
        const position = hand.getWorldPosition(new T.Vector3());
        heldWand.root.position.copy(root.worldToLocal(position));
      } else heldWand.root.position.set(0.4, 1.1, -0.35);
      heldWand.root.rotation.set(
        -0.35 - amount * 0.25,
        0,
        0.06 * Math.sin(time * 2),
      );

      const hat = body.getObjectByName("DEF-HAT01");
      if (hat)
        hat.rotateZ(
          Math.sin(time * 2) * 0.04 +
            (p.wobble > 0 ? Math.sin(time * 30) * 0.15 : 0),
        );
      body.rotation.z = p.wobble > 0 ? Math.sin(time * 24) * 0.06 : 0;
      ward.visible = p.shield > 0;
      ward.material.uniforms.time.value = time;
      ice.visible = p.freeze > 0;
      body.visible = !(p.phased > 0 && Math.sin(time * 18) > 0);
      heldWand.root.visible = body.visible;
      ward.visible = p.shield > 0 || p.prism > 0;
      rune.visible = drawing;
      if (drawing) {
        const spell = p.drawing.spell || "fireball",
          progress = p.bot
            ? Math.min(1, (time - p.drawing.start) / p.drawing.duration)
            : 1,
          paths = p.drawing.strokes || [
            p.drawing.points ||
              resample(RUNES[spell].points, 40).map(([x, y]) => [
                x + 0.5,
                y + 0.5,
              ]),
          ],
          points = paths.flat(),
          signature =
            spell +
            ":" +
            Math.floor(progress * 40) +
            ":" +
            JSON.stringify(points);
        if (signature !== drawSignature) {
          drawSignature = signature;
          const count = Math.max(2, Math.floor(points.length * progress)),
            path = points.slice(0, count),
            xs = path.map((p) => p[0]),
            ys = path.map((p) => p[1]),
            cx = (Math.min(...xs) + Math.max(...xs)) / 2,
            cy = (Math.min(...ys) + Math.max(...ys)) / 2,
            size = Math.max(
              0.1,
              Math.max(...xs) - Math.min(...xs),
              Math.max(...ys) - Math.min(...ys),
            );
          drawContext.clearRect(0, 0, 128, 128);
          drawContext.strokeStyle = "#fff";
          drawContext.lineWidth = 3;
          drawContext.shadowColor = "#fff";
          drawContext.shadowBlur = 7;
          drawContext.beginPath();
          for (const line of p.bot ? [path] : paths)
            line.forEach(([x, y], i) =>
              drawContext[i ? "lineTo" : "moveTo"](
                64 + ((x - cx) / size) * 95,
                64 + ((y - cy) / size) * 95,
              ),
            );
          drawContext.stroke();
          texture.needsUpdate = true;
          runeMaterial.color.set(p.runeColor || "#ffd98c");
        }
      }
    },
    dispose() {
      heldWand.dispose();
      owned.forEach((m) => m.dispose());
      texture.dispose();
      runeMaterial.dispose();
      body.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
    },
  };
}
let dragonTemplate;
export async function loadDragon() {
  const response = await fetch("/models/dragon.json");
  if (!response.ok) throw Error("Dragon model unavailable");
  dragonTemplate = await new T.ObjectLoader().parseAsync(await response.json());
  dragonTemplate.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}
export function createDragon(color) {
  const root = new T.Group(),
    body = new T.Group(),
    model = cloneSkeleton(dragonTemplate);
  body.add(model);
  // Source is Z-up converted by the FBX loader; the wrapper retains that transform.
  body.scale.setScalar(0.48);
  body.rotation.y = Math.PI; // Align the supplied dragon mesh with gameplay forward (-Z).
  body.position.y = -1.1;
  root.add(body);
  const mixer = new T.AnimationMixer(body);
  const clip = dragonTemplate.animations[0];
  if (clip) mixer.clipAction(clip).play();
  let previous;
  return {
    root,
    update(time) {
      mixer.update(
        previous === undefined
          ? 0
          : Math.min(0.1, Math.max(0, time - previous)),
      );
      previous = time;
      body.position.y = -1.1 + Math.sin(time * 1.8) * 0.12;
      root.rotation.z = Math.sin(time * 1.3) * 0.035;
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(body);
      body.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose();
      });
    },
  };
}
export function createHands(camera) {
  const root = new T.Group();
  camera.add(root);
  const hands = [];
  for (const side of [-1, 1]) {
    const hand = new T.Group();
    hand.position.set(side * 0.29, -0.3, -0.49);
    root.add(hand);
    const sleeve = mesh(
      hand,
      cylinder,
      0x506883,
      [0.09, 0.45, 0.09],
      [0, -0.09, 0.27],
    );
    sleeve.rotation.x = Math.PI / 2 + 0.25;
    const cuff = mesh(
      hand,
      cylinder,
      0xc9b68c,
      [0.09, 0.08, 0.09],
      [0, -0.02, 0.065],
    );
    cuff.rotation.x = Math.PI / 2;
    mesh(hand, sphere, 0xd9bda1, [0.08, 0.095, 0.046]);
    for (let i = 0; i < 4; i++) {
      const f = mesh(
        hand,
        cylinder,
        0xd9bda1,
        [0.013, 0.075, 0.013],
        [-0.05 + i * 0.032, 0.08, -0.005],
      );
      f.rotation.x = -0.45;
      mesh(
        hand,
        sphere,
        0xd9bda1,
        [0.013, 0.022, 0.014],
        [-0.05 + i * 0.032, 0.115, -0.025],
      );
    }
    const thumb = mesh(
      hand,
      cylinder,
      0xd9bda1,
      [0.018, 0.075, 0.018],
      [side * 0.075, 0.015, -0.015],
    );
    thumb.rotation.z = -side * 0.7;
    hands.push(hand);
  }
  const orb = mesh(
    hands[1],
    octa,
    0xff985b,
    [0.035, 0.055, 0.035],
    [0, 0.23, -0.03],
    true,
  );
  orb.material = orb.material.clone();
  const aura = glowSprite(hands[1], 0xff985b, 0.65);
  aura.position.copy(orb.position);
  aura.material = aura.material.clone();
  const heldWand = createWandMount(hands[1]);
  heldWand.root.position.set(0, 0.015, -0.03);
  heldWand.root.rotation.x = -0.5;
  let wandId = DEFAULT_WAND;
  return {
    root,
    setWand(id) {
      wandId = id;
      heldWand.set(id);
      const kind = WANDS.find((w) => w.id === id)?.kind;
      heldWand.root.scale.setScalar(kind === "staff" ? 0.56 : 0.85);
      orb.visible = aura.visible = id === "none";
    },
    update(time, spell, castAge, speed) {
      const color = SPELLS[spell]?.color || 0xff985b;
      orb.material.color.setHex(color);
      aura.material.color.setHex(color);
      orb.rotation.y = time * 2;
      for (let i = 0; i < 2; i++) {
        const h = hands[i],
          pulse =
            castAge < 0.5
              ? Math.sin((Math.max(0, castAge) / 0.5) * Math.PI)
              : 0;
        h.position.y =
          -0.3 +
          Math.sin(time * speed * 1.5 + i) * Math.min(0.012, speed * 0.002) +
          pulse * 0.09;
        h.rotation.x = -pulse * 0.2;
        h.rotation.z = (i ? 1 : -1) * (0.06 + pulse * 0.12);
      }
    },
  };
}
export { createEffects, createShot } from "./vfx.js";
export function createSky(scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(190, 24, 12),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        zenith: { value: new T.Color(MAPS.sky.sky) },
        horizon: { value: new T.Color(MAPS.sky.horizon) },
      },
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "uniform vec3 zenith,horizon;varying vec3 dir;void main(){vec3 d=normalize(dir);float t=smoothstep(-.12,.75,d.y);vec3 c=mix(horizon,zenith,t);gl_FragColor=vec4(c,1.);}",
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);
  sky.userData.setMap = (id) => {
    sky.material.uniforms.zenith.value.setHex(MAPS[id].sky);
    sky.material.uniforms.horizon.value.setHex(MAPS[id].horizon);
  };
  return sky;
}

function decorateEnvironment(group, id, info) {
  group.userData.animated = [];
  // All scenery stays outside the two platforms and their casting corridor.
  const stone = new T.MeshStandardMaterial({
    color: info.stone,
    roughness: 0.92,
    map: floorTexture(),
  });
  const instances = [];
  function block(x, y, z, sx, sy, sz, ry = 0) {
    const m = new T.Object3D();
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.y = ry;
    m.updateMatrix();
    instances.push(m.matrix.clone());
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      r = 42 + (i % 3) * 5,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (id === "sky") {
      // Each arch is built from individual weathered voussoirs.
      for (let side of [-1, 1])
        for (let j = 0; j < 6; j++)
          block(x + side * 2.5, -4 + j * 1.1, z, 1.1, 1, 1.6, a * 0.3);
      for (let j = 0; j < 9; j++) {
        const t = (j * Math.PI) / 8;
        block(
          x + Math.cos(t) * 2.5,
          1.5 + Math.sin(t) * 2.5,
          z,
          0.95,
          1.1,
          1.7,
          -t,
        );
      }
      for (let j = 0; j < 5; j++)
        block(
          x + Math.sin(j * 9 + i) * 4,
          -5 + j * 0.3,
          z + Math.cos(j * 4) * 3,
          1.3,
          0.6,
          1.1,
          j,
        );
    } else if (id === "volcano") {
      for (let j = 0; j < 7; j++)
        block(
          x + Math.cos(j) * 2,
          -6 + j * 0.85,
          z + Math.sin(j) * 2,
          1.6,
          5 + (j % 3),
          1.4,
          j * 0.3,
        );
    } else if (id === "forest") {
      for (let j = 0; j < 4; j++)
        block(
          x + Math.sin(j) * 2,
          -5 + j * 0.35,
          z + Math.cos(j) * 2,
          2.2,
          0.6,
          1.8,
          j,
        );
      const trunk = mesh(
        group,
        cylinder,
        0x493e42,
        [0.65, 17, 0.65],
        [x, 2, z],
      );
      trunk.rotation.z = Math.sin(i) * 0.13;
      for (let j = 0; j < 3; j++)
        mesh(
          group,
          sphere,
          j % 2 ? 0x284e47 : 0x42695b,
          [5, 3, 4],
          [x + Math.sin(j * 3) * 3, 10 + j * 2, z + Math.cos(j * 3) * 2],
        );
      const root = mesh(group, cone, 0x454546, [2.3, 8, 1.2], [x, -3, z]);
      root.rotation.z = 0.5;
    }
  }
  const masonry = new T.InstancedMesh(box, stone, instances.length);
  instances.forEach((m, i) => masonry.setMatrixAt(i, m));
  masonry.receiveShadow = true;
  group.add(masonry);
  // Layered drifting cloud sheets, ash and lake mist use world-space noise.
  const atmosphere = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      tint: {
        value: new T.Color(
          id === "volcano" ? 0x775657 : id === "forest" ? 0x8cb7ab : 0xb9cbdf,
        ),
      },
      density: { value: id === "sky" ? 0.48 : 0.23 },
    },
    vertexShader:
      "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform float time,density;uniform vec3 tint;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 p=v*10.+vec2(time*.015,time*.008);float n=noise(p)*.6+noise(p*2.)*.3+noise(p*4.)*.1;float edge=smoothstep(.5,.25,length(v-.5));gl_FragColor=vec4(tint,smoothstep(.28,.8,n)*edge*density);}`,
  });
  for (let i = 0; i < 5; i++) {
    const cloud = new T.Mesh(new T.PlaneGeometry(130, 130), atmosphere);
    cloud.rotation.x = -Math.PI / 2;
    cloud.rotation.z = i * 1.1;
    cloud.position.set(0, -6 - i * 2, 0);
    group.add(cloud);
  }
  group.userData.animated.push({ material: atmosphere });
  if (id === "forest") {
    const water = new T.Mesh(
      new T.PlaneGeometry(180, 180),
      new T.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader:
          "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 v;uniform float time;void main(){float r=sin(v.x*290.+sin(v.y*110.+time)*2.+time)*sin(v.y*230.-time*.6);gl_FragColor=vec4(mix(vec3(.035,.13,.16),vec3(.25,.43,.44),pow(max(0.,r),12.)),1.);}",
      }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -7.7;
    group.add(water);
    group.userData.animated.push(water);
  }
  if (id === "volcano") {
    const crater = mesh(
      group,
      new T.TorusGeometry(20, 5, 8, 48),
      0x382d37,
      [1, 1, 0.65],
      [0, -9, -46],
    );
    crater.rotation.x = Math.PI / 2;
    const glow = mesh(
      group,
      cylinder,
      0xff7733,
      [16, 0.1, 13],
      [0, -7, -46],
      true,
    );
  }
}
