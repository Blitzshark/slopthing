import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../arena.js";
import { BOSSES, KITS, cleanInput } from "../public/boss-shared.js";
function setup(id) {
  const a = new Arena({
    tutorials: false,
    randomObjectives: false,
    objectiveDelay: 0,
    cinematics: false,
    slots: 1,
    botFill: false,
  });
  const p = a.join("p");
  a.stage = BOSSES.findIndex((b) => b.id === id);
  a.beginBoss();
  a.cinematic = null;
  a.boss.inv = 0;
  p.inv = 0;
  return [a, p, a.encounter];
}
const interact = (a, p, o, duration = 2) => {
  p.x = o.x;
  p.y = o.y;
  p.realm = o.realm;
  p.input = cleanInput({ revive: true });
  for (let t = 0; t < duration; t += 0.05) {
    a.time += 0.05;
    a.encounter.step(a, 0.05);
  }
};
test("every boss has a different objective and shield blocks direct damage", () => {
  const kinds = new Set();
  for (const spec of BOSSES) {
    const [a, p, e] = setup(spec.id);
    kinds.add(e.objects[0].kind);
    const hp = a.boss.hp;
    a.hit(a.boss, 100, p.id);
    assert.equal(a.boss.hp, hp);
    assert.ok(e.summary().instruction);
  }
  assert.equal(kinds.size, 8);
});
test("fire vents require held interaction, then expose the knight", () => {
  const [a, p, e] = setup("ember");
  for (const o of e.objects) interact(a, p, o);
  assert.equal(e.solved, true);
  assert.equal(a.boss.shielded, false);
  const hp = a.boss.hp;
  a.hit(a.boss, 100, p.id);
  assert.equal(a.boss.hp, hp - 100);
});
test("frost locks only break in order", () => {
  const [a, p, e] = setup("frost");
  p.x = e.objects[2].x;
  p.y = e.objects[2].y;
  a.hit(e.objects[2], 1000, p.id);
  assert.equal(e.objects[2].done, false);
  for (const o of e.objects) {
    p.x = o.x;
    p.y = o.y;
    a.hit(o, 1000, p.id);
  }
  assert.ok(e.solved);
});
test("storm circuit requires charging relays in order", () => {
  const [a, p, e] = setup("storm");
  interact(a, p, e.objects[2], 2.2);
  assert.equal(e.count, 0);
  for (const o of e.objects) interact(a, p, o, 2.2);
  assert.ok(e.solved);
});
test("rift portals isolate dimensions, crystals must be returned, and enemies can hurt inside", () => {
  const [a, p, e] = setup("eclipse");
  for (const realm of [1, 2]) {
    a.time += 2;
    const entry = e.objects.find(
      (o) => o.kind === "portal" && o.realm === 0 && o.to === realm,
    );
    interact(a, p, entry, 0.05);
    assert.equal(p.realm, realm);
    const hp = a.boss.hp;
    a.hit(a.boss, 10000, p.id);
    assert.equal(a.boss.hp, hp);
    for (const o of e.objects.filter(
      (o) => o.kind === "rift-crystal" && o.realm === realm,
    )) {
      p.x = o.x;
      p.y = o.y;
      e.step(a, 0.05);
    }
    assert.equal(p.carried, 2);
    assert.equal(e.count, (realm - 1) * 2);
    p.inv = 0;
    const health = p.hp;
    a.zone("circle", p.x, p.y, { realm, r: 100, at: a.time, damage: 20 });
    a.step(1 / 60);
    assert.ok(p.hp < health);
    a.time += 2;
    interact(
      a,
      p,
      e.objects.find((o) => o.kind === "portal" && o.realm === realm),
      0.05,
    );
    assert.equal(p.realm, 0);
  }
  assert.equal(e.count, 4);
  assert.ok(e.solved);
});
test("carried rift crystals drop on death instead of making the objective impossible", () => {
  const [a, p, e] = setup("eclipse");
  p.realm = 1;
  p.carried = 2;
  p.inv = 0;
  a.damage(p, 1000, { x: p.x, y: p.y });
  assert.equal(p.carried, 0);
  assert.equal(
    e.objects.filter(
      (o) => o.kind === "rift-crystal" && o.realm === 1 && !o.done,
    ).length,
    4,
  );
});
test("roots consume burning seeds, anchors require charges, drains require low tide, seals have reveal windows", () => {
  {
    const [a, p, e] = setup("thorn");
    for (const o of e.objects.filter((o) => o.kind === "root-heart")) {
      interact(a, p, e.objects[0], 0.05);
      interact(a, p, o, 0.05);
    }
    assert.ok(e.solved);
  }
  {
    const [a, p, e] = setup("iron");
    for (const o of e.objects) {
      a.hit(o, 10000, p.id);
      assert.equal(o.done, false);
      e.chargeImpact(a, o.x, o.y);
    }
    assert.ok(e.solved);
  }
  {
    const [a, p, e] = setup("tide");
    for (const o of e.objects) {
      p.x = o.x;
      p.y = o.y;
      p.input = cleanInput({ revive: true });
      for (let i = 0; i < 90; i++) {
        a.time = e.started + 10;
        e.step(a, 0.05);
      }
    }
    assert.ok(e.solved);
  }
  {
    const [a, p, e] = setup("sand");
    a.hit(e.objects[1], 1000, p.id);
    assert.equal(e.solved, false);
    a.time = e.started + 4;
    a.hit(e.objects[e.real], 1000, p.id);
    assert.equal(e.solved, false);
    a.time = e.started + 7.1;
    a.hit(e.objects[e.real], 1000, p.id);
    assert.ok(e.solved);
  }
});
test("new stages rearm the encounter instead of keeping the old shield solved", () => {
  const [a, p, e] = setup("ember");
  e.expose(a);
  a.boss.hp = a.boss.maxHp * 0.5;
  a.step(1 / 60);
  assert.notEqual(a.encounter, e);
  assert.equal(a.boss.shielded, true);
});
test("boss projectiles, hazards and contact reduce player health even with shields", () => {
  const [a, p, e] = setup("ember");
  e.expose(a);
  p.shield = 100;
  p.inv = 0;
  const hp = p.hp;
  a.projectiles.push({
    id: 1,
    x: p.x - 5,
    y: p.y,
    vx: 600,
    vy: 0,
    life: 1,
    enemy: true,
    kind: "ember",
    damage: 30,
  });
  a.step(1 / 60);
  assert.ok(p.hp < hp);
  assert.ok(p.shield < 100);
  p.inv = 0;
  p.x = a.boss.x;
  p.y = a.boss.y;
  const before = p.hp;
  a.step(1 / 60);
  assert.equal(p.hp, before);
  assert.ok(a.zones.some((z) => z.trackBoss));
  for (let i = 0; i < 45; i++) a.step(1 / 60);
  assert.ok(p.hp < before);
});
test("earned movesets use walls, returning shots, traps, decoys, pulls and counters", () => {
  const [a, p, e] = setup("ember");
  e.expose(a);
  p.input = cleanInput({ aimX: p.x + 300, aimY: p.y });
  const use = (kit, index) => {
    p.kit = kit;
    p.cooldowns = [0, 0, 0];
    assert.equal(a.skill(p, index), true);
  };
  use("frost", 1);
  assert.ok(a.deployables.some((d) => d.kind === "wall"));
  use("storm", 2);
  assert.ok(a.deployables.some((d) => d.kind === "pylon"));
  use("eclipse", 1);
  assert.ok(a.deployables.some((d) => d.kind === "vortex"));
  use("thorn", 0);
  assert.ok(a.deployables.some((d) => d.kind === "bramble"));
  use("iron", 1);
  assert.ok(p.counterUntil > a.time);
  use("tide", 0);
  assert.ok(a.projectiles.some((q) => q.returnAt));
  use("sand", 0);
  assert.ok(a.deployables.some((d) => d.kind === "decoy"));
  for (const kit of Object.keys(KITS)) {
    p.fireAction = null;
    p.fireDash = null;
    p.kit = kit;
    p.energy = 100;
    assert.equal(a.ultimate(p), true);
  }
});

