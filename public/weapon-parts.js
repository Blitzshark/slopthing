import * as T from "three";
import { sanitizeSetup } from "./attachments.js";
const metal = new T.MeshStandardMaterial({
    color: 0x263038,
    metalness: 0.7,
    roughness: 0.35,
  }),
  edge = new T.MeshStandardMaterial({
    color: 0x596872,
    metalness: 0.8,
    roughness: 0.3,
  }),
  glass = new T.MeshStandardMaterial({
    color: 0x5fa9b0,
    metalness: 0.3,
    roughness: 0.1,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  }),
  dot = new T.MeshBasicMaterial({ color: 0xff4433 });
function box(g, w, h, d, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), metal);
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
function tube(g, r, length, x, y, z, material = metal) {
  const m = new T.Mesh(new T.CylinderGeometry(r, r, length, 20), material);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  g.add(m);
  return m;
}
export function attachmentModel(
  id,
  raw,
  muzzle,
  profile = { sightY: 0.165, sightX: 0 },
) {
  const setup = sanitizeSetup(raw),
    g = new T.Group();
  g.name = "Attachments";
  const height = profile.sightY + (setup.optic === "none" ? 0 : 0.025);
  const opticSetup =
    id === "rpg" && setup.optic === "none" ? "scope3" : setup.optic;
  if (opticSetup !== "none") {
    box(g, 0.055, 0.025, 0.11, 0, height - 0.035, -0.05);
    if (opticSetup === "reflex") {
      box(g, 0.045, 0.008, 0.018, 0, height + 0.029, -0.07);
      box(g, 0.007, 0.06, 0.018, -0.027, height, -0.07);
      box(g, 0.007, 0.06, 0.018, 0.027, height, -0.07);
      const lens = new T.Mesh(new T.PlaneGeometry(0.045, 0.045), glass);
      lens.position.set(0, height, -0.065);
      g.add(lens);
      const reticle = new T.Mesh(new T.CircleGeometry(0.0025, 12), dot);
      reticle.position.set(0, height, -0.058);
      g.add(reticle);
    } else {
      const length = opticSetup === "scope6" ? 0.23 : 0.16;
      const housing = tube(g, 0.028, length, 0, height, -0.06);
      housing.geometry.dispose();
      housing.geometry = new T.CylinderGeometry(
        0.028,
        0.028,
        length,
        24,
        1,
        true,
      );
      housing.name = "Open scope housing";
      for (const z of [-0.06 + length / 2, -0.06 - length / 2]) {
        const rim = new T.Mesh(new T.TorusGeometry(0.028, 0.0035, 8, 24), edge);
        rim.position.set(0, height, z);
        g.add(rim);
      }
      const lens = new T.Mesh(new T.CircleGeometry(0.024, 24), glass);
      lens.position.set(0, height, -0.06 + length / 2 + 0.002);
      if (id !== "rpg") g.add(lens);
      else {
        lens.geometry.dispose();
      }
    }
  }
  const optic = new T.Group();
  optic.name = "Sight assembly";
  for (const child of [...g.children]) {
    g.remove(child);
    optic.add(child);
  }
  optic.position.x = profile.sightX;
  g.add(optic);
  let extension = 0;
  if (setup.barrel === "long") {
    tube(g, 0.012, 0.09, 0, muzzle.y, muzzle.z - 0.035, edge);
    extension += 0.08;
  }
  if (setup.muzzle === "suppressor") {
    tube(g, 0.023, 0.13, 0, muzzle.y, muzzle.z - extension - 0.06);
    tube(g, 0.024, 0.012, 0, muzzle.y, muzzle.z - extension - 0.127, edge);
    extension += 0.13;
  }
  if (setup.muzzle === "compensator") {
    tube(g, 0.021, 0.045, 0, muzzle.y, muzzle.z - extension - 0.02);
    for (let i = 0; i < 3; i++)
      box(
        g,
        0.047,
        0.007,
        0.005,
        0,
        muzzle.y + 0.01,
        muzzle.z - extension - 0.01 - i * 0.012,
      );
    extension += 0.04;
  }
  if (setup.grip === "vertical") {
    tube(g, 0.018, 0.075, 0, -0.004, -0.14).rotation.x = 0;
    box(g, 0.033, 0.08, 0.055, 0, 0.055, -0.14);
  }
  if (setup.grip === "tactical")
    box(g, 0.025, 0.055, 0.07, 0.025, -0.05, 0.045);
  if (setup.magazine === "extended") {
    if (id === "shotgun") tube(g, 0.017, 0.3, 0, 0.055, -0.22, edge);
    else
      box(
        g,
        0.044,
        id === "pistol" ? 0.045 : id === "sniper" ? 0.08 : 0.11,
        0.06,
        0,
        id === "pistol" ? -0.13 : id === "sniper" ? -0.065 : -0.16,
        0.045,
      );
  }
  if (setup.magazine === "fast") {
    if (id === "shotgun") box(g, 0.024, 0.035, 0.12, 0.04, 0.045, -0.03);
    else box(g, 0.05, 0.022, 0.065, 0, id === "sniper" ? -0.045 : -0.11, 0.045);
  }
  if (setup.laser === "tactical" || setup.laser === "hip") {
    box(g, 0.022, 0.022, 0.055, 0.03, 0.055, -0.12);
    tube(g, 0.003, 0.004, 0.03, 0.055, -0.15, dot);
  }
  if (setup.rearGrip === "stippled" || setup.rearGrip === "rubber") {
    const tape = box(g, 0.008, 0.045, 0.035, 0.025, -0.045, 0.065);
    tape.material = edge;
  }
  return { group: g, extension };
}
