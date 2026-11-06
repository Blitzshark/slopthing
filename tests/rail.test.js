import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import { Navigator } from "../navigation.js";
import {
  makeWorld,
  TRACK_Y,
  cleanInput,
  WEAPONS,
} from "../public/rail-shared.js";
import { createGameServer } from "../server.js";
const advance = (a, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) a.step(1 / 60);
};
test("seeded frontier has six distinct stops, walk-in buildings, and reachable supplies", () => {
  const w = makeWorld(371);
  assert.deepEqual(w, makeWorld(371));
  assert.notDeepEqual(w, makeWorld(372));
  assert.equal(w.stations.length, 6);
  const nav = new Navigator(w.colliders);
  for (const b of w.buildings) {
    const target = { x: b.x + b.w / 2, y: b.y + b.h / 2 },
      start = { x: b.x + b.w / 2, y: 650 };
    assert.ok(
      nav.path(start, target).length > 0,
      `door reachable: ${b.type} ${b.x}`,
    );
  }
  assert.ok(w.loot.some((q) => q.type === "rifle"));
  assert.ok(w.loot.some((q) => q.type === "coal"));
});
test("configurable crews fill with bots and humans replace a seat", () => {
  const a = new Arena({ slots: 6 });
  assert.equal(a.players.size, 6);
  a.join("p", "Pilot");
  assert.equal(a.players.size, 6);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 5);
  a.remove("p");
  assert.equal(a.players.size, 6);
  assert.equal(new Arena({ slots: 1, botFill: false }).players.size, 0);
});
test("train carries aboard players, burns fuel, and stops at the next town", () => {
  const a = new Arena({ slots: 1, botFill: false }),
    p = a.join("p");
  p.x = a.train.x;
  p.y = TRACK_Y;
  const old = p.x,
    fuel = a.train.fuel;
  a.train.moving = true;
  advance(a, 1);
  assert.ok(p.x > old + 80);
  assert.ok(a.train.fuel < fuel);
  a.train.x = a.world.stations[1].x - 2;
  p.x = a.train.x;
  a.step(0.1);
  assert.equal(a.station, 1);
  assert.equal(a.train.moving, false);
  assert.ok(a.enemies.some((e) => e.hp > 0));
});
test("loot has proximity and cost checks; fuel and repairs consume supplies once per press", () => {
  const a = new Arena({ slots: 1, botFill: false }),
    p = a.join("p");
  a.items = [];
  a.drop("coal", p.x + 200, p.y);
  assert.equal(a.loot(p, a.items[0]), false);
  p.x += 200;
  assert.equal(a.loot(p, a.items[0]), true);
  assert.equal(a.loot(p, a.items[0]), false);
  a.drop("rifle", p.x, p.y, 25);
  assert.equal(a.loot(p, a.items[1]), false);
  a.cash = 25;
  assert.equal(a.loot(p, a.items[1]), true);
  assert.ok(p.weapons.includes("rifle"));
  assert.equal(a.cash, 0);
  p.x = a.train.x;
  p.y = TRACK_Y;
  a.train.fuel = 15;
  a.train.hp = 200;
  a.train.fire = 10;
  p.input = cleanInput({ fuel: true, repair: true });
  a.step(1 / 60);
  assert.equal(a.train.fuel, 40);
  assert.equal(a.train.fire, 0);
  assert.ok(a.train.hp > 240);
  const coal = p.inventory.coal;
  a.step(1 / 60);
  assert.equal(p.inventory.coal, coal);
});
test("guns use ammunition, reload finite reserves, and bullets stop at walls", () => {
  const a = new Arena({ slots: 1, botFill: false }),
    p = a.join("p");
  p.x = 300;
  p.y = 600;
  p.aim = 0;
  a.world.colliders = [{ x: 350, y: 550, w: 20, h: 100 }];
  const e = a.enemy("walker", 450, 600);
  e.speed = 0;
  e.cooldown = 99;
  a.shoot(p);
  assert.equal(p.loaded.revolver, 5);
  advance(a, 0.3);
  assert.equal(e.hp, e.maxHp);
  p.loaded.revolver = 0;
  p.ammo = 3;
  a.reload(p);
  advance(a, 1.3);
  assert.equal(p.loaded.revolver, 3);
  assert.equal(p.ammo, 0);
});
test("hold-to-revive restores a teammate, while a total crew down ends the expedition", () => {
  const a = new Arena({ slots: 2, botFill: false }),
    p = a.join("p"),
    q = a.join("q");
  q.x = p.x + 25;
  q.y = p.y;
  q.inv = 0;
  a.damage(q, 100);
  assert.equal(q.down, 40);
  p.input = cleanInput({ interact: true });
  advance(a, 2.5);
  assert.equal(q.down, 0);
  assert.equal(q.hp, 55);
  p.inv = 0;
  q.inv = 0;
  a.damage(p, 200);
  a.damage(q, 200);
  a.step(1 / 60);
  assert.equal(a.phase, "lost");
});
test("boss introductions pause combat and bosses have four distinct attack patterns", () => {
  const a = new Arena({ slots: 1, botFill: false });
  a.join("p");
  a.train.x = a.world.stations[3].x;
  a.arrive(3);
  assert.ok(a.cinematic);
  const time = a.time,
    enemy = a.enemies[0],
    x = enemy.x;
  a.step(1);
  assert.equal(a.time, time);
  assert.equal(enemy.x, x);
  a.cinematic = null;
  const boss = a.enemies.find((e) => e.type === "marshal");
  for (let i = 0; i < 4; i++) a.bossAttack(boss);
  assert.ok(a.zones.length >= 10);
  assert.ok(a.bullets.length >= 9);
  assert.ok(a.enemies.some((e) => e.type === "outlaw"));
  a.damageEnemy(boss, 2000, "p");
  assert.ok(a.bossCleared.includes("marshal"));
  assert.ok(a.cash >= 100);
});
test("final gate only opens after the Bellkeeper is defeated", () => {
  const a = new Arena({ slots: 1, botFill: false }),
    p = a.join("p");
  a.train.x = a.world.stations[5].x;
  a.arrive(5);
  p.x = a.train.x + 155;
  p.y = TRACK_Y;
  a.items = [];
  a.interact(p);
  assert.equal(a.phase, "playing");
  const boss = a.enemies.find((e) => e.type === "bellkeeper");
  a.damageEnemy(boss, 3000, "p");
  a.cinematic = null;
  a.interact(p);
  assert.equal(a.phase, "won");
});
test("encounters change the run and bot simulation stays finite", () => {
  const a = new Arena({ slots: 3 });
  a.join("p");
  a.event("fire");
  assert.ok(a.train.fire > 0);
  a.event("storm");
  assert.equal(a.weather, "storm");
  a.event("merchant");
  assert.ok(a.items.some((q) => q.cost > 0));
  a.event("wolves");
  assert.ok(a.enemies.some((e) => e.type === "hound"));
  advance(a, 30);
  for (const p of a.players.values())
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && p.ammo >= 0);
  assert.ok(Number.isFinite(a.train.hp));
  assert.ok(cleanInput(null));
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
test("online crews respect size, privacy, host-only departure, host migration, and shared snapshots", async () => {
  const game = createGameServer();
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  const url = `http://127.0.0.1:${game.server.address().port}`,
    a = new WebSocket(url.replace("http", "ws")),
    b = new WebSocket(url.replace("http", "ws"));
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    assert.equal(
      (await fetch(url + "/health").then((r) => r.json())).game,
      "The Last Lantern",
    );
    let wait = message(a, "welcome");
    a.send(
      JSON.stringify({
        type: "create",
        name: "Conductor",
        roomName: "Night Crew",
        slots: 3,
        private: true,
        botFill: true,
      }),
    );
    const welcome = await wait;
    wait = message(b, "rooms");
    b.send(JSON.stringify({ type: "list" }));
    assert.ok(!(await wait).rooms.some((r) => r.code === welcome.code));
    wait = message(b, "welcome");
    b.send(JSON.stringify({ type: "join", name: "Scout", code: welcome.code }));
    await wait;
    let s = await message(b, "state");
    assert.equal(s.players.length, 3);
    assert.equal(s.phase, "lobby");
    b.send(JSON.stringify({ type: "start" }));
    s = await message(b, "state");
    assert.equal(s.phase, "lobby");
    a.send(JSON.stringify({ type: "start" }));
    s = await message(b, "state");
    assert.equal(s.phase, "playing");
    assert.ok(s.cinematic);
    a.close();
    await once(a, "close");
    s = await message(b, "state");
    assert.equal(s.host, s.players.find((p) => p.name === "Scout").id);
    assert.equal(s.players.length, 3);
    b.send(JSON.stringify({ type: "input", input: null }));
    b.send("null");
    b.send("bad json");
    assert.equal((await message(b, "state")).type, "state");
  } finally {
    a.terminate();
    b.terminate();
    await game.close();
  }
});
