const test = require("node:test"),
  assert = require("node:assert/strict");
const {
    Game,
    DEF,
    ENEMIES,
    DT,
    CELL: C,
    position,
  } = require("../public/core.js"),
  Campaign = require("../public/campaign.js");
function mission(id = "quarry-ledger", count = 1) {
  const g = new Game({ ...Campaign.options(id, 7424), count });
  g.phase = "playing";
  g.wave = 2;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  g.baseHp = g.baseMax = 1000;
  return g;
}
function tick(g, seconds) {
  for (let i = 0; i < Math.ceil(seconds / DT); i++) g.step(DT);
}
test("eight story chapters unlock in order, award first-clear coins once and retain the best medal", () => {
  assert.equal(Campaign.missions.length, 8);
  assert.equal(new Set(Campaign.missions.map((m) => m.title)).size, 8);
  let state = Campaign.progress(null);
  assert.equal(Campaign.unlocked(state, 0), true);
  assert.equal(Campaign.unlocked(state, 1), false);
  assert.equal(
    Campaign.complete(state, Campaign.missions[2].id, 1).first,
    false,
  );
  for (const m of Campaign.missions) {
    const result = Campaign.complete(state, m.id, 0.6);
    assert.equal(result.first, true);
    assert.equal(result.reward, m.reward);
    state = result.state;
    assert.equal(Campaign.complete(state, m.id, 0.6).reward, 0);
    state = Campaign.complete(state, m.id, 1).state;
    assert.equal(state.completed[m.id], "gold");
    state = Campaign.complete(state, m.id, 0.1).state;
    assert.equal(state.completed[m.id], "gold");
    assert.ok(m.intro.length >= 3 && m.outro.length >= 2);
  }
  assert.equal(Object.keys(state.completed).length, 8);
  assert.deepEqual(Campaign.progress(JSON.parse(JSON.stringify(state))), state);
});
test("campaign maps randomize within each chapter biome and all marked objectives reserve valid reachable land", () => {
  for (const m of Campaign.missions)
    for (let seed = 1; seed <= 12; seed++) {
      const options = Campaign.options(m.id, seed),
        g = new Game({ ...options, count: 2 });
      assert.equal(g.map, m.map);
      assert.equal(g.waveLimit(), m.waves);
      assert.equal(g.campaign.relays.length, m.relays);
      const cells = new Set();
      for (const q of g.campaign.relays) {
        assert.ok(!g.arena.roads.has(q.c + "," + q.r));
        assert.equal(g.placement(0, q.c, q.r).ok, false);
        cells.add(q.c + "," + q.r);
      }
      assert.equal(cells.size, m.relays);
      assert.equal(g.cash, m.cash * 2);
      assert.ok(Campaign.validState(g.campaign));
    }
  assert.notEqual(
    new Game(Campaign.options("dead-air", 1)).arena.key,
    new Game(Campaign.options("dead-air", 2)).arena.key,
  );
});
test("campaign formations preview the actual wave and each chapter ends in one named boss", () => {
  for (const m of Campaign.missions) {
    const g = new Game(Campaign.options(m.id, 10));
    g.cash = 1e6;
    g.place(0);
    for (let wave = 1; wave <= m.waves; wave++) {
      g.phase = "build";
      g.wave = wave - 1;
      assert.equal(g.startWave(), true);
      assert.deepEqual(
        g.queue,
        Campaign.plan(
          m.id,
          wave,
          g.count,
          g.seed,
          require("../public/core.js").wavePlan,
        ),
      );
      assert.equal(
        g.queue.filter((k) => k === "boss").length,
        wave === m.waves ? 1 : 0,
      );
      assert.ok(g.queue.includes(m.focus));
    }
    g.enemies = [];
    const e = g.spawn("boss");
    assert.ok(e && e.name);
    assert.notEqual(e.name, "Overlord");
    g.phase = "build";
    g.wave = m.waves;
    assert.equal(g.canStart(), false);
    assert.equal(g.startWave(), false);
  }
});
test("relay work starts at the mission reveal wave, requires a builder to stay, and two builders can cooperate", () => {
  const g = mission("quarry-ledger", 2),
    m = g.campaignDefinition(),
    q = g.campaign.relays[0];
  g.wave = 1;
  g.setCursor(0, q.c, q.r);
  tick(g, 1);
  assert.equal(q.progress, 0);
  g.wave = 2;
  tick(g, 2);
  assert.ok(q.progress > 1.9 && q.progress < 2.1);
  g.setCursor(0, 0, 0);
  const progress = q.progress;
  tick(g, 1);
  assert.equal(q.progress, progress);
  g.setCursor(0, q.c, q.r);
  g.setCursor(1, q.c, q.r);
  tick(g, 2.1);
  assert.equal(q.done, true);
  assert.equal(q.progress, m.repair);
  assert.equal(g.campaign.relays[1].done, false);
});
test("clearing every wave cannot win a relay mission until all objectives are secured", () => {
  const g = mission(),
    m = g.campaignDefinition();
  g.wave = m.waves;
  g.queue = [];
  g.enemies = [];
  g.finishWave();
  assert.equal(g.phase, "build");
  assert.equal(g.canStart(), false);
  for (const q of g.campaign.relays) {
    g.setCursor(0, q.c, q.r);
    tick(g, m.repair + 0.1);
  }
  assert.equal(g.phase, "won");
  assert.equal(g.campaignReady(), true);
});
test("transport escort starts on schedule, travels against enemy flow and losing it fails the mission", () => {
  const g = mission("night-convoy"),
    v = g.campaign.convoy;
  g.wave = 1;
  const start = v.progress;
  tick(g, 1);
  assert.equal(v.progress, start);
  g.wave = 2;
  g.phase = "build";
  tick(g, 1);
  assert.ok(v.progress < start);
  const e = g.spawn("crawler", 0, v.progress - 10, false);
  e.speed = 0;
  const hp = v.hp;
  tick(g, 0.1);
  assert.ok(v.hp < hp);
  v.hp = 1;
  v.contactAt = 0;
  tick(g, 0.1);
  assert.equal(g.phase, "over");
  assert.equal(g.campaign.failure, "The transport was destroyed.");
});
test("a surviving transport must reach the exit before the cleared chapter completes", () => {
  const g = mission("night-convoy");
  g.wave = g.waveLimit();
  g.enemies = [];
  g.queue = [];
  g.finishWave();
  assert.equal(g.phase, "build");
  g.campaign.convoy.progress = 1;
  g.step(0.05);
  assert.equal(g.campaign.convoy.done, true);
  assert.equal(g.phase, "won");
});
test("shield-feed missions protect their boss even from execution until every feed is cut", () => {
  for (const id of ["sealed-gate", "last-signal"]) {
    const g = mission(id),
      m = g.campaignDefinition();
    g.wave = m.waves;
    const e = g.spawn("boss", 0, 5 * C, false),
      hp = e.hp;
    assert.equal(e.campaignShield, true);
    g.hit(e, 1e12, 0, true, null, true);
    assert.equal(e.hp, hp);
    for (const q of g.campaign.relays) {
      q.done = true;
      q.progress = m.repair;
    }
    g.campaignStep(DT);
    assert.equal(e.campaignShield, false);
    assert.equal(e.shield, 0);
    g.hit(e, 50, 0, true);
    assert.equal(e.hp, hp - 50);
  }
});
test("campaign objective and escort state resume exactly with no extra health migration on reload", () => {
  for (const id of ["quarry-ledger", "night-convoy", "sealed-gate"]) {
    const g = mission(id);
    if (g.campaign.relays[0]) {
      const q = g.campaign.relays[0];
      g.setCursor(0, q.c, q.r);
    }
    tick(g, 0.5);
    const r = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.ok(r);
    g.events = [];
    for (let i = 0; i < 60; i++) {
      g.step();
      r.step();
    }
    assert.deepEqual(r.serialize(), g.serialize(), id);
  }
  const g = mission(),
    save = JSON.parse(JSON.stringify(g.serialize()));
  save.data.campaign.id = "missing";
  assert.equal(Game.restore(save), null);
});
test("all enemy health is twenty percent higher and only the three selected towers get an eight percent damage reduction", () => {
  for (const [kind, original] of [
    ["driller", 5.5],
    ["hydra", 35],
    ["grandmaster", 650],
  ])
    assert.ok(Math.abs(DEF[kind].damage - original * 0.92) < 1e-8);
  assert.equal(DEF.scout.damage, 8); // The standard roster keeps its existing tuning.
  for (const kind of Object.keys(ENEMIES)) {
    const g = new Game({ count: 1 });
    g.wave = 10;
    const e = g.spawn(kind);
    assert.ok(e.hp > 0 && Number.isFinite(e.hp), kind);
    const save = JSON.parse(JSON.stringify(g.serialize()));
    delete save.data.enemyHealthRevision;
    const r = Game.restore(save);
    assert.ok(r);
    assert.ok(Math.abs(r.enemies[0].maxHp - e.maxHp * 1.2) < 1e-6);
    assert.deepEqual(
      Game.restore(JSON.parse(JSON.stringify(r.serialize()))).enemies,
      r.enemies,
    );
  }
});

test("later campaign chapters carry their field tier into ability unlocks", () => {
  const early = new Game(Campaign.options("dead-air", 1)),
    late = new Game(Campaign.options("last-signal", 1));
  const bell = { kind: "cathedral-bell", level: 6 };
  early.wave = 1;
  late.wave = 1;
  assert.equal(early.abilityUnlocked(bell), false);
  assert.equal(late.abilityUnlocked(bell), true);
});
