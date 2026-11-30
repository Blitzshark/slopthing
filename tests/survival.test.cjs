const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  MAPS,
  DT,
  W,
  H,
  Navigation,
  distance,
  blocked,
  lineClear,
} = require("../public/core.js");
function quiet(g) {
  g.spawnRemaining = 2;
  g.spawnAt = 1e7;
  g.portals = [];
  g.enemies = [];
  for (const p of g.players) p.invuln = 0;
  return g;
}
function advance(g, seconds, inputs = []) {
  for (let i = 0; i < seconds / DT; i++) g.step(inputs);
}
test("two players have independent movement, normalized diagonals and smooth stopping", () => {
  const g = quiet(new Game({ count: 2, seed: 1 }));
  const [p, q] = g.players;
  p.x = 680;
  p.y = 500;
  q.x = 760;
  q.y = 500;
  const x = p.x,
    y = q.y;
  advance(g, 0.25, [
    { x: -1, y: 0 },
    { x: 0, y: 1 },
  ]);
  assert.ok(p.x < x - 35);
  assert.ok(q.y > y + 35);
  assert.equal(p.y, 500);
  assert.equal(q.x, 760);
  g.step([{ x: 1, y: 1 }, {}]);
  assert.ok(Math.hypot(p.vx, p.vy) <= 241);
  advance(g, 0.8, [{}, {}]);
  assert.ok(Math.hypot(p.vx, p.vy) < 0.01);
});
test("dash protects only during its active window and obeys cooldown", () => {
  const g = quiet(new Game({ count: 1 })),
    p = g.players[0];
  g.step([{ x: 1, y: 0, dash: true }]);
  const ready = p.dashReady,
    until = p.dashUntil;
  assert.equal(g.hurt(p, 30, { x: p.x - 20, y: p.y }), false);
  advance(g, 0.1, [{ dash: true }]);
  assert.equal(p.dashReady, ready);
  assert.equal(p.dashUntil, until);
  advance(g, 0.2);
  assert.equal(g.hurt(p, 30, { x: p.x - 20, y: p.y }), true);
  assert.equal(p.hp, 70);
});
test("players automatically target visible enemies and bullets deal real damage", () => {
  const g = quiet(new Game({ count: 1, seed: 1 })),
    p = g.players[0];
  Object.assign(p, { x: 600, y: 500 });
  const e = g.spawn("runner", { x: 750, y: 500 });
  e.fireAt = 1e6;
  advance(g, 1.3);
  assert.ok(e.hp < e.maxHp);
  assert.ok(g.events.some((e) => e.type === "shot"));
  assert.ok(g.kills > 0);
});
test("projectiles use swept hits and solid props stop bullets before targets", () => {
  const g = quiet(new Game({ count: 1 })),
    p = g.players[0];
  p.fireAt = 1e8;
  p.x = 100;
  p.y = 285;
  const e = g.spawn("brute", { x: 480, y: 285 });
  e.vx = e.vy = 0;
  const bullet = {
    owner: 0,
    enemy: false,
    x: 200,
    y: 285,
    px: 200,
    py: 285,
    vx: 20000,
    vy: 0,
    damage: 999,
    life: 1,
    r: 3,
    pierce: 0,
    chain: 0,
    blast: 0,
    hit: [],
  };
  g.bullets = [bullet];
  g.updateBullets(DT);
  assert.equal(e.hp, e.maxHp);
  assert.equal(g.bullets.length, 0);
  g.enemies = [];
  const target = g.spawn("brute", { x: 750, y: 500 });
  g.bullets = [
    { ...bullet, x: 500, y: 500, px: 500, py: 500, hit: [], life: 1 },
  ];
  g.updateBullets(DT);
  assert.ok(target.dead);
});
test("a teammate can revive a fallen partner and both falling ends the run", () => {
  const g = quiet(new Game({ count: 2 })),
    [p, q] = g.players;
  p.x = 650;
  p.y = 500;
  q.x = 690;
  q.y = 500;
  g.hurt(p, 200, q);
  assert.ok(p.down);
  advance(g, 1.95);
  assert.equal(p.down, false);
  assert.equal(p.hp, 50);
  p.invuln = q.invuln = 0;
  g.hurt(p, 200, q);
  g.hurt(q, 200, p);
  g.step();
  assert.equal(g.phase, "over");
});
test("revive progress requires a nearby, stationary surviving helper", () => {
  const g = quiet(new Game({ count: 2 })),
    [p, q] = g.players;
  p.x = 550;
  p.y = 500;
  q.x = 950;
  q.y = 500;
  g.hurt(p, 200, q);
  advance(g, 2);
  assert.equal(p.revive, 0);
  q.x = 585;
  q.y = 500;
  advance(g, 0.5);
  assert.ok(p.revive > 0.4);
  advance(g, 0.2, [{}, { x: 1, y: 0 }]);
  assert.ok(p.revive < 0.6);
});
test("clearing a wave drafts three distinct personal upgrades and waits for both choices", () => {
  const g = quiet(new Game({ count: 2, seed: 123 }));
  g.spawnRemaining = 0;
  g.step();
  assert.equal(g.phase, "upgrade");
  for (const p of g.players) assert.equal(new Set(p.cards).size, 3);
  const card = g.players[0].cards[1];
  assert.equal(g.choose(0, 1), true);
  assert.equal(g.players[0].levels[card], 1);
  assert.equal(g.choose(0, 2), false);
  assert.equal(g.phase, "upgrade");
  assert.equal(g.choose(1, 0), true);
  assert.equal(g.phase, "playing");
  assert.equal(g.wave, 2);
});
test("rerolls use shared salvage once per player and cannot spend below zero", () => {
  const g = new Game({ seed: 2 });
  g.finishWave();
  g.gems = 15;
  assert.equal(g.reroll(0), true);
  assert.equal(g.gems, 7);
  assert.equal(g.reroll(0), false);
  assert.equal(g.reroll(1), false);
  assert.equal(g.gems, 7);
});
test("capped upgrades do not trap an endless run without a valid choice", () => {
  const g = new Game({ count: 1 });
  const { UPGRADES } = require("../public/core.js");
  for (const u of UPGRADES)
    if (u.id !== "repair") g.players[0].levels[u.id] = u.max;
  g.finishWave();
  assert.deepEqual(g.players[0].cards, ["repair"]);
  assert.ok(g.choose(0, 0));
  assert.equal(g.wave, 2);
});
test("shield blocks one hit, regeneration heals after a delay and upgrades affect shots", () => {
  const g = quiet(new Game({ count: 1 })),
    p = g.players[0];
  p.levels = { shield: 1, regen: 2, damage: 2, pierce: 1 };
  assert.equal(g.hurt(p, 20, { x: 0, y: 0 }), false);
  assert.equal(p.hp, 100);
  g.time += 1;
  assert.equal(g.hurt(p, 20, { x: 0, y: 0 }), true);
  advance(g, 5.2);
  assert.ok(p.hp > 80 && p.hp < 90);
  g.shoot(p, 0);
  assert.ok(g.bullets.at(-1).damage > 14);
  assert.equal(g.bullets.at(-1).pierce, 1);
});
test("chain and impact upgrades damage nearby enemies without crossing cover", () => {
  const g = quiet(new Game({ count: 1 }));
  g.players[0].fireAt = 1e8;
  const e = g.spawn("brute", { x: 700, y: 500 }),
    q = g.spawn("brute", { x: 745, y: 500 });
  g.bullets = [
    {
      owner: 0,
      enemy: false,
      x: 640,
      y: 500,
      vx: 8000,
      vy: 0,
      damage: 10,
      life: 1,
      r: 3,
      pierce: 0,
      chain: 1,
      blast: 1,
      hit: [],
    },
  ];
  g.updateBullets(DT);
  assert.ok(e.hp < e.maxHp);
  assert.ok(q.hp < q.maxHp);
  assert.ok(g.events.some((e) => e.type === "arc"));
});
test("enemy navigation routes around arena walls rather than walking into them", () => {
  for (const map of MAPS) {
    const nav = new Navigation(map),
      a = { x: 350, y: 600 },
      b = { x: 1110, y: 600 };
    const path = nav.path(a, b);
    assert.ok(path.length);
    assert.ok(path.every((p) => !blocked(p.x, p.y, map, 18)));
  }
  assert.equal(
    lineClear({ x: 380, y: 600 }, { x: 520, y: 600 }, MAPS[0]),
    false,
  );
});
test("bosses have changing phases and do not repeat the same recent attack", () => {
  const g = quiet(new Game({ count: 1, seed: 41 })),
    p = g.players[0];
  p.x = 720;
  p.y = 500;
  p.fireAt = 1e9;
  p.invuln = 1e9;
  const b = g.spawn("boss", { x: 910, y: 500 });
  const chosen = [];
  for (let i = 0; i < 1800; i++) {
    g.step();
    if (b.mode === "windup" && chosen.at(-1) !== b.attack)
      chosen.push(b.attack);
  }
  assert.ok(new Set(chosen).size >= 3);
  b.hp = b.maxHp * 0.4;
  g.step();
  assert.equal(b.enraged, true);
});
test("a serialized run resumes its exact local simulation", () => {
  const g = quiet(new Game({ count: 2, seed: 77 }));
  g.spawn("gunner", { x: 950, y: 500 });
  advance(g, 0.5, [
    { x: 1, y: 0 },
    { x: 0, y: -1 },
  ]);
  const saved = JSON.parse(JSON.stringify(g.serialize())),
    copy = Game.restore(saved);
  assert.ok(copy);
  for (let i = 0; i < 120; i++) {
    const input = [
      { x: 0, y: 1, dash: i === 2 },
      { x: -1, y: 0 },
    ];
    g.step(input);
    copy.step(input);
  }
  assert.deepEqual(copy.serialize(), g.serialize());
});
test("long fights keep particles, projectiles and enemy counts bounded", () => {
  const g = new Game({ count: 2, seed: 99 });
  for (const p of g.players) {
    p.invuln = 1e8;
    p.levels = { damage: 2, rate: 2, pierce: 1, chain: 1, blast: 1 };
  }
  for (let i = 0; i < 18000; i++) {
    if (g.phase === "upgrade") {
      g.choose(0, 0);
      g.choose(1, 0);
    }
    for (const p of g.players) p.invuln = 1e8;
    g.step([
      { x: Math.sin(i * 0.01), y: Math.cos(i * 0.01) },
      { x: Math.cos(i * 0.011), y: Math.sin(i * 0.011) },
    ]);
    assert.ok(g.enemies.length <= 52);
    assert.ok(g.bullets.length <= 603);
    assert.ok(g.events.length <= 160);
    assert.ok(
      g.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)),
    );
  }
  assert.ok(g.wave >= 4);
  assert.ok(g.kills > 30);
});

test("broken or incomplete local saves are rejected without starting a bad run", () => {
  assert.equal(Game.restore(null), null);
  assert.equal(Game.restore({ version: 1 }), null);
  const base = JSON.parse(JSON.stringify(new Game().serialize()));
  for (const change of [
    { map: 99 },
    { pickups: null },
    { totalTime: null },
    { portals: Array(60).fill({}) },
  ]) {
    const copy = structuredClone(base);
    Object.assign(copy.data, change);
    assert.equal(Game.restore(copy), null);
  }
});