test("dimension travel cancels old attacks instead of hitting another realm", () => {
  const [a, p, e] = setup("eclipse");
  e.expose(a);
  p.realm = 1;
  p.aim = 0;
  a.projectile(p, 1000, 1000, 1, 0, "void");
  const q = a.projectiles.at(-1);
  q.x = a.boss.x - 5;
  q.y = a.boss.y;
  p.realm = 0;
  const hp = a.boss.hp;
  a.step(1 / 60);
  assert.equal(a.boss.hp, hp);
});
test("disconnecting with crystals returns them to the dimension", () => {
  const [a, p, e] = setup("eclipse");
  p.realm = 2;
  p.carried = 2;
  const count = e.objects.length;
  a.remove(p.id);
  assert.equal(e.objects.length, count + 2);
  assert.ok(e.objects.slice(-2).every((o) => o.realm === 2));
});
test("shields decay instead of indefinitely hiding player damage", () => {
  const [a, p, e] = setup("ember");
  e.expose(a);
  p.shield = 100;
  a.step(1);
  assert.ok(p.shield <= 93);
});

test("companions can complete every objective without player puzzle input", () => {
  for (let stage = 0; stage < BOSSES.length; stage++) {
    const a = new Arena({
      tutorials: false,
      randomObjectives: false,
      objectiveDelay: 0,
      cinematics: false,
      slots: 4,
      seed: 42,
    });
    a.stage = stage;
    a.beginBoss();
    a.cinematic = null;
    // Isolate navigation/objective competence from combat survival in this test.
    for (const p of a.players.values()) p.hp = p.maxHp = 10000;
    for (let t = 0; t < 180 && !a.encounter.solved; t += 1 / 60) a.step(1 / 60);
    assert.equal(a.encounter.solved, true, BOSSES[stage].id);
  }
});

