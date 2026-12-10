const test = require("node:test");
const assert = require("node:assert/strict");
const {
  Game,
  DEF,
  DT,
  CELL,
  position,
  wavePlan,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fixture(kind, level = 1) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.shots = [];
  g.devices = [];
  const e = g.spawn("crawler", 0, CELL * 5, false);
  e.hp = e.maxHp = 1e7;
  e.speed = 0;
  t.fireAt = 1e9;
  t.markAt = 1e9;
  return { p, g, t, e };
}
function tick(g, seconds) {
  for (let i = 0; i < seconds / DT; i++) g.advance(DT);
}
test("Ranger fires a slow, heavy travelling crossbow arrow rather than an immediate beam", () => {
  const { g, t, e } = fixture("ranger");
  assert.ok(DEF.ranger.damage >= 50 && DEF.ranger.rate >= 2);
  const hp = e.hp;
  g.fire(t);
  assert.equal(e.hp, hp);
  assert.equal(g.shots.length, 1);
  assert.equal(g.shots[0].arrow, true);
  assert.ok(t.fireAt - g.time > 2);
  t.fireAt = 1e9;
  tick(g, 1);
  assert.ok(e.hp <= hp - DEF.ranger.damage);
});
test("hidden ground and flying units require the corresponding detection and air targeting", () => {
  const { g, t } = fixture("scout");
  g.enemies = [];
  const stalker = g.spawn("stalker", 0, CELL * 5),
    wing = g.spawn("specter", 0, CELL * 5);
  assert.equal(stalker.hidden, true);
  assert.equal(wing.air, true);
  assert.equal(wing.hidden, true);
  assert.equal(g.targets(t).length, 0);
  t.level = 3;
  assert.ok(g.targets(t).includes(stalker));
  assert.ok(g.targets(t).includes(wing));
  const flame = { ...t, kind: "flame", level: 1 };
  assert.equal(g.targets(flame).length, 0);
  g.fire(flame);
  assert.equal(flame.streaming, false);
  const warden = { ...t, kind: "warden", level: 1 };
  assert.equal(g.targets(warden).length, 0);
  warden.level = 4;
  assert.equal(g.targets(warden).length, 2);
});
test("new enemy roles enter at staged waves and brood carriers release unrewarded runners", () => {
  for (const [wave, kind] of [
    [5, "stalker"],
    [10, "sprinter"],
    [11, "brood"],
    [12, "bulwark"],
    [13, "bomber"],
    [14, "specter"],
  ]) {
    assert.ok(wavePlan(wave, 1, 91).includes(kind), kind);
    assert.ok(!wavePlan(wave - 1, 1, 91).includes(kind), kind + " unlock");
  }
  const g = new Game();
  g.wave = 11;
  const e = g.spawn("brood");
  g.hit(e, 1e9, 0);
  const children = g.enemies.filter((q) => q.kind === "runner");
  assert.equal(children.length, 3);
  assert.ok(children.every((q) => q.reward === 0));
  assert.equal(g.waveTotal, 3);
});
test("every fifth Magician orb cycles four elements with distinct gameplay status effects", () => {
  const { g, t, e } = fixture("magician", 3);
  const sequence = [];
  for (let i = 0; i < 20; i++) {
    g.fire(t);
    t.fireAt = 1e9;
    const shot = g.shots.at(-1);
    sequence.push(shot.element);
    tick(g, 1);
  }
  assert.deepEqual(
    sequence.filter((_, i) => (i + 1) % 5 === 0),
    ["fire", "poison", "lightning", "frost"],
  );
  assert.equal(sequence.filter((s) => s === "arcane").length, 16);
  assert.ok(
    e.burnUntil > 0 && e.poisonUntil > 0 && e.slowUntil > 0 && e.stunUntil > 0,
  );
  assert.ok(Number.isFinite(e.hp) && e.hp < e.maxHp);
  const base = fixture("magician");
  for (let i = 0; i < 5; i++) base.g.fire(base.t);
  assert.ok(base.g.shots.every((s) => s.element === "arcane"));
});
test("Rabbit ability unlocks at mastery, emerges from a thrown hat, tramples and pushes bosses, and retains live cooldowns", () => {
  const { p, g, t } = fixture("magician", 5);
  assert.equal(p.useAbility().ok, false);
  p.setLevel(6);
  g._previewUnlimitedAbilities = false;
  const boss = g.spawn("boss", 0, 6 * CELL, false);
  boss.hp = boss.maxHp = 1e7;
  boss.speed = 0;
  t.abilityReady = g.time;
  assert.equal(g.ability(0, t).ok, true);
  assert.equal(g.ability(0, t).ok, false);
  t.magicHat.mode = "rabbit";
  const hatProgress = t.magicHat.progress;
  g.time = t.magicHat.landAt + 0.01;
  g.updateMagician(t);
  const rabbit = g.devices.find((d) => d.vehicle === "rabbit");
  assert.ok(rabbit);
  assert.equal(rabbit.progress, hatProgress);
  assert.ok(rabbit.speed < 0);
  const hp = boss.hp,
    progress = boss.progress;
  for (let i = 0; i < 70; i++) g.updateDevices(DT);
  assert.ok(boss.hp < hp);
  assert.ok(boss.progress < progress);
  assert.ok(t.abilityReady > g.time);
});
test("Ranger cycles five distinct pets with different reinforcement stats", () => {
  const { g, t } = fixture("ranger", 6);
  for (let i = 0; i < 5; i++) {
    t.animalAt = g.time;
    g.updateRanger(t);
    g.time++;
  }
  assert.deepEqual(
    g.devices.map((d) => d.vehicle),
    ["wolf", "boar", "bear", "stag", "fox"],
  );
  assert.ok(new Set(g.devices.map((d) => d.maxHp)).size >= 3);
  assert.ok(new Set(g.devices.map((d) => d.speed)).size >= 4);
});
test("almanac contains real bosses, replenishes them, and allows repeated abilities without cooldowns after the hat lands", () => {
  for (const kind of ["cannon", "magician"]) {
    const p = new TowerPreview(kind);
    p.setLevel(DEF[kind].abilityLevel);
    assert.ok(p.game.enemies.some((e) => e.kind === "boss"));
    assert.equal(p.useAbility().ok, true);
    if (kind === "magician") {
      p.game.time += 0.71;
      p.game.updateMagician(p.tower);
    }
    assert.equal(p.useAbility().ok, true);
    assert.equal(p.tower.abilityReady, p.game.time);
  }
  const p = new TowerPreview("farm");
  for (let i = 0; i < 22 / DT; i++) p.advance(DT);
  p.game.enemies = p.game.enemies.filter((e) => e.kind !== "boss");
  p.nextBoss = p.game.time;
  p.advance(DT);
  assert.ok(p.game.enemies.some((e) => e.kind === "boss"));
});
