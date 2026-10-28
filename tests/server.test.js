import test from "node:test";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { createGameServer } from "../server.js";
const wait = (ws, predicate) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", receive);
      reject(Error("Timed out waiting for arena state"));
    }, 6000);
    function receive(data, binary) {
      if (binary) return;
      const m = JSON.parse(data);
      if (predicate(m)) {
        clearTimeout(timer);
        ws.off("message", receive);
        resolve(m);
      }
    }
    ws.on("message", receive);
  });
async function fixture(t) {
  const game = createGameServer({ database: ":memory:", seed: 81 });
  await new Promise((r) => game.server.listen(0, "127.0.0.1", r));
  t.after(async () => {
    for (const ws of game.wss.clients) ws.terminate();
    game.wss.close();
    await new Promise((r) => game.server.close(r));
  });
  const origin = "http://127.0.0.1:" + game.server.address().port;
  return {
    ...game,
    origin,
    connect: (cookie) =>
      new WebSocket(origin.replace("http", "ws") + "/multiplayer", {
        headers: cookie ? { Cookie: cookie } : {},
      }),
    post: async (path, body, cookie) => {
      const response = await fetch(origin + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cookie ? { Cookie: cookie } : {}),
        },
        body: JSON.stringify(body),
      });
      return { response, data: await response.json() };
    },
  };
}
test("serves the replacement arena and removes old village assets", async (t) => {
  const { origin } = await fixture(t);
  for (const path of [
    "/",
    "/game.js",
    "/shared.js",
    "/maps.js",
    "/render.js",
    "/viewmodels.js",
    "/voice.js",
    "/vendor/three.js",
  ])
    assert.equal((await fetch(origin + path)).status, 200, path);
  for (const path of [
    "/world.js",
    "/explore.js",
    "/boss-view.js",
    "/catalog.js",
  ])
    assert.equal((await fetch(origin + path)).status, 404, path);
  const html = await (await fetch(origin)).text();
  assert.ok(html.includes("Team") || html.includes("weapon"));
  assert.ok(!html.includes("Willow"));
  assert.equal((await (await fetch(origin + "/health")).json()).ok, true);
});
test("two players receive one shared map, mode, match clock and private randomized loadouts", async (t) => {
  const { connect, room } = await fixture(t),
    a = connect(),
    wa = await wait(a, (m) => m.type === "welcome"),
    b = connect(),
    wb = await wait(b, (m) => m.type === "welcome");
  a.send(JSON.stringify({ type: "join", mode: "secure" }));
  b.send(JSON.stringify({ type: "join", mode: "secure" }));
  const sa = await wait(
      a,
      (m) =>
        m.type === "state" &&
        m.self.active &&
        m.players.some((p) => p.id === wb.id),
    ),
    sb = await wait(b, (m) => m.type === "state" && m.self.active);
  assert.equal(sa.mode, "secure");
  assert.equal(sb.mode, "secure");
  assert.equal(sa.map.seed, sb.map.seed);
  assert.equal(sa.starts, sb.starts);
  assert.equal(sa.self.inventory.length, 2);
  assert.equal(sb.self.inventory.length, 2);
  assert.notEqual(sa.self.team, sb.self.team);
  assert.equal(sa.players.find((p) => p.id === wb.id).inventory, undefined);
  assert.equal(sa.self.id, wa.id);
  a.send(JSON.stringify({ type: "slot", slot: 1 }));
  const changed = await wait(a, (m) => m.type === "state" && m.self.slot === 1);
  assert.equal(changed.self.inventory.length, 2);
  a.send(
    JSON.stringify({
      type: "input",
      yaw: 0,
      pitch: 0,
      x: 999999,
      hp: 999999,
      fire: false,
    }),
  );
  const protectedState = await wait(a, (m) => m.type === "state");
  assert.ok(Math.abs(protectedState.self.x) < 52);
  assert.ok(protectedState.self.hp <= 100);
  a.close();
  b.close();
});
test("squad invites require recipient acceptance and put friends on the same team", async (t) => {
  const { connect, players } = await fixture(t),
    a = connect(),
    wa = await wait(a, (m) => m.type === "welcome"),
    b = connect(),
    wb = await wait(b, (m) => m.type === "welcome"),
    c = connect();
  await wait(c, (m) => m.type === "welcome");
  a.send(JSON.stringify({ type: "join", mode: "tdm" }));
  b.send(JSON.stringify({ type: "join", mode: "tdm" }));
  await wait(a, (m) => m.type === "state" && m.self.active);
  const invitation = wait(b, (m) => m.type === "invite");
  a.send(JSON.stringify({ type: "invite", id: wb.id }));
  const inv = await invitation;
  c.send(JSON.stringify({ type: "invite-reply", id: inv.id, accept: true }));
  await wait(c, (m) => m.type === "notice");
  assert.equal(players.get(wb.id).squad, null);
  b.send(JSON.stringify({ type: "invite-reply", id: inv.id, accept: true }));
  const joined = await wait(b, (m) => m.type === "state" && m.self.squad);
  assert.equal(joined.self.squad, wa.id);
  assert.equal(joined.self.team, players.get(wa.id).team);
  b.send(JSON.stringify({ type: "squad-leave" }));
  await wait(b, (m) => m.type === "state" && !m.self.squad);
  a.close();
  b.close();
  c.close();
});
test("accounts use secure renewable cookies and friends persist with explicit acceptance", async (t) => {
  const f = await fixture(t),
    a = await f.post("/api/register", {
      username: "ArenaAlice",
      password: "safe-arena-password",
    }),
    b = await f.post("/api/register", {
      username: "ArenaBob",
      password: "another-safe-password",
    });
  assert.equal(a.response.status, 200);
  const ac = a.response.headers.get("set-cookie").split(";")[0],
    bc = b.response.headers.get("set-cookie").split(";")[0];
  assert.ok(a.response.headers.get("set-cookie").includes("HttpOnly"));
  assert.ok(a.response.headers.get("set-cookie").includes("SameSite=Lax"));
  assert.ok(a.response.headers.get("set-cookie").includes("Max-Age=7776000"));
  let r = await f.post(
    "/api/friends",
    { action: "request", value: "arenabob" },
    ac,
  );
  assert.equal(r.data.outgoing[0].username, "ArenaBob");
  r = await f.post(
    "/api/friends",
    { action: "accept", value: a.data.account.id },
    bc,
  );
  assert.equal(r.data.friends[0].id, a.data.account.id);
  const me = await fetch(f.origin + "/api/me", {
    headers: { Cookie: ac, "x-forwarded-proto": "https, http" },
  });
  assert.equal((await me.json()).account.username, "ArenaAlice");
  assert.ok(me.headers.get("set-cookie").includes("Secure"));
  await f.post("/api/logout", {}, ac);
  assert.equal(
    (
      await (
        await fetch(f.origin + "/api/me", { headers: { Cookie: ac } })
      ).json()
    ).account,
    null,
  );
});
test("chat and proximity voice synchronize without enabling an opted-out listener", async (t) => {
  const { connect, players } = await fixture(t),
    a = connect(),
    wa = await wait(a, (m) => m.type === "welcome"),
    b = connect(),
    wb = await wait(b, (m) => m.type === "welcome");
  a.send(JSON.stringify({ type: "chat", text: "banana diplomacy" }));
  const chat = await wait(b, (m) => m.type === "chat");
  assert.equal(chat.text, "banana diplomacy");
  assert.equal(chat.id, wa.id);
  a.send(JSON.stringify({ type: "voice", enabled: true }));
  b.send(JSON.stringify({ type: "voice", enabled: true }));
  await new Promise((r) => setTimeout(r, 40));
  let received = 0;
  b.on("message", (_, binary) => {
    if (binary) received++;
  });
  const frame = Buffer.alloc(1280);
  a.send(frame);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(received, 1);
  players.get(wb.id).x = 100;
  a.send(frame);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(received, 1);
  players.get(wb.id).x = players.get(wa.id).x;
  b.send(JSON.stringify({ type: "voice", enabled: false }));
  await new Promise((r) => setTimeout(r, 40));
  a.send(frame);
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(received, 1);
  a.close();
  b.close();
});

