import test from "node:test";
import assert from "node:assert/strict";
import { Arena } from "../arena.js";
import { DEFAULT_BINDS, loadBinds, cleanInput } from "../public/boss-shared.js";
function setup() {
  const a = new Arena({
      tutorials: false,
      randomObjectives: false,
      objectiveDelay: 0,
      cinematics: false,
      slots: 1,
      botFill: false,
    }),
    p = a.join("p");
  a.cinematic = null;
  a.boss.inv = 0;
  a.boss.attackTimer = 99;
  a.encounter.expose(a);
  a.boss.x = 2600;
  a.boss.y = 500;
  p.x = 1200;
  p.y = 1500;
  p.inv = 0;
  return [a, p];
}
const step = (a, t) => {
  for (let i = 0; i < t; i += 1 / 60) a.step(1 / 60);
};
test("Q and E are directional dodges, old defaults migrate, and custom controls survive", () => {
  assert.equal(DEFAULT_BINDS.dodgeLeft, "KeyQ");
  assert.equal(DEFAULT_BINDS.dodgeRight, "KeyE");
  const binds = loadBinds({
    binds: { skill1: "KeyQ", skill2: "KeyE", skill3: "KeyR", guard: "Mouse1" },
  });
  assert.equal(binds.skill1, "Digit1");
  assert.equal(binds.skill2, "Digit2");
  assert.equal(binds.skill3, "Digit3");
  assert.equal(binds.guard, "Mouse1");
  const custom = loadBinds({ binds: { attack: "KeyQ", skill1: "KeyZ" } });
  assert.equal(custom.attack, "KeyQ");
  assert.equal(custom.skill1, "KeyZ");
  assert.equal(custom.dodgeLeft, "BracketLeft");
  const collision = loadBinds({ binds: { attack: "Digit1" } });
  assert.equal(collision.attack, "Digit1");
  assert.equal(collision.skill1, "Digit4");
  assert.equal(
    new Set(Object.values(collision)).size,
    Object.keys(collision).length,
  );
});
test("directional dodges consume stamina and do not cast abilities or repeat while held", () => {
  const [a, p] = setup();
  p.aim = Math.PI / 2;
  const x = p.x,
    y = p.y;
  p.input = cleanInput({ dodgeLeft: true, aim: Math.PI / 2 });
  a.step(1 / 60);
  assert.equal(p.x, x - 260);
  assert.ok(Math.abs(p.y - y) < 0.01);
  assert.equal(p.stamina, 60);
  assert.deepEqual(p.cooldowns, [0, 0, 0]);
  step(a, 0.65);
  assert.equal(p.x, x - 260);
  assert.equal(p.stamina, 60);
  p.input = cleanInput({ dodgeRight: true });
  a.step(1 / 60);
  assert.ok(Math.abs(p.x - x) < 0.01);
  assert.ok(p.stamina < 21);
  p.dashCd = 0;
  assert.equal(a.dodge(p, 1), false);
  step(a, 0.8);
  assert.ok(p.stamina > 20 && p.stamina < 40);
});
test("red heavy strikes bypass guard and shields but a timed dodge avoids them", () => {
  for (const dodge of [false, true]) {
    const [a, p] = setup();
    p.hp = p.maxHp = 200;
    p.shield = 180;
    p.guard = true;
    p.input = cleanInput({ guard: true });
    a.zone("circle", p.x, p.y, {
      r: 175,
      damage: 120,
      at: a.time + 1.05,
      trackTarget: p.id,
      lockAt: a.time + 0.87,
      dodgeOnly: true,
    });
    step(a, 0.84);
    if (dodge) p.input = cleanInput({ dodgeRight: true });
    step(a, 0.3);
    assert.equal(p.hp, dodge ? 200 : 98);
  }
});
test("heavy indicators track then lock, so early dodges and walking alone are insufficient", () => {
  {
    const [a, p] = setup();
    a.zone("circle", p.x, p.y, {
      r: 175,
      damage: 110,
      at: 1.05,
      trackTarget: p.id,
      lockAt: 0.87,
      dodgeOnly: true,
    });
    p.input = cleanInput({ right: true });
    step(a, 1.2);
    assert.ok(p.hp < 135);
  }
  {
    const [a, p] = setup();
    a.zone("circle", p.x, p.y, {
      r: 175,
      damage: 110,
      at: 1.05,
      trackTarget: p.id,
      lockAt: 0.87,
      dodgeOnly: true,
    });
    p.input = cleanInput({ dodgeRight: true });
    step(a, 1.2);
    assert.ok(p.hp < 135);
  }
});
test("boss volleys warn before firing and heavy strikes are marked", () => {
  const [a, p] = setup();
  a.boss.nextAttack = 1;
  a.bossAttack();
  assert.equal(a.projectiles.length, 0);
  assert.ok(a.pendingShots.length > 0);
  assert.ok(a.zones.every((z) => z.warningOnly));
  step(a, 0.5);
  assert.equal(a.projectiles.filter((q) => q.enemy).length, 0);
  step(a, 0.15);
  assert.ok(a.projectiles.some((q) => q.enemy));
  assert.ok(a.projectiles.filter((q) => q.enemy).every((q) => q.damage > 24));
  a.boss.nextAttack = 2;
  a.bossAttack();
  const heavy = a.zones.find((z) => z.dodgeOnly);
  assert.ok(heavy && heavy.trackTarget === p.id && heavy.warn >= 1);
  assert.ok(a.boss.attackTimer < 3.2);
});
test("a companion shot has its own realm-specific warning before release", () => {
  const [a] = setup();
  a.queueEnemyShot({
    id: 12,
    x: 100,
    y: 100,
    vx: 200,
    vy: 0,
    life: 2,
    damage: 20,
    enemy: true,
    realm: 2,
    kind: "eclipse",
  });
  const warning = a.zones.at(-1);
  assert.equal(warning.realm, 2);
  assert.equal(warning.warningOnly, true);
  assert.equal(warning.major, false);
  assert.equal(a.pendingShots[0].releaseAt, a.time + 0.63);
});
