import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import {
  STAGES,
  POWERS,
  TASKS,
  cleanInput,
  TRACK_Y,
} from "../public/rail-shared.js";
import { createGameServer } from "../server.js";
const advance = (a, t) => {
  for (let n = 0; n < t; n += 1 / 60) a.step(1 / 60);
};
function solo() {
  const a = new Arena({ slots: 1, botFill: false, seed: 77 });
  const p = a.join("p", "Pilot");
  a.nextWave = a.nextTask = a.nextPower = a.nextEvent = 9999;
  return [a, p];
}
test("crew sizes and bot fill replace departures without adding seats", () => {
  const a = new Arena({ slots: 6 });
  assert.equal(a.players.size, 6);
  a.join("p");
  assert.equal(a.players.size, 6);
  assert.equal([...a.players.values()].filter((p) => p.bot).length, 5);
  a.remove("p");
  assert.equal(a.players.size, 6);
  assert.equal(new Arena({ slots: 1, botFill: false }).players.size, 0);
});
test("the train always moves; crew and enemies are carried, while players stay on deck", () => {
  const [a, p] = solo();
  const x = p.x,
    t = a.train.x,
    e = a.enemy("outlaw", t + 450, 200);
  e.cooldown = 99;
  e.speed = 0;
  const old = e.x;
  advance(a, 1);
  assert.ok(a.train.x > t + 100);
  assert.ok(p.x > x + 100);
  assert.ok(e.x > old + 100);
  p.input = cleanInput({ left: true, up: true, sprint: true });
  advance(a, 5);
  assert.ok(p.x >= a.train.x - 530);
  assert.ok(p.y >= TRACK_Y - 48);
});
test("emergency work requires proximity and holding interact without shooting", () => {
  const [a, p] = solo();
  const t = a.task("boiler");
  a.train.hp = 500;
  p.input = cleanInput({ interact: true });
  advance(a, 0.5);
  assert.equal(t.progress, 0);
  p.x = t.x;
  p.y = t.y;
  p.input = cleanInput({ interact: true, fire: true });
  advance(a, 0.3);
  assert.equal(t.progress, 0);
  p.input = cleanInput({ interact: true });
  advance(a, 2.1);
  assert.equal(a.completedTasks, 1);
  assert.ok(a.train.hp >= 525);
  assert.equal(a.tasks.length, 0);
});
test("failed tasks hurt the shared hull, and solo crews have at most one emergency", () => {
  const [a] = solo();
  const t = a.task("fire");
  assert.ok(t);
  assert.equal(a.task("signal"), null);
  t.deadline = a.time + 0.1;
  advance(a, 0.2);
  assert.ok(a.train.hp < 606 && a.train.hp > 600);
  assert.equal(a.train.fire, 0);
  assert.equal(a.tasks.length, 0);
});
test("powerups use proximity, cannot be collected twice, and give their real effects", () => {
  const [a, p] = solo();
  const q = a.power("barrier", p.x + 200, p.y);
  assert.equal(a.collect(p, q), false);
  q.x = p.x;
  assert.equal(a.collect(p, q), true);
  assert.equal(p.shield, 60);
  assert.equal(a.collect(p, q), false);
  p.inv = 0;
  a.damage(p, 25);
  assert.equal(p.hp, 100);
  assert.equal(p.shield, 35);
  a.collect(p, a.power("overdrive", p.x, p.y));
  assert.ok(p.powers.overdrive > a.time);
  p.weapon = "revolver";
  a.shoot(p);
  assert.ok(p.shot < 0.2);
  a.train.hp = 400;
  a.collect(p, a.power("repair", p.x, p.y));
  assert.equal(a.train.hp, 470);
});
test("piercing shots hit separate targets once rather than repeating damage every tick", () => {
  const [a, p] = solo();
  p.x = a.train.x;
  p.y = 650;
  p.aim = -Math.PI / 2;
  p.weapon = "revolver";
  p.powers.piercing = 99;
  const e = a.enemy("brute", p.x, 520),
    q = a.enemy("brute", p.x, 420);
  e.speed = q.speed = 0;
  e.cooldown = q.cooldown = 99;
  a.shoot(p);
  advance(a, 0.3);
  assert.equal(e.hp, 156);
  assert.equal(q.hp, 156);
});
test("chain-lightning arcs damage nearby enemies", () => {
  const [a, p] = solo();
  p.x = a.train.x;
  p.y = 650;
  p.aim = -Math.PI / 2;
  p.weapon = "revolver";
  p.powers.shock = 99;
  const e = a.enemy("brute", p.x, 530),
    q = a.enemy("brute", p.x + 80, 520);
  e.speed = q.speed = 0;
  e.cooldown = q.cooldown = 99;
  a.shoot(p);
  advance(a, 0.15);
  assert.ok(e.hp < 190 && q.hp < 190);
  assert.ok(a.events.some((e) => e.type === "arc"));
});
test("stages introduce bosses and cinematics pause combat clocks", () => {
  const [a] = solo();
  a.stageTime = STAGES[0].duration;
  a.step(1 / 60);
  assert.equal(a.stageMode, "boss");
  assert.ok(a.enemies.some((e) => e.type === "rider" && e.boss));
  const time = a.time,
    x = a.train.x;
  a.step(1);
  assert.equal(a.time, time);
  assert.equal(a.train.x, x);
});
test("each boss cycles four distinct attacks with warnings and summons", () => {
  for (let stage = 0; stage < 3; stage++) {
    const [a] = solo();
    a.stage = stage;
    const boss = a.enemy(STAGES[stage].boss, a.train.x + 200, 450, true);
    for (let i = 0; i < 4; i++) a.bossAttack(boss);
    assert.ok(a.zones.length >= 4);
    assert.ok(a.bullets.length >= 9);
    assert.ok(a.enemies.length > 1);
    assert.equal(
      new Set(a.events.filter((e) => e.type === "bossmove").map((e) => e.name))
        .size,
      4,
    );
  }
});
test("shared upgrade voting is one vote per crew member and persists to the next stage", () => {
  const [a, p] = solo();
  a.stageClear();
  assert.equal(a.phase, "intermission");
  a.upgradeChoices = ["damage", "hull", "medic"];
  a.vote("p", "damage");
  a.vote("p", "hull");
  a.vote("fake", "medic");
  assert.equal(Object.keys(a.votes).length, 1);
  a.nextStage();
  assert.equal(a.stage, 1);
  assert.equal(a.train.maxHp, 750);
  assert.ok(a.upgrades.includes("hull"));
  assert.equal(a.phase, "playing");
});
test("final boss defeat wins; a crew wipe loses; hold-to-revive recovers a teammate", () => {
  let [a, p] = solo();
  a.stage = 2;
  const e = a.enemy("engine", a.train.x + 300, 400, true);
  a.hit(e, 100000, "p");
  assert.equal(a.phase, "won");
  [a, p] = solo();
  p.inv = 0;
  a.damage(p, 200);
  a.step(1 / 60);
  assert.equal(a.phase, "lost");
  a = new Arena({ slots: 2, botFill: false });
  p = a.join("p");
  const q = a.join("q");
  q.x = p.x + 25;
  q.y = p.y;
  q.inv = 0;
  a.damage(q, 200);
  p.input = cleanInput({ interact: true });
  a.nextWave = a.nextTask = a.nextPower = a.nextEvent = 9999;
  advance(a, 2.5);
  assert.equal(q.down, 0);
  assert.ok(q.hp > 0);
});
test("long bot-assisted combat remains finite and bots complete emergency work", () => {
  const a = new Arena({ slots: 4, seed: 3 });
  const p = a.join("p");
  p.inv = 9999;
  a.task("furnace");
  advance(a, 30);
  assert.ok(a.completedTasks > 0);
  for (const p of a.players.values())
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.hp) && p.ammo >= 0);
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
test("online lobbies share stage state, restrict host start, accept only crew upgrade votes, and migrate hosts", async () => {
  const g = createGameServer();
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  const url = `http://127.0.0.1:${g.server.address().port}`,
    a = new WebSocket(url.replace("http", "ws")),
    b = new WebSocket(url.replace("http", "ws"));
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    assert.equal(
      (await fetch(url + "/health").then((r) => r.json())).game,
      "Ironbound",
    );
    let wait = message(a, "welcome");
    a.send(
      JSON.stringify({
        type: "create",
        slots: 3,
        botFill: true,
        private: true,
        name: "Driver",
      }),
    );
    const welcome = await wait;
    wait = message(b, "rooms");
    b.send(JSON.stringify({ type: "list" }));
    assert.ok(!(await wait).rooms.some((r) => r.code === welcome.code));
    wait = message(b, "welcome");
    b.send(
      JSON.stringify({ type: "join", code: welcome.code, name: "Gunner" }),
    );
    await wait;
    let s = await message(b, "state");
    assert.equal(s.players.length, 3);
    b.send(JSON.stringify({ type: "start" }));
    assert.equal((await message(b, "state")).phase, "lobby");
    a.send(JSON.stringify({ type: "start" }));
    s = await message(b, "state");
    assert.equal(s.phase, "playing");
    assert.ok(s.cinematic);
    const room = g.rooms.get(welcome.code);
    room.arena.cinematic = null;
    room.arena.stageClear();
    room.arena.upgradeChoices = ["hull", "damage", "shield"];
    b.send(JSON.stringify({ type: "upgrade", key: "shield" }));
    s = await message(b, "state");
    const id = s.players.find((p) => p.name === "Gunner").id;
    assert.equal(s.votes[id], "shield");
    a.close();
    await once(a, "close");
    s = await message(b, "state");
    assert.equal(s.host, id);
    assert.equal(s.players.length, 3);
    b.send("null");
    b.send(JSON.stringify({ type: "input", input: null }));
    assert.equal((await message(b, "state")).type, "state");
  } finally {
    a.terminate();
    b.terminate();
    await g.close();
  }
});

test("incoming shots cross the deck and can hit crew instead of disappearing on the train edge", () => {
  const [a, p] = solo();
  p.x = a.train.x;
  p.y = 650;
  p.inv = 0;
  a.bullets.push({
    id: 1,
    x: p.x,
    y: 510,
    vx: 0,
    vy: 330,
    life: 2,
    damage: 20,
    enemy: true,
    kind: "enemy",
  });
  advance(a, 0.45);
  assert.equal(p.hp, 80);
});
