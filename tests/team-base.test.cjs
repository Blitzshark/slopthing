const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, CELL, DT, ENEMIES, DEF, position } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function fight(g) {
  g.wave = 12;
  g.phase = "playing";
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
}
function tick(g, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) g.step(DT);
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, `${a} != ${b}`);
test("shared co-op earnings are ten percent higher in kills, wave cash and farm income without boosting refunds or solo income", () => {
  const shared = new Game({ count: 2, shared: true }),
    separate = new Game({ count: 2, shared: false });
  const total = (g) =>
    g.shared ? g.cash : g.players.reduce((n, p) => n + p.cash, 0);
  for (const g of [shared, separate]) {
    fight(g);
    const e = g.spawn("crawler");
    g.hit(e, 1e8, 0);
  }
  close(total(shared) - 1000, (total(separate) - 1000) * 1.1);
  const a = total(shared),
    b = total(separate);
  shared.finishWave();
  separate.finishWave();
  close(total(shared) - a, (total(separate) - b) * 1.1);
  const farm = { kind: "farm", owner: 0, level: 3 };
  close(shared.income(farm), separate.income(farm) * 1.1);
  const solo = new Game({ count: 1, shared: true });
  assert.equal(solo.income({ kind: "farm", level: 1, owner: 0 }), 82.5);
  shared.setCursor(0, 4, 7);
  const t = shared.place(0).tower,
    cash = shared.cash,
    sale = shared.sell(0, t);
  assert.ok(sale.ok);
  assert.equal(shared.cash - cash, Math.floor(t.spent * 0.7));
});
test("teammate upgrades use the upgrading player wallet while keeping tower and sell ownership", () => {
  const g = new Game({ count: 2, shared: false });
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower,
    p0 = g.balance(0),
    p1 = g.balance(1),
    price = g.upgradeCost(t);
  assert.ok(g.upgrade(1, t).ok);
  assert.equal(t.owner, 0);
  assert.equal(t.level, 2);
  assert.equal(g.balance(0), p0);
  assert.equal(g.balance(1), p1 - price);
  assert.equal(g.sell(1, t).ok, false);
  g.players[1].cash = 0;
  assert.equal(g.upgrade(1, t).ok, false);
  assert.equal(t.level, 2);
});
test("Mirror pulses match Scout level 2-3 damage and reflected beams are much stronger", () => {
  const p = new TowerPreview("mirror"),
    g = p.game;
  assert.ok(
    g.stats(p.tower).damage >= DEF.scout.damage * 1.65 &&
      g.stats(p.tower).damage <= DEF.scout.damage * 3.2,
  );
  p.setLevel(3);
  p.tower.fireAt = 0;
  g.fire(p.tower);
  const b = p.tower.mirrorBeam;
  assert.ok(b && b.nodes.length > 0);
  assert.equal(b.damage, 160 * (1 + b.nodes.length));
  const m = g.towers.find((t) => t.id === b.nodes.at(-1)),
    e = g.enemies.find((e) => e.id === b.target);
  g.updateMirror(p.tower);
  const angle = m.angle;
  e.x += 20;
  e.y += 40;
  g.updateMirror(p.tower);
  assert.notEqual(m.angle, angle);
});
test("base purchases charge once, reinforce health and armor, and make boss leaks devastating", () => {
  const g = new Game({ count: 2, shared: false });
  g.players[1].cash = 2000;
  const p0 = g.balance(0),
    before = g.balance(1);
  assert.ok(g.buyBaseUpgrade(1, "armor").ok);
  assert.equal(g.balance(1), before - 450);
  assert.equal(g.balance(0), p0);
  assert.equal(g.baseMax, 120);
  assert.equal(g.baseHp, 120);
  const cash = g.balance(1);
  assert.equal(g.buyBaseUpgrade(0, "armor").ok, false);
  assert.equal(g.balance(1), cash);
  const boss = g.spawn("boss", 0, g.arena.paths[0].total);
  boss.speed = 0;
  g.updateEnemy(boss, DT);
  assert.equal(g.baseHp, 72);
  const plain = new Game({ count: 1 });
  const e = plain.spawn("boss", 0, plain.arena.paths[0].total);
  e.speed = 0;
  plain.updateEnemy(e, DT);
  assert.equal(plain.baseHp, 40);
  assert.equal(ENEMIES.boss.leak, 60);
  assert.equal(g.buyBaseUpgrade(0, "saw").ok, false);
});
test("rolling saws launch on thirty combat seconds, travel out from the base, hit ground enemies once and ignore air", () => {
  const g = new Game({ count: 1 });
  g.cash = 3000;
  assert.ok(g.buyBaseUpgrade(0, "saw").ok);
  fight(g);
  const progress = g.arena.paths[0].total - 60,
    e = g.spawn("armored", 0, progress),
    air = g.spawn("air", 0, progress);
  for (const q of [e, air]) {
    q.hp = q.maxHp = 1e6;
    q.speed = 0;
    q.armor = 0;
  }
  g.elapsed = 29.99;
  g.updateBaseSaws(DT);
  assert.equal(g.baseSaws.length, 0);
  g.elapsed = 30;
  g.updateBaseSaws(DT);
  assert.equal(g.baseSaws.length, 1);
  const saw = g.baseSaws[0];
  assert.ok(saw.progress < g.arena.paths[0].total);
  for (let i = 0; i < 30; i++) g.updateBaseSaws(DT);
  assert.equal(e.maxHp - e.hp, 450);
  assert.equal(air.hp, air.maxHp);
  assert.equal(saw.hitIds.filter((id) => id === e.id).length, 1);
  g.phase = "build";
  g.elapsed = 60;
  g.updateBaseSaws(DT);
  assert.equal(g.baseSaws.length, 1);
  fight(g);
  g.updateBaseSaws(DT);
  assert.equal(g.baseSaws.length, 2);
});
test("base upgrades, rolling saws and reduced boss damage survive saves without charging or reinforcing twice", () => {
  const g = new Game({ count: 1 });
  g.cash = 3000;
  g.buyBaseUpgrade(0, "armor");
  g.buyBaseUpgrade(0, "saw");
  fight(g);
  g.elapsed = 30;
  g.updateBaseSaws(DT);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.deepEqual(r.baseUpgrades, g.baseUpgrades);
  assert.deepEqual(r.baseSaws, g.baseSaws);
  assert.equal(r.baseMax, 120);
  tick(g, 1);
  tick(r, 1);
  assert.deepEqual(r.serialize(), g.serialize());
  const legacy = g.serialize();
  delete legacy.data.baseUpgrades;
  delete legacy.data.baseSaws;
  const old = Game.restore(legacy);
  assert.ok(old);
  assert.equal(old.baseUpgrades.saw, false);
  assert.deepEqual(old.baseSaws, []);
});
test("boost accelerates the missile descent, controls are independent, and time is stable at all game speeds", () => {
  for (const speed of [1, 3]) {
    const p = new TowerPreview("warden");
    p.setLevel(6);
    const g = p.game;
    g.speed = speed;
    p.useAbility();
    const a = g.airstrikeFor(0),
      before = a.x;
    g.guideAirstrike(0, 1, 0);
    assert.equal(g.boostAirstrike(1), false);
    assert.equal(g.boostAirstrike(0), true);
    for (let i = 0; i < 60 * speed; i++) {
      g.time += DT;
      g.updateAirstrikes(DT);
    }
    assert.ok(a.x > before);
    assert.ok(a.flightLeft > 7.8 && a.flightLeft < 8.0);
    assert.ok(a.altitude < CELL * 16);
    assert.equal(a.boosted, true);
  }
});
