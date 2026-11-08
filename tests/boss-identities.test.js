import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { Arena } from "../arena.js";
import { Progress } from "../progress.js";
import {
  BOSSES,
  KITS,
  ALTERNATE_MOVES,
  cleanInput,
} from "../public/boss-shared.js";
import { BOSS_STORIES } from "../public/boss-lore.js";

function setup(id = "ember", options = {}) {
  const a = new Arena({
    slots: 1,
    botFill: false,
    randomObjectives: false,
    objectiveDelay: 0,
    tutorials: false,
    bosses: [id],
    ...options,
  });
  const p = a.join("p");
  a.boss.inv = 0;
  a.boss.attackTimer = 999;
  a.encounter.expose(a);
  return [a, p];
}
test("every boss has a separate attack layout and authored encounter identity", () => {
  const signatures = [];
  for (const boss of BOSSES) {
    const [a, p] = setup(boss.id);
    p.x = 2000;
    p.y = 1400;
    const patterns = [];
    for (let n = 0; n < 8; n++) {
      a.zones = [];
      a.pendingShots = [];
      a.adds = [];
      a.boss.x = 1700;
      a.boss.y = 1100;
      a.boss.nextAttack = n;
      a.bossAttack();
      patterns.push(
        JSON.stringify({
          zones: a.zones.map((z) => [
            z.shape,
            z.x,
            z.y,
            z.at,
            z.r,
            z.angle,
            z.width,
            z.dodgeOnly,
          ]),
          shots: a.pendingShots.map((q) => [q.x, q.y, q.vx, q.vy, q.releaseAt]),
          minions: a.adds.map((e) => e.type),
        }),
      );
    }
    assert.equal(new Set(patterns).size, 8, boss.id);
    signatures.push(patterns.join("|"));
    assert.ok(BOSS_STORIES[boss.id].objective);
    assert.equal(BOSS_STORIES[boss.id].phases.length, boss.phases);
  }
  assert.equal(new Set(signatures).size, 8);
  assert.equal(
    new Set(Object.values(BOSS_STORIES).map((s) => s.motion)).size,
    8,
  );
});
test("no entry, objective, shield, ultimate, victory or wipe cinematics interrupt play", () => {
  const [a, p] = setup("ember");
  assert.equal(a.cinematic, null);
  for (const kind of [
    "intro",
    "objective",
    "shield",
    "ultimate",
    "victory",
    "wipe",
  ])
    a.startScene(kind);
  assert.equal(a.cinematic, null);
  assert.equal(a.sceneQueue.length, 0);
  a.boss.nextAttack = 7;
  a.bossAttack();
  assert.equal(a.cinematic, null);
  assert.equal(a.attackName, "");
  assert.equal(a.events.filter((e) => e.type === "bossmove").at(-1).name, "");
  a.hit(a.boss, 1e8, p.id);
  assert.equal(a.cinematic, null);
});
test("all default, alternate and ultimate player moves leave boss position unchanged", () => {
  for (const kit of Object.keys(KITS)) {
    for (const move of [null, ...ALTERNATE_MOVES[kit].map((m) => m.id)]) {
      const [a, p] = setup();
      p.kit = kit;
      p.x = a.boss.x - 180;
      p.y = a.boss.y;
      p.aim = 0;
      p.input = cleanInput({ aimX: a.boss.x, aimY: a.boss.y });
      p.skillSlots = move ? [move, null, null] : [null, null, null];
      const origin = { x: a.boss.x, y: a.boss.y };
      for (let i = 0; i < (move ? 1 : 3); i++) {
        p.cooldowns = [0, 0, 0];
        a.skill(p, i);
      }
      p.energy = 100;
      a.ultimate(p);
      a.stepDeployables(0.1);
      assert.deepEqual({ x: a.boss.x, y: a.boss.y }, origin, kit + " " + move);
    }
  }
});
test("player damage, projectiles and support abilities have finite range and realm", () => {
  const [a, p] = setup();
  p.x = 300;
  p.y = 300;
  a.boss.x = 2000;
  a.boss.y = 1000;
  const hp = a.boss.hp;
  a.hit(a.boss, 100, p.id);
  assert.equal(a.boss.hp, hp);
  p.kit = "sand";
  p.aim = 0;
  a.projectile(p, 50, 1550, 10, 0, "sand");
  const q = a.projectiles[0];
  q.life = 999;
  for (let i = 0; i < 90; i++) a.step(1 / 60);
  assert.ok(!a.projectiles.includes(q));
  const ally = a.addPlayer("ally");
  ally.x = p.x + 1000;
  ally.y = p.y;
  ally.hp = 1;
  ally.shield = 0;
  p.kit = "defender";
  p.energy = 100;
  a.ultimate(p);
  assert.equal(ally.hp, 1);
  assert.equal(ally.shield, 0);
  ally.x = p.x;
  ally.y = p.y;
  ally.realm = 1;
  p.energy = 100;
  a.ultimate(p);
  assert.equal(ally.hp, 1);
  assert.equal(ally.shield, 0);
});
test("weapon, blink, lightning and support effects retain dimension 1 and 2", () => {
  for (const realm of [1, 2])
    for (const kit of [
      "swordsman",
      "magician",
      "defender",
      "storm",
      "tide",
      "sand",
    ]) {
      const [a, p] = setup("eclipse");
      p.kit = kit;
      p.realm = realm;
      p.aim = 0;
      p.input = cleanInput({ aimX: p.x + 150, aimY: p.y });
      a.events = [];
      a.attack(p);
      a.blink(p);
      a.shield(p, 20);
      for (let i = 0; i < 3; i++) {
        p.cooldowns = [0, 0, 0];
        a.skill(p, i);
      }
      p.energy = 100;
      a.ultimate(p);
      assert.ok(a.events.length > 0);
      for (const event of a.events)
        assert.equal(event.realm, realm, kit + " " + event.type);
    }
});
test("first imminent circle slows only its impact timer and a dodge ends the lesson", () => {
  let learned = 0;
  const [a, p] = setup("ember", {
    tutorials: true,
    onDodgeLearned: () => learned++,
  });
  p.inv = 0;
  const z = a.zone("circle", p.x, p.y, {
    r: 150,
    damage: 70,
    at: a.time + 1,
    lockAt: a.time + 0.82,
    trackTarget: p.id,
    dodgeOnly: true,
  });
  while (a.time < z.lockAt + 0.01) a.step(1 / 60);
  a.step(1 / 60);
  assert.equal(a.dodgeLesson?.target, p.id);
  const before = a.time,
    remaining = z.at - a.time;
  a.step(1 / 60);
  assert.ok(a.time - before > 0.016);
  assert.ok(remaining - (z.at - a.time) < 0.002);
  p.input = cleanInput({ dodgeRight: true });
  a.step(1 / 60);
  assert.equal(a.dodgeLesson, null);
  assert.equal(p.dodgeTrained, true);
  assert.equal(learned, 1);
  for (let i = 0; i < 25; i++) a.step(1 / 60);
  assert.equal(p.hp, p.maxHp);
  a.zone("circle", p.x, p.y, { r: 150, damage: 10, at: a.time + 0.1 });
  a.step(1 / 60);
  assert.equal(a.dodgeLesson, null);
});
test("dodge lesson expires without input and its completion survives profile reload", () => {
  const dir = mkdtempSync("/tmp/bossbound-dodge-");
  try {
    const store = new Progress(dir),
      token = "e".repeat(48);
    const [a, p] = setup("ember", {
      tutorials: true,
      onDodgeLearned: () => store.learnDodge(token),
    });
    a.zone("circle", p.x, p.y, { r: 150, damage: 1, at: a.time + 0.25 });
    for (let i = 0; i < 300; i++) a.step(1 / 60);
    assert.equal(a.dodgeLesson, null);
    assert.equal(p.dodgeTrained, true);
    assert.equal(new Progress(dir).get(token).dodgeTrained, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("high tide only damages the visible channels and leaves the causeway safe", () => {
  const [a, p] = setup("tide");
  const e = a.encounter;
  e.solved = false;
  e.active = true;
  a.time = e.started + Math.PI / 0.9;
  p.inv = 0;
  p.x = 1700;
  p.y = 1200;
  const hp = p.hp;
  e.step(a, 0.05);
  assert.equal(p.hp, hp);
  p.y = e.floodLanes[0].y;
  e.step(a, 0.05);
  assert.ok(p.hp < hp);
});

test("weapon impact scars retain their dimension instead of being hidden in every realm", () => {
  const [a, p] = setup("eclipse");
  p.realm = 2;
  a.pulse(p, p.x, p.y, 120, 80, "arcane", 0.05);
  a.step(0.06);
  assert.equal(a.scars.at(-1).realm, 2);
  assert.equal(a.events.filter((e) => e.type === "impact").at(-1).realm, 2);
});
