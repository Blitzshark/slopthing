import { SPELL_IDS, SPELLS } from "./spells.js";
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
  spark: {
    name: "Arc",
    hint: "Draw the arc",
    points: [
      [-0.5, 0.3],
      [-0.45, -0.15],
      [-0.2, -0.45],
      [0.2, -0.45],
      [0.45, -0.15],
      [0.5, 0.3],
    ],
    closed: false,
  },
  icelance: {
    name: "Spear",
    hint: "Draw the spear",
    points: [
      [-0.45, 0.5],
      [0.15, -0.1],
      [-0.15, -0.1],
      [0.4, -0.5],
      [0.4, 0.05],
      [0.15, -0.1],
    ],
    closed: false,
  },
  lightning: {
    name: "Bolt",
    hint: "Draw the bolt",
    points: [
      [0.1, -0.5],
      [-0.4, 0.05],
      [0.05, 0.05],
      [-0.1, 0.5],
      [0.45, -0.1],
      [0.05, -0.1],
      [0.1, -0.5],
    ],
    closed: true,
  },
  vines: {
    name: "S curve",
    hint: "Draw a simple S",
    points: [
      [0.4, -0.4],
      [0.15, -0.5],
      [-0.2, -0.45],
      [-0.4, -0.3],
      [-0.35, -0.1],
      [0, 0],
      [0.35, 0.1],
      [0.4, 0.3],
      [0.2, 0.45],
      [-0.15, 0.5],
      [-0.4, 0.4],
    ],
    closed: false,
  },
  heal: {
    name: "Cross",
    hint: "Draw the cross",
    points: [
      [-0.15, -0.5],
      [0.15, -0.5],
      [0.15, -0.15],
      [0.5, -0.15],
      [0.5, 0.15],
      [0.15, 0.15],
      [0.15, 0.5],
      [-0.15, 0.5],
      [-0.15, 0.15],
      [-0.5, 0.15],
      [-0.5, -0.15],
      [-0.15, -0.15],
      [-0.15, -0.5],
    ],
    closed: true,
  },
  prism: {
    name: "Split diamond",
    hint: "Draw the split diamond",
    points: [
      [0, -0.5],
      [0.5, 0],
      [0, 0.5],
      [-0.5, 0],
      [0, -0.5],
      [0, 0.5],
      [-0.5, 0],
      [0.5, 0],
    ],
    closed: false,
  },
  blink: {
    name: "Rift",
    hint: "Draw two facing chevrons joined through the center",
    points: [
      [-0.5, 0.35],
      [-0.15, 0],
      [-0.5, -0.35],
      [-0.15, 0],
      [0.15, 0],
      [0.5, -0.35],
      [0.15, 0],
      [0.5, 0.35],
    ],
    closed: false,
  },
  silence: {
    name: "Sealed hourglass",
    hint: "Draw the sealed hourglass",
    points: [
      [-0.5, -0.5],
      [0.5, -0.5],
      [-0.5, 0.5],
      [0.5, 0.5],
      [-0.5, -0.5],
    ],
    closed: true,
  },
  poison: {
    name: "Teardrop",
    hint: "Draw the teardrop",
    points: [
      [0, -0.5],
      [0.15, -0.15],
      [0.45, 0.15],
      [0.4, 0.4],
      [0, 0.5],
      [-0.4, 0.4],
      [-0.45, 0.15],
      [-0.15, -0.15],
      [0, -0.5],
    ],
    closed: true,
  },
  lifesteal: {
    name: "Heart",
    hint: "Draw a simple heart",
    points: Array.from({ length: 81 }, (_, i) => {
      const t = (i / 80) * Math.PI * 2;
      return [
        (16 * Math.sin(t) ** 3) / 34,
        -(
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        ) / 34,
      ];
    }),
    closed: true,
  },
  phoenix: {
    name: "Phoenix sigil",
    hint: "Draw the phoenix sigil",
    points: [
      [0, 0.5],
      [-0.2, 0.15],
      [-0.5, -0.1],
      [-0.45, -0.5],
      [-0.15, -0.1],
      [0, -0.4],
      [0.15, -0.1],
      [0.45, -0.5],
      [0.5, -0.1],
      [0.2, 0.15],
      [0, 0.5],
      [0, -0.4],
      [0.15, -0.1],
      [-0.15, -0.1],
      [0, 0.5],
    ],
    closed: true,
  },
  golem: {
    name: "Citadel",
    hint: "Draw the citadel",
    points: [
      [-0.5, 0.5],
      [-0.5, -0.35],
      [-0.3, -0.35],
      [-0.3, -0.1],
      [-0.1, -0.1],
      [-0.1, -0.5],
      [0.1, -0.5],
      [0.1, -0.1],
      [0.3, -0.1],
      [0.3, -0.35],
      [0.5, -0.35],
      [0.5, 0.5],
      [-0.5, 0.5],
    ],
    closed: true,
  },
  pistol: {
    name: "Pistol",
    hint: "Draw the pistol",
    points: [
      [-0.5, -0.25],
      [0.5, -0.25],
      [0.5, 0],
      [-0.05, 0],
      [0.05, 0.5],
      [-0.3, 0.5],
      [-0.4, 0],
      [-0.5, 0],
      [-0.5, -0.25],
    ],
    closed: true,
  },
  shotgun: {
    name: "Twin barrel",
    hint: "Draw the twin barrel",
    points: [
      [-0.5, 0.45],
      [-0.5, -0.5],
      [-0.1, -0.5],
      [-0.1, 0.1],
      [0.1, 0.1],
      [0.1, -0.5],
      [0.5, -0.5],
      [0.5, 0.45],
      [-0.5, 0.45],
    ],
    closed: true,
  },
  rocket: {
    name: "Rocket seal",
    hint: "Draw the rocket seal",
    points: [
      [0, -0.5],
      [0.22, -0.15],
      [0.22, 0.15],
      [0.5, 0.5],
      [0.16, 0.35],
      [0, 0.5],
      [-0.16, 0.35],
      [-0.5, 0.5],
      [-0.22, 0.15],
      [-0.22, -0.15],
      [0, -0.5],
      [0, 0.5],
    ],
    closed: false,
  },
  meteor: {
    name: "Comet seal",
    hint: "Draw the star, then curl its tail inward",
    points: [
      [-0.5, -0.5],
      [-0.12, -0.2],
      [0.15, -0.4],
      [0.18, -0.1],
      [0.5, 0.05],
      [0.2, 0.2],
      [0.15, 0.5],
      [-0.1, 0.25],
      [-0.4, 0.3],
      [-0.28, 0],
      [-0.12, -0.2],
      [0.18, -0.1],
      [0.2, 0.2],
      [-0.1, 0.25],
      [-0.15, 0.05],
      [0.05, 0],
      [0.08, 0.13],
    ],
    closed: false,
  },
  tornado: {
    name: "Spiral",
    hint: "Draw two inward turns",
    points: Array.from({ length: 81 }, (_, i) => {
      const t = (i / 80) * Math.PI * 4,
        r = 0.5 * (1 - i / 100);
      return [Math.cos(t) * r, Math.sin(t) * r];
    }),
    closed: false,
  },
  blackhole: {
    name: "Singularity seal",
    hint: "Draw four inward turns, then a crossing star",
    points: [
      ...Array.from({ length: 121 }, (_, i) => {
        const t = (i / 120) * Math.PI * 8,
          r = 0.5 * (1 - i / 135);
        return [Math.cos(t) * r, Math.sin(t) * r];
      }),
      [0, -0.25],
      [0.2, 0.2],
      [-0.25, -0.05],
      [0.25, -0.05],
      [-0.2, 0.2],
      [0, -0.25],
    ],
    closed: false,
  },
  chain: {
    name: "Three links",
    hint: "Draw three linked loops from left to right",
    points: Array.from({ length: 91 }, (_, i) => {
      const t = i / 90;
      return [
        -0.5 + t + Math.sin(t * Math.PI * 6) * 0.16,
        Math.sin(t * Math.PI * 6 + Math.PI / 2) * 0.25,
      ];
    }),
    closed: false,
  },
  storm: {
    name: "Storm seal",
    hint: "Trace three cloud lobes, then the lightning tail",
    points: [
      ...Array.from({ length: 61 }, (_, i) => {
        const t = i / 60;
        return [-0.5 + t, -0.15 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.3];
      }),
      [0.5, 0.05],
      [0.05, 0.05],
      [-0.1, 0.3],
      [0.18, 0.3],
      [-0.12, 0.55],
      [0, 0.15],
      [-0.5, 0.05],
      [-0.5, -0.15],
    ],
    closed: false,
  },
});
export function resample(points, count = 64) {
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
    points.length > 192 ||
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
  if (span < 0.065 || length < 0.18 || length / span > 28)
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
      reason: "Close the rune.",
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
      for (let offset = 0; offset < (RUNES[id].closed ? 64 : 1); offset++) {
        let sum = 0;
        for (let i = 0; i < 64; i++) {
          const p = rotated[(i + offset) % 64];
          sum += Math.hypot(p[0] - template[i][0], p[1] - template[i][1]);
        }
        best = Math.min(best, sum / 64);
      }
    }
  const score = Math.max(0, 1 - best / 0.5);
  return {
    ok: best < 0.145,
    distance: best,
    score,
    reason:
      best < 0.145
        ? "Rune sealed."
        : "Rune not recognized. Check the spellbook.",
  };
}
export function runePath(id) {
  return RUNES[id].points
    .map((p, i) => (i ? "L" : "M") + p[0].toFixed(3) + " " + p[1].toFixed(3))
    .join(" ");
}
export const sampleRune = (id) =>
  resample(RUNES[id].points, 96).map(([x, y]) => [
    x * 0.3 + 0.5,
    y * 0.3 + 0.5,
  ]);

