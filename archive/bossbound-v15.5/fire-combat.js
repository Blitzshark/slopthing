import { KITS, clamp, confine, zoneContains } from "./public/boss-shared.js";

export const FIRE_QTE_KEYS = ["KeyJ", "KeyK", "KeyL", "KeyU"];
export const FIRE_RULES = {
  rendDistance: 340,
  rendDuration: 0.28,
  rendBurn: 3,
  heatDuration: 8,
  windup: 1.8,
  ultimateLock: 2.55,
  ultimateDamage: 1200,
  ultimateBurn: 5,
};
const fx = (a, p, kind, data = {}) =>
  a.emit("firefx", {
    kind,
    owner: p.id,
    realm: p.realm || 0,
    x: p.x,
    y: p.y,
    angle: p.aim,
    color: KITS.ember.color,
    ...data,
  });
export const fireLocked = (p) => p.fireAction?.type === "incineration";
export function cancelFire(a, p) {
  p.fireAction = null;
  p.fireDash = null;
}

function field(a, p, kind, shape, damage, geometry = {}, duration = 0) {
  const f = {
    id: ++a.serial,
    fire: true,
    owner: p.id,
    realm: p.realm || 0,
    kit: "ember",
    kind,
    color: KITS.ember.color,
    shape,
    x: p.x,
    y: p.y,
    angle: p.aim,
    r: 230,
    spread: 0.95,
    damage,
    at: a.time,
    nextTick: a.time + (duration ? 0.5 : 0),
    until: a.time + (duration || 0.4),
    interval: 0.5,
    once: !duration,
    ...geometry,
  };
  a.fields.push(f);
  const owned = a.fields.filter((f) => f.fire && f.owner === p.id);
  if (owned.length > 16) {
    const old = new Set(owned.slice(0, owned.length - 16));
    a.fields = a.fields.filter((f) => !old.has(f));
  }
  return f;
}
function slash(a, p, damage = 170, level = 0, burn = true) {
  const geometry = { angle: p.aim, r: 230, spread: 0.95, level };
  field(a, p, "flame-rend", "cone", damage, geometry);
  if (burn)
    field(a, p, "fire-ground", "cone", 16, geometry, FIRE_RULES.rendBurn);
  fx(a, p, "flame-rend", { r: 230, level });
  p.castUntil = a.time + 0.35;
}
function dash(a, p, distance, duration, finish, level = 0) {
  const end = {
    x: p.x + Math.cos(p.aim) * distance,
    y: p.y + Math.sin(p.aim) * distance,
  };
  confine(end);
  p.fireDash = {
    x: p.x,
    y: p.y,
    x2: end.x,
    y2: end.y,
    started: a.time,
    until: a.time + duration,
    finish,
    level,
  };
  fx(a, p, "fire-dash", { x2: end.x, y2: end.y, life: duration + 0.18, level });
}
export function fireSkill(a, p, index) {
  if (p.fireAction) return false;
  if (index === 0) {
    p.fireAction = {
      type: "flame-rend",
      started: a.time,
      until: a.time + 0.65,
      realm: p.realm || 0,
    };
    dash(a, p, FIRE_RULES.rendDistance, FIRE_RULES.rendDuration, "rend");
  } else if (index === 1) {
    const point = a.aimPoint(p),
      dx = point.x - p.x,
      dy = point.y - p.y,
      d = Math.hypot(dx, dy) || 1;
    const x = p.x + (dx / d) * Math.min(350, d),
      y = p.y + (dy / d) * Math.min(350, d);
    field(a, p, "heat-wave", "circle", 20, { x, y, r: 315 });
    field(
      a,
      p,
      "heat-ground",
      "circle",
      10,
      { x, y, r: 315 },
      FIRE_RULES.heatDuration,
    );
    fx(a, p, "heat-wave", { x, y, r: 315 });
    p.castUntil = a.time + 0.5;
  } else {
    let steps = ["dash", "slash", "projectile", "dash", "slash", "projectile"];
    for (let i = steps.length - 1; i > 0; i--) {
      const j = Math.floor(a.random() * (i + 1));
      [steps[i], steps[j]] = [steps[j], steps[i]];
    }
    if (steps.join() === p.lastFireCombo) steps.push(steps.shift());
    p.lastFireCombo = steps.join();
    const count = a.random() < 0.5 ? 1 : 2;
    const qtes = Array.from({ length: count }, (_, i) => ({
      id: "fire-qte-" + ++a.serial,
      key: FIRE_QTE_KEYS[Math.floor(a.random() * FIRE_QTE_KEYS.length)],
      at: a.time + (i ? 2.65 : 1.3),
      opens: a.time + (i ? 1.9 : 0.55),
      result: null,
    }));
    p.fireAction = {
      type: "scorching-combo",
      started: a.time,
      until: a.time + 4.05,
      realm: p.realm || 0,
      steps,
      next: 0,
      qtes,
      hits: 0,
    };
    fx(a, p, "combo-start", { r: 110 });
  }
  return true;
}
export function fireUltimate(a, p) {
  if (p.fireAction) return false;
  p.fireAction = {
    type: "incineration",
    realm: p.realm || 0,
    started: a.time,
    blastAt: a.time + FIRE_RULES.windup,
    until: a.time + FIRE_RULES.ultimateLock,
    angle: p.aim,
    x: p.x,
    y: p.y,
    fired: false,
  };
  p.fireDash = null;
  p.guard = false;
  p.inv = 0;
  fx(a, p, "incineration-charge", { life: FIRE_RULES.windup, r: 130 });
  return true;
}
function finishQte(a, p, q, success) {
  q.result = success ? "hit" : "miss";
  if (success) p.fireAction.hits++;
  fx(a, p, success ? "combo-perfect" : "combo-miss", {
    level: p.fireAction.hits,
    r: success ? 125 : 65,
  });
}
export function answerFireQte(a, p, id, key) {
  const action = p?.fireAction;
  if (
    !action ||
    action.type !== "scorching-combo" ||
    p.down ||
    p.dead ||
    a.cinematic
  )
    return false;
  const q = action.qtes.find(
    (q) =>
      q.id === id && !q.result && a.time >= q.opens && a.time <= q.at + 0.24,
  );
  if (!q || !FIRE_QTE_KEYS.includes(key)) return false;
  const success = key === q.key && Math.abs(a.time - q.at) <= 0.24;
  finishQte(a, p, q, success);
  return success;
}
export function stepFire(a, p, dt) {
  const action = p.fireAction;
  if (!action) return;
  if (
    p.dead ||
    p.down ||
    a.phase !== "playing" ||
    (p.realm || 0) !== action.realm
  ) {
    cancelFire(a, p);
    return;
  }
  if (action.type === "incineration") {
    p.x = action.x;
    p.y = action.y;
    p.aim = action.angle;
    p.guard = false;
    if (!action.fired && a.time >= action.blastAt) {
      action.fired = true;
      const length = 820,
        geometry = {
          x: p.x + (Math.cos(p.aim) * length) / 2,
          y: p.y + (Math.sin(p.aim) * length) / 2,
          angle: p.aim,
          length,
          width: 220,
          noEnergy: true,
          r: length / 2,
        };
      field(
        a,
        p,
        "incineration-blast",
        "beam",
        FIRE_RULES.ultimateDamage,
        geometry,
      );
      field(
        a,
        p,
        "incineration-ground",
        "beam",
        24,
        geometry,
        FIRE_RULES.ultimateBurn,
      );
      fx(a, p, "incineration-blast", {
        ...geometry,
        originX: p.x,
        originY: p.y,
        life: 0.8,
      });
    }
  } else {
    if (action.type === "scorching-combo") {
      for (const q of action.qtes)
        if (!q.result) {
          if (p.bot && a.time >= q.at) finishQte(a, p, q, a.random() < 0.7);
          else if (a.time > q.at + 0.24) finishQte(a, p, q, false);
        }
      if (
        action.next < action.steps.length &&
        a.time >= action.started + 0.25 + action.next * 0.64
      ) {
        const step = action.steps[action.next++],
          level = action.hits,
          power = 1 + level * 0.35;
        if (step === "dash") dash(a, p, 145, 0.18, "combo", level);
        else if (step === "slash") slash(a, p, 80 * power, level, false);
        else {
          a.projectile(p, 70 * power, 860, 3, p.aim, "fire-blade");
          a.projectiles.at(-1).level = level;
          fx(a, p, "fire-projectile", { r: 100, level });
        }
        p.castUntil = a.time + 0.35;
      }
    }
    if (p.fireDash) {
      const d = p.fireDash,
        progress = clamp((a.time - d.started) / (d.until - d.started), 0, 1),
        t = 1 - (1 - progress) ** 2;
      p.x = d.x + (d.x2 - d.x) * t;
      p.y = d.y + (d.y2 - d.y) * t;
      if (progress >= 1) {
        p.fireDash = null;
        if (d.finish === "rend") slash(a, p);
        else slash(a, p, 55 * (1 + (action.hits || 0) * 0.35), d.level, false);
      }
    }
  }
  if (a.time >= action.until) cancelFire(a, p);
}
export function stepFireField(a, f) {
  const p = a.players.get(f.owner);
  if (!p || (p.realm || 0) !== f.realm || a.time > f.until + 0.02) {
    f.done = true;
    return;
  }
  if (f.done || a.time < f.nextTick) return;
  const energy = p.energy;
  for (const t of a.targets(p))
    if (zoneContains(f, t)) a.hit(t, f.damage, p.id);
  if (f.noEnergy) p.energy = Math.min(p.energy, energy);
  f.nextTick += f.interval;
  if (f.once) f.done = true;
}
export function fireSnapshot(p, time) {
  const s = p.fireAction;
  if (!s) return null;
  const qte = s.qtes?.find(
    (q) => !q.result && time >= q.opens && time <= q.at + 0.24,
  );
  return {
    type: s.type,
    started: s.started,
    until: s.until,
    blastAt: s.blastAt,
    angle: s.angle,
    realm: s.realm,
    hits: s.hits || 0,
    next: s.next,
    total: s.steps?.length,
    qte: qte
      ? { id: qte.id, key: qte.key, at: qte.at, opens: qte.opens }
      : null,
  };
}
