import test from "node:test";
import assert from "node:assert/strict";
import { Experience } from "../universe.js";
import { GAMES } from "../public/catalog.js";
import { collides } from "../public/worlds.js";
const ticks = (r, n) => {
  for (let i = 0; i < n; i++) r.tick();
};
const room = (game) => {
  const r = new Experience(game, "TEST");
  const p = r.add("p", "Player");
  return { r, p };
};
function carry(r, p, o) {
  p.x = o.x;
  p.z = o.z;
  p.y = 0;
  assert.ok(r.interact(p));
  assert.equal(p.carry, o.id);
}
function deliver(r, p, o, zone) {
  carry(r, p, o);
  p.x = zone.x;
  p.z = zone.z;
  r.drop(p);
  r.tick();
}
test("all six catalog entries create distinct playable worlds and finite snapshots", () => {
  assert.equal(GAMES.length, 6);
  for (const game of GAMES) {
    const { r, p } = room(game.id);
    ticks(r, 10);
    const s = r.snapshot(p.id);
    assert.equal(s.game, game.id);
    assert.ok(s.objects.length);
    assert.doesNotThrow(() => JSON.stringify(s));
    assert.ok(Number.isFinite(s.players[0].y));
    assert.equal(r.interact({ ...p, x: 999, z: 999 }), false);
  }
});
test("Pocket Disaster and Borrowed Bodies can complete through shared delivery objects", () => {
  for (const game of ["pocket", "bodies"]) {
    const { r, p } = room(game);
    for (const o of r.world.objects.filter(
      (o) => o.kind === (game === "pocket" ? "loot" : "parcel"),
    ))
      deliver(r, p, o, r.world.zones[0]);
    assert.equal(r.score, 3);
    assert.equal(r.phase, "finished");
  }
});
test("possession has distinct abilities and releases the previous body", () => {
  const { r, p } = room("bodies");
  const bird = r.world.objects.find((o) => o.body === "pigeon");
  p.x = bird.x;
  p.z = bird.z;
  assert.ok(r.interact(p));
  assert.equal(p.body, "pigeon");
  r.action(p, { action: "ability" });
  assert.equal(p.vy, 10);
  r.action(p, { action: "leave" });
  assert.equal(bird.occupant, null);
  const camera = r.world.objects.find((o) => o.body === "camera");
  p.x = camera.x;
  p.z = camera.z;
  r.interact(p);
  const z = p.z;
  r.input(p, { forward: 1, yaw: 0 });
  r.tick();
  assert.equal(p.z, z);
  p.abilityAt = 0;
  r.action(p, { action: "ability" });
  assert.ok(r.snapshot(p.id).scan);
});
test("previous attempts persist on pressure plates, open the vault and allow an actual case delivery", () => {
  const { r, p } = room("shift");
  for (const pad of r.world.pads.slice(0, 2)) {
    p.x = pad.x;
    p.z = pad.z;
    ticks(r, 65);
    assert.ok(r.rewind());
  }
  p.x = r.world.pads[2].x;
  p.z = r.world.pads[2].z;
  ticks(r, 65);
  assert.equal(r.vaultOpen, true);
  assert.ok(r.ghosts.length === 2);
  const o = r.world.objects[0];
  deliver(r, p, o, r.world.zones[0]);
  assert.equal(r.phase, "finished");
  assert.ok(!("frames" in r.snapshot(p.id).ghosts[0]));
});
test("neighbors jobs are private, use reusable stolen furniture and can be finished", () => {
  const { r, p } = room("neighbors"),
    q = r.add("q", "Other");
  assert.notDeepEqual(r.snapshot(p.id).job, r.snapshot(q.id).job);
  assert.ok(r.snapshot(q.id).players.every((p) => !("targets" in p)));
  for (let i = 0; i < 3; i++) {
    const o = r.world.objects.find((o) => o.id === p.targets[p.jobs]);
    deliver(r, p, o, r.world.zones[p.home]);
    assert.equal(o.delivered, false);
  }
  assert.equal(p.jobs, 3);
  assert.equal(r.phase, "finished");
});
test("cargo changes gravity, flooding and heat only while loaded, and delivers to matching depots", () => {
  const { r, p } = room("cargo"),
    truck = r.world.objects.find((o) => o.kind === "truck");
  for (const o of r.world.objects.filter((o) =>
    ["moon", "storm", "furnace"].includes(o.kind),
  )) {
    carry(r, p, o);
    p.x = truck.x;
    p.z = truck.z;
    r.interact(p);
    assert.ok(o.loaded);
  }
  r.tick();
  assert.equal(r.gravity, 5);
  assert.equal(r.water, 1);
  assert.equal(r.heat, true);
  for (const zone of r.world.zones) {
    truck.x = zone.x;
    truck.z = zone.z;
    r.tick();
  }
  assert.equal(r.score, 3);
  assert.equal(r.phase, "finished");
});
test("room building enforces ownership and budget; keys and exit finish the raid", () => {
  const { r, p } = room("raiders");
  assert.equal(
    r.action(p, { action: "build", kind: "crate", x: 40, z: 0 }),
    false,
  );
  assert.equal(
    r.action(p, { action: "build", kind: "crate", x: NaN, z: 0 }),
    false,
  );
  for (let i = 0; i < 12; i++)
    assert.ok(r.action(p, { action: "build", kind: "crate", x: -44, z: 4 }));
  assert.equal(
    r.action(p, { action: "build", kind: "spring", x: -44, z: 4 }),
    false,
  );
  assert.ok(collides(r.world, -44, 4));
  r.action(p, { action: "ready" });
  assert.equal(r.phase, "playing");
  for (const o of r.world.objects) {
    p.x = o.x;
    p.z = o.z;
    r.interact(p);
  }
  p.x = 54;
  p.z = 0;
  r.tick();
  assert.equal(r.score, 6);
  assert.equal(r.phase, "finished");
});
test("truck seats and movement are server controlled and stale movement stops", () => {
  const { r, p } = room("cargo"),
    truck = r.world.objects.find((o) => o.kind === "truck");
  p.x = truck.x;
  p.z = truck.z;
  r.interact(p);
  assert.equal(p.vehicle, truck.id);
  assert.equal(truck.driver, p.id);
  r.input(p, { forward: 1 });
  ticks(r, 10);
  assert.ok(truck.speed > 0);
  r.interact(p);
  assert.equal(p.vehicle, null);
  p.x = 0;
  p.z = 0;
  r.input(p, { forward: 1, yaw: 0 });
  ticks(r, 60);
  const z = p.z;
  ticks(r, 60);
  assert.equal(p.z, z);
});
