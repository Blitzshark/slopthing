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
  assert.equal(new Set(Object.values(ULTIMATES).map((u) => u.name)).size, 19);
  assert.equal(new Set(Object.values(ULTIMATES).map((u) => u.kind)).size, 19);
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
    2,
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
test("account API links an existing player, blocks unowned skins and equips Epic bazooka cosmetically", async (t) => {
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
    { action: "equip", id: "bazooka" },
    cookie,
  );
  assert.equal(unowned.response.status, 400);
  game.accounts.openCrate(signup.body.user.id, () => 9800);
  const equipped = await post(
    port,
    "/api/crates",
    { action: "equip", id: "bazooka" },
    cookie,
  );
  assert.equal(equipped.body.user.models.rpg, "bazooka");
  assert.equal(game.players.get(c.id).models.rpg, "bazooka");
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

test("Overdrive preserves ammunition and Frostbite applies authoritative slowing", async (t) => {
  const { game, port } = await fixture(t),
    a = await client(port),
    b = await client(port),
    p = game.players.get(a.id),
    enemy = game.players.get(b.id);
  Object.assign(p, { x: 0, z: 10, weapon: "mpx", ammo: 1, ultimate: 100 });
  Object.assign(enemy, { x: 0, z: 0 });
  assert.equal(game.activateUltimate(p), true);
  const magazine = p.ammo;
  command(a, { weapon: "mpx", fire: true });
  await until(() => p.shotCount >= 1);
  assert.equal(p.ammo, magazine);
  await until(() => enemy.health < 100);
  Object.assign(p, {
    weapon: "sr1mp",
    ammo: 10,
    ultimate: 100,
    ultUntil: 0,
    nextFire: 0,
    trigger: false,
  });
  enemy.health = 100;
  assert.equal(game.activateUltimate(p), true);
  command(a, { weapon: "sr1mp", fire: true });
  await until(() => enemy.slowUntil > 0);
  await until(() => enemy.speedFactor === 0.4);
  assert.ok(enemy.health < 100);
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

test("Mirror Aegis blocks a frontal bullet and reflects damage back to its shooter", async (t) => {
  const { game, port } = await fixture(t, { roundOptions: { map: "depot" } }),
    a = await client(port),
    b = await client(port);
  const shooter = game.players.get(a.id),
    defender = game.players.get(b.id);
  Object.assign(shooter, {
    x: -30,
    z: -30,
    y: 0,
    team: 0,
    health: 100,
    weapon: "pistol",
    ammo: 12,
    yaw: Math.PI,
  });
  Object.assign(defender, {
    x: -30,
    z: -24,
    y: 0,
    team: 1,
    health: 100,
    weapon: "p226",
    ultimate: 100,
    yaw: 0,
  });
  assert.ok(game.activateUltimate(defender));
  command(a, { weapon: "pistol", fire: true, yaw: Math.PI, pitch: -0.06 });
  await until(() => defender.shield < 90);
  assert.equal(defender.health, 100);
  assert.ok(shooter.health < 100);
});

test("grenade ultimate creates five staggered physical charges", async (t) => {
  const { game, port } = await fixture(t),
    a = await client(port),
    p = game.players.get(a.id);
  Object.assign(p, { weapon: "grenade", ultimate: 100, ultUntil: 0 });
  assert.ok(game.activateUltimate(p));
  await until(() =>
    a.events.some((e) => e.type === "state" && e.throwables?.length === 5),
  );
  const snapshot = a.events.find(
    (e) => e.type === "state" && e.throwables?.length === 5,
  );
  assert.ok(snapshot.throwables.every((e) => e.kind === "grenade"));
  assert.equal(new Set(snapshot.throwables.map((e) => e.id)).size, 5);
});
