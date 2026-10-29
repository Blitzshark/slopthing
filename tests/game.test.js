import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer as makeServer } from "../server.js";
const createGameServer = () =>
  makeServer({
    database: ":memory:",
    bots: 0,
    randomLoadouts: false,
    roundOptions: { map: "training" },
  });
import {
  move,
  spawn,
  STEP,
  WEAPON,
  WEAPONS,
  raySphere,
  aim,
} from "../public/shared.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, timeout = 3000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeout) throw new Error("Timed out");
    await wait(15);
  }
}
async function connect(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`),
    events = [];
  ws.on("message", (b) => events.push(JSON.parse(b)));
  await until(() => events.some((e) => e.type === "welcome"));
  ws.send(JSON.stringify({ type: "join", mode: "tdm" }));
  await until(() => events.some((e) => e.type === "respawn"));
  return {
    ws,
    events,
    id: events.find((e) => e.type === "welcome").id,
    seq: 0,
  };
}
function command(client, extra = {}) {
  client.ws.send(
    JSON.stringify({
      type: "input",
      seq: ++client.seq,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: -0.075,
      ...extra,
    }),
  );
}
test("movement is frame-step deterministic, normalized, and bounded", () => {
  const a = spawn(),
    b = spawn();
  for (let i = 0; i < 600; i++) {
    const input = { x: 1, z: -1, yaw: 0.2, sprint: true, jump: i === 20 };
    move(a, input);
    move(b, input, STEP);
  }
  assert.deepEqual(a, b);
  assert.ok(Math.hypot(a.vx, a.vz) <= 8.001);
  assert.ok(a.y >= 0 && Math.abs(a.x) < 80 && Math.abs(a.z) < 80);
});
test("jump is edge-triggered; crouching reduces speed", () => {
  const p = spawn();
  let jumps = 0,
    last = false;
  for (let i = 0; i < 180; i++) {
    move(p, { jump: true });
    if (p.vy > 0 && !last) jumps++;
    last = p.vy > 0;
  }
  assert.equal(jumps, 1);
  const c = spawn();
  for (let i = 0; i < 120; i++) move(c, { z: -1, crouch: true });
  assert.ok(Math.abs(c.vz - -2.5) < 0.01);
});
test("aim and ray tests agree for an upward shot; cover-free ray misses away from target", () => {
  const d = aim(0, 0.2);
  assert.ok(d.y > 0);
  assert.ok(
    raySphere(
      { x: 0, y: 1, z: 0 },
      aim(0, 0),
      { x: 0, y: 1, z: -10 },
      0.5,
      20,
    ) > 9,
  );
  assert.equal(
    raySphere({ x: 0, y: 1, z: 0 }, d, { x: 0, y: 1, z: -10 }, 0.5, 20),
    null,
  );
});
test("fresh server supports an anonymous lobby and joining without an account", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const port = game.server.address().port;
  const page = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes("9999"));
  assert.ok(!html.includes("sign in"));
  assert.equal(
    (await fetch(`http://127.0.0.1:${port}/api/account`)).status,
    404,
  );
  const a = await connect(port);
  assert.equal(game.players.get(a.id).ammo, WEAPON.magazine);
  assert.equal((await fetch(`http://127.0.0.1:${port}/health`)).status, 200);
});
test("server validates movement, firing cadence, reload, hits and auto-respawn", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const port = game.server.address().port,
    a = await connect(port),
    b = await connect(port);
  const p = game.players.get(a.id),
    target = game.players.get(b.id);
  Object.assign(p, { x: 0, z: 0, y: 0 });
  Object.assign(target, { x: 0, z: -10, y: 0 });
  command(a, { x: Infinity });
  await wait(30);
  assert.equal(p.seq, 0);
  command(a, { fire: true });
  await until(() => target.health === 60);
  assert.equal(p.ammo, WEAPON.magazine - 1);
  command(a, { fire: false });
  command(a, { fire: true });
  await wait(100);
  assert.equal(p.ammo, WEAPON.magazine - 1);
  await wait(250);
  command(a, { fire: false });
  command(a, { fire: true });
  await until(() => target.health === 20);
  await wait(350);
  command(a, { fire: false });
  command(a, { fire: true });
  await until(() => target.health === 0);
  assert.equal(p.ammo, WEAPON.magazine - 3);
  a.ws.send(JSON.stringify({ type: "reload" }));
  await until(() => p.reloadUntil > 0);
  command(a, { fire: false });
  command(a, { fire: true });
  await wait(100);
  assert.equal(p.ammo, WEAPON.magazine - 3);
  await until(() => target.health === 100);
  assert.equal(target.ammo, WEAPON.magazine);
  await until(() => b.events.some((e) => e.type === "respawn"));
  await until(() => p.ammo === WEAPON.magazine);
  assert.equal(p.reloadUntil, 0);
  assert.ok(a.events.filter((e) => e.type === "shot").length === 3);
});
test("dummies register authoritative hits and reset without firing", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id),
    dummy = game.entities.get("dummy-1");
  Object.assign(p, { x: -13, z: 2, y: 0 });
  for (let i = 0; i < 3; i++) {
    command(a, { fire: false });
    command(a, { fire: true });
    await wait(300);
  }
  assert.equal(dummy.health, 0);
  assert.equal(p.health, 100);
  assert.ok(
    a.events.some((e) => e.type === "impact" && e.target === "dummy-1"),
  );
  await until(() => dummy.health === 100);
  assert.ok(a.events.filter((e) => e.type === "shot").every((e) => !e.bot));
});
test("bot only engages players inside the combat area and stops on exit", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id),
    bot = game.entities.get("training-bot");
  await wait(1400);
  assert.equal(bot.target, null);
  assert.equal(p.health, 100);
  Object.assign(p, { x: 24, z: -10, y: 0 });
  await until(() => a.events.some((e) => e.type === "shot" && e.bot), 4000);
  assert.equal(bot.target, p.id);
  await until(() => p.health < 100, 7000);
  Object.assign(p, { x: 24, z: 2, y: 0 });
  const health = p.health;
  await wait(1400);
  assert.equal(bot.target, null);
  assert.equal(p.health, health);
});
test("cover blocks bullets and movement uses the same cover bounds", async () => {
  const { wallHit } = await import("../public/training.js");
  assert.ok(wallHit({ x: 19, y: 0.8, z: -10 }, { x: 0, y: 0, z: -1 }, 10) < 5);
  assert.equal(
    wallHit({ x: 24, y: 1.6, z: -8 }, { x: 0, y: 0, z: -1 }, 10),
    null,
  );
  const p = { ...spawn(), x: 19, z: -12 };
  for (let i = 0; i < 60; i++) move(p, { z: -1, yaw: 0 });
  assert.ok(p.z >= -14.05 - 1e-6);
});
test("players can defeat the training bot and it resets for the next fight", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id),
    bot = game.entities.get("training-bot");
  for (let i = 0; i < 3; i++) {
    Object.assign(p, { x: bot.x, z: bot.z + 2, y: 0 });
    command(a, { fire: false, pitch: -0.32 });
    command(a, { fire: true, pitch: -0.32 });
    await wait(300);
  }
  assert.equal(bot.health, 0);
  assert.ok(
    a.events.some((e) => e.type === "impact" && e.target === bot.id && e.dead),
  );
  Object.assign(p, { x: 0, z: 12 });
  await until(() => bot.health === 100, 5000);
  assert.equal(bot.ammo, WEAPONS[bot.weapon].magazine);
  assert.notEqual(bot.weapon, "pistol");
  assert.equal(bot.target, null);
});
test("converted pistol preserves the supplied mesh and batches material draws", async () => {
  const { readFile } = await import("node:fs/promises");
  const asset = JSON.parse(
    await readFile(
      new URL("../public/assets/pistol.json", import.meta.url),
      "utf8",
    ),
  );
  assert.ok(asset.object.userData.author === "Quaternius");
  assert.deepEqual(asset.object.children.map((p) => p.name).sort(), [
    "frame",
    "magazine",
    "slide",
  ]);
  const vertices = asset.geometries.reduce(
    (n, g) => n + g.data.attributes.position.array.length / 3,
    0,
  );
  assert.equal(vertices, 2904);
  assert.ok(asset.geometries.every((g) => g.data.groups.length <= 3));
  assert.ok(
    asset.materials.every((m) => m.opacity === undefined || m.opacity === 1),
  );
});
test("AKM fires automatically, preserves separate magazines and reloads safely across switches", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id);
  command(a, { weapon: "akm", fire: true });
  await until(() => p.ammo === 29);
  assert.equal(p.weapon, "akm");
  // New commands while the trigger stays held must keep the automatic rifle firing.
  for (let i = 0; i < 4; i++) {
    await wait(120);
    command(a, { weapon: "akm", fire: true });
  }
  await wait(80);
  const left = p.ammo;
  assert.ok(left <= 26 && left >= 24);
  command(a, { weapon: "pistol", fire: false });
  await until(() => p.weapon === "pistol");
  assert.equal(p.ammo, 12);
  command(a, { weapon: "akm", fire: false });
  await until(() => p.weapon === "akm");
  assert.equal(p.ammo, left);
  a.ws.send(JSON.stringify({ type: "reload" }));
  await until(() => p.reloadUntil > 0);
  command(a, { weapon: "pistol", fire: false });
  await until(() => p.weapon === "pistol");
  await wait(2700);
  command(a, { weapon: "akm", fire: false });
  await until(() => p.ammo === 30);
  assert.equal(p.reloadUntil, 0);
  command(a, { weapon: "invalid", fire: false });
  await wait(30);
  assert.equal(p.weapon, "akm");
  assert.ok(
    a.events.filter((e) => e.type === "shot").every((e) => e.weapon === "akm"),
  );
});
test("all four supplied rigs retain skeletons, mesh data and authored animations", async () => {
  const { readFile } = await import("node:fs/promises");
  const { ObjectLoader } = await import("three");
  for (const [id, clips] of [
    ["akm", 3],
    ["glock", 5],
    ["arms", 0],
    ["human", 1],
  ]) {
    const raw = JSON.parse(
      await readFile(
        new URL("../public/assets/" + id + ".json", import.meta.url),
        "utf8",
      ),
    );
    const rig = new ObjectLoader().parse(raw);
    assert.equal(rig.userData.author, "J-Toastie");
    assert.equal(rig.animations.length, clips);
    let skins = 0;
    rig.traverse((o) => {
      if (o.isSkinnedMesh) {
        skins++;
        assert.ok(o.geometry.attributes.skinWeight);
        assert.ok(o.skeleton.bones.length > 10);
      }
    });
    assert.ok(skins > 0);
  }
});
test("shotgun emits eight damaging pellets for one shell", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id),
    dummy = game.entities.get("dummy-1");
  Object.assign(p, { x: -13, z: -3 });
  command(a, { weapon: "shotgun", fire: true, pitch: Math.atan2(-0.75, 5) });
  await until(() => dummy.health < 100);
  await wait(120);
  assert.equal(a.events.filter((e) => e.type === "shot").length, 8);
  assert.equal(p.ammo, 5);
  assert.equal(dummy.health, 4);
});
test("sniper deals high body damage and enforces bolt-action cadence", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id),
    dummy = game.entities.get("dummy-2");
  Object.assign(p, { x: -7, z: -4 });
  command(a, { weapon: "sniper", fire: true });
  await until(() => dummy.health === 10);
  assert.equal(p.ammo, 4);
  command(a, { weapon: "sniper", fire: false });
  command(a, { weapon: "sniper", fire: true });
  await wait(150);
  assert.equal(p.ammo, 4);
  await wait(1100);
  command(a, { weapon: "sniper", fire: false });
  command(a, { weapon: "sniper", fire: true });
  await until(() => dummy.health === 0);
});
test("server applies validated attachments without granting free rounds or resetting fire timers", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id);
  command(a, { weapon: "akm", fire: true });
  await until(() => p.ammo === 29);
  const cooldown = p.nextFire;
  a.ws.send(
    JSON.stringify({
      type: "loadout",
      loadouts: {
        akm: {
          magazine: "extended",
          muzzle: "suppressor",
          barrel: "long",
          optic: "constructor",
        },
      },
    }),
  );
  await until(() => p.attachments.akm.magazine === "extended");
  assert.equal(p.ammo, 29);
  assert.equal(p.nextFire, cooldown);
  assert.equal(p.attachments.akm.optic, "none");
  a.ws.send(JSON.stringify({ type: "reload" }));
  await until(() => p.reloadUntil > 0);
  await until(() => p.ammo === 42, 4000);
  a.ws.send(
    JSON.stringify({
      type: "loadout",
      loadouts: { akm: { magazine: "fast" } },
    }),
  );
  await until(() => p.ammo === 26);
  a.ws.send(JSON.stringify({ type: "loadout", loadouts: {} }));
  await wait(50);
  assert.equal(p.ammo, 26);
  command(a, { weapon: "constructor" });
  await wait(30);
  assert.equal(p.weapon, "akm");
  assert.ok(a.events.some((e) => e.type === "loadout"));
  a.ws.send(JSON.stringify({ type: "reload" }));
  await until(() => p.reloadUntil > 0);
  a.ws.send(
    JSON.stringify({
      type: "loadout",
      loadouts: { akm: { magazine: "extended" } },
    }),
  );
  await until(() => p.reloadUntil === 0, 3500);
  assert.equal(p.ammo, 30);
});
test("active long guns preserve the complete supplied Mossberg and Quaternius meshes", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const [id, vertices] of [
    ["shotgun", 6414],
    ["sniper", 4146],
  ]) {
    const asset = JSON.parse(
      await readFile(
        new URL("../public/assets/" + id + ".json", import.meta.url),
        "utf8",
      ),
    );
    assert.equal(
      asset.object.userData.author,
      id === "shotgun" ? "J-Toastie" : "Quaternius",
    );
    assert.equal(
      asset.geometries.reduce(
        (n, g) => n + g.data.attributes.position.array.length / 3,
        0,
      ),
      vertices,
    );
  }
});
test("uploaded firearm catalog has unique models and only one RPG", async () => {
  const { BUNDLE, WEAPON_IDS } = await import("../public/catalog.js"),
    { readFile } = await import("node:fs/promises");
  assert.equal(
    WEAPON_IDS.filter(
      (id) => !["knife", "grenade", "flash", "axe"].includes(id),
    ).length,
    18,
  );
  assert.equal(new Set(WEAPON_IDS).size, WEAPON_IDS.length);
  assert.equal(WEAPON_IDS.filter((id) => id === "rpg").length, 1);
  const hashes = [];
  for (const w of BUNDLE) {
    const asset = JSON.parse(
      await readFile(
        new URL("../public/assets/" + w.id + ".json", import.meta.url),
        "utf8",
      ),
    );
    hashes.push(asset.object.userData.sha256);
    assert.ok(asset.geometries.length);
    for (const image of asset.images || []) {
      assert.ok(image.url.startsWith("/assets/textures/"));
      await readFile(new URL("../public" + image.url, import.meta.url));
    }
  }
  assert.equal(new Set(hashes).size, BUNDLE.length);
});
test("RPG direct hits explode, damage nearby opponents and spend one round", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    b = await connect(game.server.address().port),
    p = game.players.get(a.id),
    nearby = game.players.get(b.id),
    dummy = game.entities.get("dummy-1");
  Object.assign(p, { x: -13, z: -3 });
  Object.assign(nearby, { x: -11, z: -8 });
  command(a, { weapon: "rpg", fire: true, pitch: Math.atan2(-0.75, 5) });
  await until(() => a.events.some((e) => e.type === "explosion"));
  assert.equal(p.ammo, 0);
  assert.equal(dummy.health, 0);
  assert.ok(nearby.health < 100 && nearby.health > 0);
  assert.equal(
    a.events.filter((e) => e.type === "shot" && e.weapon === "rpg").length,
    1,
  );
});
test("bot randomizes its gun on every respawn and advertises firing animation state", async (t) => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  const a = await connect(game.server.address().port),
    p = game.players.get(a.id),
    bot = game.entities.get("training-bot");
  let previous = "pistol";
  for (let i = 0; i < 6; i++) {
    bot.health = 0;
    bot.respawnAt = 0;
    await until(() => bot.health === 100);
    assert.notEqual(bot.weapon, previous);
    assert.ok(WEAPONS[bot.weapon]);
    assert.equal(bot.ammo, WEAPONS[bot.weapon].magazine);
    previous = bot.weapon;
  }
  bot.weapon = "pistol";
  bot.ammo = 12;
  Object.assign(p, { x: 24, z: -10 });
  await until(() => bot.shotCount > 0, 4000);
  await until(() =>
    a.events.some(
      (e) =>
        e.type === "state" &&
        e.entities.some((e) => e.id === bot.id && e.shotCount > 0),
    ),
  );
});
test("imported gun muzzles align to their forward axis and rifle barrels face away from stocks", async () => {
  const { BUNDLE } = await import("../public/catalog.js"),
    { readFile } = await import("node:fs/promises");
  for (const w of BUNDLE) {
    const j = JSON.parse(
      await readFile(
        new URL("../public/assets/" + w.id + ".json", import.meta.url),
        "utf8",
      ),
    );
    let front = Infinity;
    for (const g of j.geometries) {
      const a = g.data.attributes.position.array;
      for (let i = 2; i < a.length; i += 3) front = Math.min(front, a[i]);
    }
    assert.ok(Math.abs(front - j.object.userData.muzzle[2]) < 1e-6);
    assert.equal(j.object.userData.forward, "-Z");
    if (["m21", "mk14", "mpx"].includes(w.id)) {
      const center = (name) => {
        const m = j.materials.find((m) => m.name.includes(name)),
          o = j.object.children.find((o) => o.material === m.uuid),
          a = j.geometries.find((g) => g.uuid === o.geometry).data.attributes
            .position.array;
        let z = 0;
        for (let i = 2; i < a.length; i += 3) z += a[i];
        return z / (a.length / 3);
      };
      assert.ok(center("Barrel") < center("Stock"));
    }
  }
});
