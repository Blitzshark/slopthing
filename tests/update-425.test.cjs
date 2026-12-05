const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const {
    Game,
    DEF,
    ENEMIES,
    DT,
    CELL: C,
    endlessThreat,
    threatHealth,
  } = require("../public/core.js"),
  { TowerPreview } = require("../public/almanac.js"),
  Workshop = require("../public/workshop.js"),
  Commander = require("../public/commander.js");
function setup(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(Math.min(level, kind === "mirror" ? 3 : 6));
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  t.fireAt = 0;
  return { p, g, t };
}
function foe(g, progress = 5 * C, kind = "armored") {
  const e = g.spawn(kind, 0, progress, false);
  Object.assign(e, {
    hp: 1e8,
    maxHp: 1e8,
    speed: 0,
    armor: 0,
    shield: 0,
    reward: 0,
    attackAt: 1e9,
    jamAt: 1e9,
    skillAt: 1e9,
  });
  return e;
}
function tick(g, t, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) {
    g.time += DT;
    g.updateWorkshop(t, DT);
  }
}
test("Mirror holds one ordered ray through every owned reflector exactly once, even across long distances", () => {
  const { g, t } = setup("mirror");
  g.towers.push({
    ...g.towers[1],
    id: "t999",
    c: 40,
    r: 15,
    x: 40 * C,
    y: 15 * C,
  });
  const e = foe(g, 2 * C);
  g.fireMirror(t);
  const b = t.mirrorBeam;
  assert.equal(b.nodes.length, 4);
  assert.equal(new Set(b.nodes).size, 4);
  assert.ok(!b.nodes.includes(t.id));
  const order = b.nodes.slice();
  for (let i = 0; i < 300; i++) {
    g.time += DT;
    e.x += 0.1;
    g.updateMirror(t);
    assert.deepEqual(b.nodes, order);
    const points = g.mirrorVisualPath(t, b);
    assert.equal(points.length, 6);
    for (let j = 1; j < points.length - 1; j++) {
      const prev = points[j - 1],
        m = points[j],
        next = points[j + 1],
        a = Math.hypot(m.x - prev.x, m.y - prev.y),
        d = Math.hypot(next.x - m.x, next.y - m.y),
        vx = (m.x - prev.x) / a,
        vy = (m.y - prev.y) / a,
        nx = Math.cos(m.angle),
        ny = Math.sin(m.angle),
        dot = vx * nx + vy * ny;
      assert.ok(Math.abs(vx - 2 * dot * nx - (next.x - m.x) / d) < 1e-8);
      assert.ok(Math.abs(vy - 2 * dot * ny - (next.y - m.y) / d) < 1e-8);
    }
  }
  assert.ok(e.hp < e.maxHp);
});
test("each owner has exactly one network driver, and hot relinking does not repeat warmup or reset heat", () => {
  const { g, t } = setup("mirror");
  foe(g);
  const second = {
    ...t,
    id: "t900",
    x: t.x + 20,
    y: t.y + 20,
    mirrorBeam: null,
  };
  g.towers.push(second);
  g.fireMirror(second);
  assert.equal(second.mirrorBeam, null);
  g.fireMirror(t);
  g.time = 1;
  g.updateMirror(t);
  const b = t.mirrorBeam,
    hit = b.hitAt,
    heat = t.mirrorHeat;
  const removed = g.towers.find((q) => q.mirrorPanel);
  g.towers = g.towers.filter((q) => q !== removed);
  g.time += DT;
  g.updateMirror(t);
  assert.ok(!b.nodes.includes(removed.id));
  assert.equal(b.hitAt, hit);
  assert.ok(t.mirrorHeat >= heat);
  const copy = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
  assert.ok(copy);
  assert.deepEqual(copy.towers[0].mirrorBeam, b);
  g.enemies = [];
  g.updateMirror(t);
  assert.equal(g.mirrorVisualPath(t, b), null);
  assert.equal(b.idle, true);
});
test("Shellback bites after windup and its unlocked roll makes physical contacts without pushing enemies backward", () => {
  const { g, t } = setup("shellback", 3),
    e = foe(g);
  e.x = t.x + 50;
  e.y = t.y;
  const hp = e.hp;
  g.fire(t);
  tick(g, t, 0.15);
  assert.equal(e.hp, hp);
  tick(g, t, 0.1);
  assert.ok(e.hp < hp);
  t.workshopSerial = 5;
  g.fire(t);
  assert.ok(t.shellRoll);
  const progress = e.progress,
    roll = t.shellRoll;
  tick(g, t, 1.8);
  assert.ok(roll.hitIds.includes(e.id));
  assert.equal(e.progress, progress);
  assert.equal(t.shellRoll, null);
});
test("Pressure Chef attaches a visible delayed charge, keeps its last location if the carrier dies, and damages nearby targets", () => {
  const { g, t } = setup("pressure-chef"),
    e = foe(g),
    near = foe(g, 5.2 * C);
  g.fire(t);
  const q = t.dumplings[0];
  assert.ok(q);
  tick(g, t, 1.5);
  assert.equal(near.hp, near.maxHp);
  e.dead = true;
  tick(g, t, 0.4);
  assert.ok(near.hp < near.maxHp);
  assert.equal(t.dumplings.length, 0);
  assert.ok(t.chefBursts.length);
  assert.ok(near.burnUntil > g.time);
});
test("Rail Marshal warns before each physical crossing and max-tier Express can hit once per train", () => {
  const { g, t } = setup("rail-marshal"),
    e = foe(g);
  t.workshopSerial = 2;
  g.fire(t);
  const q = t.railCasts[0];
  assert.ok(q.express);
  tick(g, t, 0.7);
  assert.equal(e.hp, e.maxHp);
  tick(g, t, 2);
  assert.equal(q.hitIds[0].length, 1);
  assert.equal(q.hitIds[1].length, 1);
  assert.ok(Math.abs(e.maxHp - e.hp - q.damage * 2) < 1e-5);
  tick(g, t, 1);
  assert.equal(t.railCasts.length, 0);
});
test("all new tower transient effects resume exactly and malformed effect state is rejected", () => {
  for (const kind of Workshop.ids) {
    const g = new Game({
      count: 1,
      seed: 425,
      loadouts: [[kind, "scout", "cannon", "tesla", "farm"]],
    });
    g.cash = 1e9;
    g.setCursor(0, 4, 6);
    const t = g.place(0).tower;
    t.level = 6;
    g.phase = "playing";
    g.wave = 12;
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    foe(g, 4 * C);
    g.fire(t);
    tick(g, t, 0.15);
    const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.ok(r, kind);
    g.events = [];
    for (let i = 0; i < 150; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize(), kind);
    assert.ok(Workshop.validState(t));
  }
  const { g, t } = setup("pressure-chef");
  foe(g);
  g.fire(t);
  t.dumplings[0].x = NaN;
  assert.equal(Game.restore(JSON.parse(JSON.stringify(g.serialize()))), null);
});
test("regular health rises 37.5 percent, miniboss health 2.75x and boss health 3.4375x over 4.24", () => {
  assert.equal(threatHealth("crawler"), 1.375);
  assert.equal(threatHealth("boss"), 3.4375);
  assert.equal(threatHealth("bulwark"), 2.75);
  for (const kind of ["crawler", "boss", "bulwark"]) {
    const g = new Game({ count: 1 });
    g.wave = 10;
    const e = g.spawn(kind);
    e.hp = 100;
    e.maxHp = 200;
    e.shield = 10;
    e.maxShield = 20;
    const save = JSON.parse(JSON.stringify(g.serialize()));
    delete save.data.threatRevision;
    const r = Game.restore(save);
    assert.ok(r);
    assert.equal(r.enemies[0].hp, 100 * threatHealth(kind));
    assert.deepEqual(
      Game.restore(JSON.parse(JSON.stringify(r.serialize()))).enemies,
      r.enemies,
    );
  }
});
test("Endless compounds health exponentially, escalates escorts and spawn pressure while preserving the live cap", () => {
  const a = endlessThreat(10, "endurance"),
    b = endlessThreat(20, "endurance"),
    c = endlessThreat(30, "endurance");
  assert.ok(b.hp > a.hp * 2);
  assert.ok(Math.abs(b.hp / a.hp - c.hp / b.hp) < 1e-8);
  assert.ok(c.spawn < b.spawn && b.spawn < a.spawn);
  assert.ok(c.speed > b.speed);
  assert.equal(endlessThreat(30, "defense", false).hp, 1);
  assert.ok(endlessThreat(40, "defense", true).hp > 2);
  const g = new Game({ count: 1, mode: "endurance" });
  g.wave = 999;
  const e = g.spawn("boss");
  assert.ok(Number.isFinite(e.hp) && e.hp <= 1e12);
  g.enemies = [];
  g.cash = 1e9;
  g.place(0);
  g.phase = "build";
  g.wave = 30;
  assert.equal(g.startWave(), true);
  assert.ok(g.queue.some((k) => ENEMIES[k].miniboss));
  for (let i = 0; i < 600; i++) {
    g.step();
    assert.ok(g.enemies.length <= 56);
  }
});
test("campaign is absent and retired campaign saves do not reintroduce objectives", () => {
  assert.equal(
    fs.existsSync(
      require.resolve("../public/core.js").replace("core.js", "campaign.js"),
    ),
    false,
  );
  const g = new Game();
  const saved = JSON.parse(JSON.stringify(g.serialize()));
  saved.data.mode = "campaign";
  saved.data.campaign = { id: "last-signal" };
  assert.equal(Game.restore(saved), null);
});
test("commander selects useful calls and all thirteen spoken lines ship as offline Ogg clips", () => {
  assert.equal(Object.keys(Commander.lines).length, 13);
  const g = new Game();
  g.queue = ["boss"];
  assert.equal(Commander.select({ type: "wave" }, g).id, "boss");
  assert.equal(Commander.select({ type: "leak" }, g).id, "damage");
  g.mode = "endurance";
  g.wave = 20;
  assert.equal(Commander.select({ type: "wave" }, g).id, "endless");
  const manifest = require("../public/assets/manifest.json");
  for (const id of Object.keys(Commander.lines)) {
    const url = manifest.sounds["commander_" + id];
    assert.ok(url);
    const data = fs.readFileSync(
      require("node:path").join(__dirname, "../public", url),
    );
    assert.equal(data.subarray(0, 4).toString(), "OggS");
    assert.ok(data.length > 8000);
  }
});
