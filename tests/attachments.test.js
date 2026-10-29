import test from "node:test";
import assert from "node:assert/strict";
import { sanitizeLoadouts, sanitizeSetup } from "../public/attachments.js";
import { WEAPONS, weaponStats } from "../public/shared.js";
test("attachment slots validate unknown and inherited values", () => {
  const setup = sanitizeSetup({
    optic: "constructor",
    muzzle: "suppressor",
    barrel: "infinite",
    magazine: "extended",
    grip: "vertical",
    damage: 9999,
  });
  assert.equal(Object.keys(setup).length, 9);
  assert.equal(setup.optic, "none");
  assert.equal(setup.barrel, "none");
  assert.equal(setup.muzzle, "suppressor");
  assert.equal(sanitizeLoadouts({ sniper: setup }).sniper.magazine, "extended");
});
test("attachments provide capacity, handling and range trade-offs without changing damage", () => {
  for (const id of Object.keys(WEAPONS).filter(
    (id) => !WEAPONS[id].melee && !WEAPONS[id].throwable,
  )) {
    const base = weaponStats(id),
      s = weaponStats(id, {
        optic: "scope3",
        muzzle: "compensator",
        barrel: "long",
        magazine: "extended",
        grip: "vertical",
      });
    assert.equal(s.damage, base.damage);
    assert.ok(s.magazine > base.magazine);
    assert.ok(s.range > base.range);
    assert.ok(s.reload > base.reload);
    assert.ok(s.recoil < base.recoil);
    assert.ok(s.mobility < base.mobility);
    assert.equal(s.zoom, 3);
  }
  const fast = weaponStats("pistol", { magazine: "fast" });
  assert.ok(fast.magazine < 12 && fast.reload < 1.9);
  assert.equal(weaponStats("sniper").zoom, 6);
});
test("nine categories still enforce exactly five equipped attachments", () => {
  const full = sanitizeSetup({
    optic: "reflex",
    stock: "light",
    laser: "tactical",
    rearGrip: "stippled",
    perk: "sleight",
    muzzle: "suppressor",
    barrel: "long",
    magazine: "extended",
    grip: "vertical",
  });
  assert.equal(Object.values(full).filter((v) => v !== "none").length, 5);
});
