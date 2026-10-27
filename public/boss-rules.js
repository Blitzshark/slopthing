import { BOSS_ARENA as A } from "./shared.js";
const families = [
  ["meteors", "Meteorfall"],
  ["rings", "Gravity rings"],
  ["beams", "Prism sweep"],
  ["cross", "Crossfire"],
  ["cone", "Dragon breath"],
  ["checker", "Fracture grid"],
  ["safe", "Eye of the storm"],
  ["orbs", "Orbiting sparks"],
  ["lanes", "Thunder lanes"],
  ["spiral", "Spiral bloom"],
  ["walls", "Crushing walls"],
  ["chase", "Hunting stars"],
];
const variants = ["I", "II", "III"];
export const ATTACKS = families.flatMap(([type, name], i) =>
  variants.map((v, j) => ({
    id: `${type}-${j}`,
    type,
    name: `${name} ${v}`,
    variant: j,
    index: i * 3 + j,
  })),
);
export function hitShape(s, x, z, padding = 0.35) {
  const dx = x - s.x,
    dz = z - s.z,
    d = Math.hypot(dx, dz);
  if (s.kind === "circle")
    return s.outside ? d > s.r - padding : d < s.r + padding;
  if (s.kind === "ring") return Math.abs(d - s.r) < s.width / 2 + padding;
  if (s.kind === "line") {
    const across = dx * Math.cos(s.angle) - dz * Math.sin(s.angle),
      along = dx * Math.sin(s.angle) + dz * Math.cos(s.angle);
    return (
      Math.abs(across) < s.width / 2 + padding &&
      Math.abs(along) < s.length / 2 + padding
    );
  }
  if (s.kind === "cone") {
    const angle = Math.atan2(dx, dz),
      diff = Math.atan2(Math.sin(angle - s.angle), Math.cos(angle - s.angle));
    return d < s.r + padding && Math.abs(diff) < s.width / 2;
  }
  return false;
}
export function attackShapes(attack, elapsed) {
  const { pattern: p, targets, seed } = attack,
    v = p.variant,
    t = Math.max(0, elapsed),
    angle = seed * 0.73,
    shapes = [];
  const circle = (x, z, r, outside = false) =>
    shapes.push({ kind: "circle", x, z, r, outside });
  const line = (x, z, a, width = 3, length = 76) =>
    shapes.push({ kind: "line", x, z, angle: a, width, length });
  const ring = (r, width = 2) =>
    shapes.push({ kind: "ring", x: A.x, z: A.z, r: Math.max(0.5, r), width });
  if (p.type === "meteors")
    for (let i = 0; i < 5 + v * 3; i++) {
      const a = i * 2.399 + angle,
        r = 7 + ((i * 7 + seed) % 23);
      circle(A.x + Math.cos(a) * r, A.z + Math.sin(a) * r, 2.6 + v * 0.45);
    }
  if (p.type === "rings") {
    ring(4 + t * (7 + v * 2));
    if (v > 0) ring(19 + t * 6);
    if (v > 1) ring(35 - t * 7);
  }
  if (p.type === "beams") {
    for (let i = 0; i <= v; i++)
      line(A.x, A.z, angle + t * (v + 1) * 0.24 + (i * Math.PI) / (v + 1), 2.5);
  }
  if (p.type === "cross") {
    line(A.x, A.z, angle + t * 0.12, 3 + v);
    line(A.x, A.z, angle + Math.PI / 2 + t * 0.12, 3 + v);
    if (v === 2) line(A.x, A.z, angle + Math.PI / 4, 2);
  }
  if (p.type === "cone")
    for (let i = 0; i <= v; i++)
      shapes.push({
        kind: "cone",
        x: A.x,
        z: A.z,
        angle: angle + t * 0.17 + (i * Math.PI * 2) / (v + 1),
        r: 34,
        width: Math.PI / (4 + v),
      });
  if (p.type === "checker")
    for (let x = -3; x <= 3; x++)
      for (let z = -3; z <= 3; z++)
        if ((((x + z + seed) % 2) + 2) % 2 === 0)
          circle(A.x + x * 9, A.z + z * 9, 3 + v * 0.25);
  if (p.type === "safe")
    circle(
      A.x + Math.cos(angle + t * (v ? 0.3 : 0)) * 18,
      A.z + Math.sin(angle + t * (v ? 0.3 : 0)) * 18,
      8 - v,
      true,
    );
  if (p.type === "orbs")
    for (let i = 0; i < 5 + v * 2; i++) {
      const a = angle + (i * Math.PI * 2) / (5 + v * 2) + t * 0.6,
        r = 12 + v * 4;
      circle(A.x + Math.cos(a) * r, A.z + Math.sin(a) * r, 2.5);
    }
  if (p.type === "lanes")
    for (let i = -2; i <= 2; i++)
      if ((i + seed) % 2 === 0)
        line(A.x + i * 12, A.z, (Math.PI / 2) * (v % 2), 3 + v * 1.5);
  if (p.type === "spiral")
    for (let i = 0; i < 8 + v * 4; i++) {
      const a = angle + i * 0.7 + t * 0.55,
        r = (i * 3 + t * 5) % 34;
      circle(A.x + Math.cos(a) * r, A.z + Math.sin(a) * r, 2);
    }
  if (p.type === "walls")
    for (const sign of [-1, 1]) {
      line(A.x + sign * (33 - t * (3 + v)), A.z, 0, 3, 65);
      if (v === 2) line(A.x, A.z + sign * (33 - t * 4), Math.PI / 2, 3, 65);
    }
  if (p.type === "chase")
    for (let i = 0; i < Math.min(targets.length, 3 + v); i++) {
      const target = targets[i];
      circle(
        target.x + Math.sin(t + i) * v,
        target.z + Math.cos(t + i) * v,
        3 + v * 0.6,
      );
    }
  return shapes;
}