test("all connected players automatically respawn after a shared lethal explosion", async (t) => {
  const { connect, room, players } = await fixture(t),
    a = connect(),
    wa = await wait(a, (m) => m.type === "welcome"),
    b = connect(),
    wb = await wait(b, (m) => m.type === "welcome");
  a.send(JSON.stringify({ type: "join", mode: "tdm" }));
  b.send(JSON.stringify({ type: "join", mode: "tdm" }));
  await wait(
    a,
    (m) =>
      m.type === "state" &&
      m.self.active &&
      m.players.some((p) => p.id === wb.id),
  );
  room.start(Date.now() - 8000, false);
  await wait(a, (m) => m.type === "state" && m.phase === "active");
  const first = players.get(wa.id),
    second = players.get(wb.id),
    serialA = first.spawnSerial,
    serialB = second.spawnSerial;
  Object.assign(first, { x: -4, y: 0, z: -40, hp: 10, protectedUntil: 0 });
  Object.assign(second, { x: -1, y: 0, z: -40, hp: 10, protectedUntil: 0 });
  const attacker = room.add({ id: "attacker", username: "Attacker" });
  room.join(attacker, "tdm", Date.now());
  Object.assign(attacker, {
    team: first.team === "red" ? "blue" : "red",
    x: -7,
    y: 0,
    z: -40,
    yaw: -Math.PI / 2,
    pitch: 0,
    protectedUntil: 0,
  });
  second.team = first.team;
  attacker.slot = 0;
  attacker.inventory[0] = { id: "rpg", ammo: 1, reloading: 0 };
  const dead = wait(
    a,
    (m) =>
      m.type === "state" &&
      m.players
        .filter((p) => p.id === wa.id || p.id === wb.id)
        .every((p) => p.hp === 0),
  );
  assert.equal(room.shoot(attacker, Date.now()), true);
  await dead;
  const [aliveA, aliveB] = await Promise.all([
    wait(
      a,
      (m) =>
        m.type === "state" && m.self.hp === 100 && m.self.spawnSerial > serialA,
    ),
    wait(
      b,
      (m) =>
        m.type === "state" && m.self.hp === 100 && m.self.spawnSerial > serialB,
    ),
  ]);
  assert.equal(aliveA.self.inventory.length, 2);
  assert.equal(aliveB.self.inventory.length, 2);
  assert.equal(aliveA.self.respawnAt, 0);
  assert.equal(aliveB.self.respawnAt, 0);
  a.close();
  b.close();
});

