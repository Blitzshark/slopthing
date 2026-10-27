import test from "node:test";
import { VERSION } from "../public/release.js";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
const waitFor = (ws, predicate) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", receive);
      reject(Error("Timed out waiting for game message"));
    }, 3000);
    function receive(data) {
      if (Buffer.isBuffer(data) && data[0] !== 123) return;
      const message = JSON.parse(data);
      if (predicate(message)) {
        clearTimeout(timer);
        ws.off("message", receive);
        resolve(message);
      }
    }
    ws.on("message", receive);
  });
async function fixture(t) {
  const { server, wss, players } = createGameServer({ database: ":memory:" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(async () => {
    for (const ws of wss.clients) ws.terminate();
    wss.close();
    await new Promise((r) => server.close(r));
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    origin,
    players,
    connect: (cookie) =>
      new WebSocket(origin.replace("http", "ws") + "/multiplayer", {
        headers: cookie ? { Cookie: cookie } : {},
      }),
  };
}
test("serves assets, synchronizes two players, chat, customization and disconnects", async (t) => {
  const { origin, connect } = await fixture(t);
  for (const path of [
    "/",
    "/game.js",
    "/world.js",
    "/ui.js",
    "/voice.js",
    "/shared.js",
    "/vendor/three.js",
    "/vendor/three.core.js",
  ])
    assert.equal((await fetch(origin + path)).status, 200);
  assert.equal((await fetch(origin + "/missing")).status, 404);
  const a = connect(),
    welcome = await waitFor(a, (m) => m.type === "welcome");
  assert.equal(welcome.games.length, 108);
  const b = connect();
  await waitFor(b, (m) => m.type === "welcome");
  const initial = await waitFor(
      b,
      (m) => m.type === "state" && m.players.length === 2,
    ),
    start = initial.players.find((p) => p.id === welcome.id);
  a.send(JSON.stringify({ type: "input", forward: true, yaw: 0 }));
  const moved = await waitFor(
    b,
    (m) =>
      m.type === "state" &&
      m.players.some((p) => p.id === welcome.id && p.z < start.z - 0.5),
  );
  assert.ok(
    Math.abs(moved.players.find((p) => p.id === welcome.id).x - start.x) < 0.01,
  );
  a.send("{bad json");
  a.send(JSON.stringify({ type: "input", yaw: "invalid" }));
  a.send(JSON.stringify({ type: "chat", text: "Hello village" }));
  assert.equal(
    (await waitFor(b, (m) => m.type === "chat")).text,
    "Hello village",
  );
  a.send(
    JSON.stringify({
      type: "appearance",
      appearance: { shirt: "#ff0000", hairStyle: "long" },
    }),
  );
  await waitFor(
    b,
    (m) =>
      m.type === "state" &&
      m.players.some(
        (p) => p.id === welcome.id && p.appearance.shirt === "#ff0000",
      ),
  );
  a.send(JSON.stringify({ type: "game-join", id: "coin-1" }));
  const round = await waitFor(
    b,
    (m) => m.type === "game" && m.game?.id === "coin-1",
  );
  assert.equal(round.game.players.length, 1);
  b.send(JSON.stringify({ type: "game-join", id: "coin-1" }));
  await waitFor(a, (m) => m.type === "game" && m.game?.players.length === 2);
  a.close();
  await waitFor(b, (m) => m.type === "state" && m.players.length === 1);
  assert.equal((await (await fetch(origin + "/health")).json()).players, 1);
  b.close();
});
test("accounts, cookies, password validation, rename lock and persisted appearance", async (t) => {
  const { origin, connect } = await fixture(t);
  const post = (path, body, cookie) =>
    fetch(origin + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(body),
    });
  let res = await post("/api/register", {
    username: "tester",
    password: "password12345",
  });
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie").split(";")[0];
  const account = (await res.json()).account;
  assert.equal(account.username, "tester");
  assert.equal(
    (
      await post("/api/register", {
        username: "TESTER",
        password: "password12345",
      })
    ).status,
    400,
  );
  assert.equal(
    (await post("/api/login", { username: "tester", password: "incorrect" }))
      .status,
    400,
  );
  assert.equal(
    (
      await post("/api/login", {
        username: "tester",
        password: "password12345",
      })
    ).status,
    200,
  );
  assert.equal(
    (await post("/api/rename", { username: "newname" }, cookie)).status,
    400,
  );
  assert.equal(
    (await post("/api/appearance", { shirt: "#aabbcc" }, cookie)).status,
    200,
  );
  const a = connect(cookie);
  await waitFor(a, (m) => m.type === "welcome");
  const state = await waitFor(a, (m) => m.type === "state");
  assert.equal(state.players[0].username, "tester");
  assert.equal(state.players[0].appearance.shirt, "#aabbcc");
  res = await fetch(origin + "/api/me", { headers: { Cookie: cookie } });
  assert.equal((await res.json()).account.username, "tester");
  await post("/api/logout", {}, cookie);
  assert.equal(
    (
      await (
        await fetch(origin + "/api/me", { headers: { Cookie: cookie } })
      ).json()
    ).account,
    null,
  );
  a.close();
});
test("voice audio relays only to opted-in participants", async (t) => {
  const { connect } = await fixture(t);
  const a = connect(),
    wa = await waitFor(a, (m) => m.type === "welcome");
  const b = connect();
  await waitFor(b, (m) => m.type === "welcome");
  a.send(JSON.stringify({ type: "voice", enabled: true }));
  b.send(JSON.stringify({ type: "voice", enabled: true }));
  await waitFor(
    a,
    (m) => m.type === "state" && m.players.every((p) => p.voice),
  );
  const audio = new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("No voice audio received")),
      3000,
    );
    b.on("message", (data, binary) => {
      if (binary) {
        clearTimeout(timer);
        resolve(data);
      }
    });
  });
  const pcm = Buffer.alloc(1280);
  pcm.writeInt16LE(12345, 0);
  a.send(pcm);
  const received = await audio;
  assert.equal(received.subarray(0, 36).toString(), wa.id);
  assert.equal(received.readInt16LE(36), 12345);
  b.send(JSON.stringify({ type: "voice", enabled: false }));
  await waitFor(
    a,
    (m) => m.type === "state" && m.players.some((p) => !p.voice),
  );
  let unexpected = false;
  b.on("message", (_, binary) => {
    if (binary) unexpected = true;
  });
  a.send(pcm);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(unexpected, false);
  a.close();
  b.close();
});
test("sandbox props, emotes and ragdolls synchronize to a second client", async (t) => {
  const { connect } = await fixture(t);
  const a = connect(),
    wa = await waitFor(a, (m) => m.type === "welcome"),
    b = connect();
  await waitFor(b, (m) => m.type === "welcome");
  a.send(JSON.stringify({ type: "emote", emote: "dance" }));
  await waitFor(
    b,
    (m) =>
      m.type === "state" &&
      m.players.some((p) => p.id === wa.id && p.emote === "dance"),
  );
  a.send(JSON.stringify({ type: "travel", destination: "sandbox" }));
  await waitFor(
    b,
    (m) =>
      m.type === "state" &&
      m.players.some((p) => p.id === wa.id && p.x === 165),
  );
  a.send(JSON.stringify({ type: "sandbox", action: "spawn", prop: "ball" }));
  const state = await waitFor(
    b,
    (m) => m.type === "state" && m.physics.props.length === 1,
  );
  assert.equal(state.physics.props[0].type, "ball");
  a.send(JSON.stringify({ type: "ragdoll" }));
  const doll = await waitFor(
    b,
    (m) => m.type === "state" && m.physics.ragdolls.some((d) => d.id === wa.id),
  );
  assert.equal(doll.physics.ragdolls[0].parts.length, 11);
  a.send(JSON.stringify({ type: "ragdoll" }));
  await waitFor(
    b,
    (m) => m.type === "state" && !m.players.find((p) => p.id === wa.id).ragdoll,
  );
  a.close();
  b.close();
});
test("shop purchases and equipped accessories synchronize with account balances and other players", async (t) => {
  const { origin, connect } = await fixture(t);
  const post = (path, body, cookie) =>
    fetch(origin + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(body),
    });
  let response = await post("/api/register", {
    username: "StyleTest",
    password: "long-enough-password",
    appearance: { hat: "crown" },
  });
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie").split(";")[0];
  let data = await response.json();
  assert.equal(data.account.coins, 100);
  assert.equal(data.account.appearance.hat, "none");
  const a = connect(cookie),
    wa = await waitFor(a, (m) => m.type === "welcome"),
    b = connect();
  await waitFor(b, (m) => m.type === "welcome");
  assert.equal((await post("/api/shop/buy", { id: "cap" })).status, 401);
  response = await post("/api/shop/buy", { id: "cap", price: 0 }, cookie);
  data = await response.json();
  assert.equal(data.account.coins, 60);
  response = await post("/api/shop/equip", { id: "cap" }, cookie);
  assert.equal(response.status, 200);
  await waitFor(
    b,
    (m) =>
      m.type === "state" &&
      m.players.some((p) => p.id === wa.id && p.appearance.hat === "cap"),
  );
  a.send(
    JSON.stringify({
      type: "appearance",
      appearance: { hat: "crown", back: "wings" },
    }),
  );
  await waitFor(
    b,
    (m) =>
      m.type === "state" &&
      m.players.some(
        (p) =>
          p.id === wa.id &&
          p.appearance.hat === "none" &&
          p.appearance.back === "none",
      ),
  );
  response = await post("/api/shop/buy", { id: "crown" }, cookie);
  assert.equal(response.status, 400);
  response = await fetch(origin + "/api/shop", { headers: { Cookie: cookie } });
  data = await response.json();
  assert.equal(data.items.length, 8);
  assert.equal(data.account.coins, 60);
  a.close();
  b.close();
});
test("settings saves, friends, home warps, TP consent and cooperative boss lobbies work over HTTP/WebSocket", async (t) => {
  const { origin, connect } = await fixture(t);
  const post = (path, body, cookie) =>
    fetch(origin + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: JSON.stringify(body),
    });
  async function register(username) {
    const r = await post("/api/register", {
      username,
      password: "long-test-password",
    });
    assert.equal(r.status, 200);
    return {
      cookie: r.headers.get("set-cookie").split(";")[0],
      account: (await r.json()).account,
    };
  }
  const aa = await register("FriendA"),
    bb = await register("FriendB"),
    a = connect(aa.cookie),
    wa = await waitFor(a, (m) => m.type === "welcome"),
    b = connect(bb.cookie),
    wb = await waitFor(b, (m) => m.type === "welcome");
  let response = await post(
    "/api/friends",
    { action: "request", target: "FriendB" },
    aa.cookie,
  );
  assert.equal(response.status, 200);
  response = await fetch(origin + "/api/friends", {
    headers: { Cookie: bb.cookie },
  });
  assert.equal((await response.json()).incoming[0].id, aa.account.id);
  await post(
    "/api/friends",
    { action: "accept", target: aa.account.id },
    bb.cookie,
  );
  a.send(JSON.stringify({ type: "home-set" }));
  const home = await waitFor(a, (m) => m.type === "home");
  assert.ok(Number.isFinite(home.home.x));
  response = await post(
    "/api/save",
    {
      playerId: wa.id,
      position: { x: 999, z: 999 },
      settings: { music: false, musicVolume: 0.2 },
    },
    aa.cookie,
  );
  let saved = await response.json();
  assert.notEqual(saved.profile.position.x, 999);
  assert.equal(saved.profile.settings.music, false);
  assert.equal(
    (await post("/api/save", { playerId: wa.id }, bb.cookie)).status,
    403,
  );
  a.send(JSON.stringify({ type: "tp-request", to: wb.id }));
  const request = await waitFor(b, (m) => m.type === "tp-request");
  b.send(
    JSON.stringify({
      type: "tp-respond",
      id: request.request.id,
      accept: true,
    }),
  );
  await waitFor(
    a,
    (m) =>
      m.type === "state" &&
      (() => {
        const x = m.players.find((p) => p.id === wa.id),
          y = m.players.find((p) => p.id === wb.id);
        return Math.hypot(x.x - y.x, x.z - y.z) < 3;
      })(),
  );
  a.send(JSON.stringify({ type: "home-warp" }));
  await waitFor(
    a,
    (m) =>
      m.type === "state" &&
      m.players.some(
        (p) =>
          p.id === wa.id &&
          Math.abs(p.x - home.home.x) < 0.01 &&
          Math.abs(p.z - home.home.z) < 0.01,
      ),
  );
  a.send(JSON.stringify({ type: "boss-join", boss: "astral", bots: 2 }));
  await waitFor(b, (m) => m.type === "state" && m.boss?.players.length === 3);
  b.send(JSON.stringify({ type: "boss-join", boss: "astral", bots: 0 }));
  const fight = await waitFor(
    a,
    (m) => m.type === "state" && m.boss?.players.length === 4,
  );
  assert.equal(fight.boss.attackCount, 36);
  assert.equal(fight.boss.hp, fight.boss.maxHp);
  a.send(JSON.stringify({ type: "boss-leave" }));
  b.send(JSON.stringify({ type: "boss-leave" }));
  await waitFor(a, (m) => m.type === "state" && !m.boss);
  response = await fetch(origin + "/api/version");
  const release = await response.json();
  assert.equal(release.version, VERSION);
  assert.ok(release.changelog.length >= 4);
  a.close();
  b.close();
});
test("persistent sign-in is renewed with a durable cookie and survives an actual server restart", async (t) => {
  const { mkdtempSync, rmSync } = await import("node:fs"),
    { tmpdir } = await import("node:os"),
    { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "placeholder-session-"));
  let instance;
  async function start() {
    instance = createGameServer({ database: join(dir, "account.sqlite") });
    await new Promise((r) => instance.server.listen(0, "127.0.0.1", r));
    return `http://127.0.0.1:${instance.server.address().port}`;
  }
  async function stop() {
    for (const ws of instance.wss.clients) ws.terminate();
    instance.wss.close();
    await new Promise((r) => instance.server.close(r));
  }
  t.after(async () => {
    if (instance.server.listening) await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  let origin = await start();
  let response = await fetch(origin + "/api/register", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Forwarded-Proto": "https, http",
    },
    body: JSON.stringify({
      username: "StaySignedIn",
      password: "long-test-password",
    }),
  });
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /Max-Age=7776000/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Secure/);
  const session = cookie.split(";")[0];
  await response.json();
  await stop();
  origin = await start();
  response = await fetch(origin + "/api/me", { headers: { Cookie: session } });
  assert.equal((await response.json()).account.username, "StaySignedIn");
  assert.match(response.headers.get("set-cookie"), /Max-Age=7776000/);
});

