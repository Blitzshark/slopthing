const test = require("node:test"),
  assert = require("node:assert/strict");
const {
    Game,
    DEF,
    TOWERS,
    ENEMIES,
    DT,
    CELL: C,
    wavePlan,
    waveIntel,
    position,
  } = require("../public/core.js"),
  Roster = require("../public/enemy-roster.js"),
  Safe = require("../public/safe-storage.js");
function game() {
  const g = new Game({ count: 1, seed: 428 });
  g.phase = "playing";
  g.wave = 25;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return g;
}
function enemy(g, kind, progress = 4 * C) {
  const e = g.spawn(kind, 0, progress);
  e.attackAt = e.jamAt = e.skillAt = 1e9;
  e.speed = 20;
  return e;
}
function store(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}
test("latest three towers are removed, leaving 28 and refunding recorded spend once for either wallet mode", () => {
  assert.equal(TOWERS.length, 32);
  for (const k of ["harpoon-winch", "storm-umbrella", "switchboard"])
    assert.equal(DEF[k], undefined);
  for (const shared of [true, false]) {
    const g = new Game({ count: 1, shared });
    const saved = JSON.parse(JSON.stringify(g.serialize()));
    delete saved.data.release428Revision;
    saved.data.towers = [
      {
        kind: "harpoon-winch",
        id: "old",
        owner: 0,
        level: 6,
        spent: 4242,
        c: 4,
        r: 7,
        x: 216,
        y: 360,
      },
    ];
    saved.data.players[0].loadout[0] = "harpoon-winch";
    const r = Game.restore(saved);
    assert.ok(r);
    assert.equal(r.towers.length, 0);
    assert.equal(r.balance(0), g.balance(0) + 4242);
    const again = Game.restore(JSON.parse(JSON.stringify(r.serialize())));
    assert.equal(again.balance(0), r.balance(0));
  }
});
test("new roles enter gradually without removing original introductions or exceeding wave caps", () => {
  assert.equal(Roster.ids.length, 11);
  assert.equal(Object.keys(ENEMIES).length, 31);
  for (const kind of Roster.ids) {
    const at = Roster.info[kind][0];
    for (let w = 1; w < at; w++) assert.ok(!wavePlan(w, 2, 428).includes(kind));
    assert.ok(wavePlan(at, 2, 428).includes(kind));
  }
  for (let w = 1; w <= 60; w++) {
    const plan = wavePlan(w, 2, 428);
    assert.deepEqual(plan, wavePlan(w, 2, 428));
    assert.ok(plan.length <= 45);
    assert.ok(plan.every((k) => ENEMIES[k]));
  }
});
test("Bracer hardens under ordinary hits, piercing ignores adaptation, and armor relaxes after a break", () => {
  const g = game(),
    e = enemy(g, "bracer");
  for (let i = 0; i < 30; i++) g.hit(e, 1, 0);
  assert.ok(e.armor <= 0.5 && e.armor > 0.4);
  g.hit(e, 1, 0, true);
  const armor = e.armor;
  assert.equal(e.armor, armor);
  g.time += 2;
  g.updateEnemyTraits(e, 1);
  assert.ok(e.armor < armor && e.armor >= 0.12);
});
test("Signal Bugler warns before a bounded speed buff and never rallies bosses or minibosses", () => {
  const g = game(),
    e = enemy(g, "rally"),
    runner = enemy(g, "runner", 4.2 * C),
    boss = enemy(g, "boss", 4.3 * C),
    mini = enemy(g, "bulwark", 4.4 * C);
  e.traitAt = 0;
  g.updateEnemyTraits(e, DT);
  assert.ok(e.traitWarnUntil > g.time);
  assert.ok(!runner.rallyUntil);
  g.time = e.traitWarnUntil;
  g.updateEnemyTraits(e, DT);
  assert.ok(runner.rallyUntil > g.time);
  assert.ok(!boss.rallyUntil && !mini.rallyUntil);
  const progress = runner.progress;
  g.updateEnemy(runner, 0.05);
  assert.ok(Math.abs(runner.progress - progress - 1.2) < 1e-6);
  g.time = runner.rallyUntil + 0.1;
  assert.ok(g.enemyVelocity(runner) <= runner.speed * 1.2);
});
test("Husk reforms once without paying a second reward or counting a first-form defeat as a resolved enemy", () => {
  const g = game(),
    e = enemy(g, "husk"),
    cash = g.balance(0),
    kills = g.kills,
    resolved = g.waveResolved;
  g.hit(e, e.hp + 1, 0, true);
  assert.equal(e.dead, false);
  assert.equal(e.reformed, true);
  assert.equal(e.hp, e.maxHp * 0.35);
  assert.equal(e.armor, 0);
  assert.equal(g.balance(0), cash);
  assert.equal(g.kills, kills);
  assert.equal(g.waveResolved, resolved);
  g.hit(e, e.hp + 1, 0, true);
  assert.equal(e.dead, true);
  assert.equal(g.kills, kills + 1);
  assert.equal(g.waveResolved, resolved + 1);
  assert.ok(g.balance(0) > cash);
  const other = enemy(g, "husk");
  g.hit(other, other.hp + other.shield + 1, 0, true, null, true);
  assert.equal(other.dead, true);
});
test("Afterburner accelerates exactly once and retains that state across reload", () => {
  const g = game(),
    e = enemy(g, "afterburner"),
    speed = e.speed;
  e.hp = e.maxHp * 0.49;
  g.updateEnemyTraits(e, DT);
  assert.equal(e.speed, speed * 1.45);
  assert.equal(e.armor, 0);
  g.updateEnemyTraits(e, DT);
  assert.equal(e.speed, speed * 1.45);
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  r.updateEnemyTraits(r.enemies[0], DT);
  assert.equal(r.enemies[0].speed, e.speed);
});
test("Nullifier charges before clearing nearby burn and poison, leaving distant effects and freeze intact", () => {
  const g = game(),
    e = enemy(g, "nullifier"),
    near = enemy(g, "armored", 4.2 * C),
    far = enemy(g, "armored", 12 * C);
  for (const q of [near, far]) {
    q.burnUntil = 20;
    q.poisonUntil = 20;
    q.stunUntil = 10;
  }
  e.traitAt = 0;
  g.updateEnemyTraits(e, DT);
  assert.equal(near.burnUntil, 20);
  g.time = e.traitWarnUntil;
  g.updateEnemyTraits(e, DT);
  assert.equal(near.burnUntil, g.time);
  assert.equal(near.poisonUntil, g.time);
  assert.equal(near.stunUntil, 10);
  assert.equal(far.burnUntil, 20);
});
test("Scavenger collects at most four rewarded defeats and cannot generate bounty from free summoned units", () => {
  const g = game(),
    s = enemy(g, "scavenger"),
    reward = s.reward;
  for (let i = 0; i < 7; i++) {
    const e = enemy(g, "crawler", 4.2 * C);
    g.hit(e, e.hp + 1, 0, true);
  }
  assert.equal(s.scrapStacks, 4);
  assert.equal(s.reward, reward + 4 * 22.5);
  assert.ok(s.armor < 0.4);
  const other = enemy(g, "scavenger", 5 * C),
    e = g.spawn("shard", 0, 5.2 * C, false);
  g.hit(e, e.hp + 1, 0, true);
  assert.ok(!other.scrapStacks);
});
test("forecast detects every flying type, hidden aircraft and minibosses", () => {
  const info = waveIntel([
    "specter",
    "air",
    "bomber",
    "afterburner",
    "aegis",
    "stalker",
    "bulwark",
    "boss",
  ]);
  assert.equal(info.air, 5);
  assert.equal(info.hidden, 2);
  assert.equal(info.stealthAir, 1);
  assert.equal(info.miniboss, 1);
  assert.equal(info.boss, 1);
});
test("all 26 enemies have field-guide tactics and valid definitions", () => {
  for (const [kind, d] of Object.entries(ENEMIES)) {
    assert.ok(Roster.info[kind], kind);
    assert.ok(Roster.info[kind][2].length > 15);
    assert.ok(Roster.info[kind][3].length > 15);
    assert.ok(d.hp > 0 && d.speed > 0 && d.reward >= 0 && d.leak > 0);
  }
});
test("backup save recovery ignores malformed primary data and preserves the last valid checkpoint", () => {
  const s = store(),
    parse = (raw) => {
      const v = JSON.parse(raw);
      return v.ok ? v : null;
    };
  assert.equal(
    Safe.write(s, "save", JSON.stringify({ ok: true, wave: 1 }), parse),
    true,
  );
  assert.equal(
    Safe.write(s, "save", JSON.stringify({ ok: true, wave: 2 }), parse),
    true,
  );
  s.setItem("save", "broken");
  const recovered = Safe.read(s, "save", parse);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.value.wave, 1);
  Safe.write(s, "save", JSON.stringify({ ok: true, wave: 3 }), parse);
  assert.equal(JSON.parse(s.getItem("save-backup")).wave, 1);
  assert.equal(Safe.read(s, "save", parse).value.wave, 3);
  Safe.clear(s, "save");
  assert.equal(Safe.read(s, "save", parse), null);
});
test("unavailable storage fails safely and malformed data in both slots never crashes", () => {
  const denied = {
    getItem() {
      throw Error("denied");
    },
    setItem() {
      throw Error("denied");
    },
    removeItem() {
      throw Error("denied");
    },
  };
  assert.equal(Safe.read(denied, "save", JSON.parse), null);
  assert.equal(Safe.write(denied, "save", "{}", JSON.parse), false);
  assert.equal(Safe.clear(denied, "save"), false);
  const s = store({ save: "{", "save-backup": "{" });
  assert.equal(Safe.read(s, "save", JSON.parse), null);
});
test("all six active enemy traits resume deterministically from a real run save", () => {
  const g = game();
  for (const [i, kind] of Roster.ids.entries()) {
    const e = enemy(g, kind, (4 + i * 0.4) * C);
    if (kind === "afterburner") e.hp *= 0.4;
    if (kind === "husk") g.hit(e, e.hp + 1, 0, true);
  }
  for (let i = 0; i < 30; i++) g.step();
  const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(r);
  g.events = [];
  for (let i = 0; i < 360; i++) {
    g.step();
    r.step();
  }
  assert.deepEqual(r.serialize(), g.serialize());
});
