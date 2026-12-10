const test = require("node:test"),
  assert = require("node:assert/strict");
const { Game, MODES, DT, CELL } = require("../public/core.js");
test("20x handles a 100ms frame using fixed steps and saves the selected speed", () => {
  const g = new Game({ count: 1, speed: 20, seed: 431 });
  assert.equal(g.advance(0.1), 120);
  assert.ok(Math.abs(g.time - 2) < 1e-9);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  assert.equal(r.speed, 20);
  r.resetFrameClock();
  assert.equal(r.advance(0), 0);
  assert.equal(r.time, g.time);
  assert.equal(new Game({ speed: 21 }).speed, 1);
});
test("20x combat agrees with the same number of manual simulation steps", () => {
  const setup = () => {
    const g = new Game({ count: 1, seed: 431, speed: 20 });
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    const e = g.spawn("armored", 0, 4 * CELL);
    e.hp = e.maxHp = 1e6;
    e.attackAt = 1e9;
    g.players[0].loadout[0] = "tesla";
    g.cash = 1e6;
    for (let r = 0; r < g.arena.rows; r++)
      for (let c = 0; c < g.arena.cols; c++) {
        g.players[0].c = c;
        g.players[0].r = r;
        if (g.placement(0).ok) {
          const t = g.place(0).tower;
          t.level = 6;
          return g;
        }
      }
  };
  const a = setup(),
    b = setup();
  for (let i = 0; i < 30; i++) {
    a.advance(DT);
    for (let n = 0; n < 20; n++) b.step(DT);
  }
  assert.ok(Math.abs(a.time - b.time) < 1e-9);
  assert.equal(a.enemies[0].hp, b.enemies[0].hp);
  assert.equal(a.enemies[0].progress, b.enemies[0].progress);
});
test("Boss Siege bosses have 10% less HP and 12% more speed; escorts and other modes retain their stats", () => {
  const a = new Game({ count: 1, mode: "siege", seed: 431 }),
    b = new Game({ count: 1, mode: "defense", seed: 431 });
  a.wave = b.wave = 8;
  for (const kind of ["boss", "bulwark", "crawler"]) {
    const e = a.spawn(kind),
      f = b.spawn(kind),
      boss = kind === "boss";
    assert.ok(
      Math.abs(e.maxHp / f.maxHp - MODES.siege.hp * (boss ? 0.9 : 1)) < 1e-9,
    );
    assert.ok(
      Math.abs(e.speed / f.speed - MODES.siege.speed * (boss ? 1.12 : 1)) <
        1e-9,
    );
  }
});
test("active siege bosses migrate once without healing or changing escorts", () => {
  const g = new Game({ count: 1, mode: "siege", seed: 431 });
  g.wave = 8;
  const boss = g.spawn("boss"),
    escort = g.spawn("bulwark");
  boss.hp *= 0.4;
  boss.shield = 50;
  boss.maxShield = 70;
  const save = JSON.parse(JSON.stringify(g.serialize()));
  delete save.data.siege431Revision;
  const before = structuredClone(save.data.enemies),
    r = Game.restore(save);
  assert.ok(r);
  for (const k of ["hp", "maxHp", "shield", "maxShield"])
    assert.equal(r.enemies[0][k], before[0][k] * 0.9);
  assert.equal(r.enemies[0].speed, before[0].speed * 1.12);
  assert.deepEqual(r.enemies[1], before[1]);
  const again = Game.restore(JSON.parse(JSON.stringify(r.serialize())));
  assert.ok(again);
  assert.deepEqual(again.enemies, r.enemies);
});
