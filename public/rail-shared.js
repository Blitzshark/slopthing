export const WORLD_H = 1080,
  TRACK_Y = 650,
  WORLD_W = 9000;
export const COLORS = [
  "#e9b56c",
  "#6ec6bb",
  "#e18a85",
  "#a4a0d4",
  "#9db875",
  "#7eadd5",
];
export const WEAPONS = {
  revolver: {
    name: "Revolver",
    clip: 6,
    damage: 29,
    cooldown: 0.32,
    reload: 1.15,
    speed: 1100,
    spread: 0.025,
    pellets: 1,
    range: 760,
  },
  rifle: {
    name: "Repeater",
    clip: 9,
    damage: 40,
    cooldown: 0.42,
    reload: 1.6,
    speed: 1400,
    spread: 0.018,
    pellets: 1,
    range: 1100,
  },
  shotgun: {
    name: "Coach gun",
    clip: 2,
    damage: 15,
    cooldown: 0.85,
    reload: 1.7,
    speed: 1050,
    spread: 0.25,
    pellets: 6,
    range: 430,
  },
};
export const ITEM_INFO = {
  coal: { name: "Coal sack", color: "#9ba3b3" },
  ammo: { name: "Ammunition", color: "#d5a767" },
  scrap: { name: "Repair parts", color: "#90b0b1" },
  medkit: { name: "Medical kit", color: "#e29b88" },
  money: { name: "Silver dollars", color: "#ead392" },
  rifle: { name: "Repeater", color: "#d9ae71" },
  shotgun: { name: "Coach gun", color: "#c3ada1" },
};
export const DEFAULT_BINDS = {
  up: "KeyW",
  down: "KeyS",
  left: "KeyA",
  right: "KeyD",
  fire: "Mouse0",
  interact: "KeyE",
  reload: "KeyR",
  heal: "KeyQ",
  repair: "KeyF",
  fuel: "KeyG",
  sprint: "ShiftLeft",
};
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function randomSource(seed) {
  let n = seed >>> 0;
  return () => {
    n += 0x6d2b79f5;
    let t = n;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function cleanInput(v) {
  if (!v || typeof v !== "object") v = {};
  const out = {};
  for (const k of Object.keys(DEFAULT_BINDS)) out[k] = !!v[k];
  out.aim = Number.isFinite(v.aim) ? v.aim : 0;
  out.slot = Number.isInteger(v.slot) && v.slot >= 0 && v.slot < 3 ? v.slot : 0;
  return out;
}
export function segmentHit(a, b, r) {
  let lo = 0,
    hi = 1;
  for (const [s, d, m, M] of [
    [a.x, b.x - a.x, r.x, r.x + r.w],
    [a.y, b.y - a.y, r.y, r.y + r.h],
  ]) {
    if (Math.abs(d) < 1e-8) {
      if (s < m || s > M) return null;
    } else {
      let t = (m - s) / d,
        u = (M - s) / d;
      if (t > u) [t, u] = [u, t];
      lo = Math.max(lo, t);
      hi = Math.min(hi, u);
      if (lo > hi) return null;
    }
  }
  return lo;
}
export function moveBody(p, dx, dy, colliders, r = 15) {
  for (const [x, y] of [
    [dx, 0],
    [0, dy],
  ]) {
    p.x += x;
    p.y += y;
    for (const b of colliders) {
      const nx = clamp(p.x, b.x, b.x + b.w),
        ny = clamp(p.y, b.y, b.y + b.h),
        vx = p.x - nx,
        vy = p.y - ny,
        d = Math.hypot(vx, vy);
      if (d < r) {
        if (d > 0) {
          p.x += (vx / d) * (r - d);
          p.y += (vy / d) * (r - d);
        } else if (x) p.x = x > 0 ? b.x - r : b.x + b.w + r;
        else if (y) p.y = y > 0 ? b.y - r : b.y + b.h + r;
      }
    }
    p.x = clamp(p.x, 25, WORLD_W - 25);
    p.y = clamp(p.y, 35, WORLD_H - 35);
  }
}
const stops = [
  "Cinder Depot",
  "Mercy Crossing",
  "Saints Hollow",
  "Blackwater Mine",
  "Widow's Rest",
  "The Last Gate",
];
export function makeWorld(seed) {
  const rand = randomSource(seed),
    buildings = [],
    props = [],
    colliders = [],
    loot = [],
    stations = [];
  let id = 0;
  const item = (type, x, y, cost = 0) =>
    loot.push({ id: "loot" + id++, type, x, y, cost });
  for (let i = 0; i < 6; i++) {
    const x = 480 + i * 1520;
    stations.push({
      x,
      name: stops[i],
      index: i,
      biome: ["grassland", "desert", "graveyard", "quarry", "marsh", "ruins"][
        i
      ],
    });
    const count = i === 0 ? 3 : 5;
    for (let j = 0; j < count; j++) {
      const bx = x - 340 + (j % 3) * 240 + (rand() - 0.5) * 32,
        by = j < 3 ? 210 : 820,
        w = 185 + rand() * 35,
        h = j < 3 ? 170 : 150,
        type = ["saloon", "store", "clinic", "chapel", "workshop"][(j + i) % 5];
      const b = {
        id: "house" + id++,
        x: bx,
        y: by,
        w,
        h,
        type,
        color: ["#887568", "#667e7e", "#8a716f", "#767382", "#8b7c5b"][
          Math.floor(rand() * 5)
        ],
      };
      buildings.push(b);
      // Walk-in rooms with a wide opening facing the track.
      const t = 12,
        door = 65;
      colliders.push(
        { x: bx, y: by, w: t, h },
        { x: bx + w - t, y: by, w: t, h },
      );
      if (j < 3) {
        colliders.push(
          { x: bx, y: by, w, h: t },
          { x: bx, y: by + h - t, w: (w - door) / 2, h: t },
          { x: bx + (w + door) / 2, y: by + h - t, w: (w - door) / 2, h: t },
        );
      } else {
        colliders.push(
          { x: bx, y: by + h - t, w, h: t },
          { x: bx, y: by, w: (w - door) / 2, h: t },
          { x: bx + (w + door) / 2, y: by, w: (w - door) / 2, h: t },
        );
      }
      const furniture = {
        x: j < 3 ? bx + 28 : bx + w - 70,
        y: j < 3 ? by + 30 : by + 102,
        w: 50,
        h: 30,
      };
      props.push({
        id: "furniture" + id++,
        type: j % 2 ? "cabinet" : "table",
        ...furniture,
      });
      colliders.push({ ...furniture });
      const types =
        j === 0
          ? ["coal", "ammo", "scrap"]
          : j === 1
            ? ["medkit", "money", i % 2 ? "rifle" : "shotgun"]
            : ["coal", "ammo", "scrap"];
      for (let k = 0; k < 3; k++)
        item(
          types[k],
          bx + 55 + (k % 2) * 65,
          by + 90 + Math.floor(k / 2) * 32,
        );
    }
    for (let j = 0; j < 13; j++) {
      const px = x - 500 + rand() * 1200,
        py = rand() < 0.5 ? 55 + rand() * 115 : 400 + rand() * 110;
      if (Math.abs(px - x) < 380 && py > 400) continue;
      const choices = [
        ["cactus", "rock", "barrel", "crate", "bones"],
        ["cactus", "wagon", "barrel", "rock", "bones"],
        ["grave", "deadtree", "grave", "rock", "bones"],
        ["ore", "minecart", "barrel", "rock", "crate"],
        ["reeds", "deadtree", "reeds", "rock", "wagon"],
        ["obelisk", "grave", "rock", "bones", "crate"],
      ][i];
      const type = choices[Math.floor(rand() * choices.length)];
      const p = {
        id: "prop" + id++,
        type,
        x: px,
        y: py,
        w: type === "rock" ? 45 : 25,
        h: 28,
      };
      props.push(p);
      if (type === "rock" || type === "crate" || type === "barrel")
        colliders.push({ x: px - 14, y: py - 12, w: p.w, h: p.h });
    }
    item("coal", x - 50, 560);
    item("scrap", x + 30, 555);
    item("ammo", x + 100, 550);
  }
  return { seed, buildings, props, colliders, loot, stations };
}
export function onTrain(p, t, pad = 0) {
  return Math.abs(p.x - t.x) < 235 + pad && Math.abs(p.y - TRACK_Y) < 56 + pad;
}
export function nearEngine(p, t) {
  return Math.hypot(p.x - (t.x + 155), p.y - TRACK_Y) < 115;
}
