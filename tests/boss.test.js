import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import { Progress } from "../progress.js";
import { createGameServer } from "../server.js";
import {
  KITS,
  DEFAULT_KITS,
  BOSSES,
  cleanInput,
  zoneContains,
} from "../public/boss-shared.js";
const advance = (a, t) => {
  for (let i = 0; i < t; i += 1 / 60) a.step(1 / 60);
};
function solo(kit = "swordsman") {
  const a = new Arena({
    tutorials: false,
    randomObjectives: false,
    objectiveDelay: 0,
    cinematics: false,
    slots: 1,
    botFill: false,
  });
  const p = a.join("p", "Hero");
  p.kit = kit;
  a.spawn(p);
  a.cinematic = null;
  a.boss.inv = 0;
  a.boss.attackTimer = 99;
  a.encounter.expose(a);
  return [a, p];
}
test("three defaults and eight earned kits have distinct complete movesets", () => {
  assert.equal(DEFAULT_KITS.length, 3);
  assert.equal(Object.keys(KITS).length, 11);
  for (const k of Object.values(KITS)) {
    assert.equal(k.skills.length, 3);
    assert.ok(k.ultimate.name);
    assert.ok(k.hp > 0);
    for (const s of k.skills) assert.ok(s.cooldown > 0);
  }
  assert.ok(KITS.defender.hp > KITS.magician.hp);
  assert.equal(KITS.magician.ranged, true);
});
test("bot filling respects party size and replaces departing players", () => {
  const a = new Arena({
    tutorials: false,
    randomObjectives: false,
    objectiveDelay: 0,
    cinematics: false,
    slots: 6,
  });
  assert.equal(a.players.size, 6);
  a.join("a");
  assert.equal(a.players.size, 6);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 5);
  a.remove("a");
  assert.equal(a.players.size, 6);
});
test("locked forms and swaps during introductions are rejected", () => {
  const a = new Arena({
    tutorials: false,
    randomObjectives: false,
    objectiveDelay: 0,
    cinematics: false,
    slots: 1,
    botFill: false,
    waiting: true,
  });
  const p = a.join("p");
  assert.equal(a.equip("p", "ember"), false);
  p.unlocks = ["ember"];
  assert.equal(a.equip("p", "ember"), true);
  a.start();
  assert.equal(a.equip("p", "defender"), false);
});
test("basic melee attacks have direction and cooldown, abilities cannot be spammed", () => {
  const [a, p] = solo();
  p.x = 600;
  p.y = 500;
  p.aim = 0;
  a.boss.x = 690;
  a.boss.y = 500;
  const hp = a.boss.hp;
  a.attack(p);
  assert.ok(a.boss.hp < hp);
  const next = a.boss.hp;
  a.attack(p);
  assert.equal(a.boss.hp, next);
  assert.equal(a.skill(p, 1), true);
  assert.equal(a.skill(p, 1), false);
  assert.ok(p.cooldowns[1] > 0);
});
test("ranged projectiles visibly travel before applying damage", () => {
  const [a, p] = solo("magician");
  p.x = 700;
  p.y = 720;
  p.aim = -Math.PI / 2;
  a.boss.x = 700;
  a.boss.y = 400;
  const hp = a.boss.hp;
  a.attack(p);
  assert.equal(a.boss.hp, hp);
  assert.ok(a.projectiles.length);
  advance(a, 0.6);
  assert.ok(a.boss.hp < hp);
});
test("defender guard and party shields reduce damage and support teammates", () => {
  const [a, p] = solo("defender");
  p.inv = 0;
  p.aim = 0;
  p.guard = true;
  const hp = p.hp;
  a.damage(p, 50, { x: p.x + 100, y: p.y });
  assert.ok(p.hp > hp - 15);
  p.energy = 100;
  p.hp = 50;
  assert.equal(a.ultimate(p), true);
  assert.ok(p.shield >= 100);
  assert.ok(p.hp > 50);
  assert.equal(p.energy, 0);
});
test("dash consumes stamina, protects briefly, and does not retrigger while held", () => {
  const [a, p] = solo();
  const x = p.x;
  p.input = cleanInput({ right: true, dash: true });
  a.step(1 / 60);
  assert.ok(p.x > x + 200);
  assert.ok(p.stamina < 65);
  assert.ok(p.inv > 0);
  const after = p.x;
  a.step(1 / 60);
  assert.ok(p.x - after < 10);
});
test("all eight bosses produce eight named choices, warned shots and bounded summons", () => {
  for (let stage = 0; stage < BOSSES.length; stage++) {
    const [a] = solo();
    a.stage = stage;
    a.beginBoss();
    a.cinematic = null;
    a.boss.inv = 0;
    a.encounter.expose(a);
    for (let i = 0; i < 8; i++) {
      a.boss.nextAttack = i;
      a.bossAttack();
    }
    assert.equal(
      new Set(a.events.filter((e) => e.type === "bossmove").map((e) => e.name))
        .size,
      8,
    );
    assert.ok(a.zones.some((z) => z.shape === "beam"));
    assert.ok(a.zones.every((z) => z.shape !== "donut"));
    assert.equal(a.projectiles.filter((q) => q.enemy).length, 0);
    assert.ok(a.pendingShots.length > 0 && a.pendingShots.length <= 24);
    assert.ok(a.zones.some((z) => z.warningOnly));
    assert.ok(a.adds.length);
  }
});
test("phase transitions occur at health thresholds and clear overlapping enemy patterns", () => {
  const [a] = solo();
  a.boss.hp = a.boss.maxHp * 0.3;
  a.projectiles.push({
    enemy: true,
    x: 500,
    y: 500,
    vx: 0,
    vy: 0,
    life: 9,
    damage: 1,
  });
  a.step(1 / 60);
  assert.equal(a.boss.phase, 3);
  assert.ok(a.boss.inv > 0);
  assert.equal(a.projectiles.filter((q) => q.enemy).length, 0);
});
test("safe circles protect players and beam geometry matches warning orientation", () => {
  const z = {
    shape: "donut",
    x: 700,
    y: 500,
    r: 1300,
    safeX: 300,
    safeY: 400,
    safeR: 100,
  };
  assert.equal(zoneContains(z, { x: 300, y: 400 }), false);
  assert.equal(zoneContains(z, { x: 700, y: 500 }), true);
  assert.equal(
    zoneContains(
      {
        shape: "beam",
        x: 700,
        y: 500,
        angle: Math.PI / 2,
        length: 500,
        width: 40,
      },
      { x: 700, y: 650 },
    ),
    true,
  );
  assert.equal(
    zoneContains(
      {
        shape: "beam",
        x: 700,
        y: 500,
        angle: Math.PI / 2,
        length: 500,
        width: 40,
      },
      { x: 900, y: 500 },
    ),
    false,
  );
});
test("defeating a boss awards the moveset once to all party members, then advances with equipped soul", () => {
  const earned = [],
    a = new Arena({
      tutorials: false,
      randomObjectives: false,
      objectiveDelay: 0,
      cinematics: false,
      slots: 2,
      botFill: false,
      onUnlock: (p, id) => earned.push([p.id, id]),
    });
  a.join("a");
  const p = a.join("b");
  a.cinematic = null;
  a.boss.inv = 0;
  const boss = a.boss;
  a.encounter.expose(a);
  a.hit(boss, 100000, "a");
  assert.equal(a.phase, "camp");
  assert.ok(p.unlocks.includes("ember"));
  assert.equal(earned.length, 2);
  a.encounter.expose(a);
  a.hit(boss, 100000, "a");
  assert.equal(earned.length, 2);
  assert.equal(a.equip("b", "ember"), true);
  a.cinematic = null;
  a.campTime = 18;
  a.readyUp("a");
  a.readyUp("b");
  a.step(1 / 60);
  assert.equal(a.stage, 1);
  assert.equal(a.boss.id, "frost");
  assert.equal(p.kit, "ember");
});
test("final soul wins the campaign and ascension increases boss strength", () => {
  const [a, p] = solo();
  a.stage = BOSSES.length - 1;
  a.bossQueue = [BOSSES.at(-1).id];
  a.beginBoss();
  a.cinematic = null;
  a.boss.inv = 0;
  a.encounter.expose(a);
  a.hit(a.boss, 100000, "p");
  assert.equal(a.phase, "won");
  assert.ok(p.unlocks.includes(BOSSES.at(-1).id));
  a.ascend();
  assert.equal(a.ascension, 1);
  assert.equal(a.stage, BOSSES.length - 1);
  assert.ok(a.boss.maxHp > BOSSES.at(-1).hp * 1.25);
});
test("revives recover a teammate, a total party down ends combat, and cinematics pause timers", () => {
  const a = new Arena({
    tutorials: false,
    randomObjectives: false,
    objectiveDelay: 0,
    cinematics: false,
    slots: 2,
    botFill: false,
  });
  const p = a.join("p"),
    q = a.join("q");
  a.cinematic = null;
  a.boss.attackTimer = 99;
  q.x = p.x + 20;
  q.y = p.y;
  q.inv = 0;
  a.damage(q, 1000);
  p.input = cleanInput({ revive: true });
  advance(a, 2.6);
  assert.equal(q.down, 0);
  assert.ok(q.hp > 0);
  p.inv = q.inv = 0;
  a.recoveriesLeft = 0;
  p.selfRevives = 0;
  q.selfRevives = 0;
  a.damage(p, 1000);
  a.damage(q, 1000);
  advance(a, 5.2);
  assert.equal(a.phase, "lost");
  const time = a.time;
  a.step(1);
  assert.equal(a.time, time);
});
test("saved souls survive a fresh progress-store instance", () => {
  const dir = mkdtempSync("/tmp/bossbound-progress-");
  try {
    const a = new Progress(dir),
      token = "a".repeat(48);
    a.unlock(token, "ember");
    a.unlock(token, "ember");
    a.unlock(token, "fake");
    const b = new Progress(dir);
    assert.deepEqual(b.get(token).unlocks, ["ember"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
function message(ws, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", handler);
      reject(Error("Timeout " + type));
    }, 4000);
    const handler = (raw) => {
      const m = JSON.parse(raw);
      if (m.type === type) {
        clearTimeout(timer);
        ws.off("message", handler);
        resolve(m);
      }
    };
    ws.on("message", handler);
  });
}
test("online parties sync classes, boss unlocks, saved profiles, loadout changes, and host migration", async () => {
  const dir = mkdtempSync("/tmp/bossbound-server-"),
    g = createGameServer({ dataDir: dir, cinematics: false });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  const url = `http://127.0.0.1:${g.server.address().port}`,
    response = await fetch(url + "/api/profile"),
    cookie = response.headers.get("set-cookie").split(";")[0];
  assert.deepEqual((await response.json()).unlocks, []);
  const a = new WebSocket(url.replace("http", "ws"), {
      headers: { Cookie: cookie },
    }),
    b = new WebSocket(url.replace("http", "ws"));
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    assert.equal(
      (await fetch(url + "/health").then((r) => r.json())).game,
      "Bossbound",
    );
    let wait = message(a, "welcome");
    a.send(
      JSON.stringify({
        type: "create",
        bosses: ["ember", "frost"],
        slots: 3,
        private: true,
        botFill: true,
        kit: "magician",
        name: "Mage",
      }),
    );
    const welcome = await wait;
    wait = message(b, "rooms");
    b.send(JSON.stringify({ type: "list" }));
    assert.ok(!(await wait).rooms.some((r) => r.code === welcome.code));
    wait = message(b, "welcome");
    b.send(
      JSON.stringify({
        type: "join",
        code: welcome.code,
        kit: "defender",
        name: "Tank",
      }),
    );
    await wait;
    let s = await message(b, "state");
    assert.equal(s.players.find((p) => p.name === "Mage").kit, "magician");
    assert.equal(s.players.length, 3);
    b.send(JSON.stringify({ type: "start" }));
    assert.equal((await message(b, "state")).phase, "lobby");
    a.send(JSON.stringify({ type: "start" }));
    s = await message(b, "state");
    assert.equal(s.phase, "playing");
    const arena = g.rooms.get(welcome.code).arena;
    arena.cinematic = null;
    arena.boss.inv = 0;
    arena.encounter.expose(arena);
    arena.hit(arena.boss, 100000, s.host);
    s = await message(a, "state");
    assert.equal(s.phase, "camp");
    assert.ok(s.players.find((p) => p.id === s.host).unlocks.includes("ember"));
    a.send(JSON.stringify({ type: "equip", kit: "ember" }));
    s = await message(a, "state");
    assert.equal(s.players.find((p) => p.id === s.host).kit, "ember");
    const profile = await fetch(url + "/api/profile", {
      headers: { Cookie: cookie },
    }).then((r) => r.json());
    assert.ok(profile.unlocks.includes("ember"));
    a.close();
    await once(a, "close");
    s = await message(b, "state");
    assert.equal(s.host, s.players.find((p) => p.name === "Tank").id);
    b.send("null");
    b.send(JSON.stringify({ type: "input", input: null }));
    assert.equal((await message(b, "state")).type, "state");
  } finally {
    a.terminate();
    b.terminate();
    await g.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("elemental bosses add distinct lingering fire, chill/crystals, and accelerating shots", () => {
  const [a, p] = solo();
  a.zone("circle", 300, 300, { kind: "ember", at: a.time, r: 80 });
  a.step(1 / 60);
  assert.equal(a.zones.filter((z) => z.repeat).length, 3);
  p.inv = 0;
  a.damage(p, 10, { x: 0, y: 0, kind: "frost" });
  assert.ok(p.slowUntil > a.time);
  a.stage = 1;
  a.beginBoss();
  a.cinematic = null;
  a.boss.nextAttack = 5;
  a.bossAttack();
  assert.ok(a.adds.every((e) => e.type === "crystal"));
  a.stage = 2;
  a.beginBoss();
  a.cinematic = null;
  a.boss.nextAttack = 1;
  a.bossAttack();
  advance(a, 0.62);
  const q = a.projectiles[0],
    speed = Math.hypot(q.vx, q.vy);
  a.step(1 / 60);
  assert.ok(Math.hypot(q.vx, q.vy) > speed);
});

test("loadouts are locked during every boss fight but available at camp", () => {
  const [a, p] = solo();
  p.unlocks = ["ember"];
  p.hp = 55;
  p.energy = 73;
  assert.equal(a.equip(p.id, "ember"), false);
  assert.equal(a.equip(p.id, "defender"), false);
  assert.equal(p.kit, "swordsman");
  assert.equal(p.hp, 55);
  assert.equal(p.energy, 73);
  a.phase = "camp";
  assert.equal(a.equip(p.id, "ember"), true);
  assert.equal(p.kit, "ember");
});
test("offensive area abilities use mouse direction/position, not the player center", () => {
  for (const kit of ["swordsman", "ember", "storm"]) {
    const [a, p] = solo(kit);
    p.x = 1300;
    p.y = 1400;
    p.aim = 0;
    p.input = cleanInput({ aim: 0, aimX: 1800, aimY: 1400 });
    a.skill(p, kit === "swordsman" || kit === "ember" ? 1 : 2);
    const target = a.fields[0] || a.deployables[0];
    assert.ok(target);
    assert.ok(target.x > p.x + 100, kit + " points toward cursor");
    assert.ok(Math.abs(target.y - p.y) < 1);
  }
});
test("the larger arena allows exploration and bosses actively chase and strafe", () => {
  const [a, p] = solo();
  p.x = 2500;
  p.y = 1800;
  const x = a.boss.x,
    y = a.boss.y;
  advance(a, 1);
  assert.ok(Math.hypot(a.boss.x - x, a.boss.y - y) > 100);
  p.input = cleanInput({ right: true });
  advance(a, 1);
  assert.ok(p.x > 2500);
});
test("boss finishers leave escape space instead of damaging the whole map", () => {
  for (const boss of BOSSES)
    for (const attack of [6, 7]) {
      const a = new Arena({
        tutorials: false,
        cinematics: false,
        objectiveDelay: 0,
        randomObjectives: false,
        slots: 1,
        botFill: false,
        bosses: [boss.id],
      });
      const p = a.join("p");
      a.encounter.expose(a);
      a.boss.nextAttack = attack;
      a.bossAttack();
      const damaging = a.zones.filter((z) => z.damage > 0);
      assert.ok(damaging.length > 0, boss.id);
      assert.ok(damaging.every((z) => z.shape !== "donut"));
      let safe = 0,
        total = 0;
      for (let x = 250; x < 3200; x += 250)
        for (let y = 250; y < 2200; y += 250) {
          total++;
          if (!damaging.some((z) => zoneContains(z, { x, y }))) safe++;
        }
      assert.ok(safe / total > 0.35, boss.id + " leaves room to escape");
    }
});

test("earned movesets preserve the adventurer body", () => {
  const [a, p] = solo("defender");
  p.unlocks.push("ember");
  a.phase = "camp";
  assert.equal(a.equip(p.id, "ember"), true);
  assert.equal(p.baseKit, "defender");
  assert.equal(p.kit, "ember");
});
test("companion damage is below half of human damage", () => {
  const [a, p] = solo();
  const hp = a.boss.hp;
  a.hit(a.boss, 100, p.id);
  const human = hp - a.boss.hp;
  p.bot = true;
  const before = a.boss.hp;
  a.hit(a.boss, 100, p.id);
  assert.ok(before - a.boss.hp < human * 0.5);
});
test("magician volley converges on the cursor instead of spreading randomly", () => {
  const [a, p] = solo("magician");
  p.input = cleanInput({ aimX: p.x + 400, aimY: p.y - 120 });
  p.aim = Math.atan2(-120, 400);
  const target = a.aimPoint(p);
  a.skill(p, 0);
  assert.equal(a.projectiles.length, 5);
  for (const q of a.projectiles) {
    const dx = target.x - q.x,
      dy = target.y - q.y;
    assert.ok(Math.abs(dx * q.vy - dy * q.vx) < 0.001);
    assert.ok(dx * q.vx + dy * q.vy > 0);
  }
});
test("lightning misses when the cursor is away from enemies", () => {
  const [a, p] = solo("storm");
  p.input = cleanInput({ aimX: p.x - 400, aimY: p.y + 100 });
  const hp = a.boss.hp;
  a.skill(p, 0);
  assert.equal(a.boss.hp, hp);
});
test("long boss encounters expose a named health pool for each stage", () => {
  const [a] = solo();
  assert.ok(a.boss.maxHp >= 12000 && a.boss.maxHp < 16000);
  a.boss.hp = a.boss.maxHp * 0.5;
  a.step(1 / 60);
  assert.equal(a.boss.phase, 2);
  assert.ok(a.boss.phaseName);
  assert.ok(a.boss.phaseHp > 0 && a.boss.phaseHp <= a.boss.phaseMaxHp);
});

test("automatic basics follow the mouse even when an enemy is in the opposite direction", () => {
  const [a, p] = solo("magician");
  p.x = a.boss.x - 400;
  p.y = a.boss.y;
  p.input = cleanInput({
    autoFire: true,
    aim: Math.PI,
    aimX: p.x - 300,
    aimY: p.y,
  });
  a.step(1 / 60);
  const shot = a.projectiles.find((q) => q.owner === p.id);
  assert.ok(shot && shot.vx < 0);
  assert.ok(Math.abs(shot.vy) < 0.001);
  assert.equal(p.aim, Math.PI);
  assert.equal(p.input.aimX, p.x - 300);
});
test("automatic basics respect guard and the inactive input flag", () => {
  for (const input of [{ autoFire: true, guard: true }, { autoFire: false }]) {
    const [a, p] = solo("magician");
    p.x = a.boss.x - 400;
    p.y = a.boss.y;
    p.input = cleanInput(input);
    a.step(1 / 60);
    assert.equal(a.projectiles.filter((q) => q.owner === p.id).length, 0);
  }
});

test("boss pursuit and attacks keep one target despite a closer teammate", () => {
  const a = new Arena({
    tutorials: false,
    randomObjectives: false,
    objectiveDelay: 0,
    cinematics: false,
    slots: 2,
    botFill: false,
  });
  const p = a.join("a"),
    q = a.join("b");
  a.cinematic = null;
  p.x = a.boss.x + 200;
  p.y = a.boss.y;
  q.x = a.boss.x + 700;
  q.y = a.boss.y;
  assert.equal(a.bossTarget().id, p.id);
  q.x = a.boss.x + 20;
  for (let n = 0; n < 4; n++) a.bossAttack();
  assert.equal(a.boss.targetId, p.id);
  a.time += 13;
  assert.equal(a.bossTarget().id, q.id);
  q.down = true;
  assert.equal(a.bossTarget().id, p.id);
});
test("taunts override focus and departed targets are replaced", () => {
  const a = new Arena({
    tutorials: false,
    randomObjectives: false,
    objectiveDelay: 0,
    cinematics: false,
    slots: 2,
    botFill: false,
  });
  const p = a.join("a"),
    q = a.join("b");
  a.bossTarget();
  a.boss.taunt = { id: q.id, until: a.time + 5 };
  assert.equal(a.bossTarget().id, q.id);
  a.remove(q.id);
  assert.equal(a.bossTarget().id, p.id);
});
test("boss waits for a major telegraph to resolve before stacking another attack", () => {
  const [a, p] = solo();
  p.inv = 20;
  a.zone("circle", p.x, p.y, {
    at: a.time + 2,
    r: 100,
    damage: 1,
    major: true,
  });
  a.boss.attackTimer = 0;
  const sequence = a.boss.sequence;
  a.step(1 / 60);
  assert.equal(a.boss.sequence, sequence);
});

test("repeated summons cannot flood the arena", () => {
  const [a] = solo();
  for (let n = 0; n < 12; n++) {
    a.boss.nextAttack = 5;
    a.bossAttack();
  }
  assert.equal(a.adds.length, 6);
});
