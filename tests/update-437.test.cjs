const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const { Game, TOWERS, DEF, CELL: C, DT } = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
const S = require("../public/spectacle.js"),
  Casting = require("../public/casting.js");
function fixture(kind, level = 6) {
  const p = new TowerPreview(kind);
  p.setLevel(level);
  const g = p.game,
    t = p.tower;
  g.enemies = [];
  g.phase = "playing";
  g.wave = 12;
  g.queue = ["crawler"];
  g.nextSpawn = 1e9;
  return { p, g, t };
}
function enemy(g, t, dx = 55, dy = 0, kind = "armored") {
  const e = g.spawn(kind, 0, C * 5);
  e.x = t.x + dx;
  e.y = t.y + dy;
  e.hp = e.maxHp = 1e8;
  e.armor = e.shield = 0;
  e.speed = 0;
  e.attackAt = e.skillAt = e.jamAt = 1e9;
  return e;
}
function tick(g, t, time) {
  g.time = time;
  g.updateSpectacle(t, DT);
}
const save = (g) => JSON.parse(JSON.stringify(g.serialize()));
test("three new towers are distinct, have six tiers, join random drafts and obey detection and placement rules", () => {
  assert.equal(TOWERS.length, 32);
  assert.deepEqual(S.ids, ["mantis", "stormglass", "rift-lantern"]);
  for (const kind of S.ids) {
    const { g, t } = fixture(kind, 1);
    assert.equal(DEF[kind].upgrades.length, 6);
    assert.ok(g.stats(t).damage > 0);
    assert.equal(g.abilityUnlocked(t), false);
    assert.equal(g.stats(t).hidden, false);
    t.level = 6;
    assert.equal(g.stats(t).hidden, true);
    assert.equal(g.stats(t).air, true);
    assert.equal(g.abilityUnlocked(t), true);
  }
  const seen = new Set();
  for (let seed = 1; seed < 200; seed++) {
    const g = new Game({ seed, randomized: true, count: 2 });
    g.players.forEach((p) => p.loadout.forEach((k) => seen.add(k)));
  }
  for (const k of S.ids) assert.ok(seen.has(k));
});
test("Mantis alternates two hits; its fourth pair has an armor-piercing cone with finite range", () => {
  const { g, t } = fixture("mantis");
  const a = enemy(g, t),
    b = enemy(g, t, 65, 30),
    back = enemy(g, t, -50),
    far = enemy(g, t, 1000);
  g.spectacleState(t).casts = 3;
  g.fire(t);
  assert.equal(t.spectacle.events.length, 2);
  assert.ok(t.spectacle.events.every((e) => e.heavy));
  const hp = a.hp;
  tick(g, t, 0.13);
  assert.ok(a.hp < hp && b.hp < hp);
  assert.equal(back.hp, hp);
  assert.equal(far.hp, hp);
  const once = a.hp;
  tick(g, t, 0.14);
  assert.equal(a.hp, once);
  tick(g, t, 0.32);
  assert.ok(a.hp < once);
});
test("Mantis active has a windup and can be interrupted, without masquerading as its passive", () => {
  const { g, t } = fixture("mantis");
  const e = enemy(g, t);
  t.abilityReady = 0;
  assert.equal(g.ability(0, t).ok, true);
  const hp = e.hp;
  tick(g, t, 0.5);
  assert.equal(e.hp, hp);
  assert.equal(t.spectacle.events[0].type, "guillotine");
  tick(g, t, 0.86);
  assert.ok(e.hp < hp);
  const dealt = hp - e.hp;
  assert.ok(Math.abs(dealt - g.stats(t).damage * 7) < 1e-5);
  t.abilityReady = 0;
  g.time = 2;
  g.updateSpectacle(t, DT);
  g.ability(0, t);
  t.stunUntil = 4;
  tick(g, t, 3);
  assert.equal(t.spectacle.active, null);
  assert.ok(!t.spectacle.events.some((e) => !e.hit));
});
test("Stormglass cloud glides, produces three hail impacts and a fourth-cast lightning splash", () => {
  const { g, t } = fixture("stormglass");
  const e = enemy(g, t, 75),
    near = enemy(g, t, 80, 15),
    hp = e.hp;
  const q = g.spectacleState(t),
    old = q.cloudX;
  g.fire(t);
  g.updateSpectacle(t, 0.05);
  assert.ok(q.cloudX > old && q.cloudX < e.x);
  assert.equal(q.events.length, 3);
  tick(g, t, 0.6);
  assert.ok(e.hp < hp);
  assert.equal(near.hp, hp);
  q.casts = 3;
  g.time = 1;
  g.fire(t);
  assert.equal(q.events.at(-1).type, "lightning");
  tick(g, t, 1.51);
  assert.ok(near.hp < hp);
  assert.ok(near.slowUntil > g.time);
});
test("Rift lances travel through a transverse exit, pierce aligned enemies, expose, and never hit across the map", () => {
  const { g, t } = fixture("rift-lantern");
  const e = enemy(g, t, 70),
    second = enemy(g, t, 70, 40),
    out = enemy(g, t, 70, 140),
    far = enemy(g, t, 1500);
  g.spectacleState(t).casts = 2;
  g.fire(t);
  const hp = e.hp;
  tick(g, t, 0.4);
  assert.equal(e.hp, hp);
  tick(g, t, 0.61);
  assert.ok(e.hp < hp && second.hp < hp);
  assert.equal(out.hp, hp);
  assert.equal(far.hp, hp);
  assert.ok(e.exposedUntil > g.time);
});
test("Cloudburst and Event Horizon have bounded areas, repeated hits and once-only final collapse", () => {
  for (const kind of ["stormglass", "rift-lantern"]) {
    const { g, t } = fixture(kind);
    const a = enemy(g, t, 70),
      far = enemy(g, t, 1500);
    t.abilityReady = 0;
    assert.equal(g.ability(0, t).ok, true);
    const hp = a.hp;
    for (let time = 0.95; time < 6; time += 0.6) tick(g, t, time);
    assert.ok(a.hp < hp);
    assert.equal(far.hp, hp);
    tick(g, t, 7.1);
    const after = a.hp;
    assert.equal(t.spectacle.active, null);
    tick(g, t, 7.2);
    assert.equal(a.hp, after);
    if (kind === "rift-lantern")
      assert.ok(t.spectacle.events.some((e) => e.type === "collapse" && e.hit));
  }
});
test("new attacks and active abilities survive checkpoints, reject malformed state and clear between waves", () => {
  for (const kind of S.ids) {
    const { g, t } = fixture(kind);
    enemy(g, t);
    g.fire(t);
    t.abilityReady = 0;
    g.ability(0, t);
    const s = save(g),
      r = Game.restore(s);
    assert.ok(r);
    assert.deepEqual(r.towers[0].spectacle, t.spectacle);
    for (const bad of [
      (s) => s.data.towers[0].spectacle.events.push({}),
      (s) => (s.data.towers[0].spectacle.active.until = 1e9),
      (s) => (s.data.towers[0].spectacle.cloudX = Infinity),
    ]) {
      const b = save(g);
      bad(b);
      assert.equal(Game.restore(b), null);
    }
    g.enemies = [];
    g.queue = [];
    g.finishWave();
    assert.equal(t.spectacle.active, null);
    assert.deepEqual(t.spectacle.events, []);
  }
});
test("Necromancer ritual has ordered assembly stages, absorption and armor reveal", () => {
  const start = Casting.necroPose(0),
    spine = Casting.necroPose(0.32),
    ribs = Casting.necroPose(0.48),
    skull = Casting.necroPose(0.64),
    absorb = Casting.necroPose(0.82),
    end = Casting.necroPose(1);
  assert.equal(start.seal, 0);
  assert.ok(spine.spine > 0 && spine.skull === 0);
  assert.ok(ribs.ribs[0] > ribs.ribs[6]);
  assert.ok(skull.skull > 0 && skull.absorb === 0);
  assert.ok(absorb.absorb > 0 && absorb.armor > 0);
  assert.equal(end.absorb, 1);
  assert.equal(end.release, 1);
  const { g, t } = fixture("reaper");
  g.previewNecromancer(t, true);
  const before = g.time;
  g.advance(0.2);
  assert.equal(g.time, before);
  assert.ok(Game.restore(save(g)));
  g.finishEvolution();
  assert.ok(t.necromancer);
  assert.equal(t.soulMultiplier, 1);
});
test("the removed evolution banner is replaced by contextual controls inside the character view", () => {
  const html = fs.readFileSync(require.resolve("../public/index.html"), "utf8");
  assert.ok(!html.includes('class="evolution-shop"'));
  assert.ok(
    html.indexOf('id="evolution-equip"') > html.indexOf('id="tower-preview"'),
  );
  assert.ok(html.includes('id="equip-necro-0"'));
});
test("all three towers resume deterministically at 20x on the real map, including active effects", () => {
  for (const kind of S.ids) {
    const g = new Game({
      count: 1,
      seed: 437,
      speed: 20,
      loadouts: [[kind, "scout", "sniper", "cannon", "farm"]],
    });
    g.cash = 1e9;
    const cell = g.arena.paths[0].cells[6],
      center = { x: (cell.c + 0.5) * C, y: (cell.r + 0.5) * C },
      sites = [];
    for (let r = 0; r < g.arena.rows; r++)
      for (let c = 0; c < g.arena.cols; c++) {
        g.setCursor(0, c, r);
        if (g.placement(0).ok)
          sites.push({
            c,
            r,
            d: Math.hypot((c + 0.5) * C - center.x, (r + 0.5) * C - center.y),
          });
      }
    sites.sort((a, b) => a.d - b.d);
    g.setCursor(0, sites[0].c, sites[0].r);
    const t = g.place(0).tower;
    t.level = 6;
    t.abilityReady = 0;
    g.wave = 12;
    g.phase = "playing";
    g.queue = ["crawler"];
    g.nextSpawn = 1e9;
    for (let i = 0; i < 6; i++) {
      const e = g.spawn("armored", 0, C * (6 + i * 0.1));
      e.hp = e.maxHp = 1e9;
      e.speed = 1;
      e.attackAt = e.skillAt = e.jamAt = 1e9;
    }
    assert.equal(g.ability(0, t).ok, true);
    g.advance(DT);
    const r = Game.restore(save(g));
    assert.ok(r);
    g.events = [];
    for (let i = 0; i < 28; i++) {
      g.advance(DT);
      r.advance(DT);
    }
    assert.deepEqual(r.serialize(), g.serialize());
    assert.ok(t.spectacle.events.length <= 32);
  }
});
test("hidden and flying enemies require detection for each new basic and active attack", () => {
  for (const kind of S.ids) {
    const { g, t } = fixture(kind, 1);
    const hidden = enemy(g, t, 55, 0, "stalker"),
      air = enemy(g, t, 60, 0, "air");
    const before = hidden.hp;
    g.fire(t);
    tick(g, t, 1);
    assert.equal(hidden.hp, before);
    if (kind === "mantis") assert.equal(air.hp, before);
    t.level = 6;
    g.time = 2;
    g.fire(t);
    tick(g, t, 2.65);
    assert.ok(hidden.hp < before || air.hp < before);
    const hiddenBefore = hidden.hp,
      airBefore = air.hp;
    g.time = 4;
    t.abilityReady = 0;
    assert.equal(g.ability(0, t).ok, true);
    tick(g, t, 5);
    assert.ok(hidden.hp < hiddenBefore && air.hp < airBefore);
  }
});
