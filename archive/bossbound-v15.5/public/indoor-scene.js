import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const u = 1 / 60,
  textures = {};
let loading;
export function loadIndoorMaterials(manager) {
  if (!loading)
    loading = Promise.all(
      [
        "hardwood2_diffuse",
        "hardwood2_bump",
        "hardwood2_roughness",
        "brick_diffuse",
        "brick_bump",
      ].map(async (name) => {
        const t = await new T.TextureLoader(manager).loadAsync(
          `/assets/materials/${name}.jpg`,
        );
        t.wrapS = t.wrapT = T.RepeatWrapping;
        if (name.endsWith("diffuse")) t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = 4;
        textures[name] = t;
      }),
    );
  return loading;
}
function material(color, kind = "plain") {
  const m = new T.MeshStandardMaterial({
    color,
    roughness: kind === "metal" ? 0.38 : 0.8,
    metalness: kind === "metal" ? 0.62 : 0,
    map:
      kind === "wood"
        ? textures.hardwood2_diffuse
        : kind === "brick"
          ? textures.brick_diffuse
          : null,
    bumpMap:
      kind === "wood"
        ? textures.hardwood2_bump
        : kind === "brick"
          ? textures.brick_bump
          : null,
    bumpScale: kind === "brick" ? 0.04 : 0.018,
    roughnessMap: kind === "wood" ? textures.hardwood2_roughness : null,
  });
  if (kind === "wood") {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299,0.587,0.114))), diffuseColor.rgb, 0.58);",
      );
    };
    m.customProgramCacheKey = () => "indoor-soft-wood";
  }
  return m;
}

