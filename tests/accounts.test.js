import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { accountStore } from "../accounts.js";
test("accounts validate credentials, retain friends and survive a database restart with renewable sessions", async () => {
  const dir = mkdtempSync(join(tmpdir(), "arena-account-")),
    file = join(dir, "accounts.sqlite");
  let store = accountStore(file);
  try {
    const a = await store.register("ArenaAlice", "a-long-test-password"),
      b = await store.register("ArenaBob", "another-test-password");
    await assert.rejects(
      () => store.register("arenaalice", "a-long-test-password"),
      /taken/,
    );
    await assert.rejects(
      () => store.login("ArenaAlice", "incorrect-password"),
      /Incorrect/,
    );
    assert.equal(
      (await store.login("arenaalice", "a-long-test-password")).id,
      a.id,
    );
    assert.throws(() => store.rename(a, "NewAlice"), /change your username/);
    store.friend(a, "request", "arenabob");
    assert.equal(store.social(b).incoming[0].id, a.id);
    assert.throws(() => store.friend(a, "accept", b.id), /no longer/);
    store.friend(b, "accept", a.id);
    assert.equal(store.social(a).friends[0].id, b.id);
    const token = store.session(a);
    store.renew(token);
    store.close();
    store = accountStore(file);
    assert.equal(store.current(token).id, a.id);
    assert.equal(store.social(a).friends[0].id, b.id);
    assert.equal(store.current("invalid"), null);
    store.logout(token);
    assert.equal(store.current(token), null);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
