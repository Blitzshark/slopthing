import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createGameServer } from "../server.js";
import { ULTIMATES } from "../public/ultimates.js";
import { WEAPONS } from "../public/shared.js";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, timeout = 4000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeout) throw Error("Timed out");
    await wait(12);
  }
}
async function fixture(t, opts = {}) {
  const game = createGameServer({
    database: ":memory:",
    bots: 0,
    randomLoadouts: false,
    roundOptions: { map: "training" },
    ...opts,
  });
  game.server.listen(0, "127.0.0.1");
  await once(game.server, "listening");
  t.after(() => game.close());
  return { game, port: game.server.address().port };
}
async function client(port, join = true, mode = "tdm") {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`),
    events = [];
  ws.on("message", (b) => events.push(JSON.parse(b)));
  await until(() => events.some((e) => e.type === "welcome"));
  const id = events.find((e) => e.type === "welcome").id;
  if (join) {
    ws.send(JSON.stringify({ type: "join", mode }));
    await until(() => events.some((e) => e.type === "respawn"));
  }
  return { ws, events, id, seq: 0 };
}
function command(c, extra = {}) {
  c.ws.send(
    JSON.stringify({
      type: "input",
      seq: ++c.seq,
      x: 0,
      z: 0,
      yaw: 0,
      pitch: -0.075,
      ...extra,
    }),
  );
}
async function post(port, path, body, cookie) {
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
  return { response, body: await response.json() };
}
test("training lobby permits practice movement and fire while rejecting unearned abilities and nukes", async (t) => {
  const { game, port } = await fixture(t),
    c = await client(port, false),
    p = game.players.get(c.id),
    x = p.x;
  c.ws.send(JSON.stringify({ type: "ultimate", charge: 100 }));
  c.ws.send(JSON.stringify({ type: "nuke", kills: 20 }));
  command(c, { x: 1, fire: true });
  await wait(120);
  assert.ok(p.x > x);
  assert.equal(p.ammo, 11);
  assert.ok(!game.rounds.state.nuke);
  assert.equal(p.ultimate, 0);
  assert.equal(game.rounds.state.phase, "idle");
});
test("team damage is disabled and confirmed enemy kills end a 50-kill round", async (t) => {
  const { game, port } = await fixture(t),
    a = await client(port),
    b = await client(port),
    ally = await client(port),
    p = game.players.get(a.id),
    enemy = game.players.get(b.id),
    friend = game.players.get(ally.id);
  assert.equal(p.team, friend.team);
  assert.notEqual(p.team, enemy.team);
  Object.assign(p, { x: 0, z: 10 });
  Object.assign(friend, { x: 0, z: 5 });
  Object.assign(enemy, { x: 0, z: 0, health: 40 });
  game.rounds.state.kills[p.team] = 49;
  command(a, { fire: true });
  await until(() => game.rounds.state.phase === "intermission");
  assert.equal(friend.health, 100);
  assert.equal(enemy.health, 0);
  assert.equal(game.rounds.state.kills[p.team], 50);
  assert.equal(game.rounds.state.winner, p.team);
  assert.equal(p.roundKills, 1);
});
test("twenty individual round kills unlock a deliberate one-use nuke and spare lobby spectators", async (t) => {
  const { game, port } = await fixture(t),
    a = await client(port),
    b = await client(port),
    observer = await client(port, false),
    p = game.players.get(a.id);
  p.roundKills = 19;
  a.ws.send(JSON.stringify({ type: "nuke" }));
  await wait(50);
  assert.equal(game.rounds.state.nuke, null);
  p.roundKills = 20;
  a.ws.send(JSON.stringify({ type: "nuke" }));
  await until(() => game.rounds.state.nuke);
  assert.equal(p.nukeUsed, true);
  const owner = game.rounds.state.nuke.owner;
  a.ws.send(JSON.stringify({ type: "nuke" }));
  await wait(20);
  assert.equal(game.rounds.state.nuke.owner, owner);
  game.rounds.state.nuke.at = 0;
  await until(() => game.rounds.state.destroyed);
  assert.equal(game.players.get(a.id).health, 0);
  assert.equal(game.players.get(b.id).health, 0);
  assert.equal(game.players.get(observer.id).health, 100);
  assert.equal(game.rounds.state.reason, "NUCLEAR STRIKE");
});
test("every weapon has a distinct server-validated ultimate and cannot spend an unearned charge", async (t) => {
  const { game, port } = await fixture(t),
    a = await client(port),
    p = game.players.get(a.id);
  assert.deepEqual(Object.keys(ULTIMATES).sort(), Object.keys(WEAPONS).sort());
  assert.equal(new Set(Object.values(ULTIMATES).map((u) => u.name)).size, 5);
  assert.equal(new Set(Object.values(ULTIMATES).map((u) => u.kind)).size, 5);
  assert.equal(game.activateUltimate(p), false);
  for (const id of Object.keys(ULTIMATES)) {
    Object.assign(p, {
      weapon: id,
      ultimate: 100,
      ultUntil: 0,
      ultCharges: 0,
      health: 50,
    });
    const before = p.x;
    assert.equal(game.activateUltimate(p), true, id);
    assert.equal(p.ultimate, 0);
    assert.equal(p.ultWeapon, id);
    assert.equal(game.activateUltimate(p), false, id);
    if (id === "p226") assert.equal(p.shield, 90);
    if (id === "p320") assert.equal(p.health, 90);
    if (id === "mdr") assert.notEqual(p.x, before);
  }
  assert.equal(
    [...game.entities.values()].filter((e) => e.kind === "decoy").length,
    0,
  );
});
test("rail ultimate pierces cover while preserving enemy/team eligibility", async (t) => {
  const { game, port } = await fixture(t),
    a = await client(port),
    b = await client(port),
    p = game.players.get(a.id),
    enemy = game.players.get(b.id);
  Object.assign(p, {
    x: 18,
    z: -10,
    weapon: "sniper",
    ammo: 5,
    ultimate: 100,
    yaw: Math.PI / 2,
    pitch: -0.075,
  });
  Object.assign(enemy, { x: 10, z: -10 });
  assert.equal(game.activateUltimate(p), true);
  command(a, { weapon: "sniper", fire: true, yaw: Math.PI / 2, pitch: -0.075 });
  await until(() => enemy.health === 0);
  assert.equal(p.ultCharges, 2);
});
test("account API links an existing player, blocks unowned skins and equips an owned pistol skin", async (t) => {
  const { game, port } = await fixture(t),
    c = await client(port, false);
  const signup = await post(port, "/api/signup", {
    username: "ApiPlayer",
    password: "api-password-1234",
  });
  assert.equal(signup.response.status, 200);
  assert.equal(signup.body.user.credits, 300);
  const cookie = signup.response.headers.get("set-cookie").split(";")[0];
  assert.match(signup.response.headers.get("set-cookie"), /HttpOnly/);
  c.ws.send(JSON.stringify({ type: "auth", ticket: signup.body.wsTicket }));
  await until(() => game.players.get(c.id).accountId === signup.body.user.id);
  const unowned = await post(
    port,
    "/api/crates",
    { action: "equip", id: "prism" },
    cookie,
  );
  assert.equal(unowned.response.status, 400);
  game.accounts.openCrate(signup.body.user.id, () => 9800);
  const equipped = await post(
    port,
    "/api/crates",
    { action: "equip", id: "prism" },
    cookie,
  );
  assert.equal(equipped.body.user.weaponFinishes.pistol, "prism");
  assert.equal(game.players.get(c.id).finish, "prism");
  assert.equal(game.players.get(c.id).weapon, "pistol");
  const me = await fetch(`http://127.0.0.1:${port}/api/me`, {
    headers: { Cookie: cookie },
  });
  assert.equal((await me.json()).user.username, "ApiPlayer");
  await post(port, "/api/signout", {}, cookie);
  assert.equal(game.players.get(c.id).accountId, null);
  assert.equal(
    (
      await (
        await fetch(`http://127.0.0.1:${port}/api/me`, {
          headers: { Cookie: cookie },
        })
      ).json()
    ).user,
    null,
  );
});

