import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import { Accounts } from "../accounts.js";
import { Navigation } from "../navigation.js";
import {
  makeMap,
  move,
  simulate,
  solid,
  lineClear,
  profile,
  TICK,
  CLASSES,
} from "../public/shared.js";
import { createGameServer } from "../server.js";
const temp = () => mkdtempSync(join(tmpdir(), "tag-test-"));
function fixture(mode = "tag") {
  const a = new Arena({ mode, bots: 0, seed: 17 }),
    p = a.add({ name: "One", classId: "guard" }),
    q = a.add({ name: "Two", classId: "chronos" });
  a.map = { ...a.map, walls: [], platformer: false };
  a.nav = new Navigation(a.map);
  Object.assign(p, {
    x: 300,
    y: 300,
    immune: 0,
    tagged: mode === "tag",
    monster: mode === "lights",
    creature: mode === "lights" ? "wraith" : null,
    sheriff: false,
    attackCd: 0,
  });
  Object.assign(q, {
    x: 390,
    y: 300,
    immune: 0,
    tagged: false,
    monster: false,
    sheriff: mode === "lights",
    sheriffAmmo: mode === "lights" ? 1 : 0,
  });
  return { a, p, q };
}
function advance(a, seconds) {
  for (let i = 0; i < seconds * 60; i++) a.tick();
}
test("Tag is a platform map; Lights Out is a much larger nine-room facility with clear objectives", () => {
  for (let seed = 1; seed <= 5; seed++) {
    const tag = makeMap(seed, "tag"),
      lights = makeMap(seed, "lights");
    assert.deepEqual(tag, makeMap(seed, "tag"));
    assert.ok(tag.platformer && tag.platforms.length >= 10);
    assert.equal(lights.width, 3600);
    assert.equal(lights.height, 2400);
    assert.equal(lights.zones.length, 9);
    for (const g of lights.generators)
      assert.equal(solid(g.x, g.y, lights.walls, 25, lights), false);
  }
});
test("platform physics jumps, lands and drops through a platform but never through the floor", () => {
  const m = makeMap(1, "tag"),
    r = m.platforms[0],
    p = {
      x: r.x + 80,
      y: r.y - 18,
      vy: 0,
      grounded: true,
      groundId: r.id,
      stamina: 100,
    };
  simulate(p, { jump: true }, TICK, m);
  assert.ok(p.vy < 0);
  for (let i = 0; i < 80; i++) simulate(p, { jump: true }, TICK, m);
  assert.equal(p.grounded, true);
  assert.equal(p.y, r.y - 18);
  simulate(p, { drop: true }, TICK, m);
  assert.ok(p.y > r.y - 18);
  for (let i = 0; i < 100; i++) simulate(p, {}, TICK, m);
  assert.equal(p.groundId, "floor");
  const y = p.y;
  simulate(p, { drop: true }, TICK, m);
  assert.equal(p.y, y);
});
test("navigation and movement use enlarged map bounds and route around walls", () => {
  const m = {
      width: 3600,
      height: 2400,
      walls: [{ x: 2700, y: 50, w: 90, h: 600 }],
    },
    nav = new Navigation(m),
    start = { x: 2600, y: 300 },
    goal = { x: 3000, y: 300 },
    path = nav.path(start, goal);
  assert.ok(path.length > 2);
  let last = start;
  for (const point of path) {
    assert.ok(lineClear(last, point, m, 20));
    last = point;
  }
  const p = { x: 3200, y: 2100 };
  move(p, 100, 0, m);
  assert.ok(Math.abs(p.x - 3300) < 0.001);
});
test("classes have the requested rarities and Courier no longer exists", () => {
  assert.equal(CLASSES.guard.rarity, "Uncommon");
  assert.equal(CLASSES.mimic.rarity, "Epic");
  assert.equal(CLASSES.chronos.rarity, "Legendary");
  assert.equal(CLASSES.courier, undefined);
});
test("Guard taser slows both parties without stunning", () => {
  const { a, p, q } = fixture();
  a.attack(p.id);
  advance(a, 0.15);
  assert.equal(a.tethers.length, 1);
  assert.ok(p.tetherSlow > 0 && q.slow > 0);
  assert.equal(q.stun, 0);
  const x = q.x;
  simulate(q, { x: 1 }, TICK, a.map);
  assert.ok(q.x > x);
});
test("Guard ultimate places three random traps which stun once for five seconds", () => {
  const a = new Arena({ mode: "tag", bots: 0, seed: 22 }),
    p = a.add({ classId: "guard" }),
    q = a.add({ classId: "chronos" });
  p.ultimate = 100;
  a.ultimate(p.id);
  assert.equal(a.traps.length, 3);
  assert.equal(new Set(a.traps.map((t) => t.x + ":" + t.y)).size, 3);
  assert.equal(p.ultimate, 0);
  const trap = a.traps[0];
  a.time = trap.armAt + 0.1;
  Object.assign(q, {
    x: trap.x,
    y: trap.y - 14,
    immune: 0,
    tagged: false,
    stun: 0,
  });
  p.immune = 10;
  a.tick();
  assert.equal(q.stun, 5);
  assert.equal(a.traps.length, 2);
  const x = q.x;
  simulate(q, { x: 1, jump: true }, TICK, a.map);
  assert.equal(q.x, x);
  assert.ok(q.stun > 4.9);
});
test("trap shields and ownership prevent unwanted self-triggers", () => {
  const { a, p, q } = fixture();
  a.traps = [{ id: "t", owner: p.id, x: p.x, y: p.y + 14, life: 45, armAt: 0 }];
  q.x = 900;
  a.tick();
  assert.equal(a.traps.length, 1);
  q.x = p.x;
  q.y = p.y;
  q.shield = 3;
  a.tick();
  assert.equal(q.stun, 0);
});
test("Mimic earns exactly one normal cast per outgoing tag and cannot replenish by being tagged", () => {
  const { a, p, q } = fixture();
  p.classId = "mimic";
  q.classId = "guard";
  a.attack(p.id);
  assert.equal(a.projectiles.length, 0);
  a.transferTag(p, q);
  assert.equal(p.stolenAbility, "guard");
  a.attack(p.id);
  assert.equal(p.stolenAbility, null);
  assert.equal(a.projectiles.length, 1);
  a.attack(p.id);
  assert.equal(a.projectiles.length, 1);
  a.transferTag(q, p);
  assert.equal(p.stolenAbility, null);
  a.transferTag(p, q);
  assert.equal(p.stolenAbility, "guard");
});
test("Mimic ultimate banks three snapshots and spends them without cooldown or more meter", () => {
  const a = new Arena({ mode: "tag", bots: 0, seed: 1 }),
    p = a.add({ classId: "mimic" });
  for (let i = 0; i < 3; i++) a.add({ classId: "guard" });
  p.ultimate = 100;
  a.ultimate(p.id);
  assert.deepEqual(p.stolenUltimates, ["guard", "guard", "guard"]);
  assert.equal(p.ultimate, 0);
  for (let i = 0; i < 3; i++) a.ultimate(p.id);
  assert.equal(p.stolenUltimates.length, 0);
  assert.equal(a.traps.length, 9);
  a.ultimate(p.id);
  assert.equal(a.traps.length, 9);
});
test("Chronomancer anchor rewinds and ultimate hastes the caster while slowing others", () => {
  const { a, p, q } = fixture();
  p.classId = "chronos";
  const x = p.x;
  a.attack(p.id);
  assert.ok(p.anchor);
  p.x += 100;
  p.stamina = 20;
  a.attack(p.id);
  assert.equal(p.x, x);
  assert.equal(p.stamina, 100);
  assert.equal(p.anchor, null);
  p.ultimate = 100;
  a.ultimate(p.id);
  assert.equal(p.dash, 5);
  assert.equal(q.slow, 4);
});
test("Tag pickups remain separate from class casts and are consumed by Q ability", () => {
  const { a, p } = fixture();
  p.power = "shield";
  a.attack(p.id);
  assert.equal(p.power, "shield");
  a.ability(p.id);
  assert.equal(p.power, null);
  assert.equal(p.shield, 3);
  assert.equal(a.powers.length, 3);
});
test("tag transfer has anti-tagback protection and stunned hunters cannot pass the tag", () => {
  const { a, p, q } = fixture();
  q.x = p.x + 28;
  p.stun = 3;
  a.tick();
  assert.equal(p.tagged, true);
  p.stun = 0;
  a.tick();
  assert.equal(q.tagged, true);
  assert.ok(p.immune > 0);
  a.tick();
  assert.equal(q.tagged, true);
});
test("Lights Out assigns one impostor and one sheriff, and masks both roles in other snapshots", () => {
  const a = new Arena({ mode: "lights", seed: 22 }),
    impostor = [...a.players.values()].find((p) => p.monster),
    sheriff = [...a.players.values()].find((p) => p.sheriff),
    civilian = [...a.players.values()].find((p) => !p.monster && !p.sheriff);
  assert.ok(impostor && sheriff);
  impostor.score = 77;
  impostor.survived = 77;
  sheriff.score = 101;
  assert.notEqual(impostor.id, sheriff.id);
  Object.assign(civilian, { x: impostor.x, y: impostor.y });
  const s = a.snapshot(civilian.id),
    visible = s.players.find((p) => p.id === impostor.id);
  assert.equal(visible.monster, false);
  assert.equal(visible.creature, null);
  assert.equal(visible.realName, undefined);
  assert.equal(visible.score, 0);
  assert.equal(visible.survived, 0);
  assert.ok(s.roster.every((p) => p.score === 0));
  assert.ok(s.roster.every((p) => !p.monster && !p.sheriff));
  assert.equal(
    a.snapshot(sheriff.id).players.find((p) => p.id === sheriff.id).sheriff,
    true,
  );
  assert.equal(a.remaining, 480);
});
test("one sheriff shot wins on the impostor and loses the round on an innocent", () => {
  for (const correct of [true, false]) {
    const { a, p, q } = fixture("lights");
    const victim = correct ? p : a.add({ name: "Innocent" });
    Object.assign(q, {
      x: 300,
      y: 300,
      ax: 1,
      ay: 0,
      sheriff: true,
      sheriffAmmo: 1,
    });
    Object.assign(p, { x: correct ? 390 : 900, y: 300, monster: true });
    Object.assign(victim, { x: 390, y: 300 });
    a.attack(q.id);
    assert.equal(q.sheriffAmmo, 0);
    advance(a, 0.2);
    assert.equal(a.phase, "results");
    assert.ok(a.result.includes(correct ? "Survivors win" : "innocent"));
    assert.equal(a.projectiles.length, 0);
  }
});
test("sheriff cannot shoot twice, and ordinary survivors cannot fire", () => {
  const { a, p, q } = fixture("lights");
  p.x = 1400;
  a.attack(q.id);
  a.attack(q.id);
  assert.equal(a.projectiles.length, 1);
  const innocent = a.add({ name: "Civilian" });
  a.attack(innocent.id);
  assert.equal(a.projectiles.length, 1);
});
test("impostor disguises and sabotage are role-gated and cooldown-limited", () => {
  const { a, p, q } = fixture("lights"),
    original = q.name;
  a.disguise(q.id, { name: "Fake", color: "#74c7ff" });
  assert.equal(q.name, original);
  a.disguise(p.id, { name: "Copy", color: "#74c7ff" });
  assert.equal(p.name, "Copy");
  a.disguise(p.id, { name: "Again" });
  assert.equal(p.name, "Copy");
  a.sabotage(q.id, "jam");
  assert.equal(a.jammed, 0);
  a.sabotage(p.id, "jam");
  assert.equal(a.jammed, 18);
  a.sabotage(p.id, "blackout");
  assert.equal(a.blackout, 0);
  p.sabotageCd = 0;
  a.sabotage(p.id, "blackout");
  assert.equal(a.blackout, 12);
});
test("impostor kills leave a body and create suspicion only for nearby witnesses", () => {
  const { a, p, q } = fixture("lights"),
    w = a.add({ name: "Witness" });
  Object.assign(q, { x: p.x + 40, y: p.y, immune: 0 });
  Object.assign(w, { x: p.x + 70, y: p.y, immune: 0 });
  a.attack(p.id);
  assert.equal(q.dead, true);
  assert.equal(a.bodies.length, 1);
  assert.equal(w.suspect, p.id);
  assert.equal(p.attackCd, 18);
});
function solve(a, p) {
  let c = a.checks.get(p.id);
  if (c.kind === "timing") {
    a.time = c.start + c.duration * c.target;
    a.skill(p.id, undefined, c.id);
  } else {
    a.time = c.start + (c.kind === "memory" ? 2 : 0);
    for (let i = 0; i < c.pattern.length; i++) {
      a.time += 0.2;
      a.skill(p.id, c.pattern[i], c.id);
    }
  }
}
test("generators use a four-second work phase, five-percent progress and twenty successful games", () => {
  const { a, q } = fixture("lights"),
    g = a.generators[0];
  Object.assign(q, { x: g.x, y: g.y });
  a.interact(q.id);
  const c = a.checks.get(q.id);
  assert.equal(c.start - a.time, 4);
  a.skill(q.id);
  assert.ok(a.checks.has(q.id));
  solve(a, q);
  assert.equal(g.progress, 5);
  for (let i = 0; i < 19; i++) {
    a.interact(q.id);
    solve(a, q);
  }
  assert.equal(g.progress, 100);
});
test("all four task games validate choices and hide memory answers after the reveal", () => {
  for (const kind of ["timing", "sequence", "memory", "match"]) {
    const { a, q } = fixture("lights"),
      g = a.generators[0];
    Object.assign(q, { x: g.x, y: g.y });
    a.interact(q.id);
    const c = a.checks.get(q.id);
    c.kind = kind;
    c.duration = kind === "timing" ? 3.2 : 12;
    c.pattern = [0, 1, 2, 3];
    c.step = 0;
    solve(a, q);
    assert.equal(g.progress, 5, kind);
  }
  const { a, q } = fixture("lights"),
    g = a.generators[0];
  Object.assign(q, { x: g.x, y: g.y });
  a.interact(q.id);
  const c = a.checks.get(q.id);
  c.kind = "memory";
  a.time = c.start + 2;
  assert.equal(a.snapshot(q.id).check.pattern, undefined);
  a.skill(q.id, (c.pattern[0] + 1) % 4, c.id);
  assert.ok(a.alert);
});
test("skill checks reject remote repairs and stale challenge IDs", () => {
  const { a, q } = fixture("lights"),
    g = a.generators[0];
  Object.assign(q, { x: g.x, y: g.y });
  a.interact(q.id);
  const c = a.checks.get(q.id);
  a.time = c.start + 1;
  a.skill(q.id, 0, "old-id");
  assert.ok(a.checks.has(q.id));
  q.x += 500;
  a.skill(q.id, 0, c.id);
  assert.equal(a.checks.has(q.id), false);
  assert.equal(g.progress, 0);
});
test("input queue limits prevent speed amplification and round reset clears transient class state", () => {
  const { a, p } = fixture();
  for (let i = 1; i < 200; i++) a.input(p.id, { seq: i, x: 1, y: 0 });
  assert.equal(p.queue.length, 12);
  p.stolenUltimates = ["guard"];
  p.stun = 5;
  a.newRound();
  assert.equal(p.stun, 0);
  assert.equal(p.stolenUltimates.length, 0);
  assert.equal(a.traps.length, 0);
});
function wait(ws, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Timed out " + type)), 4000);
    const on = (d) => {
      const m = JSON.parse(d);
      if (m.type === type) {
        clearTimeout(timer);
        ws.off("message", on);
        resolve(m);
      }
    };
    ws.on("message", on);
  });
}
async function host(t, dir = temp()) {
  const g = createGameServer({ dataDir: dir });
  await new Promise((r) => g.server.listen(0, "127.0.0.1", r));
  t.after(() => g.close());
  return { g, dir, url: `http://127.0.0.1:${g.server.address().port}` };
}
async function post(url, path, data, cookie) {
  const r = await fetch(url + path, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(data),
  });
  return {
    status: r.status,
    data: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
test("accounts preserve passwords, sessions, rarity unlocks and migrate removed Courier to Mimic", async (t) => {
  const { g, url, dir } = await host(t);
  const registered = await post(url, "/api/register", {
    username: "SavedUser",
    password: "ExamplePassword42",
  });
  assert.equal(registered.status, 200);
  const bought = await post(
    url,
    "/api/unlock",
    { classId: "mimic" },
    registered.cookie,
  );
  assert.equal(bought.data.user.classId, "mimic");
  assert.equal(bought.data.user.credits, 0);
  const denied = await post(
    url,
    "/api/unlock",
    { classId: "courier" },
    registered.cookie,
  );
  assert.equal(denied.status, 400);
  const wrong = await post(url, "/api/login", {
    username: "SavedUser",
    password: "WrongPassword42",
  });
  assert.equal(wrong.status, 401);
  const { url: other } = await host(t, dir);
  assert.equal(
    (
      await (
        await fetch(other + "/api/me", {
          headers: { Cookie: registered.cookie },
        })
      ).json()
    ).user.name,
    "SavedUser",
  );
  assert.equal(
    readFileSync(join(dir, "tag-accounts.json"), "utf8").includes(
      "ExamplePassword42",
    ),
    false,
  );
  g.accounts.db.users[0].classId = "courier";
  g.accounts.db.users[0].unlocked = ["guard", "courier"];
  g.accounts.save();
  const migrated = new Accounts(dir);
  assert.equal(migrated.db.users[0].classId, "mimic");
  assert.ok(migrated.db.users[0].unlocked.includes("mimic"));
});
test("Battle is unavailable; authenticated Tag join uses the selected class without exposing hashes", async (t) => {
  const { g, url } = await host(t);
  const reg = await post(url, "/api/register", {
    username: "PlayerOne",
    password: "ExamplePassword42",
  });
  await post(url, "/api/unlock", { classId: "mimic" }, reg.cookie);
  const ws = new WebSocket(url.replace("http", "ws"), {
    headers: { Cookie: reg.cookie },
  });
  const menu = await wait(ws, "menu");
  assert.equal(menu.progress.digest, undefined);
  const error = wait(ws, "error");
  ws.send(JSON.stringify({ type: "join", mode: "battle" }));
  await error;
  assert.equal(g.arenas.battle, undefined);
  const welcome = wait(ws, "welcome");
  ws.send(JSON.stringify({ type: "join", mode: "tag", name: "Spoofed" }));
  const w = await welcome;
  assert.equal(w.map.platformer, true);
  assert.equal(g.arena.players.get(w.id).name, "PlayerOne");
  assert.equal(g.arena.players.get(w.id).classId, "mimic");
  ws.close();
});
test("SIGTERM shuts down cleanly with a successful exit code", async () => {
  const child = spawn(process.execPath, ["server.js"], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: "0", DATA_DIR: temp() },
    stdio: ["ignore", "pipe", "pipe"],
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("No startup")), 4000);
    child.stdout.on("data", (d) => {
      if (d.toString().includes("listening")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on("error", reject);
  });
  const exited = new Promise((resolve) =>
    child.on("exit", (code, signal) => resolve({ code, signal })),
  );
  child.kill("SIGTERM");
  assert.deepEqual(await exited, { code: 0, signal: null });
});

test("Tag has no HP state, and aimed abilities preserve arbitrary 360-degree angles at cast time", () => {
  const { a, p, q } = fixture();
  const theta = 0.317;
  const ax = Math.cos(theta),
    ay = Math.sin(theta);
  a.attack(p.id, { ax, ay });
  const bolt = a.projectiles[0];
  assert.ok(Math.abs(bolt.vx / 760 - ax) < 1e-10);
  assert.ok(Math.abs(bolt.vy / 760 - ay) < 1e-10);
  const state = a.snapshot(p.id);
  assert.equal(
    Object.hasOwn(
      state.players.find((v) => v.id === p.id),
      "hp",
    ),
    false,
  );
  assert.equal(
    Object.hasOwn(
      state.players.find((v) => v.id === q.id),
      "maxHp",
    ),
    false,
  );
  p.cooldown = 0;
  a.attack(p.id, { ax: -0.35, ay: 0.91 });
  const latest = a.projectiles.at(-1);
  assert.ok(latest.vx < 0 && latest.vy > 0);
  assert.ok(Math.abs(Math.hypot(latest.vx, latest.vy) - 760) < 1e-8);
});
