import {
  actorDimensions,
  eyeHeight,
  HUNTER_SCALE,
  BODY_DIMENSIONS,
} from "../public/appearance.js";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Arena } from "../arena.js";
import {
  makeMap,
  FORMS,
  WEAPONS,
  simulate,
  solid,
  TICK,
} from "../public/shared.js";
import { createGameServer } from "../server.js";
import { WebSocket } from "ws";
function fixture() {
  const a = new Arena({ bots: 0, seed: 18 });
  const h = a.add({ name: "Hunter" }),
    p = a.add({ name: "Prop" });
  a.map = { ...a.map, walls: [] };
  a.phase = "hunting";
  a.remaining = 180;
  a.setRole(h, "hunter");
  a.setRole(p, "prop");
  Object.assign(h, {
    x: 500,
    y: 800,
    frozen: false,
    weapon: "pistol",
    ammo: 12,
  });
  Object.assign(p, { x: 500, y: 600, form: "crate", scale: 1 });
  return { a, h, p };
}
function aim(h, p) {
  return {
    yaw: Math.atan2(-(p.x - h.x), -(p.y - h.y)),
    pitch: Math.atan2(
      (p.z || 0) + actorDimensions(p).height / 2 - eyeHeight(h),
      Math.hypot(p.x - h.x, p.y - h.y),
    ),
  };
}
function ticks(a, n) {
  for (let i = 0; i < n; i++) a.tick();
}
test("three map layouts have collision-free spawns and useful architectural cover", () => {
  const seen = new Set();
  for (let seed = 1; seed <= 6; seed++) {
    const m = makeMap(seed);
    seen.add(m.environment);
    assert.ok(m.zones.length >= 4);
    assert.ok(m.spots.length > 50);
    assert.ok(m.hideSpots.length > 50);
    for (const p of m.spots)
      assert.equal(solid(p.x, p.y, m.walls, 30, m), false);
    if (m.environment !== "sponza") {
      assert.ok(m.furniture.length >= 20);
      assert.equal(m.ceiling, 204);
    }
    assert.deepEqual(makeMap(seed), m);
  }
  assert.deepEqual([...seen].sort(), ["sponza", "townhouse", "workshop"]);
});

test("one shared lobby fills six slots and supports both solo roles", () => {
  for (const preference of ["hunter", "prop"]) {
    const a = new Arena({ seed: 17 });
    const p = a.add({ preference });
    a.fillBots();
    a.assignRoles();
    assert.equal(a.players.size, 6);
    assert.equal(p.role, preference);
    assert.equal(
      [...a.players.values()].filter((p) => p.role === "hunter").length,
      2,
    );
  }
});
test("hunters cannot move or shoot during hiding, then release into a timed hunt", () => {
  const { a, h, p } = fixture();
  a.phase = "hiding";
  a.remaining = 0.02;
  h.frozen = true;
  const x = h.x;
  simulate(h, { x: 1 }, TICK, a.map);
  assert.equal(h.x, x);
  a.fire(h.id, aim(h, p));
  assert.equal(h.ammo, 12);
  ticks(a, 2);
  assert.equal(a.phase, "hunting");
  assert.equal(h.frozen, false);
  assert.ok(a.remaining >= 179);
});
test("weapon damage is server-authoritative, with distinct medium-to-large damage and fire rates", () => {
  for (const weapon of Object.keys(WEAPONS)) {
    const { a, h, p } = fixture();
    h.weapon = weapon;
    h.ammo = WEAPONS[weapon].mag;
    const start = p.hp;
    a.fire(h.id, aim(h, p));
    assert.ok(p.hp < start, weapon);
    assert.ok(p.hp >= 0);
    assert.equal(h.ammo, WEAPONS[weapon].mag - 1);
    const hp = p.hp;
    a.fire(h.id, aim(h, p));
    assert.equal(p.hp, hp, "cooldown blocks spam");
    assert.ok(a.events.some((e) => e.type === "shot" && e.hit));
  }
});
test("walls stop gunfire, including shots toward a prop directly behind cover", () => {
  const { a, h, p } = fixture();
  a.map.walls = [{ x: 450, y: 690, w: 100, h: 20, height: 180 }];
  a.fire(h.id, aim(h, p));
  assert.equal(p.hp, 100);
  assert.equal(h.hp, 175);
  assert.equal(a.events.at(-1).impacts[0].hit, false);
});
test("wrong-object shots cost five HP once per trigger, not per pellet", () => {
  const { a, h } = fixture();
  h.weapon = "shotgun";
  h.ammo = 6;
  a.fire(h.id, { yaw: Math.PI, pitch: 0 });
  assert.equal(h.hp, 175);
});
test("decoys copy appearance and pose, are limited to two, and safely absorb a hunter shot", () => {
  const { a, h, p } = fixture();
  p.rot = 1.2;
  p.scale = 0.9;
  a.action(p.id, { type: "clone" });
  assert.equal(a.decoys.length, 1);
  assert.equal(a.decoys[0].rot, 1.2);
  assert.equal(a.decoys[0].scale, 0.9);
  assert.equal(p.clones, 1);
  a.action(p.id, { type: "clone" });
  assert.equal(a.decoys.length, 1);
  const d = { ...p };
  p.x = 850;
  a.fire(h.id, aim(h, d));
  assert.equal(a.decoys.length, 0);
  assert.equal(h.hp, 180);
  assert.equal(p.hp, 100);
  p.cloneCd = 0;
  a.action(p.id, { type: "clone" });
  p.cloneCd = 0;
  a.action(p.id, { type: "clone" });
  assert.equal(p.clones, 0);
  assert.equal(a.decoys.length, 1);
});
test("copying scenery cannot replace a player's painted body", () => {
  const { a, p } = fixture(),
    before = { shape: p.bodyShape, form: p.form };
  const o = a.map.props[0] || { x: 500, y: 600, id: "furniture" };
  Object.assign(p, { x: o.x + 80, y: o.y });
  a.action(p.id, { type: "transform", objectId: o.id });
  assert.equal(p.bodyShape, before.shape);
  assert.equal(p.form, before.form);
  assert.ok(p.bodyShape);
});