test("the playable training lobby stays isolated from combat and can enter explicit spectator mode", async (t) => {
  const { game, port } = await fixture(t, { roundOptions: { map: "depot" } }),
    range = await client(port, false),
    match = await client(port),
    p = game.players.get(range.id),
    enemy = game.players.get(match.id),
    dummy = game.entities.get("dummy-1");
  Object.assign(p, { x: -13, z: -2 });
  Object.assign(enemy, { x: -13, z: -5 });
  command(range, { fire: true, yaw: 0, pitch: -0.075 });
  await until(() => dummy.health < 100);
  assert.equal(enemy.health, 100);
  assert.equal(game.rounds.state.kills[0] + game.rounds.state.kills[1], 0);
  range.ws.send(JSON.stringify({ type: "spectate", enabled: true }));
  await until(() => p.spectating);
  const ammo = p.ammo,
    x = p.x;
  command(range, { x: 1, fire: true });
  await wait(70);
  assert.equal(p.x, x);
  assert.equal(p.ammo, ammo);
  range.ws.send(JSON.stringify({ type: "lobby" }));
  await until(() => !p.spectating && p.health === 100);
  assert.equal(p.inLobby, true);
});

test("removed guns and grenade cannot be equipped or activate an ultimate", async (t) => {
  const { game, port } = await fixture(t),
    c = await client(port),
    p = game.players.get(c.id);
  for (const weapon of ["grenade", "rev44", "mpx", "mdr", "p226"]) {
    command(c, { weapon });
    await until(() => p.seq === c.seq);
    assert.equal(p.weapon, "pistol");
    const before = p.ultimate;
    assert.equal(game.activateUltimate({ ...p, weapon, ultimate: 100 }), false);
    assert.equal(p.ultimate, before);
  }
  assert.deepEqual(Object.keys(WEAPONS).sort(), [
    "akm",
    "pistol",
    "rpg",
    "shotgun",
    "sniper",
  ]);
});

test("restored RPG fires one rocket and damages a range dummy on explosion", async (t) => {
  const { game, port } = await fixture(t),
    c = await client(port),
    p = game.players.get(c.id),
    dummy = game.entities.get("dummy-1");
  Object.assign(p, {
    x: -13,
    z: -3,
    weapon: "rpg",
    ammo: 1,
    inventory: {},
    nextFire: 0,
  });
  command(c, { weapon: "rpg", fire: true, pitch: Math.atan2(-0.75, 5) });
  await until(() => c.events.some((e) => e.type === "explosion"));
  assert.equal(p.ammo, 0);
  assert.equal(dummy.health, 0);
  assert.equal(
    c.events.filter((e) => e.type === "shot" && e.weapon === "rpg").length,
    1,
  );
});
