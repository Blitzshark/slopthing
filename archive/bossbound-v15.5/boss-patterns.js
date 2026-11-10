import { W, H, BOSSES, clamp } from "./public/boss-shared.js";
const TAU = Math.PI * 2;

export const MINION_TYPES = {
  ember: "ember-guard",
  frost: "crystal",
  storm: "storm-mote",
  eclipse: "rift-hound",
  thorn: "sporeling",
  iron: "drone",
  tide: "reef-guard",
  sand: "sand-shade",
};

export function stepMinion(a, e, p, dt) {
  const kind =
      Object.keys(MINION_TYPES).find((k) => MINION_TYPES[k] === e.type) ||
      a.boss.id,
    color = BOSSES.find((b) => b.id === kind).color,
    angle = Math.atan2(p.y - e.y, p.x - e.x),
    distance = Math.hypot(p.x - e.x, p.y - e.y),
    slow = e.frozenUntil > a.time ? 0.25 : 1;
  let speed =
    {
      "ember-guard": 105,
      "rift-hound": 130,
      sporeling: 45,
      drone: 70,
      "reef-guard": 95,
      "sand-shade": 65,
      "storm-mote": 95,
      crystal: 0,
    }[e.type] ?? 65;
  let direction = angle;
  if (e.type === "storm-mote" || e.type === "drone") {
    direction += distance < 230 ? 1.6 : 0.45;
  }
  if (e.type === "sporeling" && distance < 190) speed = 0;
  e.vx = Math.cos(direction) * speed * slow;
  e.vy = Math.sin(direction) * speed * slow;
  e.x = clamp(e.x + e.vx * dt, 210, W - 210);
  e.y = clamp(e.y + e.vy * dt, 220, H - 200);
  if (distance < 70 && (e.meleeAt || 0) < a.time) {
    a.zone("circle", e.x, e.y, {
      realm: e.realm || 0,
      kind,
      r: 90,
      at: a.time + 0.65,
      damage: e.type === "rift-hound" ? 22 : 16,
      repeat: true,
    });
    e.meleeAt = a.time + 2.2;
  }
  e.attack -= dt;
  if (e.attack > 0) return;
  e.attack =
    {
      crystal: 2.8,
      sporeling: 3.2,
      drone: 2.5,
      "storm-mote": 2.2,
      "sand-shade": 3.5,
    }[e.type] || 2.6;
  e.castUntil = a.time + 0.6;
  if (e.type === "ember-guard" || e.type === "rift-hound") return;
  if (e.type === "sporeling") {
    a.zone("circle", p.x, p.y, {
      realm: e.realm || 0,
      kind,
      r: 75,
      at: a.time + 1.2,
      damage: 15,
    });
    return;
  }
  const offsets = e.type === "crystal" ? [-0.12, 0.12] : [0];
  for (const offset of offsets)
    a.queueEnemyShot(
      {
        id: ++a.serial,
        x: e.x,
        y: e.y,
        vx: Math.cos(angle + offset) * (e.type === "drone" ? 300 : 210),
        vy: Math.sin(angle + offset) * (e.type === "drone" ? 300 : 210),
        life: 3,
        damage: 16,
        enemy: true,
        realm: e.realm || 0,
        kind,
        color,
      },
      0.7,
    );
}

