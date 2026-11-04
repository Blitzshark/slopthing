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
} from "../public/shared.js";
import { createGameServer } from "../server.js";
const temp = () => mkdtempSync(join(tmpdir(), "tag-test-"));
function fixture(mode = "lights") {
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
    gunEquipped: true,
  });
  return { a, p, q };
}
function advance(a, seconds) {
  for (let i = 0; i < seconds * 60; i++) a.tick();
}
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

test("sheriff can holster, drops the same bullet on death, and a survivor recovers it", () => {
  const { a, p, q } = fixture();
  const r = a.add({ name: "Rescuer" });
  a.equipment(q.id);
  a.attack(q.id);
  assert.equal(q.sheriffAmmo, 1);
  a.kill(p, q);
  assert.equal(a.gunDrop.ammo, 1);
  a.ensureSheriff();
  assert.equal([...a.players.values()].filter((x) => x.sheriff).length, 0);
  Object.assign(r, { x: q.x, y: q.y });
  a.interact(r.id);
  assert.equal(r.sheriff, true);
  assert.equal(r.sheriffAmmo, 1);
  assert.equal(r.gunEquipped, false);
  assert.equal(a.gunDrop, null);
});
test("thrown knife has a return cooldown and kills on contact", () => {
  const { a, p, q } = fixture();
  p.ax = 1;
  p.ay = 0;
  p.attackCd = 0;
  a.throwKnife(p.id, { ax: 1, ay: 0, pitch: 0 });
  assert.equal(a.projectiles[0].kind, "knife");
  a.throwKnife(p.id, { ax: 1, ay: 0, pitch: 0 });
  assert.equal(a.projectiles.length, 1);
  advance(a, 0.15);
  assert.equal(q.dead, true);
  assert.ok(a.gunDrop);
});
test("revealing exposes the monster and prevents disguise and movement during emergence", () => {
  const { a, p, q } = fixture();
  a.revealForm(p.id);
  assert.equal(p.revealed, true);
  const name = p.name;
  a.disguise(p.id, { name: "New" });
  assert.equal(p.name, name);
  const x = p.x;
  simulate(p, { x: 1, y: 0 }, TICK, a.map);
  assert.equal(p.x, x);
  assert.equal(
    a.snapshot(q.id).players.find((x) => x.id === p.id).monster,
    true,
  );
});
test("upward shots miss a standing player and walls stop bullets", () => {
  for (const wall of [false, true]) {
    const { a, p, q } = fixture();
    Object.assign(q, { x: 300, y: 300, ax: 1, ay: 0 });
    Object.assign(p, { x: 440, y: 300 });
    if (wall) a.map.walls = [{ x: 350, y: 250, w: 20, h: 100 }];
    a.attack(q.id, { ax: 1, ay: 0, pitch: wall ? 0 : 1.2 });
    advance(a, 0.3);
    assert.equal(p.dead, false);
  }
});
test("facility navigation moves bots, and a disguised monster starts peacefully", () => {
  const a = new Arena({ seed: 19 });
  const monster = [...a.players.values()].find((x) => x.monster);
  const start = [...a.players.values()].map((x) => [x.id, x.x, x.y]);
  advance(a, 8);
  assert.equal(monster.revealed, false);
  assert.equal(a.bodies.length, 0);
  assert.ok(
    start.some(
      ([id, x, y]) =>
        Math.hypot(a.players.get(id).x - x, a.players.get(id).y - y) > 100,
    ),
  );
  assert.ok(a.map.width >= 3600 && a.map.zones.length === 9);
});
test("accounts retain password hashes and sessions across a restart", async (t) => {
  const { g, url, dir } = await host(t);
  const reg = await post(url, "/api/register", {
    username: "SavedUser",
    password: "ExamplePassword42",
  });
  assert.equal(reg.status, 200);
  assert.equal(
    (
      await post(url, "/api/login", {
        username: "SavedUser",
        password: "wrong-pass",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await post(url, "/api/login", {
        username: "saveduser",
        password: "ExamplePassword42",
      })
    ).status,
    200,
  );
  const { url: other } = await host(t, dir);
  const me = await (
    await fetch(other + "/api/me", { headers: { Cookie: reg.cookie } })
  ).json();
  assert.equal(me.user.name, "SavedUser");
  assert.equal(
    readFileSync(join(dir, "tag-accounts.json"), "utf8").includes(
      "ExamplePassword42",
    ),
    false,
  );
});
test("imported models and Three modules are served, with a single game", async (t) => {
  const { url } = await host(t);
  for (const path of [
    "/models/human.glb",
    "/models/demon.glb",
    "/models/knife.glb",
    "/models/generator.glb",
    "/vendor/addons/loaders/GLTFLoader.js",
    "/models/fps/arms.json",
  ]) {
    const r = await fetch(url + path);
    assert.equal(r.status, 200, path);
    assert.ok((await r.arrayBuffer()).byteLength > 100);
  }
  const health = await (await fetch(url + "/health")).json();
  assert.equal(health.version, "8.0.0");
});
test("demon export preserves all eight authored clips rather than a static pose", () => {
  const file = readFileSync(
    new URL("../public/models/demon.glb", import.meta.url),
  );
  const json = JSON.parse(
    file.subarray(20, 20 + file.readUInt32LE(12)).toString(),
  );
  for (const clip of [
    "Come-out1",
    "Come-out2",
    "Idle1",
    "Walk1",
    "Run1",
    "Punch1",
    "Throw",
    "Death",
  ])
    assert.ok(
      json.animations.some(
        (a) => a.name.endsWith(clip) && a.channels.length > 0,
      ),
      clip,
    );
});
