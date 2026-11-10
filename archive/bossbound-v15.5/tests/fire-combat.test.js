import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../arena.js";
import { KITS, cleanInput } from "../public/boss-shared.js";
import { FIRE_RULES, cancelFire } from "../fire-combat.js";

const advance = (a, t) => {
  for (let i = 0; i < t; i += 1 / 60) a.step(1 / 60);
};
function setup(seed = 42) {
  const a = new Arena({
    slots: 1,
    botFill: false,
    tutorials: false,
    cinematics: false,
    objectiveDelay: 0,
    randomObjectives: false,
    seed,
  });
  const p = a.join("p");
  p.kit = "ember";
  a.spawn(p);
  p.x = 800;
  p.y = 1100;
  p.aim = 0;
  p.inv = 0;
  p.input = cleanInput({ aim: 0, aimX: 1500, aimY: 1100 });
  a.encounter.expose(a);
  a.boss.x = 1320;
  a.boss.y = 1100;
  a.boss.hp = a.boss.maxHp = 100000;
  a.boss.inv = 0;
  a.boss.windupUntil = 999;
  a.boss.attackTimer = 999;
  return [a, p];
}
test("fire defaults are the requested moves", () => {
  assert.deepEqual(
    KITS.ember.skills.map((s) => s.name),
    ["Flame Rend", "Heat Wave", "Scorching Combo"],
  );
  assert.equal(KITS.ember.ultimate.name, "Incineration");
});
test("Flame Rend moves smoothly, slashes in front, and burns for three seconds", () => {
  const [a, p] = setup();
  const hp = a.boss.hp;
  assert.equal(a.skill(p, 0), true);
  advance(a, 0.1);
  assert.ok(p.x > 800 && p.x < 800 + FIRE_RULES.rendDistance);
  assert.equal(a.boss.hp, hp);
  advance(a, 0.25);
  assert.ok(Math.abs(p.x - 1140) < 1);
  assert.ok(a.boss.hp <= hp - 170);
  const ground = a.fields.find((f) => f.kind === "fire-ground");
  assert.equal(ground.until - ground.at, 3);
  const afterSlash = a.boss.hp;
  advance(a, 1);
  assert.ok(a.boss.hp < afterSlash);
  advance(a, 3);
  const ended = a.boss.hp;
  advance(a, 1);
  assert.equal(a.boss.hp, ended);
  assert.ok(!a.fields.some((f) => f.kind === "fire-ground"));
});
test("Heat Wave uses a large finite aimed area and low sustained damage", () => {
  const [a, p] = setup();
  const hp = a.boss.hp;
  a.skill(p, 1);
  const field = a.fields.find((f) => f.kind === "heat-ground");
  assert.ok(field.x > p.x);
  assert.equal(field.r, 315);
  assert.equal(field.until - field.at, 8);
  advance(a, 0.1);
  assert.equal(hp - a.boss.hp, 20);
  advance(a, 2);
  assert.ok(hp - a.boss.hp >= 50 && hp - a.boss.hp < 100);
});
test("Scorching Combo shuffles the real sequence and offers one or two timed prompts", () => {
  const [a, p] = setup();
  let last = "";
  for (let i = 0; i < 12; i++) {
    p.cooldowns = [0, 0, 0];
    a.skill(p, 2);
    const action = p.fireAction;
    assert.deepEqual([...action.steps].sort(), [
      "dash",
      "dash",
      "projectile",
      "projectile",
      "slash",
      "slash",
    ]);
    assert.notEqual(action.steps.join(), last);
    last = action.steps.join();
    assert.ok(action.qtes.length >= 1 && action.qtes.length <= 2);
    advance(a, 4.2);
    assert.equal(p.fireAction, null);
  }
});
test("combo timing checks reject forged, early and duplicate responses", () => {
  const [a, p] = setup();
  a.skill(p, 2);
  let q = p.fireAction.qtes[0];
  assert.equal(a.fireQte(p.id, "forged", q.key), false);
  assert.equal(a.fireQte("another", q.id, q.key), false);
  a.time = q.at - 0.3;
  assert.equal(a.fireQte(p.id, q.id, q.key), false);
  assert.equal(p.fireAction.hits, 0);
  cancelFire(a, p);
  p.cooldowns[2] = 0;
  a.skill(p, 2);
  q = p.fireAction.qtes[0];
  a.time = q.at;
  assert.equal(a.fireQte(p.id, q.id, q.key), true);
  assert.equal(p.fireAction.hits, 1);
  assert.equal(a.fireQte(p.id, q.id, q.key), false);
  assert.equal(p.fireAction.hits, 1);
});
test("successful timing prompts increase combo damage and visual intensity", () => {
  const results = [];
  for (const succeed of [false, true]) {
    const [a, p] = setup(125);
    a.boss.x = 1100;
    a.skill(p, 2);
    for (let i = 0; i < 300; i++) {
      const q = p.fireAction?.qtes?.find(
        (q) => !q.result && Math.abs(a.time - q.at) < 0.04,
      );
      if (q && succeed) a.fireQte(p.id, q.id, q.key);
      a.step(1 / 60);
    }
    results.push({
      damage: 100000 - a.boss.hp,
      enhanced: a.events.some((e) => e.type === "firefx" && e.level > 0),
    });
  }
  assert.ok(results[1].damage > results[0].damage);
  assert.ok(results[1].enhanced);
});
test("Incineration anchors and exposes its caster, then fires a powerful finite beam", () => {
  const [a, p] = setup();
  p.energy = 100;
  p.hp = p.maxHp = 1000;
  p.inv = 5;
  assert.equal(a.ultimate(p), true);
  assert.equal(p.inv, 0);
  assert.equal(a.dodge(p, 1), false);
  p.input = cleanInput({
    right: true,
    guard: true,
    skill1: true,
    aim: Math.PI,
  });
  const health = p.hp;
  a.damage(p, 20, { x: p.x + 50, y: p.y });
  assert.equal(health - p.hp, 25.5);
  advance(a, 1.7);
  assert.equal(p.x, 800);
  assert.equal(p.aim, 0);
  assert.equal(a.boss.hp, 100000);
  advance(a, 0.2);
  assert.equal(p.x, 800);
  assert.ok(a.boss.hp <= 98800);
  assert.ok(p.energy < 5);
  const ground = a.fields.find((f) => f.kind === "incineration-ground");
  assert.equal(ground.until - ground.at, 5);
  assert.equal(ground.length, 820);
  assert.equal(ground.width, 220);
  p.input = cleanInput();
  advance(a, 0.8);
  assert.equal(p.fireAction, null);
  const afterBlast = a.boss.hp;
  advance(a, 2);
  assert.ok(a.boss.hp < afterBlast);
});
test("killing the caster during the windup cancels the blast", () => {
  const [a, p] = setup();
  p.energy = 100;
  a.ultimate(p);
  a.damage(p, 1000);
  advance(a, 2);
  assert.ok(p.down > 0);
  assert.equal(p.fireAction, null);
  assert.ok(!a.fields.some((f) => f.kind === "incineration-blast"));
  assert.equal(a.boss.hp, 100000);
});
test("fire timelines, timing prompts and lingering damage respect dimensions", () => {
  const [a, p] = setup();
  p.realm = 1;
  a.skill(p, 1);
  assert.ok(a.fields.every((f) => f.realm === 1));
  const hp = a.boss.hp;
  advance(a, 2);
  assert.equal(a.boss.hp, hp);
  p.cooldowns[2] = 0;
  a.skill(p, 2);
  p.realm = 2;
  advance(a, 0.1);
  assert.equal(p.fireAction, null);
});
