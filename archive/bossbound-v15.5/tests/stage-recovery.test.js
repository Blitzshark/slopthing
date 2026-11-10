import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../arena.js";
import { Encounter } from "../encounters.js";
import { STAGE_TRIALS } from "../stage-trials.js";
import { BOSSES, cleanInput } from "../public/boss-shared.js";
const advance = (a, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) a.step(1 / 60);
};
function solo(options = {}) {
  const a = new Arena({
    slots: 1,
    botFill: false,
    tutorials: false,
    cinematics: false,
    objectiveDelay: 0,
    randomObjectives: false,
    ...options,
  });
  const p = a.join("p");
  a.boss.attackTimer = 999;
  p.inv = 0;
  return [a, p];
}
test("every later boss stage changes the objective rules and instructions", () => {
  for (const b of BOSSES) {
    const kinds = [];
    for (let phase = 1; phase <= b.phases; phase++) {
      const [a] = solo({ bosses: [b.id] });
      a.boss.phase = phase;
      a.encounter = new Encounter(a);
      const e = a.encounter,
        s = e.summary(a.time);
      assert.ok(s.title && s.instruction);
      if (phase > 1) {
        assert.equal(s.variant, `${b.id}-${phase}`);
        assert.ok(STAGE_TRIALS[b.id][phase - 2]);
      }
      kinds.push(
        e.objects
          .map((o) => o.kind)
          .sort()
          .join(","),
      );
    }
    assert.equal(new Set(kinds).size, b.phases, b.id);
  }
});
test("companions can complete every later-stage objective using its real rules", () => {
  for (const b of BOSSES)
    for (let phase = 2; phase <= b.phases; phase++) {
      const a = new Arena({
        slots: 3,
        botFill: true,
        tutorials: false,
        cinematics: false,
        objectiveDelay: 0,
        randomObjectives: false,
        bosses: [b.id],
        seed: 42,
      });
      a.boss.phase = phase;
      a.boss.hp = (a.boss.maxHp * (b.phases - phase + 0.7)) / b.phases;
      a.boss.attackTimer = 999;
      a.encounter = new Encounter(a);
      for (const p of a.players.values()) {
        p.hp = p.maxHp = 100000;
        p.inv = 999;
      }
      for (let t = 0; t < 240 && !a.encounter.solved; t += 1 / 60)
        a.step(1 / 60);
      assert.ok(
        a.encounter.solved,
        `${b.id} stage ${phase}: ${a.encounter.count}/${a.encounter.required}`,
      );
      assert.equal(a.boss.shielded, false);
    }
});
test("a lost warden sigil drops on death and can still be returned", () => {
  const [a, p] = solo({ bosses: ["eclipse"] });
  a.boss.phase = 2;
  a.encounter = new Encounter(a);
  const e = a.encounter;
  p.realm = 1;
  p.carried = 1;
  p.inv = 0;
  a.damage(p, 10000);
  const dropped = e.objects.find(
    (o) => o.kind === "trial-cache" && o.ready && !o.guardId,
  );
  assert.ok(dropped);
  assert.equal(dropped.realm, 1);
  assert.equal(p.carried, 0);
  a.revivePlayer(p);
  a.time = 0.1;
  p.x = dropped.x;
  p.y = dropped.y;
  p.input = cleanInput({ revive: true });
  e.step(a, 0.05);
  assert.equal(p.carried, 1);
  const portal = e.objects.find((o) => o.kind === "portal" && o.realm === 1);
  p.x = portal.x;
  p.y = portal.y;
  e.step(a, 0.05);
  assert.equal(e.count, 1);
});
test("two party rallies precede defeat and preserve encounter progress", () => {
  const [a, p] = solo();
  p.selfRevives = 0;
  const first = a.encounter.objects[0];
  a.encounter.complete(a, first);
  for (let n = 0; n < 2; n++) {
    p.inv = 0;
    a.damage(p, 10000);
    a.step(1 / 60);
    assert.equal(a.phase, "playing");
    assert.ok(a.recoveryAt > a.time);
    advance(a, 5.1);
    assert.equal(p.down, 0);
    assert.equal(p.dead, false);
    assert.ok(p.hp > 0);
    assert.equal(a.recoveriesLeft, 1 - n);
    assert.equal(a.encounter.count, 1);
  }
  p.inv = 0;
  a.damage(p, 10000);
  advance(a, 5.2);
  assert.equal(a.phase, "lost");
});
test("bleed-out lasts a minute and personal recovery does not consume party rallies", () => {
  const [a, p] = solo({ slots: 2 });
  const other = a.join("other");
  other.inv = 999;
  a.damage(p, 10000);
  advance(a, 31);
  assert.ok(p.down > 28 && p.down < 30);
  p.input = cleanInput({ revive: true });
  advance(a, 3.1);
  assert.equal(p.down, 0);
  assert.equal(p.selfRevives, 0);
  assert.equal(a.recoveriesLeft, 2);
  assert.ok(p.inv > 0);
});
test("bots rescue nearby allies while an objective is still active", () => {
  const [a, p] = solo({ slots: 2, botFill: true });
  const bot = [...a.players.values()].find((p) => p.bot);
  p.x = bot.x + 20;
  p.y = bot.y;
  a.damage(p, 10000);
  advance(a, 2.5);
  assert.equal(p.down, 0);
  assert.equal(a.recoveriesLeft, 2);
});
test("dimension navigation reuses its graph and excludes it from snapshots", () => {
  const [a, p] = solo({ bosses: ["eclipse"] });
  p.realm = 1;
  p.x = 650;
  p.y = 1000;
  const e = a.encounter,
    goal = { id: "far", x: 1500, y: 1000 };
  e.navigate(p, goal);
  const graph = e.navigation.get(1);
  assert.ok(graph);
  p.objectivePath = null;
  e.navigate(p, { id: "other", x: 1550, y: 1100 });
  assert.equal(e.navigation.get(1), graph);
  const snapshot = JSON.stringify(a.snapshot());
  assert.ok(snapshot.length < 35000);
  assert.ok(!snapshot.includes('"neighbors"'));
});

test("Iron uses its full attack selection during later-stage tasks", () => {
  const [a] = solo({ bosses: ["iron"] });
  a.boss.phase = 2;
  a.encounter = new Encounter(a);
  a.boss.nextAttack = 1;
  a.bossAttack();
  assert.equal(a.boss.recentMoves.at(-1), 1);
});

test("attached parasites remain reachable when the boss touches arena walls", () => {
  const [a] = solo({ bosses: ["tide"] });
  a.boss.phase = 3;
  a.encounter = new Encounter(a);
  for (const [x, y] of [
    [170, 200],
    [3230, 2230],
  ]) {
    a.boss.x = x;
    a.boss.y = y;
    a.encounter.step(a, 0.05);
    for (const o of a.encounter.objects) {
      assert.ok(o.x >= 210 && o.x <= 3190);
      assert.ok(o.y >= 240 && o.y <= 2190);
    }
  }
});
