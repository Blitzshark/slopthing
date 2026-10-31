import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import WebSocket from "ws";
import { Profiles } from "../profiles.js";
import { STARTER_CARDS, cardPrice } from "../public/cards.js";
import { randomSpells } from "../public/spells.js";
import { createGameServer } from "../server.js";
import { sampleRune } from "../public/gestures.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    if (fn()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
test("virtual card purchases validate funds, prevent duplicates and persist to disk", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "wizard-cards-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "profiles.json"),
    store = new Profiles(path),
    p = store.get();
  assert.equal(p.coins, 300);
  assert.deepEqual(p.owned, STARTER_CARDS);
  assert.ok(store.buy(p.id, "pistol").ok);
  assert.equal(store.view(p.id).coins, 300 - cardPrice("pistol"));
  for (const id of ["pistol", "blackhole", "__proto__", { toString: 0 }, null])
    assert.equal(store.buy(p.id, id).ok, false);
  const resumed = new Profiles(path);
  assert.deepEqual(resumed.view(p.id), store.view(p.id));
});
test("new cards enter future randomized hands without replacing the current hand", () => {
  const cards = [...STARTER_CARDS, "pistol"];
  let seen = false,
    previous = [];
  for (let i = 0; i < 200; i++) {
    const hand = randomSpells(previous, Math.random, cards);
    assert.equal(hand.length, 5);
    assert.ok(hand.includes("shield"));
    assert.ok(hand.every((id) => cards.includes(id)));
    if (hand.includes("pistol")) seen = true;
    previous = hand;
  }
  assert.ok(seen);
});
test("same-browser shop purchases, future draws and round rewards are authoritative", async (t) => {
  const g = createGameServer({ bots: 0 });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const base = "http://127.0.0.1:" + g.server.address().port,
    r = await fetch(base),
    cookie = r.headers.get("set-cookie").split(";")[0];
  assert.match(r.headers.get("set-cookie"), /HttpOnly/);
  const events = [],
    ws = new WebSocket(base.replace("http", "ws"), {
      headers: { Cookie: cookie },
    });
  ws.on("message", (d) => events.push(JSON.parse(d)));
  await until(() => events.some((e) => e.type === "welcome"));
  assert.equal(events[0].wallet.coins, 300);
  ws.send(
    JSON.stringify({ type: "join", name: "Collector", map: "not-a-map" }),
  );
  await until(() => g.arena);
  const a = g.arena,
    p = [...a.players.values()].find((p) => p.name === "Collector"),
    q = a.add("Target");
  a.join(q);
  a.phase = "active";
  const before = [...p.spells];
  ws.send(
    JSON.stringify({
      type: "buy-card",
      spell: "pistol",
      price: 0,
      coins: 999999,
    }),
  );
  await until(() => p.collection.includes("pistol"));
  assert.deepEqual(p.spells, before);
  assert.equal(g.profiles.view(p.profileId).coins, 150);
  assert.equal(a.cast(p, sampleRune("pistol")), false);
  ws.send(JSON.stringify({ type: "buy-card", spell: "pistol" }));
  await until(() =>
    events.some((e) => e.purchase?.reason === "Card already owned."),
  );
  assert.equal(g.profiles.view(p.profileId).coins, 150);
  a.hurt(q, 100, p.id);
  assert.equal(g.profiles.view(p.profileId).coins, 240);
  a.hurt(q, 100, p.id);
  assert.equal(g.profiles.view(p.profileId).coins, 240);
  a.startRound();
  assert.ok(p.spells.every((id) => p.collection.includes(id)));
  assert.equal(a.wins[p.side], 1);
});