test("proximity voice is relayed nearby, blocked at distance and restored on return", async (t) => {
  const { connect, players } = await fixture(t);
  const a = connect(),
    wa = await waitFor(a, (m) => m.type === "welcome");
  const b = connect(),
    wb = await waitFor(b, (m) => m.type === "welcome");
  a.send(JSON.stringify({ type: "voice", enabled: true }));
  b.send(JSON.stringify({ type: "voice", enabled: true }));
  await waitFor(
    a,
    (m) => m.type === "state" && m.players.every((p) => p.voice),
  );
  let frames = 0;
  b.on("message", (_, binary) => {
    if (binary) frames++;
  });
  const pcm = Buffer.alloc(1280);
  const sendFrame = async () => {
    a.send(pcm);
    await new Promise((r) => setTimeout(r, 100));
  };
  Object.assign(players.get(wa.id), { x: 0, z: 12 });
  Object.assign(players.get(wb.id), { x: 3, z: 12 });
  await sendFrame();
  assert.equal(frames, 1);
  Object.assign(players.get(wb.id), { x: 100, z: 12 });
  await sendFrame();
  assert.equal(frames, 1);
  Object.assign(players.get(wb.id), { x: 2, z: 12 });
  await sendFrame();
  assert.equal(frames, 2);
  a.close();
  b.close();
});
