import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { accountStore, hashToken } from "../accounts.js";
import { SKINS, rollSkin } from "../public/cosmetics.js";
test("crate catalog odds match exactly across all 10000 possible draws", () => {
  const counts = {};
  for (let i = 0; i < 10000; i++) {
    const s = rollSkin(i);
    counts[s.id] = (counts[s.id] || 0) + 1;
  }
  for (const s of SKINS) assert.equal(counts[s.id] || 0, s.weight);
  assert.equal(counts.bazooka, 100);
  assert.throws(() => rollSkin(-1));
  assert.throws(() => rollSkin(10000));
});
test("hashed accounts, renewable sessions, inventory and model skins survive reopening the database", async () => {
  const folder = mkdtempSync(join(tmpdir(), "fps-accounts-")),
    file = join(folder, "users.sqlite");
  let store = accountStore(file);
  try {
    const a = await store.register("TestPlayer", "test-password-123");
    const token = store.session(a.id);
    assert.equal(store.current(token).id, a.id);
    assert.notEqual(a.password_hash, "test-password-123");
    assert.equal(
      store.db.prepare("SELECT hash FROM fps_sessions").get().hash,
      hashToken(token),
    );
    await assert.rejects(store.login("testplayer", "incorrect-password"));
    assert.equal(
      (await store.login("TESTPLAYER", "test-password-123")).id,
      a.id,
    );
    const roll = store.openCrate(a.id, () => 9800);
    assert.equal(roll.item, "prism");
    store.equip(a.id, "prism");
    store.close();
    store = accountStore(file);
    assert.equal(store.current(token).id, a.id);
    assert.equal(store.profile(a.id).weaponFinishes.pistol, "prism");
    assert.equal(store.profile(a.id).credits, 200);
    store.logout(token);
    assert.equal(store.current(token), null);
  } finally {
    store.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
test("crate debits and rewards are atomic and owned skins are enforced", async () => {
  const s = accountStore(":memory:");
  try {
    const a = await s.register("WalletUser", "wallet-password-123");
    for (const n of [0, 2000, 4000]) s.openCrate(a.id, () => n);
    assert.equal(s.profile(a.id).credits, 0);
    assert.throws(() => s.openCrate(a.id, () => 9800), /Not enough/);
    assert.throws(() => s.equip(a.id, "cosmic"), /not owned/);
    assert.equal(s.reward(a.id, "round-1", true, 19), false);
    assert.equal(s.reward(a.id, "round-1", true, 25), true);
    assert.equal(s.reward(a.id, "round-1", true, 25), false);
    assert.equal(s.profile(a.id).credits, 150);
    assert.equal(s.profile(a.id).wins, 1);
    const duplicate = s.openCrate(a.id, () => 0);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.refund, 15);
    assert.equal(s.profile(a.id).credits, 65);
  } finally {
    s.close();
  }
});

test("camo unlocks, duplicates and equipment are independent for every weapon", async () => {
  const s = accountStore(":memory:");
  try {
    const a = await s.register("Bryan", "per-weapon-password");
    const first = s.openCrate(a.id, () => 9999, "pistol");
    assert.equal(first.duplicate, false);
    assert.throws(() => s.equip(a.id, "cosmic", "akm"), /not owned/);
    s.equip(a.id, "cosmic", "pistol");
    assert.equal(s.profile(a.id).weaponFinishes.pistol, "cosmic");
    assert.equal(s.profile(a.id).weaponFinishes.akm, undefined);
    assert.equal(s.openCrate(a.id, () => 9999, "akm").duplicate, false);
    assert.equal(s.openCrate(a.id, () => 9999, "pistol").duplicate, true);
    assert.notEqual(s.openCrate(a.id, () => 9800, "pistol").item, "bazooka");
    assert.equal(s.openCrate(a.id, () => 9800, "rpg").item, "bazooka");
    s.equip(a.id, "bazooka", "rpg");
    assert.equal(s.profile(a.id).models.rpg, "bazooka");
    s.equip(a.id, "steel", "rpg");
    assert.equal(s.profile(a.id).models.rpg, undefined);
    assert.throws(() => s.equip(a.id, "bazooka", "pistol"), /not owned/);
  } finally {
    s.close();
  }
});
test("legacy universal camos migrate once to the pistol and model skins stay on the RPG", async () => {
  const s = accountStore(":memory:");
  try {
    const a = await s.register("OldAccount", "legacy-password-123");
    s.db
      .prepare(
        "UPDATE fps_accounts SET inventory=?,finish=?,models=? WHERE id=?",
      )
      .run(
        JSON.stringify(["steel", "cosmic", "bazooka"]),
        "cosmic",
        JSON.stringify({ rpg: "bazooka" }),
        a.id,
      );
    const p = s.profile(a.id);
    assert.deepEqual(p.weaponInventory.pistol, ["steel", "cosmic"]);
    assert.deepEqual(p.weaponInventory.rpg, ["steel", "bazooka"]);
    assert.equal(p.weaponInventory.akm, undefined);
    assert.equal(p.weaponFinishes.pistol, "cosmic");
    assert.deepEqual(s.profile(a.id).weaponInventory, p.weaponInventory);
  } finally {
    s.close();
  }
});
