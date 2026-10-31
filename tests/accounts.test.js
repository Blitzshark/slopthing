import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import WebSocket from "ws";
import { Accounts } from "../accounts.js";
import { createGameServer } from "../server.js";
import { SPELL_IDS } from "../public/spells.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    if (fn()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
function cookies(response, prior = "") {
  const map = new Map(
    prior
      .split(";")
      .filter(Boolean)
      .map((s) => s.trim().split("=")),
  );
  for (const value of response.headers.getSetCookie()) {
    const [k, v] = value.split(";")[0].split("=");
    map.set(k, v);
  }
  return [...map].map(([k, v]) => k + "=" + v).join("; ");
}
test("existing credentials are case-insensitive, persist across restart and cannot be overwritten by registration", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "wizard-auth-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "arena.sqlite"),
    a = new Accounts(file),
    user = await a.register("Sample_User", "correct password "),
    token = a.session(user.id);
  await assert.rejects(() => a.login("Sample_User", "correct password"));
  await assert.rejects(
    () => a.register("sample_user", "different password"),
    /already exists/,
  );
  a.close();
  const b = new Accounts(file);
  assert.equal(
    (await b.login("  sample_USER  ", "correct password ")).id,
    user.id,
  );
  assert.equal(b.current(token).id, user.id);
  b.logout(token);
  assert.equal(b.current(token), null);
  b.close();
});
test("authenticated Bryan receives all spells; guest display names and other accounts do not", async (t) => {
  const g = createGameServer({ bots: 0 });
  g.server.listen(0, "127.0.0.1");
  await once(g.server, "listening");
  t.after(() => g.close());
  const base = "http://127.0.0.1:" + g.server.address().port,
    post = (path, body, cookie = "") =>
      fetch(base + path, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify(body),
      });
  let r = await fetch(base + "/"),
    guest = cookies(r);
  r = await post(
    "/api/signup",
    { username: "Bryan", password: "test-only-secret" },
    guest,
  );
  assert.equal(r.status, 200);
  let cookie = cookies(r, guest),
    body = await r.json();
  assert.equal(body.user.username, "Bryan");
  assert.equal(body.wallet.owned.length, SPELL_IDS.length);
  r = await fetch(base + "/api/me", { headers: { Cookie: cookie } });
  assert.equal((await r.json()).wallet.owned.length, 25);
  const events = [],
    ws = new WebSocket(base.replace("http", "ws"), {
      headers: { Cookie: cookie },
    });
  ws.on("message", (d) => events.push(JSON.parse(d)));
  await until(() => events.length);
  ws.send(JSON.stringify({ type: "join", name: "Not Bryan" }));
  await until(() => g.arena);
  const player = [...g.arena.players.values()][0];
  assert.equal(player.name, "Bryan");
  assert.equal(player.collection.length, 25);
  r = await post("/api/signout", {}, cookie);
  cookie = cookies(r, cookie);
  assert.equal((await r.json()).user, null);
  r = await fetch(base + "/api/me", { headers: { Cookie: cookie } });
  assert.equal((await r.json()).wallet.owned.length, 7);
  r = await post(
    "/api/signin",
    { username: "bryan", password: "incorrect" },
    cookie,
  );
  assert.equal(r.status, 401);
  r = await post(
    "/api/signup",
    { username: "BRYAN", password: "replacement-secret" },
    cookie,
  );
  assert.equal(r.status, 409);
  r = await post(
    "/api/signin",
    { username: "  BRYAN  ", password: "test-only-secret" },
    cookie,
  );
  assert.equal(r.status, 200);
  assert.equal((await r.json()).wallet.owned.length, 25);
  r = await post("/api/signup", {
    username: "OtherUser",
    password: "test-other-secret",
  });
  assert.equal((await r.json()).wallet.owned.length, 7);
  const guestEvents = [],
    guestWs = new WebSocket(base.replace("http", "ws"));
  guestWs.on("message", (d) => guestEvents.push(JSON.parse(d)));
  await until(() => guestEvents.length);
  assert.equal(guestEvents[0].wallet.owned.length, 7);
});