function block(g, w, h, d, m, x = 0, y = 0, z = 0, rounded = 0) {
  const geometry = rounded
    ? new RoundedBoxGeometry(w, h, d, 2, Math.min(rounded, w / 4, h / 4, d / 4))
    : new T.BoxGeometry(w, h, d);
  const pos = geometry.attributes.position,
    n = geometry.attributes.normal,
    uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(n.getX(i)),
      ny = Math.abs(n.getY(i));
    uv.setXY(
      i,
      (nx > 0.7 ? pos.getZ(i) + z : pos.getX(i) + x) * 0.55,
      (ny > 0.7 ? pos.getZ(i) + z : pos.getY(i) + y) * 0.55,
    );
  }
  const o = new T.Mesh(geometry, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
}
function cylinder(g, r, h, m, x, y, z) {
  const o = new T.Mesh(new T.CylinderGeometry(r, r, h, 20), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
}
function fit(o, w, h, d) {
  const b = new T.Box3().setFromObject(o),
    s = b.getSize(new T.Vector3()),
    c = b.getCenter(new T.Vector3());
  const g = new T.Group();
  o.position.sub(new T.Vector3(c.x, b.min.y, c.z));
  g.add(o);
  g.scale.set(w / (s.x || 1), h / (s.y || 1), d / (s.z || 1));
  return g;
}
function patterned(color, accent) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d");
  x.fillStyle = color;
  x.fillRect(0, 0, 256, 256);
  x.strokeStyle = accent;
  for (let i = 12; i < 245; i += 8) {
    x.globalAlpha = 0.12;
    x.beginPath();
    x.moveTo(0, i);
    x.lineTo(256, i);
    x.stroke();
  }
  x.globalAlpha = 1;
  x.lineWidth = 7;
  x.strokeRect(13, 13, 230, 230);
  x.lineWidth = 2;
  x.strokeRect(23, 23, 210, 210);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
export function buildIndoor(view, map) {
  const root = new T.Group(),
    wood = material("#c2a783", "wood"),
    darkWood = material("#725c45", "wood"),
    oak = material("#a9906d", "wood"),
    white = material("#ebe5d6"),
    metal = material("#4c6268", "metal"),
    brass = material("#c3a873", "metal"),
    cloth = material("#73847d"),
    bookMats = ["#ba8170", "#718d9a", "#c3b67d", "#536d64", "#d0bea1"].map(
      (c) => material(c),
    );
  const palette = {
    sage: "#b7c4ae",
    cream: "#e3dbc4",
    blue: "#94aeb2",
    warm: "#d9c0a5",
    brick: "#d2c6b3",
    hall: "#ddd6c4",
  };
  block(
    root,
    map.width * u,
    0.2,
    map.height * u,
    material("#9b9f8f"),
    (map.width * u) / 2,
    -0.12,
    (map.height * u) / 2,
  );
  for (const zone of map.zones) {
    const cx = (zone.x + zone.w / 2) * u,
      cz = (zone.y + zone.h / 2) * u;
    block(
      root,
      zone.w * u,
      0.025,
      zone.h * u,
      zone.theme === "brick" ? material("#c6c0ad", "brick") : wood,
      cx,
      0.012,
      cz,
    );
  }
  const wallMat = material(
    map.environment === "workshop" ? "#d7cbbc" : "#e6ddcd",
    map.environment === "workshop" ? "brick" : "plain",
  );
  for (const wall of map.walls) {
    if (wall.kind !== "interiorWall") continue;
    const horizontal = wall.w > wall.h,
      len = (horizontal ? wall.w : wall.h) * u,
      depth = (horizontal ? wall.h : wall.w) * u,
      H = wall.height * u;
    const group = new T.Group();
    group.position.set(wall.x * u, 0, wall.y * u);
    root.add(group);
    const part = (start, length, bottom, tall) => {
      if (length <= 0 || tall <= 0) return;
      block(
        group,
        horizontal ? length : depth,
        tall,
        horizontal ? depth : length,
        wallMat,
        horizontal ? start + length / 2 : depth / 2,
        bottom + tall / 2,
        horizontal ? depth / 2 : start + length / 2,
      );
    };
    if (wall.windows?.length) {
      let cursor = 0;
      for (const win of wall.windows) {
        const a = win.from * u,
          b = win.to * u,
          low = win.bottom * u,
          top = win.top * u;
        part(cursor, a - cursor, 0, H);
        part(a, b - a, 0, low);
        part(a, b - a, top, H - top);
        const frame = new T.Group();
        frame.position.set(
          horizontal ? (a + b) / 2 : depth / 2,
          (low + top) / 2,
          horizontal ? depth / 2 : (a + b) / 2,
        );
        group.add(frame);
        if (!horizontal) frame.rotation.y = Math.PI / 2;
        const W = b - a,
          V = top - low;
        const glass = new T.Mesh(
          new T.BoxGeometry(W - 0.1, V - 0.1, 0.018),
          new T.MeshStandardMaterial({
            color: "#c7dce1",
            transparent: true,
            opacity: 0.22,
            roughness: 0.2,
            metalness: 0.12,
          }),
        );
        frame.add(glass);
        for (const x of [-W / 2, W / 2, 0])
          block(frame, 0.07, V + 0.12, 0.16, darkWood, x, 0, 0);
        for (const y of [-V / 2, V / 2, 0])
          block(frame, W, 0.07, 0.16, darkWood, 0, y, 0);
        block(frame, W + 0.18, 0.07, 0.32, white, 0, -V / 2 - 0.04, 0);
        cursor = b;
      }
      part(cursor, len - cursor, 0, H);
    } else part(0, len, 0, H);
    block(
      group,
      horizontal ? len : depth + 0.045,
      0.13,
      horizontal ? depth + 0.045 : len,
      darkWood,
      horizontal ? len / 2 : depth / 2,
      0.1,
      horizontal ? depth / 2 : len / 2,
    );
    block(
      group,
      horizontal ? len : depth + 0.065,
      0.1,
      horizontal ? depth + 0.065 : len,
      white,
      horizontal ? len / 2 : depth / 2,
      H - 0.08,
      horizontal ? depth / 2 : len / 2,
    );
  }
  for (const door of map.doors || []) {
    const g = new T.Group();
    g.position.set(door.x * u, 0, door.y * u);
    if (!door.horizontal) g.rotation.y = Math.PI / 2;
    root.add(g);
    const W = door.width * u;
    for (const x of [-W / 2, W / 2]) {
      block(g, 0.09, 3.1, 0.25, darkWood, x, 1.55, 0);
      block(g, 0.025, 3.05, 0.29, white, x - 0.05, 1.525, 0);
    }
    block(g, W + 0.16, 0.18, 0.26, darkWood, 0, 3.05, 0);
  }
  // Door surrounds and colored wainscot distinguish rooms at a glance.
  for (const zone of map.zones) {
    if (zone.theme === "hall") continue;
    const fixture = new T.Group();
    fixture.position.set(
      (zone.x + zone.w / 2) * u,
      3.19,
      (zone.y + zone.h / 2) * u,
    );
    root.add(fixture);
    cylinder(fixture, 0.14, 0.08, brass, 0, 0.02, 0);
    const shade = new T.Mesh(
      new T.ConeGeometry(0.25, 0.17, 24, 1, true),
      material("#e2dcc9"),
    );
    shade.rotation.x = Math.PI;
    fixture.add(shade);
    const bulb = new T.Mesh(
      new T.SphereGeometry(0.06, 10, 8),
      new T.MeshBasicMaterial({ color: "#fff1cc" }),
    );
    bulb.position.y = -0.07;
    fixture.add(bulb);
  }
  // Detailed furniture shares its exact outer collision footprint with the server.
  for (const f of map.furniture) {
    const g = new T.Group(),
      w = f.w * u,
      d = f.h * u,
      h = f.height * u;
    g.position.set(f.x * u, 0, f.y * u);
    g.rotation.y = f.rot || 0;
    root.add(g);
    const legs = (top = h, thick = 0.08) => {
      for (const x of [-w * 0.42, w * 0.42])
        for (const z of [-d * 0.38, d * 0.38])
          block(g, thick, top, thick, metal, x, top / 2, z);
    };
    if (["sofa", "armchair"].includes(f.type)) {
      const fabric = material(f.type === "sofa" ? "#87978d" : "#a78f79");
      legs(0.18);
      block(g, w, h * 0.33, d, fabric, 0, h * 0.35, 0, 0.06);
      block(g, w, h * 0.62, d * 0.2, fabric, 0, h * 0.69, -d * 0.38, 0.07);
      for (const x of [-w * 0.46, w * 0.46])
        block(g, w * 0.1, h * 0.55, d * 0.9, fabric, x, h * 0.53, 0, 0.055);
      const cushions = f.type === "sofa" ? 3 : 1;
      for (let i = 0; i < cushions; i++)
        block(
          g,
          (w * 0.84) / cushions,
          0.13,
          d * 0.67,
          material("#a2aea0"),
          -w * 0.28 + i * w * 0.28,
          h * 0.54,
          0.05,
          0.035,
        );
    } else if (f.type === "bed") {
      block(g, w, 0.24, d, darkWood, 0, 0.17, 0, 0.025);
      block(
        g,
        w + 0.07,
        h * 0.75,
        0.09,
        darkWood,
        0,
        h * 0.8,
        -d * 0.47,
        0.035,
      );
      block(g, w * 0.97, 0.22, d * 0.95, white, 0, 0.39, 0, 0.06);
      block(
        g,
        w * 0.98,
        0.055,
        d * 0.67,
        material("#9caca8"),
        0,
        0.53,
        d * 0.14,
        0.02,
      );
      for (const x of [-w * 0.25, w * 0.25])
        block(g, w * 0.4, 0.13, d * 0.19, white, x, 0.56, -d * 0.3, 0.05);
    } else if (["bookcase", "shelf", "wardrobe", "cabinet"].includes(f.type)) {
      const closed = ["wardrobe", "cabinet"].includes(f.type);
      block(g, w, h, 0.045, darkWood, 0, h / 2, -d * 0.45);
      for (const x of [-w * 0.47, w * 0.47])
        block(g, 0.075, h, d, oak, x, h / 2, 0);
      for (let i = 0; i < 5; i++)
        block(g, w, 0.055, d, oak, 0, 0.08 + (i * (h - 0.1)) / 4, 0);
      if (closed) {
        for (const x of [-w * 0.24, w * 0.24]) {
          block(
            g,
            w * 0.46,
            h * 0.91,
            0.055,
            wood,
            x,
            h * 0.5,
            d * 0.48,
            0.015,
          );
          block(g, 0.025, 0.13, 0.045, brass, x * 0.2, h * 0.52, d * 0.53);
        }
      } else
        for (let row = 0; row < 4; row++)
          for (let col = 0; col < Math.min(8, Math.floor(w / 0.1)); col++) {
            const bh = 0.2 + (col % 3) * 0.06;
            block(
              g,
              0.06,
              bh,
              d * 0.58,
              bookMats[(row + col) % 5],
              -w * 0.36 + col * 0.1,
              0.13 + (row * (h - 0.1)) / 4 + bh / 2,
              d * 0.06,
            );
          }
    } else if (f.type === "fridge") {
      block(g, w, h, d, white, 0, h / 2, 0, 0.045);
      block(
        g,
        w * 0.94,
        h * 0.28,
        0.025,
        material("#d9ded7"),
        0,
        h * 0.83,
        d * 0.505,
        0.012,
      );
      block(
        g,
        w * 0.94,
        h * 0.65,
        0.025,
        material("#e5e7df"),
        0,
        h * 0.34,
        d * 0.505,
        0.012,
      );
      for (const y of [h * 0.55, h * 0.85])
        block(g, 0.035, 0.21, 0.05, metal, w * 0.34, y, d * 0.54);
    } else if (["counter", "island", "console", "sideTable"].includes(f.type)) {
      block(g, w, h * 0.87, d, wood, 0, h * 0.44, 0, 0.015);
      block(
        g,
        w + 0.035,
        0.065,
        d + 0.035,
        material("#d1cbbb"),
        0,
        h - 0.032,
        0,
        0.015,
      );
      const doors = Math.max(1, Math.floor(w / 0.6));
      for (let i = 0; i < doors; i++) {
        const x = -w * 0.5 + ((i + 0.5) * w) / doors;
        block(
          g,
          w / doors - 0.03,
          h * 0.71,
          0.035,
          white,
          x,
          h * 0.45,
          d * 0.51,
          0.008,
        );
        block(g, 0.1, 0.018, 0.025, brass, x, h * 0.68, d * 0.54);
      }
      if (f.type === "island") {
        block(g, 0.65, 0.015, 0.42, metal, 0, h + 0.012, 0, 0.04);
        cylinder(g, 0.012, 0.2, brass, 0.28, h + 0.1, -0.16);
      }
    } else if (f.type === "press") {
      block(g, w * 0.95, h * 0.4, d * 0.94, metal, 0, h * 0.2, 0, 0.05);
      for (const x of [-w * 0.4, w * 0.4])
        block(g, 0.15, h * 0.7, 0.15, darkWood, x, h * 0.65, 0);
      block(
        g,
        w,
        h * 0.22,
        d * 0.72,
        material("#727f7b"),
        0,
        h * 0.87,
        0,
        0.055,
      );
      block(g, w * 0.65, 0.06, d * 0.62, white, 0, h * 0.52, 0);
      for (let i = 0; i < 5; i++)
        block(
          g,
          0.14,
          0.04,
          0.1,
          bookMats[i],
          -w * 0.3 + i * 0.25,
          h * 0.7,
          d * 0.38,
        );
    } else if (f.type === "display" || f.type === "crateStack") {
      for (let row = 0; row < 2; row++)
        for (let col = 0; col < 2; col++) {
          block(
            g,
            w * 0.47,
            h * 0.48,
            d * 0.92,
            wood,
            (col - 0.5) * w * 0.49,
            (row + 0.5) * h * 0.49,
            0,
            0.018,
          );
          for (const x of [-w * 0.21, w * 0.21])
            block(
              g,
              0.045,
              h * 0.48,
              0.035,
              darkWood,
              (col - 0.5) * w * 0.49 + x,
              (row + 0.5) * h * 0.49,
              d * 0.475,
            );
        }
    } else if (f.type === "planter") {
      const plant = fit(view.prop("plant"), w, h, d);
      g.add(plant);
    } else if (f.type === "chair") {
      g.add(fit(view.prop("chair"), w, h, d));
    } else {
      legs(h - 0.08);
      block(
        g,
        w,
        0.08,
        d,
        f.type === "workbench" ? darkWood : wood,
        0,
        h - 0.04,
        0,
        0.025,
      );
      if (f.type === "desk") {
        block(g, w * 0.24, h * 0.7, d * 0.8, wood, w * 0.32, h * 0.36, 0);
        block(g, 0.5, 0.32, 0.035, metal, -w * 0.18, h + 0.22, -d * 0.2, 0.012);
        cylinder(g, 0.02, 0.13, metal, -w * 0.18, h + 0.06, -d * 0.2);
        block(g, 0.25, 0.012, 0.09, metal, -w * 0.18, h + 0.005, -d * 0.2);
      }
      if (f.type === "workbench")
        for (let i = 0; i < 5; i++) {
          cylinder(
            g,
            0.045,
            0.13,
            bookMats[i],
            -0.4 + i * 0.14,
            h + 0.065,
            -d * 0.12,
          );
          cylinder(
            g,
            0.047,
            0.012,
            metal,
            -0.4 + i * 0.14,
            h + 0.135,
            -d * 0.12,
          );
        }
      if (f.type === "coffeeTable") {
        block(g, 0.22, 0.045, 0.3, bookMats[2], 0, h + 0.023, 0);
        cylinder(g, 0.05, 0.08, white, 0.3, h + 0.04, 0.06);
      }
    }
  }
  for (const a of map.decor) {
    if (a.type === "rug") {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(a.w * u, a.h * u),
        new T.MeshStandardMaterial({
          map: patterned("#8e7e69", "#c0b59a"),
          roughness: 1,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(a.x * u, 0.035, a.y * u);
      mesh.receiveShadow = true;
      root.add(mesh);
    } else if (a.type === "painting") {
      const g = new T.Group(),
        w = a.w * u,
        h = a.h * u;
      g.position.set(a.x * u, 1.8, a.y * u);
      if (a.y > map.height * 0.5) g.rotation.y = Math.PI;
      root.add(g);
      block(g, w + 0.13, h + 0.13, 0.06, darkWood, 0, 0, 0);
      const c = document.createElement("canvas");
      c.width = 256;
      c.height = 160;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#d4c7a6";
      ctx.fillRect(0, 0, 256, 160);
      ctx.fillStyle = "#799083";
      ctx.beginPath();
      ctx.arc(85, 70, 45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#a77159";
      ctx.fillRect(100, 65, 110, 65);
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      const mesh = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshStandardMaterial({ map: tex }),
      );
      mesh.position.z = 0.035;
      g.add(mesh);
    }
  }
  block(
    root,
    map.width * u,
    0.12,
    map.height * u,
    white,
    (map.width * u) / 2,
    map.ceiling * u + 0.06,
    (map.height * u) / 2,
  );
  // Buildings and greenery seen through the windows anchor the interior in a place.
  for (let i = 0; i < 12; i++) {
    const x = 2 + i * 3.2;
    block(
      root,
      2.5,
      5 + (i % 3),
      3,
      material(i % 2 ? "#b2b0a0" : "#929d96"),
      x,
      (5 + (i % 3)) / 2,
      -3.5,
    );
  }
  return root;
}
