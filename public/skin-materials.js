import * as T from "three";
import { skinById } from "./cosmetics.js";
const cache = new Map();
function pattern(skin) {
  if (cache.has(skin.id)) return cache.get(skin.id);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d"),
    base = new T.Color(skin.color);
  let seed =
    skin.id.split("").reduce((a, b) => a * 31 + b.charCodeAt(0), 31) >>> 0;
  const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    color = (factor) =>
      "#" + base.clone().multiplyScalar(factor).getHexString();
  c.fillStyle = color(1);
  c.fillRect(0, 0, 256, 256);
  if (skin.pattern === "cosmic") {
    const g = c.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, "#163c6b");
    g.addColorStop(0.5, "#7b2a90");
    g.addColorStop(1, "#13213d");
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 170; i++) {
      c.fillStyle = i % 3 ? "#a1d9f5" : "#ffffff";
      c.beginPath();
      c.arc(rand() * 256, rand() * 256, rand() * 1.6 + 0.2, 0, Math.PI * 2);
      c.fill();
    }
  } else if (skin.pattern === "circuit") {
    c.fillStyle = "#102d31";
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = color(1.4);
    c.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      const x = Math.floor(rand() * 16) * 16,
        y = Math.floor(rand() * 16) * 16;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 32, y);
      c.lineTo(x + 32, y + 48);
      c.stroke();
      c.fillStyle = color(1.6);
      c.fillRect(x - 2, y - 2, 5, 5);
    }
  } else {
    // Designed receiver panels, pinstripes and serial markings, not repeating camouflage.
    c.fillStyle = "#111820";
    c.fillRect(0, 164, 256, 92);
    c.fillStyle = color(0.55);
    c.fillRect(0, 0, 256, 32);
    c.fillStyle = color(1.4);
    c.fillRect(0, 38, 256, 5);
    c.fillRect(0, 148, 256, 3);
    c.strokeStyle = color(1.5);
    c.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(30 + i * 20, 62);
      c.lineTo(46 + i * 20, 86);
      c.lineTo(30 + i * 20, 110);
      c.stroke();
    }
    c.fillStyle = "#e8e0c8";
    c.font = "bold 13px monospace";
    c.fillText(skin.name, 12, 192);
    c.font = "10px monospace";
    c.fillText("MK-" + skin.id.length + " / 042", 12, 212);
    if (skin.pattern === "dragon") {
      c.fillStyle = "#fbb34f";
      c.beginPath();
      c.moveTo(160, 50);
      c.lineTo(230, 75);
      c.lineTo(185, 90);
      c.lineTo(220, 130);
      c.lineTo(145, 105);
      c.closePath();
      c.fill();
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(1, 1);
  cache.set(skin.id, texture);
  return texture;
}
export function finishApplicator(meshes) {
  const records = [];
  for (const mesh of meshes) {
    const original = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material],
      materials = original.map((m) => m.clone());
    mesh.material = Array.isArray(mesh.material) ? materials : materials[0];
    for (let i = 0; i < materials.length; i++)
      records.push({ material: materials[i], source: original[i], index: i });
  }
  let current = null;
  return {
    apply(id) {
      if (current === id) return;
      current = id;
      const skin = skinById(id) || skinById("steel");
      for (const { material: m, source: s, index } of records) {
        m.map = s.map;
        m.color.copy(s.color);
        m.emissive.copy(s.emissive || new T.Color(0));
        m.emissiveIntensity = s.emissiveIntensity || 0;
        m.roughness = s.roughness;
        m.metalness = s.metalness;
        if (
          skin.pattern !== "none" &&
          !skin.model &&
          !/glove|shirt|skin|casing|glass|bullet/i.test(s.name)
        ) {
          // Keep separate grips, fasteners and sights dark, with artwork on receiver panels.
          const panel = index % 3 === 0;
          m.map = panel ? pattern(skin) : s.map;
          m.color.set(
            panel ? 0xffffff : index % 3 === 1 ? 0x202731 : skin.color,
          );
          m.roughness = skin.rarity === "Legendary" ? 0.28 : 0.5;
          m.metalness = 0.6;
          if (
            index % 3 === 0 &&
            (skin.pattern === "cosmic" || skin.pattern === "circuit")
          ) {
            m.emissive.setHex(skin.color);
            m.emissiveIntensity = skin.pattern === "cosmic" ? 0.25 : 0.15;
          }
        }
        m.needsUpdate = true;
      }
    },
    dispose() {
      for (const r of records) r.material.dispose();
    },
  };
}

// Cosmetic bodywork changes the silhouette without changing stats or adding weapons.
export function skinBodywork(parent, weapon, bounds) {
  const root = new T.Group();
  root.name = "Blueprint bodywork";
  parent.add(root);
  let current;
  const geometry = new T.BoxGeometry(1, 1, 1);
  const metal = new T.MeshStandardMaterial({ metalness: 0.8, roughness: 0.3 });
  const light = new T.MeshStandardMaterial({
    emissiveIntensity: 0.8,
    metalness: 0.3,
    roughness: 0.25,
  });
  const handgun = [
    "pistol",
    "p226",
    "p320",
    "sr1mp",
    "rev38",
    "rev44",
  ].includes(weapon);
  return {
    apply(id) {
      if (current === id) return;
      current = id;
      root.clear();
      const skin = skinById(id);
      if (!skin || skin.id === "steel" || skin.model || weapon === "grenade")
        return;
      metal.color.setHex(skin.color);
      light.color.setHex(skin.color);
      light.emissive.setHex(skin.color);
      const w = bounds
        ? Math.max(0.045, Math.min(0.12, bounds.max.x - bounds.min.x))
        : 0.06;
      const y = handgun ? 0.09 : 0.075,
        length = handgun ? 0.13 : 0.24;
      for (const side of [-1, 1]) {
        const panel = new T.Mesh(geometry, metal);
        panel.position.set(side * (w / 2 + 0.004), y, -0.02);
        panel.scale.set(0.008, 0.025, length);
        root.add(panel);
        if (["Rare", "Epic", "Legendary"].includes(skin.rarity))
          for (let i = 0; i < 3; i++) {
            const vent = new T.Mesh(geometry, light);
            vent.scale.set(0.009, 0.009, 0.024);
            vent.position.set(
              side * (w / 2 + 0.009),
              y + 0.018,
              -0.09 + i * 0.04,
            );
            root.add(vent);
          }
        if (["Epic", "Legendary"].includes(skin.rarity))
          for (let i = 0; i < 3; i++) {
            const fin = new T.Mesh(geometry, metal);
            fin.scale.set(0.012, 0.035, 0.025);
            fin.position.set(
              side * (w / 2 + 0.012),
              y - 0.025,
              -0.09 + i * 0.045,
            );
            fin.rotation.z = side * 0.35;
            root.add(fin);
          }
      }
    },
    dispose() {
      parent.remove(root);
      geometry.dispose();
      metal.dispose();
      light.dispose();
    },
  };
}
