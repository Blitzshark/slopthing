const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  CELL,
  DT,
  MAPS,
  TOWERS,
  DEF,
  ENEMIES,
  STARTERS,
  position,
  wavePlan,
  water,
  freshProfile,
} = require("../public/core.js");
const advance = (g, seconds) => {
  for (let i = 0; i < seconds / DT; i++) g.step();
};
function fixture(kind = "scout", shared = true) {
  const loadout = [kind, ...STARTERS.filter((k) => k !== kind)].slice(0, 5),
    g = new Game({ count: 2, shared, seed: 17, loadouts: [loadout, STARTERS] });
  g.arena.highGround = new Set(
    ["sniper", "mortar", "ranger"].includes(kind) ? ["4,7", "5,7"] : [],
  );
  g.cash = 1e6;
  g.players.forEach((p) => (p.cash = 1e6));
  g.select(0, 0);
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  return [g, t];
}
function fight(g) {
  g.phase = "playing";
  g.wave = 1;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
}
test("each builder has five distinct slots, larger maps and independent grid movement", () => {
  const g = new Game();
  assert.ok(
    g.players.every(
      (p) => p.loadout.length === 5 && new Set(p.loadout).size === 5,
    ),
  );
  const p1 = g.players[0].c,
    p2 = g.players[1].r;
  g.moveCursor(0, 1, 0);
  g.moveCursor(1, 0, 1);
  assert.equal(g.players[0].c, p1 + 1);
  assert.equal(g.players[1].r, p2 + 1);
  assert.ok(MAPS[2].w > MAPS[1].w && MAPS[1].w > MAPS[0].w);
  assert.ok(MAPS.every((m) => m.paths.length === 1));
});
test("roads, water, occupied tiles and unaffordable builds cannot receive towers", () => {
  const g = new Game({ count: 1 });
  g.setCursor(0, 4, 5);
  assert.equal(g.place(0).ok, false);
  g.setCursor(0, 12, 3);
  assert.ok(water(MAPS[0], 12, 3));
  assert.equal(g.place(0).ok, false);
  g.setCursor(0, 4, 7);
  assert.ok(g.place(0).ok);
  assert.equal(g.place(0).ok, false);
  g.setCursor(0, 5, 7);
  g.cash = 0;
  assert.equal(g.place(0).ok, false);
  assert.equal(g.towers.length, 1);
});
test("shared cash is one pool while separate wallets preserve ownership and split kill income", () => {
  const shared = new Game({ shared: true });
  shared.setCursor(0, 4, 7);
  const a = shared.place(0).tower;
  assert.equal(shared.balance(0), 1000 - DEF.scout.price);
  assert.equal(shared.balance(1), 1000 - DEF.scout.price);
  assert.ok(shared.upgrade(1, a).ok);
  assert.equal(shared.sell(1, a).ok, false);
  const g = new Game({ shared: false });
  g.setCursor(0, 4, 7);
  const t = g.place(0).tower;
  assert.equal(g.balance(0), 500 - DEF.scout.price);
  assert.equal(g.balance(1), 500);
  const teammatePrice = g.upgradeCost(t);
  assert.equal(g.upgrade(1, t).ok, true);
  assert.equal(g.balance(1), 500 - teammatePrice);
  fight(g);
  const e = g.spawn("crawler", 0, 100);
  g.hit(e, 999, 0);
  assert.equal(
    g.balance(0),
    500 - DEF.scout.price + (ENEMIES.crawler.reward * 1.5) / 2,
  );
  assert.equal(
    g.balance(1),
    500 - teammatePrice + (ENEMIES.crawler.reward * 1.5) / 2,
  );
});
test("upgrades increase real damage, rate and range, stop at level six and sell for 70%", () => {
  const [g, t] = fixture();
  const start = g.stats(t);
  for (let i = 0; i < 5; i++) assert.ok(g.upgrade(0, t).ok);
  const end = g.stats(t);
  assert.ok(
    end.damage > start.damage * 5 &&
      end.rate < start.rate &&
      end.range > start.range,
  );
  assert.equal(g.upgrade(0, t).ok, false);
  const before = g.cash;
  const sale = g.sell(0, t);
  assert.equal(sale.amount, Math.floor(t.spent * 0.7));
  assert.equal(g.cash, before + sale.amount);
  assert.equal(g.towers.length, 0);
});
test("farms are capped and generate owner or shared income at wave end", () => {
  const [g, t] = fixture("farm", false);
  for (let i = 0; i < 2; i++) {
    g.setCursor(0, 1 + i, 1);
    assert.ok(g.place(0).ok);
  }
  g.setCursor(0, 4, 1);
  assert.equal(g.place(0).ok, false);
  const before = g.balance(0),
    other = g.balance(1);
  g.wave = 1;
  g.finishWave();
  assert.equal(g.balance(0), before + (94 + 165) * 1.5);
  assert.equal(g.balance(1), other + 94 * 1.5);
  assert.ok(g.events.some((e) => e.type === "clear" && e.coins > 0));
});
test("no wave can start without an attacking tower and plans introduce harder enemies", () => {
  const g = new Game();
  assert.equal(g.startWave(), false);
  g.select(0, 4);
  g.place(0);
  assert.equal(g.startWave(), false);
  assert.ok(wavePlan(6, 2, 7).includes("air"));
  assert.ok(wavePlan(9, 2, 7).includes("sapper"));
  assert.ok(wavePlan(10, 2, 7).includes("boss"));
  assert.ok(wavePlan(20, 2, 7).length > wavePlan(1, 2, 7).length);
});
test("targeting prioritizes first, strongest and air eligibility", () => {
  const [g, t] = fixture("cannon");
  fight(g);
  const a = g.spawn("crawler", 0, 4 * CELL),
    b = g.spawn("armored", 0, 5 * CELL),
    air = g.spawn("air", 0, 4.5 * CELL);
  assert.equal(g.targets(t)[0].id, b.id);
  assert.ok(!g.targets(t).includes(air));
  t.priority = "strong";
  assert.equal(g.targets(t)[0].id, b.id);
  g.players[0].loadout[0] = "scout";
  g.setCursor(0, 5, 7);
  const scout = g.place(0).tower;
  assert.ok(g.targets(scout).includes(air));
});
test("scout bullets travel and deal damage on impact rather than firing through empty air", () => {
  const [g, t] = fixture();
  fight(g);
  const e = g.spawn("crawler", 0, 4 * CELL),
    hp = e.hp;
  g.fire(t);
  assert.equal(e.hp, hp);
  assert.ok(g.shots.length);
  advance(g, 0.5);
  assert.ok(e.hp < hp);
});
test("first and last priorities compare progress on the single route", () => {
  const g = new Game({ map: 1 });
  fight(g);
  const t = { kind: "scout", x: 0, y: 0, priority: "first" };
  const a = g.spawn("crawler", 0, MAPS[1].paths[0].total - 200);
  const b = g.spawn("crawler", 0, MAPS[1].paths[0].total - 400);
  assert.equal(g.targets(t, { air: true, range: 1e6 })[0], a);
  t.priority = "last";
  assert.equal(g.targets(t, { air: true, range: 1e6 })[0], b);
});
test("artillery leads slowed enemies at their actual speed and does not lead frozen enemies", () => {
  const [g, t] = fixture("cannon");
  fight(g);
  const e = g.spawn("crawler", 0, 4 * CELL);
  e.stunUntil = g.time + 3;
  g.launch(t, e, g.stats(t));
  assert.equal(g.shots.at(-1).toX, e.x);
  assert.equal(g.shots.at(-1).toY, e.y);
  e.stunUntil = 0;
  g.launch(t, e, g.stats(t));
  const fullLead = g.shots.at(-1).toX - e.x;
  e.slowUntil = g.time + 3;
  e.slow = 0.5;
  g.launch(t, e, g.stats(t));
  assert.ok(Math.abs(g.shots.at(-1).toX - e.x - fullLead * 0.5) < 0.001);
});
test("cannon splash hits a group and freezer slows without infinitely stacking on bosses", () => {
  const [g, t] = fixture("cannon");
  fight(g);
  const a = g.spawn("armored", 0, 4 * CELL),
    b = g.spawn("armored", 0, 4 * CELL + 20),
    hp = b.hp;
  g.fire(t);
  advance(g, 0.8);
  assert.ok(a.hp < a.maxHp && b.hp < hp);
  const [f, ice] = fixture("freezer");
  fight(f);
  const e = f.spawn("armored", 0, 4 * CELL);
  f.fire(ice);
  advance(f, 0.5);
  assert.ok(e.slow < 1 && e.slowUntil > f.time);
  const boss = f.spawn("boss", 0, 4 * CELL);
  f.slowEnemy(boss, 0.1, 8);
  assert.equal(boss.slow, 0.75);
});
test("tesla chains and flamethrowers burn armored enemies", () => {
  for (const kind of ["tesla", "flame"]) {
    const [g, t] = fixture(kind);
    fight(g);
    const a = g.spawn("armored", 0, 4 * CELL),
      b = g.spawn("armored", 0, 4 * CELL + 12);
    g.fire(t);
    assert.ok(a.hp < a.maxHp, kind);
    if (kind === "tesla") assert.ok(b.hp < b.maxHp);
    if (kind === "flame") assert.ok(a.burnUntil > 0);
  }
});
test("all tower abilities require late upgrades and waves, have effects and respect cooldowns", () => {
  for (const def of TOWERS.filter(
    (d) => d.activeAbility !== false && d.id !== "rail-marshal",
  )) {
    const [g, t] = fixture(def.id);
    fight(g);
    const e = g.spawn("armored", 0, 4 * CELL);
    e.hp = e.maxHp = 100000;
    t.abilityReady = 0;
    assert.equal(g.ability(0, t).ok, false, def.id + " level gate");
    t.level = def.abilityLevel;
    assert.equal(g.ability(0, t).ok, false, def.id + " wave gate");
    g.wave = def.abilityWave;
    if (def.id === "stitchwitch") {
      g.fire(t);
      g.time += 0.4;
    }
    const before = {
      cash: g.cash,
      hp: e.hp,
      shots: g.shots.length,
      fields: g.fields.length,
    };
    if (def.id === "beekeeper")
      t.hives = [{ x: t.x, y: t.y, start: g.time, pulseAt: g.time }];
    const result = g.ability(0, t);
    assert.equal(result.ok, true, def.id);
    if (def.id === "drone") {
      assert.ok(g.droneOrderFor(0));
      g.selectDrones(0, 3);
      assert.equal(g.ability(0, t).ok, true);
      assert.ok(t.droneMissions.some(Boolean));
    }
    assert.ok(t.abilityReady > g.time);
    assert.equal(g.ability(0, t).ok, false);
    assert.ok(g.events.some((e) => e.type === "ability"));
    if (def.id === "farm") assert.ok(g.cash > before.cash);
    if (def.id === "scout") assert.ok(t.activeUntil > g.time);
    if (def.id === "flame") assert.ok(g.fields.length > before.fields);
    if (def.id === "cannon" || def.id === "mortar")
      assert.ok(g.shots.length > before.shots);
    if (def.id === "freezer") assert.ok(e.stunUntil > g.time);
    if (["sniper", "prism"].includes(def.id)) assert.ok(e.hp < before.hp);
  }
});
test("leaks damage the base and splitters create bounded child enemies", () => {
  const [g, t] = fixture();
  fight(g);
  const e = g.spawn("armored", 0, MAPS[0].paths[0].total - 0.01);
  g.step();
  assert.equal(g.baseHp, 97);
  assert.ok(!g.enemies.includes(e));
  const split = g.spawn("splitter", 0, 500);
  const before = g.waveTotal;
  g.hit(split, 1e9, 0);
  assert.equal(g.enemies.filter((e) => e.kind === "shard").length, 2);
  assert.equal(g.waveTotal, before + 2);
});
test("medics heal, disruptors warn before jamming and bosses transform", () => {
  const [g, t] = fixture();
  fight(g);
  const medic = g.spawn("healer", 0, 4 * CELL),
    other = g.spawn("armored", 0, 4.2 * CELL);
  other.hp = other.maxHp / 2;
  medic.healAt = 0;
  g.updateEnemy(medic, DT);
  assert.ok(other.hp > other.maxHp / 2);
  const sapper = g.spawn("sapper", 0, 4 * CELL);
  sapper.jamAt = 0;
  g.updateEnemy(sapper, DT);
  assert.ok(sapper.warnUntil > g.time);
  assert.equal(t.stunUntil, 0);
  g.time += 1;
  g.updateEnemy(sapper, DT);
  assert.ok(t.stunUntil > g.time);
  const boss = g.spawn("boss", 0, 500);
  boss.hp = boss.maxHp * 0.4;
  g.updateEnemy(boss, DT);
  assert.equal(boss.phase, 2);
  assert.ok(boss.shield > 0);
});
test("a fully simulated first wave clears and pays coins, cash and preparation time", () => {
  const g = new Game({ count: 1, seed: 53 });
  const cells = [];
  for (let r = 1; r < 13; r++)
    for (let c = 1; c < 9; c++)
      if (!MAPS[0].roads.has(c + "," + r) && !water(MAPS[0], c, r)) {
        const coverage = MAPS[0].paths[0].cells
          .slice(0, 24)
          .filter((p) => Math.hypot(p.c - c, p.r - r) < 3.1).length;
        cells.push({ c, r, coverage });
      }
  cells.sort((a, b) => b.coverage - a.coverage);
  for (const p of cells.slice(0, 3)) {
    g.setCursor(0, p.c, p.r);
    assert.ok(g.place(0).ok);
  }
  assert.ok(g.startWave());
  for (let i = 0; i < 14000 && g.phase === "playing"; i++) g.step();
  assert.equal(g.phase, "build");
  assert.ok(g.kills > 0);
  assert.ok(g.coinsEarned > 0);
  assert.ok(g.events.some((e) => e.type === "clear"));
});
test("the thirtieth wave wins once, and endless mode can continue", () => {
  const [g] = fixture();
  g.wave = 30;
  g.phase = "playing";
  g.queue = [];
  g.enemies = [];
  g.step();
  assert.equal(g.phase, "won");
  const coins = g.coinsEarned;
  g.step();
  assert.equal(g.coinsEarned, coins);
  assert.ok(g.continueEndless());
  assert.equal(g.phase, "build");
  assert.ok(g.startWave());
  assert.equal(g.wave, 31);
});
test("saved defenses preserve player loadouts, money and exact simulation", () => {
  const [g, t] = fixture("tesla", false);
  t.level = 2;
  g.startWave();
  advance(g, 3);
  const save = JSON.parse(JSON.stringify(g.serialize())),
    copy = Game.restore(save);
  assert.ok(copy);
  for (let i = 0; i < 240; i++) {
    g.step();
    copy.step();
  }
  assert.deepEqual(copy.serialize(), g.serialize());
  assert.equal(Game.restore({ version: 2 }), null);
});
test("starter profiles are distinct, and default loadouts never contain duplicates", () => {
  const a = freshProfile(),
    b = freshProfile();
  a.loadout[0] = "sniper";
  assert.equal(b.loadout[0], "scout");
  const g = new Game({ loadouts: [["scout", "scout"], ["bad"]] });
  assert.ok(
    g.players.every(
      (p) => p.loadout.length === 5 && new Set(p.loadout).size === 5,
    ),
  );
});
