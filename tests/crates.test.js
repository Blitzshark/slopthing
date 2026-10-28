import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { accountStore } from "../accounts.js";
import { FINISHES, rollFinish } from "../public/cosmetics.js";
test("crate table has exact published odds and validates all draws", () => {
  const counts = {};
  for (let i = 0; i < 10000; i++) {
    const f = rollFinish(i);
    counts[f.rarity] = (counts[f.rarity] || 0) + 1;
  }
  assert.deepEqual(counts, {
    Common: 6000,
    Uncommon: 2500,
    Rare: 1000,
    Epic: 400,
    Legendary: 100,
  });
  assert.equal(FINISHES.length, 11);
  assert.throws(() => rollFinish(10000));
  assert.throws(() => rollFinish(-1));
});
test("crate debits, ownership, duplicate salvage, match rewards and equipped finish survive database restart", async () => {
  const dir = mkdtempSync(join(tmpdir(), "arena-crates-")),
    file = join(dir, "accounts.sqlite");
  let store = accountStore(file);
  try {
    const a = await store.register("CratePlayer", "a-long-crate-password");
    assert.equal(store.cosmetics(a).crates, 3);
    assert.throws(
      () => store.crateAction(a, { action: "equip", finish: "gold" }),
      /not owned/,
    );
    assert.throws(
      () => store.crateAction(a, { action: "open" }, 10000),
      /Invalid/,
    );
    assert.equal(store.cosmetics(a).crates, 3);
    const prize = store.crateAction(a, { action: "open" }, 9950);
    assert.equal(prize.reward.id, "prism");
    assert.equal(prize.profile.crates, 2);
    store.crateAction(a, { action: "equip", finish: "prism" });
    store.crateAction(a, { action: "open" }, 9950);
    assert.equal(store.cosmetics(a).salvage, 1);
    store.crateAction(a, { action: "open" }, 0);
    assert.throws(
      () => store.crateAction(a, { action: "open" }, 0),
      /No crates/,
    );
    assert.equal(store.awardCrates(a, "match-1", 2), true);
    assert.equal(store.awardCrates(a, "match-1", 2), false);
    assert.equal(store.cosmetics(a).crates, 2);
    const token = store.session(a);
    store.close();
    store = accountStore(file);
    assert.equal(store.publicAccount(store.current(token)).finish, "prism");
    assert.ok(store.cosmetics(a).inventory.includes("prism"));
    assert.equal(store.cosmetics(a).crates, 2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Epic banana skin equips only on RPG and preserves the global finish across restarts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "rpg-skin-")),
    file = join(dir, "account.sqlite");
  let store = accountStore(file);
  try {
    const a = await store.register("SkinPlayer", "a-long-skin-password");
    store.crateAction(a, { action: "open" }, 6000);
    store.crateAction(a, { action: "equip", finish: "forest" });
    const result = store.crateAction(a, { action: "open" }, 9800);
    assert.equal(result.reward.id, "banana");
    assert.equal(result.reward.rarity, "Epic");
    assert.equal(result.reward.weapon, "rpg");
    store.crateAction(a, { action: "equip", finish: "banana" });
    assert.equal(store.cosmetics(a).equipped, "forest");
    assert.deepEqual(store.cosmetics(a).weaponSkins, { rpg: "banana" });
    store.close();
    store = accountStore(file);
    assert.deepEqual(store.publicAccount(a).skins, { rpg: "banana" });
    store.crateAction(a, { action: "unequip-skin", weapon: "rpg" });
    assert.deepEqual(store.cosmetics(a).weaponSkins, {});
    assert.equal(store.cosmetics(a).equipped, "forest");
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("older cosmetic databases migrate without losing owned finishes or crate balance", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const dir = mkdtempSync(join(tmpdir(), "skin-migrate-")),
    file = join(dir, "account.sqlite");
  let store = accountStore(file);
  try {
    const a = await store.register("LegacySkin", "a-long-legacy-password");
    store.crateAction(a, { action: "open" }, 6000);
    store.crateAction(a, { action: "equip", finish: "forest" });
    store.close();
    const old = new DatabaseSync(file);
    old.exec("ALTER TABLE cosmetics DROP COLUMN weapon_skins");
    old.close();
    store = accountStore(file);
    const profile = store.cosmetics(a);
    assert.equal(profile.crates, 2);
    assert.equal(profile.equipped, "forest");
    assert.deepEqual(profile.weaponSkins, {});
    assert.ok(profile.inventory.includes("forest"));
    store.crateAction(a, { action: "open" }, 9800);
    store.crateAction(a, { action: "equip", finish: "banana" });
    assert.equal(store.publicAccount(a).skins.rpg, "banana");
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