test("brief fire requests are validated immediately and cannot bypass shot cooldown or magazine limits", async (t) => {
  const { connect, room, players } = await fixture(t),
    socket = connect(),
    welcome = await wait(socket, (m) => m.type === "welcome");
  socket.send(JSON.stringify({ type: "join", mode: "tdm" }));
  await wait(socket, (m) => m.type === "state" && m.self.active);
  room.start(Date.now() - 8000, false);
  await wait(socket, (m) => m.type === "state" && m.phase === "active");
  const p = players.get(welcome.id);
  p.inventory = [
    { id: "revolver", ammo: 6, reloading: 0 },
    { id: "rpg", ammo: 1, reloading: 0 },
  ];
  p.slot = 0;
  p.protectedUntil = 0;
  socket.send(JSON.stringify({ type: "shoot", yaw: p.yaw, pitch: 0 }));
  socket.send(
    JSON.stringify({ type: "input", yaw: p.yaw, pitch: 0, fire: false }),
  );
  const fired = await wait(
    socket,
    (m) => m.type === "state" && m.self.inventory[0].ammo === 5,
  );
  assert.equal(fired.self.shotSerial, 1);
  for (let i = 0; i < 8; i++)
    socket.send(JSON.stringify({ type: "shoot", yaw: p.yaw, pitch: 0 }));
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(p.inventory[0].ammo, 5);
  socket.close();
});

test("crate API requires sign-in, consumes one server-owned crate and refuses unowned finishes", async (t) => {
  const { origin, post } = await fixture(t);
  assert.equal((await fetch(origin + "/api/crates")).status, 401);
  const registered = await post("/api/register", {
      username: "CrateUser",
      password: "a-long-crate-password",
    }),
    cookie = registered.response.headers.get("set-cookie").split(";")[0];
  const before = await (
    await fetch(origin + "/api/crates", { headers: { Cookie: cookie } })
  ).json();
  assert.equal(before.profile.crates, 3);
  const opened = await post(
    "/api/crates",
    { action: "open", draw: 9999, amount: 9999 },
    cookie,
  );
  assert.equal(opened.response.status, 200);
  assert.equal(opened.data.profile.crates, 2);
  assert.ok(opened.data.profile.inventory.includes(opened.data.reward.id));
  const denied = await post(
    "/api/crates",
    { action: "equip", finish: "not-owned" },
    cookie,
  );
  assert.equal(denied.response.status, 400);
});

test("completed matches award persistent crates once to qualifying signed-in players", async (t) => {
  const game = await fixture(t),
    registered = await game.post("/api/register", {
      username: "RewardUser",
      password: "a-long-reward-password",
    }),
    account = registered.data.account,
    cookie = registered.response.headers.get("set-cookie").split(";")[0];
  const ws = game.connect(cookie),
    welcome = await wait(ws, (m) => m.type === "welcome");
  ws.send(JSON.stringify({ type: "join", mode: "tdm" }));
  await wait(ws, (m) => m.type === "state" && m.self.active);
  const p = game.players.get(welcome.id);
  p.joinedAt = Date.now() - 40000;
  game.room.start(Date.now() - 300000, false);
  game.room.tick(Date.now(), 0.016);
  assert.equal(game.room.snapshot().phase, "results");
  assert.equal(game.accounts.cosmetics(account).crates, 4);
  game.room.tick(Date.now() + 100, 0.016);
  assert.equal(game.accounts.cosmetics(account).crates, 4);
});

test("primary fire interrupts sprinting without dropping a short trigger press", async (t) => {
  const { connect, room, players } = await fixture(t),
    ws = connect(),
    welcome = await wait(ws, (m) => m.type === "welcome");
  ws.send(JSON.stringify({ type: "join", mode: "tdm" }));
  await wait(ws, (m) => m.type === "state" && m.self.active);
  room.start(Date.now() - 8000, false);
  room.tick(Date.now(), 1 / 60);
  const p = players.get(welcome.id);
  p.slot = 0;
  p.inventory[0] = { id: "revolver", ammo: 6, reloading: 0 };
  p.sprinting = true;
  p.input = { sprint: true };
  ws.send(JSON.stringify({ type: "shoot", yaw: 0, pitch: 0 }));
  await wait(ws, (m) => m.type === "state" && m.self.inventory[0].ammo === 5);
  assert.equal(p.sprinting, false);
  assert.equal(p.input.sprint, false);
});
