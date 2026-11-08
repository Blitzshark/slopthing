import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import { Progress } from "../progress.js";
import { createGameServer } from "../server.js";
import {
  BOSSES,
  bossSelection,
  shuffleBosses,
  DIFFICULTIES,
} from "../public/boss-shared.js";
const advance = (a, t) => {
  for (let i = 0; i < t; i += 1 / 60) a.step(1 / 60);
};
function arena(options = {}) {
  const a = new Arena({
      randomObjectives: false,
      objectiveDelay: 0,
      slots: 1,
      botFill: false,
      cinematics: false,
      ...options,
    }),
    p = a.join("p");
  a.cinematic = null;
  a.boss.inv = 0;
  a.encounter.expose(a);
  return [a, p];
}
test("selected bosses run in host order and a single boss is a complete room run", () => {
  const [a, p] = arena({ bosses: ["tide", "ember"] });
  assert.equal(a.boss.id, "tide");
  a.hit(a.boss, 1e6, p.id);
  assert.equal(a.phase, "camp");
  a.nextBoss();
  assert.equal(a.boss.id, "ember");
  assert.equal(a.round, 1);
  a.cinematic = null;
  a.encounter.expose(a);
  a.boss.inv = 0;
  a.hit(a.boss, 1e6, p.id);
  assert.equal(a.phase, "won");
  a.reset(true);
  assert.equal(a.phase, "lobby");
  assert.equal(a.bossQueue[0], "tide");
  const [b, q] = arena({ bosses: ["frost"] });
  b.hit(b.boss, 1e6, q.id);
  assert.equal(b.phase, "won");
});
test("boss choices are validated and cannot be changed during combat", () => {
  assert.deepEqual(bossSelection(["tide", "bad", "tide", null, "ember"]), [
    "tide",
    "ember",
  ]);
  const [a] = arena();
  assert.equal(a.configureBosses(["sand"], "easy"), false);
  a.reset(true);
  assert.equal(a.configureBosses(["sand", "ember"], "easy"), true);
  assert.equal(a.difficulty, "easy");
  assert.equal(a.configureBosses([], "hard"), false);
  assert.equal(a.configureBosses(["iron"], "bad"), false);
  assert.equal(new Set(shuffleBosses()).size, 8);
});
test("boss attacks vary by seed and do not repeat the last two choices", () => {
  const rolls = [];
  for (const seed of [42, 125]) {
    const [a] = arena({ seed });
    const choices = [];
    for (let i = 0; i < 24; i++) {
      a.bossAttack();
      choices.push(a.boss.recentMoves.at(-1));
    }
    for (let i = 2; i < choices.length; i++) {
      assert.notEqual(choices[i], choices[i - 1]);
      assert.notEqual(choices[i], choices[i - 2]);
    }
    assert.ok(new Set(choices).size >= 6);
    rolls.push(choices);
  }
  assert.notDeepEqual(rolls[0], rolls[1]);
});
test("difficulty changes health, damage and warning time, and Normal is softer", () => {
  const results = {};
  for (const difficulty of Object.keys(DIFFICULTIES)) {
    const [a, p] = arena({ difficulty });
    p.inv = 0;
    const hp = p.hp;
    a.damage(p, 50, { x: 0, y: 0 });
    const z = a.zone("circle", p.x, p.y, { at: a.time + 1 });
    results[difficulty] = {
      damage: hp - p.hp,
      hp: a.boss.maxHp,
      warning: z.warn,
    };
  }
  assert.ok(
    results.easy.damage < results.normal.damage &&
      results.normal.damage < results.hard.damage,
  );
  assert.ok(results.easy.hp < results.hard.hp);
  assert.ok(results.easy.warning > results.hard.warning);
  assert.equal(results.normal.damage, 42.5);
});
test("shared cinematics freeze simulation and clear player input", () => {
  const [a, p] = arena({ cinematics: true });
  a.cinematic = null;
  a.sceneQueue = [];
  a.encounter.solved = true;
  a.boss.shielded = false;
  a.boss.inv = 0;
  p.inv = 0;
  const time = a.time,
    hp = p.hp,
    bhp = a.boss.hp;
  a.projectiles.push({
    id: 999,
    x: 500,
    y: 500,
    vx: 300,
    vy: 0,
    life: 5,
    enemy: true,
    damage: 20,
  });
  a.startScene("objective", { title: "RELAY CHARGED" }, 0.7);
  a.startScene("shield", { title: "SHIELD BROKEN" }, 0.9);
  p.input.right = true;
  a.damage(p, 50);
  a.hit(a.boss, 100, p.id);
  advance(a, 1.2);
  assert.equal(a.time, time);
  assert.equal(p.hp, hp);
  assert.equal(a.boss.hp, bhp);
  assert.equal(a.projectiles[0].x, 500);
  assert.equal(a.cinematic.kind, "shield");
  advance(a, 0.6);
  assert.ok(a.time > time);
  assert.equal(p.input.right, false);
});
test("objectives, new stages and first ultimate in each stage trigger scenes", () => {
  const [a] = arena({ cinematics: true });
  a.cinematic = null;
  a.sceneQueue = [];
  a.encounter.solved = false;
  a.boss.shielded = true;
  a.encounter.active = false;
  a.encounter.objects = [];
  a.encounter.activate(a);
  assert.equal(a.cinematic.kind, "objective");
  a.cinematic = null;
  a.sceneQueue = [];
  a.boss.hp = a.boss.maxHp * 0.5;
  a.step(1 / 60);
  assert.equal(a.cinematic.kind, "phase");
  a.cinematic = null;
  a.boss.nextAttack = 7;
  a.bossAttack();
  assert.equal(a.cinematic.kind, "ultimate");
  a.cinematic = null;
  a.boss.nextAttack = 7;
  a.bossAttack();
  assert.equal(a.cinematic, null);
});
test("legacy unlocks migrate and stat upgrades, alternate moves and coins persist", () => {
  const dir = mkdtempSync("/tmp/bossbound-upgrades-"),
    token = "a".repeat(48);
  try {
    writeFileSync(
      dir + "/bossbound-progress.json",
      JSON.stringify({ [token]: ["ember"] }),
    );
    const store = new Progress(dir);
    assert.ok(store.get(token).unlocks.includes("ember"));
    store.reward(token, 600);
    for (let i = 0; i < 3; i++)
      assert.ok(!store.upgrade(token, "ember", "power").error);
    assert.ok(store.upgrade(token, "ember", "power").error);
    assert.ok(store.upgrade(token, "sand", "power").error);
    assert.ok(!store.unlockMove(token, "ember", "ember-alt-0").error);
    assert.ok(
      !store.setLoadout(token, "ember", ["ember-alt-0", null, null]).error,
    );
    assert.ok(
      store.setLoadout(token, "ember", ["ember-alt-0", "ember-alt-0", null])
        .error,
    );
    const record = new Progress(dir).get(token);
    assert.equal(record.upgrades.ember.power, 3);
    assert.equal(record.loadouts.ember[0], "ember-alt-0");
    assert.equal(record.coins, 200);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("mastery stats apply to health, damage and speed when spawning", () => {
  const [a, p] = arena();
  p.mastery = { swordsman: { power: 1, vitality: 1, agility: 1 } };
  a.spawn(p);
  assert.equal(p.maxHp, 151);
  assert.equal(a.speedFor(p), 230 * 1.04);
  const hp = a.boss.hp;
  a.hit(a.boss, 100, p.id);
  assert.equal(a.boss.hp, hp - 108);
});
function message(ws, type, predicate = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", handler);
      reject(Error("Missing " + type));
    }, 4000);
    const handler = (data) => {
      const m = JSON.parse(data);
      if (m.type === type && predicate(m)) {
        clearTimeout(timer);
        ws.off("message", handler);
        resolve(m);
      }
    };
    ws.on("message", handler);
  });
}
test("online lobby enforces host settings, saves upgrades, equips alternate moves and rewards victories", async () => {
  const dir = mkdtempSync("/tmp/bossbound-room-"),
    g = createGameServer({ dataDir: dir, cinematics: false });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  const url = "http://127.0.0.1:" + g.server.address().port;
  const auth = await fetch(url + "/api/profile"),
    cookie = auth.headers.get("set-cookie").split(";")[0],
    a = new WebSocket(url.replace("http", "ws"), {
      headers: { Cookie: cookie },
    }),
    b = new WebSocket(url.replace("http", "ws"));
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    let wait = message(a, "welcome");
    a.send(
      JSON.stringify({
        type: "create",
        bosses: ["sand", "frost"],
        difficulty: "easy",
        slots: 2,
        botFill: false,
        kit: "swordsman",
      }),
    );
    const welcome = await wait;
    let state = await message(a, "state");
    assert.equal(state.phase, "lobby");
    assert.equal(state.boss, null);
    assert.deepEqual(state.bossQueue, ["sand", "frost"]);
    wait = message(b, "welcome");
    b.send(
      JSON.stringify({ type: "join", code: welcome.code, kit: "swordsman" }),
    );
    await wait;
    b.send(
      JSON.stringify({
        type: "configure",
        bosses: ["iron"],
        difficulty: "hard",
      }),
    );
    state = await message(a, "state");
    assert.deepEqual(state.bossQueue, ["sand", "frost"]);
    wait = message(a, "profile");
    a.send(
      JSON.stringify({ type: "upgrade", kit: "swordsman", stat: "power" }),
    );
    const profile = await wait;
    assert.equal(profile.coins, 75);
    assert.equal(profile.upgrades.swordsman.power, 1);
    a.send(JSON.stringify({ type: "start" }));
    state = await message(a, "state", (s) => s.phase === "playing");
    const run = g.rooms.get(welcome.code).arena;
    run.cinematic = null;
    wait = message(a, "error");
    a.send(
      JSON.stringify({ type: "upgrade", kit: "swordsman", stat: "agility" }),
    );
    assert.match((await wait).message, /between fights/);
    run.encounter.expose(run);
    run.boss.inv = 0;
    run.hit(run.boss, 1e6, state.host);
    state = await message(a, "state", (s) => s.phase === "camp");
    assert.equal(state.players.find((p) => p.id === state.host).coins, 155);
    wait = message(a, "profile");
    a.send(
      JSON.stringify({
        type: "unlockMove",
        kit: "swordsman",
        move: "swordsman-alt-0",
      }),
    );
    assert.equal((await wait).coins, 55);
    wait = message(a, "profile");
    a.send(
      JSON.stringify({
        type: "loadout",
        kit: "swordsman",
        slots: ["swordsman-alt-0", null, null],
      }),
    );
    await wait;
    state = await message(a, "state");
    assert.equal(
      state.players.find((p) => p.id === state.host).skillSlots[0],
      "swordsman-alt-0",
    );
    const saved = await fetch(url + "/api/profile", {
      headers: { Cookie: cookie },
    }).then((r) => r.json());
    assert.equal(saved.upgrades.swordsman.power, 1);
    assert.equal(saved.loadouts.swordsman[0], "swordsman-alt-0");
  } finally {
    a.terminate();
    b.terminate();
    await g.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
