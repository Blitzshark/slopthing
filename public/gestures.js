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
  if (validDrawing(strokes)) {
    const keep = coveredInk(strokes).kept;
    strokes = keep.map((i) => strokes[i]);
  }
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

// Ink coverage is independent of how often a line is crossed or retraced.
function coveredInk(strokes) {
  const flat = strokes.flat(),
    normal = normalize(flat);
  let index = 0;
  const lines = strokes.map((line) => line.map(() => normal[index++])),
    cells = new Map(),
    seen = new Set();
  let distinctStrokes = 0,
    kept = [];
  for (const [lineIndex, line] of lines.entries()) {
    const own = new Map();
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        steps = Math.max(
          1,
          Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.018),
        );
      for (let j = 0; j <= steps; j++) {
        const u = j / steps,
          p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u],
          x = Math.round(p[0] / 0.025),
          y = Math.round(p[1] / 0.025);
        own.set(x + "," + y, { x, y, p });
      }
    }
    let novel = 0;
    for (const { x, y, p } of own.values()) {
      let overlaps = false;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          if (seen.has(x + dx + "," + (y + dy))) overlaps = true;
      if (!overlaps) novel++;
      cells.set(x + "," + y, p);
    }
    if (!distinctStrokes || novel > own.size * 0.2) {
      distinctStrokes++;
      kept.push(lineIndex);
    }
    for (const key of own.keys()) seen.add(key);
  }
  return { points: [...cells.values()], strokes: distinctStrokes, kept };
}
function spreadSample(points, count = 96) {
  if (points.length <= count) return points;
  const result = [points[0]],
    nearest = new Float64Array(points.length).fill(Infinity);
  let last = points[0];
  for (let i = 1; i < count; i++) {
    let best = -1,
      at = 0;
    for (let j = 0; j < points.length; j++) {
      const p = points[j],
        d = (p[0] - last[0]) ** 2 + (p[1] - last[1]) ** 2;
      nearest[j] = Math.min(nearest[j], d);
      if (nearest[j] > best) {
        best = nearest[j];
        at = j;
      }
    }
    last = points[at];
    result.push(last);
  }
  return result;
}
export function effectiveStrokeCount(strokes) {
  return validDrawing(strokes) ? coveredInk(strokes).strokes : 0;
}
const cloudTemplates = Object.fromEntries(
  SPELL_IDS.map((id) => [
    id,
    spreadSample(coveredInk([RUNES[id].points]).points),
  ]),
);
export function identifyDrawing(strokes, allowed = SPELL_IDS) {
  if (!validDrawing(strokes))
    return { ok: false, reason: "Draw a complete rune." };
  if (strokes.length !== 1)
    return { ok: false, reason: "Draw the rune in one continuous stroke." };
  const raw = strokes.flat(),
    xs = raw.map((p) => p[0]),
    ys = raw.map((p) => p[1]),
    span = Math.max(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    );
  if (span < 0.025 || inkLength(strokes) < 0.07)
    return { ok: false, reason: "Draw a larger rune." };
  const rawInk = coveredInk(strokes),
    rawWidth = (Math.max(...xs) - Math.min(...xs)) / span,
    rawHeight = (Math.max(...ys) - Math.min(...ys)) / span;
  if (
    rawInk.points.length / ((rawWidth / 0.025 + 1) * (rawHeight / 0.025 + 1)) >
    0.72
  )
    return { ok: false, reason: "Rune unclear. Draw its outline." };
  const radius = inkLength(strokes) / span > 8 ? 1 : 3;
  const smooth = strokes.map((line) =>
    line.length < 16
      ? line
      : line.map((p, i) => {
          if (i === 0 || i === line.length - 1) return p;
          const r = Math.min(radius, i, line.length - i - 1),
            part = line.slice(i - r, i + r + 1);
          return [
            part.reduce((n, p) => n + p[0], 0) / part.length,
            part.reduce((n, p) => n + p[1], 0) / part.length,
          ];
        }),
  );
  const coverage = coveredInk(smooth),
    input = spreadSample(coverage.points),
    ranked = [];
  // Reject a filled scribble, rather than penalizing repeated travel over valid lines.
  const width =
      Math.max(...input.map((p) => p[0])) - Math.min(...input.map((p) => p[0])),
    height =
      Math.max(...input.map((p) => p[1])) - Math.min(...input.map((p) => p[1]));
  if (
    coverage.points.length /
      Math.max(1, (width / 0.025 + 1) * (height / 0.025 + 1)) >
    0.68
  )
    return { ok: false, reason: "Rune unclear. Try drawing its outline." };
  for (const id of SPELL_IDS) {
    const tier = SPELLS[id].tier,
      template = cloudTemplates[id];
    let best = Infinity;
    const angles =
      tier >= 3
        ? [-0.65, -0.45, -0.25, 0, 0.25, 0.45, 0.65]
        : [-0.35, -0.18, 0, 0.18, 0.35];
    const distance = (from, to) => {
      const ds = from
        .map((p) =>
          Math.sqrt(
            to.reduce(
              (n, q) => Math.min(n, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2),
              Infinity,
            ),
          ),
        )
        .sort((a, b) => a - b);
      const n = Math.max(1, Math.floor(ds.length * 0.98));
      return ds.slice(0, n).reduce((a, b) => a + b, 0) / n;
    };
    for (const angle of angles) {
      const c = Math.cos(angle),
        s = Math.sin(angle),
        points = input.map(([x, y]) => [x * c - y * s, x * s + y * c]);
      const bounds = (cloud) => {
        const xs = cloud.map((p) => p[0]),
          ys = cloud.map((p) => p[1]);
        return [
          Math.min(...xs),
          Math.max(...xs),
          Math.min(...ys),
          Math.max(...ys),
        ];
      };
      const a = bounds(points),
        b = bounds(template);
      const clamp = (v) =>
        Math.max(tier >= 3 ? 0.65 : 0.85, Math.min(tier >= 3 ? 1.55 : 1.18, v));
      const sx = clamp((b[1] - b[0]) / Math.max(0.01, a[1] - a[0]));
      const sy = clamp((b[3] - b[2]) / Math.max(0.01, a[3] - a[2]));
      const fitted = points.map(([x, y]) => [
        (x - (a[0] + a[1]) / 2) * sx + (b[0] + b[1]) / 2,
        (y - (a[2] + a[3]) / 2) * sy + (b[2] + b[3]) / 2,
      ]);
      best = Math.min(
        best,
        (distance(points, template) + distance(template, points)) / 2,
        (distance(fitted, template) + distance(template, fitted)) / 2 + 0.018,
      );
    }
    ranked.push({ id, distance: best, score: Math.max(0, 1 - best / 0.35) });
  }
  ranked.sort((a, b) => a.distance - b.distance);
  // Preserve clearly recognizable unavailable runes. Rough sketches instead
  // resolve against the current hand, without an ambiguity rejection.
  const closest = ranked[0];
  if (!closest) return { ok: false, reason: "Draw a rune." };
  if (!allowed.includes(closest.id)) {
    const path = normalize(resample(raw, 96));
    const reference = normalize(resample(sampleRune(closest.id), 96));
    const exactDistance = Math.min(
      ...[path, [...path].reverse()].map(
        (points) =>
          points.reduce(
            (sum, p, i) =>
              sum + Math.hypot(p[0] - reference[i][0], p[1] - reference[i][1]),
            0,
          ) / points.length,
      ),
    );
    if (exactDistance < 0.025)
      return { ok: false, reason: "That card is not in your hand this round." };
  }
  const best = ranked.find((r) => allowed.includes(r.id));
  if (!best || best.distance > (SPELLS[best.id].tier >= 3 ? 0.3 : 0.22))
    return {
      ok: false,
      reason: "No matching card. Try the rune's general shape.",
    };
  if (coverage.strokes > strokeLimit(best.id))
    return {
      ok: false,
      reason:
        SPELLS[best.id].name +
        " allows " +
        strokeLimit(best.id) +
        " distinct lines.",
    };
  if (!allowed.includes(best.id))
    return { ok: false, reason: "That card is not in your hand this round." };
  return { ...best, ok: true, lines: coverage.strokes };
}

export const strokeLimit = () => 1;