test("props rotate, change size within bounds, and lock position independently of camera direction", () => {
  const { a, p } = fixture();
  a.action(p.id, { type: "rotate" });
  assert.equal(p.rot, Math.PI / 4);
  for (let i = 0; i < 20; i++) a.action(p.id, { type: "scale", direction: -1 });
  assert.equal(p.scale, 0.8);
  for (let i = 0; i < 20; i++) a.action(p.id, { type: "scale", direction: 1 });
  assert.equal(p.scale, 1.15);
  a.action(p.id, { type: "lock" });
  const x = p.x;
  simulate(p, { x: 1, yaw: 2 }, TICK, a.map);
  assert.equal(p.x, x);
  assert.equal(p.yaw, 2);
  assert.equal(p.rot, Math.PI / 4);
});
test("manual and periodic whistles have cooldowns and only reveal nearby sound cues", () => {
  const { a, h, p } = fixture();
  a.action(p.id, { type: "whistle" });
  const count = a.events.length;
  a.action(p.id, { type: "whistle" });
  assert.equal(a.events.length, count);
  assert.ok(a.snapshot(h.id).events.some((e) => e.type === "whistle"));
  h.x = 2300;
  assert.ok(!a.snapshot(h.id).events.some((e) => e.type === "whistle"));
  a.time += 26;
  p.whistleCd = 0;
  ticks(a, 1);
  assert.ok(p.lastWhistle >= 26);
});
test("shotgun reloads complete at server time and other weapon selections are rejected", () => {
  const { a, h, p } = fixture();
  h.weapon = "shotgun";
  h.ammo = 6;
  a.fire(h.id, aim(h, p));
  assert.equal(h.ammo, 5);
  a.action(h.id, { type: "weapon", weapon: "rifle" });
  assert.equal(h.weapon, "shotgun");
  a.action(h.id, { type: "reload" });
  assert.ok(h.reloadUntil);
  ticks(a, 170);
  assert.equal(h.ammo, 6);
  assert.equal(h.reloadUntil, 0);
});