test("deployable impacts retain fresh event IDs for client deduplication", () => {
  const [a, p, e] = setup("ember");
  e.expose(a);
  p.kit = "sand";
  a.deploy(p, "mine", { x: a.boss.x, y: a.boss.y }, { range: 150 });
  const previous = a.serial;
  a.stepDeployables(0.1);
  const event = a.events.at(-1);
  assert.equal(event.type, "impact");
  assert.ok(event.id > previous);
});

test("ice wall intercepts enemy shots and returning waves can hit twice", () => {
  {
    const [a, p, e] = setup("ember");
    e.expose(a);
    p.inv = 10;
    p.kit = "frost";
    p.aim = 0;
    p.input = cleanInput({ aimX: p.x + 200, aimY: p.y });
    a.skill(p, 1);
    a.boss.attackTimer = 99;
    a.projectiles.push({
      id: 9999,
      x: p.x + 450,
      y: p.y,
      vx: -800,
      vy: 0,
      life: 2,
      enemy: true,
      kind: "ember",
      damage: 30,
    });
    for (let i = 0; i < 40; i++) a.step(1 / 60);
    assert.ok(!a.projectiles.some((q) => q.id === 9999));
  }
  {
    const [a, p, e] = setup("ember");
    e.expose(a);
    p.inv = 10;
    p.kit = "tide";
    p.x = 1000;
    p.y = 1000;
    p.aim = 0;
    a.boss.attackTimer = 99;
    a.boss.x = 2600;
    a.boss.y = 1000;
    const target = {
      id: "stationary-crystal",
      type: "crystal",
      x: 1300,
      y: 1000,
      hp: 500,
      maxHp: 500,
      attack: 99,
    };
    a.adds.push(target);
    a.skill(p, 0);
    for (let i = 0; i < 80; i++) a.step(1 / 60);
    assert.equal(target.hp, 340);
  }
});
test("shatter rewards chilled targets and counter stance returns boss damage", () => {
  {
    const [a, p, e] = setup("ember");
    e.expose(a);
    p.kit = "frost";
    p.input = cleanInput({ aimX: a.boss.x, aimY: a.boss.y });
    a.boss.frozenUntil = a.time + 3;
    const hp = a.boss.hp;
    a.skill(p, 2);
    assert.equal(a.boss.hp, hp - 280);
  }
  {
    const [a, p, e] = setup("ember");
    e.expose(a);
    p.kit = "iron";
    p.inv = 0;
    a.skill(p, 1);
    const hp = a.boss.hp;
    a.damage(p, 50, { x: p.x + 10, y: p.y, kind: "ember" });
    assert.equal(a.boss.hp, hp - 34);
  }
});