export function identifyRune(points, allowed = SPELL_IDS) {
  if (Array.isArray(points?.[0]?.[0])) return identifyDrawing(points, allowed);
  const candidates = SPELL_IDS.filter((id) => RUNES[id])
    .map((id) => ({ id, ...recognizeRune(id, points) }))
    .filter((r) => r.ok)
    .sort((a, b) => a.distance - b.distance);
  if (!candidates.length) return identifyDrawing([points], allowed);
  if (candidates[1] && candidates[1].distance - candidates[0].distance < 0.012)
    return {
      ok: false,
      reason: "Rune unclear. Trace the pattern more closely.",
    };
  if (!allowed.includes(candidates[0].id))
    return { ok: false, reason: "That spell is not available this round." };
  return candidates[0];
}

// Compare actual ink rather than adding invisible lines between pen lifts.
export function validDrawing(strokes) {
  return (
    Array.isArray(strokes) &&
    strokes.length > 0 &&
    strokes.length <= 24 &&
    strokes.reduce((n, s) => n + (Array.isArray(s) ? s.length : 9999), 0) <=
      384 &&
    strokes.every(
      (s) =>
        Array.isArray(s) &&
        s.length >= 2 &&
        s.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            p.every((n) => Number.isFinite(n) && Math.abs(n) <= 8),
        ),
    )
  );
}
function inkLength(strokes) {
  return strokes.reduce(
    (n, s) =>
      n +
      s
        .slice(1)
        .reduce((a, p, i) => a + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0),
    0,
  );
}
export function compactDrawing(strokes, count = 192) {
  const length = inkLength(strokes) || 1,
    counts = strokes.map((s) =>
      Math.max(
        2,
        Math.floor((inkLength([s]) / length) * (count - strokes.length * 2)) +
          2,
      ),
    );
  return strokes.map((s, i) =>
    resample(s, counts[i]).map((p) =>
      p.map((n) => Math.round(n * 10000) / 10000),
    ),
  );
}
const cloudTemplates = Object.fromEntries(
  SPELL_IDS.map((id) => [id, normalize(resample(RUNES[id].points, 96))]),
);
export function identifyDrawing(strokes, allowed = SPELL_IDS) {
  let smoothingRadius = 3;
  if (validDrawing(strokes)) {
    const pts = strokes.flat(),
      span = Math.max(
        Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])),
        Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1])),
      );
    if (inkLength(strokes) / span > 30)
      return { ok: false, reason: "Rune too tangled. Clear it and try again." };
    if (inkLength(strokes) / span > 8) smoothingRadius = 1;
  }

  if (validDrawing(strokes))
    strokes = strokes.map((line) =>
      line.length < 16
        ? line
        : line.map((p, i) => {
            if (i === 0 || i === line.length - 1) return p;
            const radius = Math.min(smoothingRadius, i, line.length - 1 - i),
              part = line.slice(i - radius, i + radius + 1);
            return [
              part.reduce((n, p) => n + p[0], 0) / part.length,
              part.reduce((n, p) => n + p[1], 0) / part.length,
            ];
          }),
    );
  if (!validDrawing(strokes))
    return { ok: false, reason: "Draw a complete rune." };
  const all = strokes.flat(),
    xs = all.map((p) => p[0]),
    ys = all.map((p) => p[1]),
    span = Math.max(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    ),
    length = inkLength(strokes);
  if (span < 0.065 || length < 0.18 || length / span > 30)
    return { ok: false, reason: "Draw a larger rune." };
  const input = normalize(compactDrawing(strokes, 96).flat()),
    ranked = [];
  for (const id of SPELL_IDS) {
    const template = cloudTemplates[id];
    let best = Infinity;
    for (const angle of [-0.35, -0.18, 0, 0.18, 0.35]) {
      const c = Math.cos(angle),
        s = Math.sin(angle),
        points = input.map(([x, y]) => [x * c - y * s, x * s + y * c]);
      const distance = (from, to) =>
        from.reduce(
          (sum, p) =>
            sum +
            Math.sqrt(
              to.reduce(
                (min, q) =>
                  Math.min(min, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2),
                Infinity,
              ),
            ),
          0,
        ) / from.length;
      best = Math.min(
        best,
        (distance(points, template) + distance(template, points)) / 2,
      );
    }
    // Ink length separates a simple loop from nested loops and complex seals.
    const templateLength = inkLength([RUNES[id].points]);
    const sourceSpan =
      Math.max(...RUNES[id].points.map((p) => p[0])) -
      Math.min(...RUNES[id].points.map((p) => p[0]));
    const spanY =
      Math.max(...RUNES[id].points.map((p) => p[1])) -
      Math.min(...RUNES[id].points.map((p) => p[1]));
    const ratio =
      length / span / (templateLength / Math.max(sourceSpan, spanY));
    const penalty = Math.max(0, Math.abs(Math.log(ratio)) - 0.3) * 0.12;
    ranked.push({
      id,
      distance: best + penalty,
      score: Math.max(0, 1 - (best + penalty) / 0.3),
    });
  }
  ranked.sort((a, b) => a.distance - b.distance);
  const best = ranked[0],
    next = ranked[1];
  if (best.distance > 0.105)
    return { ok: false, reason: "Rune not recognized. Check the spellbook." };
  if (next.distance - best.distance < 0.004)
    return {
      ok: false,
      reason: "Rune unclear. Add the missing details, then cast again.",
    };
  if (strokes.length > strokeLimit(best.id))
    return {
      ok: false,
      reason:
        SPELLS[best.id].name +
        " allows " +
        strokeLimit(best.id) +
        " line" +
        (strokeLimit(best.id) > 1 ? "s" : "") +
        ".",
    };
  if (!allowed.includes(best.id))
    return { ok: false, reason: "That card is not in your hand this round." };
  return { ...best, ok: true };
}

export const strokeLimit = (id) => {
  const tier = SPELLS[id]?.tier || 1;
  return tier < 3 ? 1 : tier === 3 ? 4 : tier === 4 ? 6 : 10;
};
