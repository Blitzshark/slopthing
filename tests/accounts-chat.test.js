import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  for (let i = 0; i < 300; i++) {
    if (fn()) return;
    await wait(10);
  }
  throw Error("Timed out");
}
async function boot(dir) {
  const app = createGameServer({ dataDir: dir });
  app.server.listen(0, "127.0.0.1");
  await once(app.server, "listening");
  return { app, base: "http://127.0.0.1:" + app.server.address().port };
}
async function api(base, path, data, cookie, headers = {}) {
  const r = await fetch(base + path, {
    method: data ? "POST" : "GET",
    headers: {
      Accept: "application/json",
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  return {
    r,
    data: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
async function connect(base, cookie, room) {
  const ws = new WebSocket(base.replace("http", "ws"), {
      headers: cookie ? { Cookie: cookie } : {},
    }),
    events = [];
  ws.on("message", (raw) => events.push(JSON.parse(raw)));
  await once(ws, "open");
  ws.send(JSON.stringify({ type: "join", room }));
  await until(() => events.some((e) => e.type === "joined"));
  return { ws, events, joined: events.find((e) => e.type === "joined") };
}
test("accounts hash passwords, persist sessions across restart, sign in case-insensitively and revoke logout", async () => {
  const dir = mkdtempSync(join(tmpdir(), "checkfire-auth-"));
  let { app, base } = await boot(dir);
  try {
    const a = await api(base, "/api/register", {
      username: "Bryan",
      password: "GoodPassword42",
    });
    assert.equal(a.r.status, 201);
    assert.equal(a.data.user.username, "Bryan");
    assert.match(a.r.headers.get("set-cookie"), /HttpOnly/);
    assert.match(a.r.headers.get("set-cookie"), /SameSite=Lax/);
    const disk = readFileSync(join(dir, "accounts.json"), "utf8");
    assert.ok(!disk.includes("GoodPassword42"));
    assert.equal(JSON.parse(disk).users[0].hash.length, 128);
    assert.equal(
      (
        await api(base, "/api/register", {
          username: "BRYAN",
          password: "DifferentPassword42",
        })
      ).r.status,
      409,
    );
    assert.equal(
      (
        await api(base, "/api/login", {
          username: "Bryan",
          password: "WrongPassword42",
        })
      ).r.status,
      401,
    );
    assert.equal(
      (await api(base, "/api/me", null, a.cookie)).data.user.username,
      "Bryan",
    );
    await app.close();
    ({ app, base } = await boot(dir));
    assert.equal(
      (await api(base, "/api/me", null, a.cookie)).data.user.username,
      "Bryan",
    );
    const login = await api(base, "/api/login", {
      username: "bRyAn",
      password: "GoodPassword42",
    });
    assert.equal(login.r.status, 200);
    assert.equal(
      (await api(base, "/api/me", null, a.cookie)).data.user.username,
      "Bryan",
    );
    await api(base, "/api/logout", {}, login.cookie);
    assert.equal(
      (await api(base, "/api/me", null, login.cookie)).data.user,
      null,
    );
    assert.equal(
      (await api(base, "/api/me", null, "checkfire_session=" + "f".repeat(64)))
        .data.user,
      null,
    );
    const csrf = await api(
      base,
      "/api/login",
      { username: "Bryan", password: "GoodPassword42" },
      null,
      { Origin: "https://evil.example" },
    );
    assert.equal(csrf.r.status, 403);
    const native = await fetch(base + "/api/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "text/html",
        Origin: base,
      },
      body: new URLSearchParams({
        username: "Bryan",
        password: "GoodPassword42",
        returnTo: "/?room=ABC123",
      }),
      redirect: "manual",
    });
    assert.equal(native.status, 303);
    assert.equal(native.headers.get("location"), "/?room=ABC123");
    assert.match(native.headers.get("set-cookie"), /checkfire_session=/);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("match chat uses authenticated sender names, isolates rooms, limits spam and returns literal message text", async () => {
  const dir = mkdtempSync(join(tmpdir(), "checkfire-chat-")),
    { app, base } = await boot(dir);
  try {
    const account = await api(base, "/api/register", {
        username: "PlayerOne",
        password: "SafePassword42",
      }),
      a = await connect(base, account.cookie),
      b = await connect(base, null, a.joined.code),
      c = await connect(base, null),
      r = app.rooms.get(a.joined.code);
    assert.notEqual(c.joined.code, a.joined.code);
    await until(() => b.events.some((e) => e.names?.w === "PlayerOne"));
    a.ws.send(
      JSON.stringify({
        type: "chat",
        name: "Administrator",
        text: "<img src=x onerror=alert(1)>",
      }),
    );
    await until(() => b.events.some((e) => e.chat?.length));
    const message = b.events.find((e) => e.chat?.length).chat[0];
    assert.equal(message.name, "PlayerOne");
    assert.equal(message.verified, true);
    assert.equal(message.text, "<img src=x onerror=alert(1)>");
    assert.equal(app.rooms.get(c.joined.code).chat.length, 0);
    a.ws.send(JSON.stringify({ type: "chat", text: "spam" }));
    await until(() => a.events.some((e) => e.type === "error"));
    assert.equal(r.chat.length, 1);
    await wait(950);
    b.ws.send(
      JSON.stringify({ type: "chat", name: "PlayerOne", text: "hello" }),
    );
    await until(() => r.chat.length === 2);
    assert.equal(r.chat[1].name, "Guest Black");
    assert.equal(r.chat[1].verified, false);
    const blocked = new WebSocket(base.replace("http", "ws"), {
      headers: { Origin: "https://evil.example" },
    });
    const [code] = await once(blocked, "close");
    assert.equal(code, 1008);
    await api(base, "/api/logout", {}, account.cookie);
    await wait(950);
    a.ws.send(JSON.stringify({ type: "chat", text: "signed out" }));
    await until(() => r.chat.length === 3);
    assert.equal(r.chat[2].verified, false);
    assert.equal(r.chat[2].name, "Guest White");
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
