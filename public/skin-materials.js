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
  } else
    for (let i = 0; i < 160; i++) {
      c.fillStyle = color([0.35, 0.65, 1.2][i % 3]);
      const x = rand() * 256,
        y = rand() * 256;
      if (skin.pattern === "digital") {
        const step = 8;
        c.fillRect(
          Math.floor(x / step) * step,
          Math.floor(y / step) * step,
          (1 + Math.floor(rand() * 5)) * step,
          (1 + Math.floor(rand() * 3)) * step,
        );
      } else if (skin.pattern === "fracture") {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + rand() * 55, y + rand() * 25);
        c.lineTo(x - rand() * 35, y + rand() * 50);
        c.fill();
      } else if (skin.pattern === "tiger") {
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + rand() * 90 + 25, y + 12);
        c.lineTo(x + 30, y + 25);
        c.lineTo(x - 20, y + 5);
        c.fill();
      } else {
        c.beginPath();
        c.ellipse(
          x,
          y,
          rand() * 35 + 8,
          rand() * 18 + 6,
          rand() * Math.PI,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(2, 2);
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
      records.push({ material: materials[i], source: original[i] });
  }
  let current = null;
  return {
    apply(id) {
      if (current === id) return;
      current = id;
      const skin = skinById(id) || skinById("steel");
      for (const { material: m, source: s } of records) {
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
          m.map = pattern(skin);
          m.color.set(0xffffff);
          m.roughness = skin.rarity === "Legendary" ? 0.28 : 0.5;
          m.metalness = 0.6;
          if (skin.pattern === "cosmic" || skin.pattern === "circuit") {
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