// Each boss has its own eight choices. Geometry helpers share collision rules,
// but attack placement, timing, movement and safe-space rules belong to the boss.
export function bossPattern(a, b, p, n, live) {
  const phase = b.phase,
    color = BOSSES[a.stage].color,
    angle = b.angle;
  const zone = (shape, x, y, opts = {}) =>
    a.zone(shape, clamp(x, 210, W - 210), clamp(y, 220, H - 200), opts);
  const circle = (x, y, r, delay, damage = 28, opts = {}) =>
    zone("circle", x, y, { r, at: a.time + delay, damage, ...opts });
  const beam = (x, y, direction, length, width, delay, damage = 30) =>
    zone("beam", x, y, {
      angle: direction,
      length,
      width,
      at: a.time + delay,
      damage,
    });
  const cone = (direction, delay, r = 450, spread = 0.6, damage = 34) =>
    zone("cone", b.x, b.y, {
      angle: direction,
      r,
      spread,
      at: a.time + delay,
      damage,
    });
  const shot = (x, y, direction, speed = 340, delay = 0.6) =>
    a.queueEnemyShot(
      {
        id: ++a.serial,
        x,
        y,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        life: 3.4,
        damage: 24,
        enemy: true,
        kind: b.id,
        color,
      },
      delay,
    );
  const fan = (x, y, direction, count, spread, speed = 340, delay = 0.6) => {
    for (let i = 0; i < count; i++)
      shot(x, y, direction + (i - (count - 1) / 2) * spread, speed, delay);
  };
  const heavy = (delay = 1.12, r = 145) =>
    circle(p.x, p.y, r, delay, 85 + phase * 7, {
      trackTarget: p.id,
      lockAt: a.time + delay - 0.18,
      dodgeOnly: true,
    });
  const summon = (type, count = 2) => {
    for (let i = 0; i < count && a.adds.length < 6; i++) {
      const t = (i * TAU) / count;
      a.adds.push({
        id: "sentinel" + ++a.serial,
        type,
        x: clamp(b.x + Math.cos(t) * 240, 220, W - 220),
        y: clamp(b.y + Math.sin(t) * 240, 240, H - 220),
        hp: type === "crystal" ? 120 : 85,
        maxHp: type === "crystal" ? 120 : 85,
        attack: 1.6 + i * 0.3,
      });
    }
  };
  const warp = (x, y) => {
    const old = { x: b.x, y: b.y };
    b.x = clamp(x, 240, W - 240);
    b.y = clamp(y, 250, H - 220);
    a.emit("blink", { ...old, x2: b.x, y2: b.y, color });
  };
  b.action = n;
  b.actionAt = a.time;
  b.actionUntil = a.time + 1.4;
  if (b.id === "ember") {
    if (n === 0) {
      cone(angle - 0.45, 0.8, 430, 0.45);
      cone(angle + 0.5, 1.25, 470, 0.5);
    }
    if (n === 1) fan(b.x, b.y, angle, 5, 0.13, 350);
    if (n === 2) {
      heavy();
      cone(angle, 1.45, 520, 0.32, 43);
    }
    if (n === 3) {
      for (let i = 0; i < 4; i++)
        beam(
          b.x + Math.cos(angle) * (180 + i * 130),
          b.y + Math.sin(angle) * (180 + i * 130),
          angle + Math.PI / 2,
          220,
          70,
          0.85 + i * 0.16,
        );
    }
    if (n === 4) {
      beam(
        (b.x + p.x) / 2,
        (b.y + p.y) / 2,
        angle,
        Math.hypot(p.x - b.x, p.y - b.y) + 100,
        100,
        0.85,
      );
      b.charge = { x: p.x, y: p.y, at: a.time + 1 };
    }
    if (n === 5) summon("ember-guard", Math.min(3, 1 + phase));
    if (n === 6) {
      for (let i = -1; i <= 1; i++)
        circle(p.x + i * 230, p.y, 120, 1.35 + Math.abs(i) * 0.2, 36);
    }
    if (n === 7) {
      for (let i = 0; i < 5; i++)
        circle(
          b.x + Math.cos(angle) * i * 145,
          b.y + Math.sin(angle) * i * 145,
          105,
          1 + i * 0.2,
          35,
        );
    }
  } else if (b.id === "frost") {
    if (n === 0) {
      for (let i = -1; i <= 1; i++)
        beam(p.x + i * 210, p.y, Math.PI / 2, 1100, 75, 1 + Math.abs(i) * 0.2);
    }
    if (n === 1) {
      for (const side of [-1, 1])
        fan(
          b.x + side * 180,
          b.y - 40,
          Math.atan2(p.y - b.y, p.x - b.x - side * 180),
          3,
          0.11,
          310,
        );
    }
    if (n === 2) {
      for (let i = 0; i < 6; i++) {
        const t = (i * TAU) / 6;
        circle(p.x + Math.cos(t) * 240, p.y + Math.sin(t) * 240, 95, 1.1, 30);
      }
      heavy(1.65, 105);
    }
    if (n === 3) {
      for (let i = -2; i <= 2; i++)
        circle(p.x + i * 150, p.y, 66, 0.8 + Math.abs(i) * 0.18);
    }
    if (n === 4) {
      for (let i = 0; i < 4; i++)
        circle(p.x, p.y + (i - 1) * 155, 80, 0.8 + i * 0.24);
    }
    if (n === 5) summon("crystal", Math.min(3, 1 + phase));
    if (n === 6) {
      circle(b.x, b.y, 390, 1.7, 42);
      for (const s of [-1, 1]) circle(b.x + s * 500, b.y, 105, 2.1, 30);
    }
    if (n === 7) {
      for (let i = 0; i < 6; i++) {
        const t = (i * TAU) / 6;
        beam(
          b.x + Math.cos(t) * 320,
          b.y + Math.sin(t) * 320,
          t,
          420,
          88,
          1.2 + (i % 2) * 0.45,
          37,
        );
      }
    }
  } else if (b.id === "storm") {
    if (n === 0) {
      for (let i = 0; i < 3; i++)
        circle(
          p.x + Math.cos(angle) * i * 115,
          p.y + Math.sin(angle) * i * 115,
          70,
          0.8 + i * 0.27,
        );
    }
    if (n === 1) fan(b.x, b.y, angle, 4, 0.23, 400);
    if (n === 2) {
      heavy(1.16, 125);
      for (const side of [-1, 1])
        beam(p.x + side * 260, p.y, Math.PI / 2, 850, 55, 1.65);
    }
    if (n === 3) {
      for (let i = 0; i < 3; i++)
        beam(b.x, b.y, angle + (i - 1) * 0.5, 1400, 55, 0.9 + i * 0.25);
    }
    if (n === 4) {
      const old = { x: b.x, y: b.y };
      warp(
        p.x + Math.cos(angle + 1.6) * 320,
        p.y + Math.sin(angle + 1.6) * 320,
      );
      beam(
        (old.x + b.x) / 2,
        (old.y + b.y) / 2,
        Math.atan2(b.y - old.y, b.x - old.x),
        Math.hypot(b.x - old.x, b.y - old.y),
        105,
        1,
      );
    }
    if (n === 5) summon("storm-mote");
    if (n === 6) {
      for (let i = -2; i <= 2; i++)
        if (i !== 0)
          beam(
            p.x + i * 200,
            p.y,
            Math.PI / 2,
            1600,
            100,
            1.3 + Math.abs(i) * 0.2,
          );
    }
    if (n === 7) {
      for (let i = 0; i < 4; i++)
        circle(
          p.x + (i % 2 ? 220 : -220),
          p.y + (i < 2 ? -180 : 180),
          135,
          1 + i * 0.25,
          38,
        );
      beam(p.x, p.y, angle, 1700, 80, 2.15);
    }
  } else if (b.id === "eclipse") {
    if (n === 0) {
      circle(p.x - 180, p.y - 70, 120, 1.2);
      circle(p.x + 180, p.y + 70, 120, 1.5);
    }
    if (n === 1) {
      for (const side of [-1, 1]) {
        const x = p.x + side * 500,
          y = p.y - 200;
        fan(x, y, Math.atan2(p.y - y, p.x - x), 3, 0.16, 300, 0.85);
      }
    }
    if (n === 2) {
      circle(p.x, p.y, 120, 0.85, 0, { decoy: true });
      heavy(1.45, 190);
    }
    if (n === 3) {
      for (const side of [-1, 1])
        beam(p.x + side * 250, p.y, angle + side * 0.65, 1150, 80, 1.1);
    }
    if (n === 4) {
      const old = { x: b.x, y: b.y };
      warp(p.x - 350, p.y + 140);
      circle(old.x, old.y, 170, 1);
      cone(Math.atan2(p.y - b.y, p.x - b.x), 1.3, 480, 0.7);
    }
    if (n === 5) summon("rift-hound");
    if (n === 6) {
      for (let i = 0; i < 3; i++)
        circle(
          p.x + (i - 1) * 250,
          p.y + (i % 2) * 180,
          145,
          1.4 + i * 0.25,
          36,
        );
    }
    if (n === 7) {
      for (let i = 0; i < 4; i++) {
        const t = angle + (i * TAU) / 4;
        const x = p.x + Math.cos(t) * 430,
          y = p.y + Math.sin(t) * 430;
        beam((x + p.x) / 2, (y + p.y) / 2, t, 700, 95, 1 + i * 0.4, 38);
      }
    }
  } else if (b.id === "thorn") {
    if (n === 0) {
      const dx = Number(p.input.right) - Number(p.input.left),
        dy = Number(p.input.down) - Number(p.input.up);
      for (let i = 0; i < 4; i++)
        circle(p.x + dx * i * 95, p.y + dy * i * 95, 68, 0.8 + i * 0.3, 24);
    }
    if (n === 1) {
      for (let i = 0; i < 5; i++) {
        const t = angle + (i - 2) * 0.32;
        shot(
          b.x + Math.cos(t) * 140,
          b.y + Math.sin(t) * 140,
          t,
          270,
          0.7 + Math.abs(i - 2) * 0.12,
        );
      }
    }
    if (n === 2) {
      for (let i = 0; i < 5; i++) {
        const t = (i * TAU) / 5;
        circle(p.x + Math.cos(t) * 195, p.y + Math.sin(t) * 195, 65, 1.1);
      }
      heavy(1.8, 120);
    }
    if (n === 3) {
      beam(p.x, p.y, angle + Math.PI / 2, 900, 105, 1.1);
    }
    if (n === 4) {
      circle(b.x, b.y, 140, 0.8);
      warp(p.x + 330, p.y - 60);
      circle(b.x, b.y, 145, 1.4);
    }
    if (n === 5) summon("sporeling", 3);
    if (n === 6) {
      for (let i = 0; i < 3; i++)
        cone(angle + (i - 1) * 1.3, 1.2, 700, 0.38, 35);
    }
    if (n === 7) {
      for (let i = 0; i < 6; i++) {
        const t = (i * TAU) / 6;
        beam(
          b.x + Math.cos(t) * 300,
          b.y + Math.sin(t) * 300,
          t,
          600,
          85,
          1.1 + (i % 2) * 0.45,
          34,
        );
      }
    }
  } else if (b.id === "iron") {
    if (n === 0) {
      cone(angle, 0.95, 420, 0.85, 42);
      circle(p.x, p.y, 95, 1.65);
    }
    if (n === 1) fan(b.x, b.y, angle, 7, 0.085, 430);
    if (n === 2) {
      heavy(1.25, 160);
      for (let i = 0; i < 3; i++)
        circle(
          b.x + Math.cos(angle) * i * 180,
          b.y + Math.sin(angle) * i * 180,
          110,
          1.5 + i * 0.25,
          32,
        );
    }
    if (n === 3)
      beam(
        b.x + Math.cos(angle) * 600,
        b.y + Math.sin(angle) * 600,
        angle,
        1500,
        105,
        1.25,
        46,
      );
    if (n === 4) {
      beam(
        (b.x + p.x) / 2,
        (b.y + p.y) / 2,
        angle,
        Math.hypot(p.x - b.x, p.y - b.y) + 160,
        135,
        0.85,
      );
      b.charge = { x: p.x, y: p.y, at: a.time + 1 };
    }
    if (n === 5) summon("drone");
    if (n === 6) {
      for (let i = 0; i < 6; i++)
        circle(
          p.x + ((i % 3) - 1) * 210,
          p.y + (i < 3 ? -180 : 180),
          105,
          1 + i * 0.17,
          32,
        );
    }
    if (n === 7) {
      for (let i = 0; i < 5; i++)
        beam(
          p.x + (i - 2) * 210,
          p.y,
          Math.PI / 2,
          2100,
          100,
          1 + i * 0.18,
          39,
        );
    }
  } else if (b.id === "tide") {
    if (n === 0) {
      for (let i = -1; i <= 1; i++)
        circle(p.x + i * 200, p.y, 85, 1 + Math.abs(i) * 0.25);
    }
    if (n === 1) {
      fan(b.x - 180, b.y, angle - 0.12, 3, 0.12, 290);
      fan(b.x + 180, b.y, angle + 0.12, 3, 0.12, 290, 0.9);
    }
    if (n === 2) {
      for (let i = 0; i < 3; i++)
        beam(p.x, p.y + (i - 1) * 220, 0, 1450, 100, 0.9 + i * 0.4, 30);
    }
    if (n === 3) beam(p.x, p.y, angle, 1800, 210, 1.2, 32);
    if (n === 4) {
      circle(p.x, p.y, 175, 1.4, 43);
      b.charge = { x: p.x, y: p.y, at: a.time + 1.4 };
    }
    if (n === 5) summon("reef-guard");
    if (n === 6) {
      for (const s of [-1, 1]) beam(p.x, p.y + s * 250, 0, 1450, 180, 1.8, 39);
    }
    if (n === 7) {
      for (let i = 0; i < 4; i++)
        beam(p.x, p.y + (i - 1.5) * 230, 0, 2400, 130, 1.1 + i * 0.35, 35);
    }
  } else if (b.id === "sand") {
    if (n === 0) {
      for (let i = 0; i < 3; i++)
        circle(p.x + (i - 1) * 210, p.y, 90, 1.2, i === 1 ? 35 : 0, {
          decoy: i !== 1,
        });
    }
    if (n === 1) {
      for (let i = 0; i < 5; i++)
        shot(
          p.x + (i - 2) * 130,
          p.y - 600,
          Math.PI / 2,
          410,
          0.7 + Math.abs(i - 2) * 0.13,
        );
    }
    if (n === 2) {
      circle(p.x - 220, p.y, 130, 0.9, 0, { decoy: true });
      circle(p.x + 220, p.y, 130, 0.9, 0, { decoy: true });
      heavy(1.5, 150);
    }
    if (n === 3) {
      warp(p.x + 450, p.y - 200);
      beam(
        (b.x + p.x) / 2,
        (b.y + p.y) / 2,
        Math.atan2(p.y - b.y, p.x - b.x),
        1200,
        60,
        1,
      );
    }
    if (n === 4) {
      const x = p.x,
        y = p.y;
      for (let i = 0; i < 3; i++)
        circle(x + (i - 1) * 260, y + (i % 2) * 180, 115, 1.05 + i * 0.32, 30);
    }
    if (n === 5) summon("sand-shade");
    if (n === 6) {
      for (let i = -1; i <= 1; i++)
        circle(p.x + i * 250, p.y + (i === 0 ? 180 : 0), 140, 1.8, 35);
    }
    if (n === 7) {
      for (let i = 0; i < 4; i++)
        beam(
          p.x + (i - 1.5) * 210,
          p.y,
          Math.PI / 2 + (i % 2 ? -0.35 : 0.35),
          1100,
          65,
          1 + i * 0.36,
          36,
        );
    }
  }
}
