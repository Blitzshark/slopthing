import { SPELL_IDS } from "./spells.js";
const circle = Array.from({ length: 49 }, (_, i) => [
  Math.sin((i / 48) * Math.PI * 2) * 0.5,
  -Math.cos((i / 48) * Math.PI * 2) * 0.5,
]);
const eight = Array.from({ length: 65 }, (_, i) => {
  const t = (i / 64) * Math.PI * 2;
  return [Math.sin(t) * 0.55, Math.sin(t * 2) * 0.32];
});
export const RUNES = Object.freeze({
  fireball: {
    name: "Circle",
    hint: "Draw one closed circle",
    points: circle,
    closed: true,
  },
  freeze: {
    name: "Zigzag",
    hint: "Draw a Z, from top left to bottom right",
    points: [
      [-0.5, -0.45],
      [0.5, -0.45],
      [-0.5, 0.45],
      [0.5, 0.45],
    ],
    closed: false,
  },
  shield: {
    name: "Triangle",
    hint: "Draw a closed triangle",
    points: [
      [0, -0.5],
      [0.5, 0.4],
      [-0.5, 0.4],
      [0, -0.5],
    ],
    closed: true,
  },
  illusion: {
    name: "Infinity",
    hint: "Draw a sideways figure eight",
    points: eight,
    closed: true,
  },
  dragon: {
    name: "Crown",
    hint: "Draw three peaks, like a crown",
    points: [
      [-0.55, 0.4],
      [-0.4, -0.35],
      [-0.18, 0.13],
      [0, -0.5],
      [0.18, 0.13],
      [0.4, -0.35],
      [0.55, 0.4],
    ],
    closed: false,
  },
});
export function resample(points, count = 32) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(
      lengths.at(-1) +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1],
        ),
    );
  const total = lengths.at(-1);
  if (total < 1e-8) return Array.from({ length: count }, () => [...points[0]]);
  const result = [];
  let index = 1;
  for (let i = 0; i < count; i++) {
    const d = (total * i) / (count - 1);
    while (index < lengths.length - 1 && lengths[index] < d) index++;
    const t =
      (d - lengths[index - 1]) /
      Math.max(1e-8, lengths[index] - lengths[index - 1]);
    result.push([
      points[index - 1][0] + (points[index][0] - points[index - 1][0]) * t,
      points[index - 1][1] + (points[index][1] - points[index - 1][1]) * t,
    ]);
  }
  return result;
}
function normalize(points) {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]),
    minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys),
    size = Math.max(maxX - minX, maxY - minY) || 1;
  return points.map(([x, y]) => [
    (x - (minX + maxX) / 2) / size,
    (y - (minY + maxY) / 2) / size,
  ]);
}
const samples = Object.fromEntries(
  SPELL_IDS.map((id) => [id, normalize(resample(RUNES[id].points))]),
);
export function recognizeRune(id, points) {
  if (
    !RUNES[id] ||
    !Array.isArray(points) ||
    points.length < 6 ||
    points.length > 96 ||
    !points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((n) => Number.isFinite(n) && Math.abs(n) <= 8),
    )
  )
    return { ok: false, score: 0, reason: "Draw a complete rune." };
  let length = 0;
  for (let i = 1; i < points.length; i++)
    length += Math.hypot(
      points[i][0] - points[i - 1][0],
      points[i][1] - points[i - 1][1],
    );
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]),
    span = Math.max(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    );
  if (span < 0.065 || length < 0.18 || length / span > 13)
    return { ok: false, score: 0, reason: "Make your rune a little larger." };
  if (
    RUNES[id].closed &&
    Math.hypot(
      points[0][0] - points.at(-1)[0],
      points[0][1] - points.at(-1)[1],
    ) >
      span * 0.52
  )
    return {
      ok: false,
      score: 0,
      reason: "Close the shape to seal the spell.",
    };
  const input = normalize(resample(points)),
    template = samples[id];
  let best = Infinity;
  for (const reverse of [false, true])
    for (let angle = -3; angle <= 3; angle++) {
      const a = (angle * Math.PI) / 24,
        c = Math.cos(a),
        s = Math.sin(a),
        rotated = input.map(([x, y]) => [x * c - y * s, x * s + y * c]);
      if (reverse) rotated.reverse();
      for (let offset = 0; offset < (RUNES[id].closed ? 32 : 1); offset++) {
        let sum = 0;
        for (let i = 0; i < 32; i++) {
          const p = rotated[(i + offset) % 32];
          sum += Math.hypot(p[0] - template[i][0], p[1] - template[i][1]);
        }
        best = Math.min(best, sum / 32);
      }
    }
  const score = Math.max(0, 1 - best / 0.5);
  return {
    ok: best < 0.145,
    score,
    reason:
      best < 0.145
        ? "Rune sealed."
        : `Try the ${RUNES[id].name.toLowerCase()} shown on your spell card.`,
  };
}
export function runePath(id) {
  return RUNES[id].points
    .map((p, i) => (i ? "L" : "M") + p[0].toFixed(3) + " " + p[1].toFixed(3))
    .join(" ");
}
export const sampleRune = (id) =>
  resample(RUNES[id].points, 48).map(([x, y]) => [
    x * 0.3 + 0.5,
    y * 0.3 + 0.5,
  ]);