test("eliminations, hunt timeout and round reset work without accounts or other humans", () => {
  const { a, h, p } = fixture();
  a.hurt(p, 100, h);
  ticks(a, 1);
  assert.equal(a.result, "Hunters win");
  ticks(a, 550);
  assert.equal(a.phase, "hiding");
  assert.equal(a.decoys.length, 0);
  assert.equal(p.clones, 2);
  assert.equal(p.dead, false);
  const b = fixture();
  b.a.remaining = 0.001;
  ticks(b.a, 1);
  assert.equal(b.a.result, "Hiders win");
});
test("joining after release spectates until next round and does not expose opponent health", () => {
  const { a, h, p } = fixture();
  const q = a.add({ name: "Late" });
  assert.equal(q.dead, true);
  const snapshot = a.snapshot(h.id);
  assert.equal(snapshot.players.find((q) => q.id === p.id).hp, undefined);
  assert.equal(snapshot.players.find((q) => q.id === h.id).hp, 180);
  a.newRound();
  assert.equal(q.dead, false);
});
test("bots navigate, hide and investigate whistles without inspecting all stationary prop positions", () => {
  const a = new Arena({ seed: 84 });
  ticks(a, 1200);
  assert.ok(
    [...a.players.values()].some(
      (p) => p.bot && p.role === "prop" && p.path.length,
    ),
  );
  const hunter = [...a.players.values()].find((p) => p.role === "hunter"),
    prop = [...a.players.values()].find((p) => p.role === "prop");
  hunter.known.clear();
  Object.assign(prop, { x: hunter.x + 200, y: hunter.y });
  a.whistle(prop);
  assert.ok(hunter.known.has(prop.id));
  assert.ok(hunter.known.get(prop.id).until > a.time);
});
async function host(t, dir = mkdtempSync(join(tmpdir(), "prop-test-"))) {
  const g = createGameServer({ dataDir: dir });
  await new Promise((r) => g.server.listen(0, "127.0.0.1", r));
  t.after(() => g.close());
  return { g, dir, url: `http://127.0.0.1:${g.server.address().port}` };
}
async function post(url, path, data) {
  const r = await fetch(url + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(data),
  });
  return {
    status: r.status,
    data: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
test("account login and persistent session compatibility survive the game replacement", async (t) => {
  const { url, dir } = await host(t);
  const reg = await post(url, "/api/register", {
    username: "PropPlayer",
    password: "ExamplePassword42",
  });
  assert.equal(reg.status, 200);
  assert.equal(
    (
      await post(url, "/api/login", {
        username: "PropPlayer",
        password: "wrong-password",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await post(url, "/api/login", {
        username: "propplayer",
        password: "ExamplePassword42",
      })
    ).status,
    200,
  );
  const other = await host(t, dir);
  const me = await (
    await fetch(other.url + "/api/me", { headers: { Cookie: reg.cookie } })
  ).json();
  assert.equal(me.user.name, "PropPlayer");
  assert.equal(
    readFileSync(join(dir, "tag-accounts.json"), "utf8").includes(
      "ExamplePassword42",
    ),
    false,
  );
});
test("all restored gun-game viewmodels and browser modules are served", async (t) => {
  const { url } = await host(t);
  for (const n of ["arms", "glock", "akm", "shotgun", "sniper"]) {
    const r = await fetch(url + `/models/fps/${n}.json`);
    assert.equal(r.status, 200, n);
    assert.ok((await r.text()).length > 1000);
  }
  const health = await (await fetch(url + "/health")).json();
  assert.equal(health.version, "9.3.0");
  assert.equal(health.game, "Camouflage Hunt");
});
test("two real clients share a lobby, select roles and exchange authoritative snapshots", async (t) => {
  const { url, g } = await host(t);
  function joinClient(preference) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url.replace("http", "ws"));
      t.after(() => ws.terminate());
      const timer = setTimeout(() => reject(Error("join timed out")), 3000);
      ws.on("message", (raw) => {
        const m = JSON.parse(raw);
        if (m.type === "menu")
          ws.send(JSON.stringify({ type: "join", preference }));
        if (m.type === "welcome") {
          clearTimeout(timer);
          resolve({ ws, id: m.id });
        }
      });
    });
  }
  const one = await joinClient("hunter"),
    two = await joinClient("prop");
  assert.equal(g.arena.players.get(one.id).role, "hunter");
  assert.equal(g.arena.players.get(two.id).role, "prop");
  const snapshot = await new Promise((resolve) =>
    two.ws.once("message", (raw) => resolve(JSON.parse(raw))),
  );
  assert.equal(snapshot.type, "state");
  assert.ok(snapshot.players.some((p) => p.id === one.id));
});

test("downloaded courtyard keeps all 72 embedded textures and required license credits", async (t) => {
  const file = readFileSync(
    new URL("../public/assets/maps/sponza.glb", import.meta.url),
  );
  const json = JSON.parse(
    file.subarray(20, 20 + file.readUInt32LE(12)).toString(),
  );
  assert.equal(json.images.length, 72);
  assert.ok(json.images.every((i) => i.mimeType === "image/webp"));
  assert.deepEqual(json.extensionsRequired, ["EXT_texture_webp"]);
  assert.ok(file.length < 15000000);
  const { url } = await host(t);
  const map = await fetch(url + "/assets/maps/sponza.glb");
  assert.equal(map.status, 200);
  assert.equal(map.headers.get("content-encoding"), "gzip");
  assert.equal((await map.arrayBuffer()).byteLength, file.length);
  const credits = await (await fetch(url + "/credits.html")).text();
  assert.ok(credits.includes("Frank Meinl"));
  assert.equal(
    (await fetch(url + "/licenses/sponza-CC-BY-3.0.txt")).status,
    200,
  );
});
test("all bot spawns can reach the main courtyard navigation component", () => {
  for (const seed of [1, 2, 3]) {
    const a = new Arena({ seed });
    const h = [...a.players.values()].find((p) => p.role === "hunter");
    for (const p of a.players.values())
      if (p.role === "prop")
        assert.ok(a.nav.path(h, p).length > 0, `${seed}: ${p.name}`);
  }
});

test("hunter collision bounds and eye heights are enlarged versions of the same player body", () => {
  for (const shape of Object.keys(BODY_DIMENSIONS)) {
    const player = { role: "prop", bodyShape: shape, scale: 1 },
      hunter = { ...player, role: "hunter" };
    const p = actorDimensions(player),
      h = actorDimensions(hunter);
    assert.equal(h.height, p.height * HUNTER_SCALE);
    assert.equal(h.width, p.width * HUNTER_SCALE);
    assert.equal(h.radius, p.radius * HUNTER_SCALE);
    assert.equal(eyeHeight(hunter), h.height * 0.88);
  }
});
