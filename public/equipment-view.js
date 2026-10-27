import * as T from "/vendor/three.js";
import { WEAPONS, ARMORS } from "./catalog.js";
const materials = new Map();
const mat = (c) => {
  if (!materials.has(c))
    materials.set(
      c,
      new T.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.2 }),
    );
  return materials.get(c);
};
export function equipment(model, member) {
  const key = member ? member.weapon + ":" + member.armor : "";
  if (model.userData.gearKey === key) return;
  model.userData.gearKey = key;
  for (const old of model.userData.gearNodes || []) {
    old.parent?.remove(old);
    old.traverse((o) => o.geometry?.dispose());
  }
  model.userData.gearNodes = [];
  if (!member) return;
  const weapon = WEAPONS.find((w) => w.id === member.weapon),
    armor = ARMORS.find((a) => a.id === member.armor);
  if (!weapon || !armor) return;
  function add(parent, geo, c, x, y, z) {
    const mesh = new T.Mesh(geo, mat(c));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const body = model.userData.body || model.children[0],
    armorNode = new T.Group();
  body.add(armorNode);
  model.userData.gearNodes.push(armorNode);
  add(armorNode, new T.BoxGeometry(0.57, 0.44, 0.34), armor.color, 0, 1.13, 0);
  for (const side of [-1, 1])
    add(
      armorNode,
      new T.SphereGeometry(0.105, 8, 6),
      armor.color,
      side * 0.32,
      1.4,
      0,
    );
  if (["plate", "guardian", "mail"].includes(armor.family)) {
    add(
      armorNode,
      new T.SphereGeometry(0.23, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      armor.color,
      0,
      1.85,
      0,
    );
    add(
      armorNode,
      new T.BoxGeometry(0.4, 0.06, 0.08),
      "#5b6171",
      0,
      1.78,
      -0.2,
    );
  }
  const hand = new T.Group();
  hand.position.set(0, -0.55, 0);
  (model.userData.rightArm || body).add(hand);
  model.userData.gearNodes.push(hand);
  const stick = (height = 0.6) =>
    add(
      hand,
      new T.CylinderGeometry(0.035, 0.04, height, 8),
      "#7d725e",
      0,
      height * 0.3,
      0,
    );
  if (["wand", "staff", "spear", "hammer", "sword"].includes(weapon.family)) {
    stick(weapon.family === "wand" ? 0.5 : 1.15);
    if (weapon.family === "hammer")
      add(hand, new T.BoxGeometry(0.46, 0.28, 0.27), weapon.color, 0, 0.72, 0);
    else if (weapon.family === "sword") {
      add(hand, new T.BoxGeometry(0.08, 0.7, 0.035), "#d5d9db", 0, 0.72, 0);
      add(hand, new T.BoxGeometry(0.28, 0.05, 0.09), weapon.color, 0, 0.35, 0);
    } else if (weapon.family === "spear")
      add(hand, new T.ConeGeometry(0.09, 0.35, 6), weapon.color, 0, 0.9, 0);
    else
      add(
        hand,
        new T.OctahedronGeometry(weapon.family === "staff" ? 0.15 : 0.08),
        weapon.color,
        0,
        weapon.family === "staff" ? 0.8 : 0.35,
        0,
      );
  } else if (
    ["blaster", "shotgun", "revolver", "crossbow"].includes(weapon.family)
  ) {
    add(hand, new T.BoxGeometry(0.14, 0.17, 0.28), weapon.color, 0, 0, -0.08);
    const barrel = add(
      hand,
      new T.CylinderGeometry(
        0.035,
        0.04,
        weapon.family === "shotgun" ? 0.65 : 0.4,
        8,
      ),
      "#56636e",
      0,
      0.04,
      -0.3,
    );
    barrel.rotation.x = Math.PI / 2;
    if (weapon.family === "crossbow")
      add(
        hand,
        new T.BoxGeometry(0.45, 0.04, 0.04),
        weapon.color,
        0,
        0.03,
        -0.35,
      );
  } else if (weapon.family === "bow") {
    const bow = add(
      hand,
      new T.TorusGeometry(0.3, 0.025, 5, 20, Math.PI),
      weapon.color,
      0,
      0.15,
      -0.1,
    );
    bow.rotation.z = -Math.PI / 2;
  } else if (weapon.family === "orb")
    add(hand, new T.IcosahedronGeometry(0.18, 1), weapon.color, 0, 0, -0.1);
  else {
    add(hand, new T.TorusGeometry(0.23, 0.035, 5, 16), weapon.color, 0, 0.1, 0);
    for (let i = 0; i < 4; i++)
      add(
        hand,
        new T.CylinderGeometry(0.005, 0.005, 0.35, 4),
        "#e1d3a7",
        -0.12 + i * 0.08,
        0.1,
        0,
      );
  }
}
