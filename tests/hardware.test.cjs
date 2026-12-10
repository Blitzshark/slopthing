const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  Game,
  TOWERS,
  DEF,
  VEHICLES,
  patrolVehicle,
  droneOffset,
  DT,
} = require("../public/core.js");
const { TowerPreview } = require("../public/almanac.js");
function tick(p, seconds) {
  for (let i = 0; i < seconds / DT; i++) p.advance(DT);
}
test("preview abilities obey real unlocks without cooldowns without resetting enemies or the clock", () => {
  const p = new TowerPreview("cannon");
  tick(p, 1);
  assert.equal(p.useAbility().ok, false);
  p.setLevel(5);
  const time = p.game.time,
    enemy = p.game.enemies[0],
    progress = enemy.progress;
  assert.equal(p.useAbility().ok, true);
  assert.equal(p.game.time, time);
  assert.equal(p.game.enemies[0], enemy);
  assert.equal(enemy.progress, progress);
  assert.ok(p.game.shots.length > 0);
  assert.equal(p.useAbility().ok, true);
  const cooldown = p.tower.abilityReady;
  p.setLevel(6);
  assert.equal(p.tower.abilityReady, cooldown);
  p.setLevel(1);
  assert.equal(p.game.time, time);
  assert.equal(p.tower.activeUntil, 0);
  assert.equal(p.useAbility().ok, false);
});
test("active towers expose usable preview abilities; Sniper retains its automatic passive", () => {
  for (const d of TOWERS) {
    const p = new TowerPreview(d.id);
    p.setLevel(d.abilityLevel);
    if (d.id === "stitchwitch") {
      p.game.fire(p.tower);
      p.game.time += 0.4;
    }
    if (d.id === "beekeeper")
      p.tower.hives = [
        {
          x: p.tower.x,
          y: p.tower.y,
          start: p.game.time,
          pulseAt: p.game.time,
        },
      ];
    const result = p.useAbility();
    assert.equal(result.ok, d.activeAbility !== false, d.id);
    assert.equal(p.tower.abilityReady, p.game.time, d.id);
  }
});
test("removed Railgun and Storm Relay loadouts, placed towers and shots migrate without mutating the save", () => {
  assert.equal(DEF.railgun, undefined);
  assert.equal(DEF["storm-relay"], undefined);
  const g = new Game({
    count: 2,
    loadouts: [
      ["sniper", "tesla", "scout", "cannon", "freezer"],
      ["scout", "cannon", "freezer", "tesla", "farm"],
    ],
  });
  g.arena.highGround = new Set(["4,7"]);
  g.cash = 1e8;
  g.place(0);
  g.setCursor(0, 4, 9);
  g.select(0, 1);
  g.place(0);
  const save = g.serialize();
  save.data.players[0].loadout = [
    "railgun",
    "sniper",
    "storm-relay",
    "tesla",
    "scout",
  ];
  save.data.towers[0].kind = "railgun";
  save.data.towers[1].kind = "storm-relay";
  save.data.shots = [
    {
      kind: "special",
      sourceKind: "storm-relay",
      fromX: 0,
      fromY: 0,
      toX: 10,
      toY: 10,
      born: 0,
      at: 1,
      damage: 1,
    },
  ];
  const source = JSON.stringify(save),
    restored = Game.restore(save);
  assert.ok(restored);
  assert.equal(JSON.stringify(save), source);
  assert.deepEqual(
    restored.towers.map((t) => t.kind),
    ["sniper", "tesla"],
  );
  assert.equal(new Set(restored.players[0].loadout).size, 5);
  assert.equal(restored.shots[0].sourceKind, "tesla");
  assert.ok(restored.players[0].loadout.includes("sniper"));
  assert.ok(restored.players[0].loadout.includes("tesla"));
});
test("Warden tiers deploy light vehicles, carriers, tanks and rocket trucks with distinct real stats", () => {
  for (const [level, expected] of [
    [1, ["jeep"]],
    [3, ["jeep", "buggy"]],
    [4, ["apc"]],
    [5, ["tank", "apc"]],
    [6, ["tank", "rocket", "apc"]],
  ]) {
    const p = new TowerPreview("warden");
    p.setLevel(level);
    const g = p.game,
      t = p.tower;
    for (let i = 0; i < 3; i++) g.fireArsenal(t, g.stats(t), g.targets(t));
    const types = new Set(g.devices.map((v) => v.vehicle));
    for (const type of expected) assert.ok(types.has(type), level + " " + type);
    for (const v of g.devices) {
      assert.equal(v.hp, Math.max(1, Math.round(VEHICLES[v.vehicle].hp * 0.4)));
      assert.equal(v.speed, -VEHICLES[v.vehicle].speed);
      assert.ok(v.range > 0);
      assert.ok(v.rate > 0);
    }
    const restored = Game.restore(JSON.parse(JSON.stringify(g.serialize())));
    assert.ok(restored);
    assert.deepEqual(restored.devices, g.devices);
  }
  assert.equal(patrolVehicle(6, 0), "tank");
  assert.equal(patrolVehicle(6, 1), "rocket");
});
test("tank patrols lob splash shells while rocket trucks fire homing projectiles", () => {
  const p = new TowerPreview("warden");
  p.setLevel(6);
  const g = p.game,
    t = p.tower;
  g.fireArsenal(t, g.stats(t), g.targets(t));
  assert.deepEqual(
    g.devices.map((v) => v.vehicle),
    ["tank", "rocket", "trooper", "sentry"],
  );
  g.time = 2;
  for (const enemy of g.enemies) {
    enemy.progress = g.arena.paths[0].total - 40;
    enemy.x = g.arena.w - 64;
    enemy.y = 3.5 * 48 + 30;
  }
  g.updateDevices(DT);
  assert.ok(
    g.shots.some((s) => s.vehicleShell === "tank" && s.splash > 0 && s.lob),
  );
  assert.ok(
    g.shots.some(
      (s) => s.trait === "missiles" && s.splashTrack && s.splash > 0,
    ),
  );
  for (const v of g.devices) {
    assert.notEqual(v.angle, v.turretAngle);
  }
});
test("Drone Bay launches bullets from its moving drones rather than the center of the platform", () => {
  const p = new TowerPreview("drone"),
    g = p.game,
    t = p.tower;
  g.time = 2;
  g.fire(t);
  const shot = g.shots[0],
    offset = droneOffset(2, 1, 0);
  assert.ok(shot);
  assert.equal(shot.fromX, t.x + offset.x);
  assert.equal(shot.fromY, t.y + offset.y);
  assert.notEqual(shot.fromX, t.x);
});
