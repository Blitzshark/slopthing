import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../arena.js";
import { Progress } from "../progress.js";
import { createGameServer } from "../server.js";
import {
  ALTERNATE_MOVES,
  BOSSES,
  REVIVE_SECONDS,
  cleanInput,
} from "../public/boss-shared.js";
import { mkdtempSync, rmSync } from "node:fs";
import { once } from "node:events";
import { WebSocket } from "ws";
const advance = (a, t) => {
  for (let n = 0; n < t; n += 1 / 60) a.step(1 / 60);
};
function setup(options = {}) {
  const a = new Arena({
      tutorials: false,
      randomObjectives: false,
      slots: 1,
      botFill: false,
      cinematics: false,
      ...options,
    }),
    p = a.join("p");
  a.cinematic = null;
  a.boss.inv = 0;
  a.boss.attackTimer = 999;
  p.inv = 999;
  return [a, p];
}
test("objectives and shield appear ten combat seconds into each stage, never at spawn", () => {
  const [a, p] = setup();
  assert.equal(a.encounter.active, false);
  assert.equal(a.encounter.objects.length, 0);
  assert.equal(a.boss.shielded, false);
  assert.equal(a.encounter.botGoal(a, p), null);
  a.hit(a.boss, 1e6, p.id);
  assert.equal(a.boss.phase, 1);
  assert.ok(a.boss.hp > (a.boss.maxHp * 2) / 3);
  advance(a, 9.8);
  assert.equal(a.encounter.active, false);
  advance(a, 0.25);
  assert.equal(a.encounter.active, true);
  assert.equal(a.boss.shielded, true);
  assert.equal(a.encounter.objects.length, 3);
  a.encounter.expose(a);
  a.hit(a.boss, 10, p.id);
  a.step(1 / 60);
  assert.equal(a.boss.phase, 2);
  assert.equal(a.encounter.active, false);
  assert.equal(a.encounter.objects.length, 0);
});
test("dimension enemies and portals are delayed along with their objective", () => {
  const [a] = setup({ bosses: ["eclipse"] });
  assert.equal(a.adds.length, 0);
  assert.equal(a.encounter.objects.length, 0);
  advance(a, 10.1);
  assert.equal(a.adds.filter((e) => e.realm).length, 4);
  assert.ok(a.encounter.objects.some((o) => o.kind === "portal"));
});
test("reviving takes 1.25 seconds with matching progress in shared rules", () => {
  const a = new Arena({
      tutorials: false,
      randomObjectives: false,
      objectiveDelay: 0,
      slots: 2,
      botFill: false,
      cinematics: false,
    }),
    p = a.join("p"),
    q = a.join("q");
  a.cinematic = null;
  a.boss.attackTimer = 999;
  p.inv = 999;
  q.inv = 0;
  q.x = p.x + 25;
  q.y = p.y;
  a.damage(q, 1000);
  p.input = cleanInput({ revive: true });
  advance(a, 1.1);
  assert.ok(q.down);
  advance(a, 0.2);
  assert.equal(q.down, 0);
  assert.ok(q.hp > 0);
  assert.equal(REVIVE_SECONDS, 1.25);
});
test("major attack recovery prevents immediate follow-up after the warning ends", () => {
  const [a] = setup({ objectiveDelay: 0 });
  a.encounter.expose(a);
  a.boss.nextAttack = 1;
  a.bossAttack();
  const count = a.boss.sequence,
    until = a.boss.recoveryUntil;
  advance(a, 0.7);
  a.boss.attackTimer = 0;
  advance(a, 0.6);
  assert.equal(a.boss.sequence, count);
  assert.ok(a.time < until);
  advance(a, 0.7);
  assert.ok(a.boss.sequence > count);
});
test("every moveset now has four alternate attacks, and all of them cast safely", () => {
  for (const [kit, moves] of Object.entries(ALTERNATE_MOVES)) {
    assert.equal(moves.length, 4);
    assert.equal(new Set(moves.map((m) => m.id)).size, 4);
    for (const move of moves) {
      const [a, p] = setup({ objectiveDelay: 0 });
      a.encounter.expose(a);
      p.kit = kit;
      p.skillSlots = [move.id, null, null];
      p.input = cleanInput({ aim: 0, aimX: a.boss.x, aimY: a.boss.y });
      assert.equal(a.skill(p, 0), true, move.id);
      advance(a, 0.1);
    }
  }
});
test("Bryan has persistent unlimited spending, while usernames are case-insensitively reserved", () => {
  const dir = mkdtempSync("/tmp/bossbound-bryan-");
  try {
    const s = new Progress(dir),
      token = "a".repeat(48),
      other = "b".repeat(48);
    assert.equal(s.claimUsername(token, " Bryan ").unlimitedCoins, true);
    const coins = s.get(token).coins;
    for (const kit of ["swordsman", "magician", "defender"]) {
      for (const stat of ["power", "vitality", "agility"])
        for (let n = 0; n < 3; n++)
          assert.ok(!s.upgrade(token, kit, stat).error);
      for (const move of ALTERNATE_MOVES[kit])
        assert.ok(!s.unlockMove(token, kit, move.id).error);
    }
    assert.equal(s.get(token).coins, coins);
    assert.ok(s.claimUsername(other, "bRyAn").error);
    assert.equal(new Progress(dir).get(token).unlimitedCoins, true);
    s.claimUsername(token, "Bryan Prime");
    assert.ok(s.claimUsername(other, "Bryan").error);
    s.claimUsername(other, "Ordinary");
    s.upgrade(other, "swordsman", "power");
    assert.equal(s.get(other).coins, 75);
    assert.equal(s.get(other).unlimitedCoins, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
function message(ws, type) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      ws.off("message", handler);
      reject(Error("Missing " + type));
    }, 4000);
    const handler = (raw) => {
      const data = JSON.parse(raw);
      if (data.type === type) {
        clearTimeout(timeout);
        ws.off("message", handler);
        resolve(data);
      }
    };
    ws.on("message", handler);
  });
}
test("online duplicates are rejected without leaking rooms and Bryan receives the saved privilege", async () => {
  const dir = mkdtempSync("/tmp/bossbound-names-"),
    g = createGameServer({ dataDir: dir, cinematics: false });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  const url = "ws://127.0.0.1:" + g.server.address().port,
    a = new WebSocket(url),
    b = new WebSocket(url);
  try {
    await Promise.all([once(a, "open"), once(b, "open")]);
    let wait = message(a, "profile");
    a.send(JSON.stringify({ type: "identity", name: "Bryan" }));
    assert.equal((await wait).unlimitedCoins, true);
    wait = message(a, "welcome");
    a.send(
      JSON.stringify({
        type: "create",
        name: "Bryan",
        slots: 2,
        bosses: ["ember"],
      }),
    );
    const welcome = await wait;
    const before = g.rooms.size;
    wait = message(b, "error");
    b.send(JSON.stringify({ type: "create", name: "bryan", slots: 1 }));
    assert.match((await wait).message, /already online/);
    assert.equal(g.rooms.size, before);
    wait = message(b, "error");
    b.send(JSON.stringify({ type: "identity", name: "BRYAN" }));
    assert.match((await wait).message, /taken/);
    wait = message(b, "welcome");
    b.send(JSON.stringify({ type: "join", name: "Guest", code: welcome.code }));
    await wait;
    const state = await message(a, "state");
    const names = state.players.map((p) => p.name.toLowerCase());
    assert.equal(new Set(names).size, names.length);
    assert.equal(
      state.players.find((p) => p.name === "Bryan").unlimitedCoins,
      true,
    );
  } finally {
    a.terminate();
    b.terminate();
    await g.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
