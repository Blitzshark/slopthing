import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { Arena } from "../arena.js";
import { Navigation } from "../navigation.js";
import {
  makeMap,
  solid,
  simulate,
  move,
  profile,
  SPEED,
  TICK,
  WIDTH,
  HEIGHT,
  lineClear,
  CREATURES,
} from "../public/shared.js";
import { createGameServer } from "../server.js";
const temp = () => mkdtempSync(join(tmpdir(), "tag-test-"));
test("both map modes are seeded, connected and keep generators and spawn points clear", () => {
  const themes = new Set();
  for (const mode of ["tag", "lights"])
    for (let seed = 1; seed <= 9; seed++) {
      const map = makeMap(seed, mode);
      assert.deepEqual(map, makeMap(seed, mode));
      themes.add(map.theme);
      assert.ok(map.zones.length >= 6);
      const step = 20,
        cols = WIDTH / step,
        rows = HEIGHT / step,
        seen = new Set(),
        queue = [[2, 2]];
      for (let i = 0; i < queue.length; i++) {
        const [x, y] = queue[i];
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = x + dx,
            ny = y + dy,
            k = ny * cols + nx;
          if (
            nx < 1 ||
            ny < 1 ||
            nx >= cols ||
            ny >= rows ||
            seen.has(k) ||
            solid(nx * step, ny * step, map.walls, 20)
          )
            continue;
          seen.add(k);
          queue.push([nx, ny]);
        }
      }
      for (const p of [...map.spots, ...map.generators]) {
        assert.equal(solid(p.x, p.y, map.walls, 25), false);
        let reached = false;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if (
              seen.has(
                (Math.round(p.y / step) + dy) * cols +
                  Math.round(p.x / step) +
                  dx,
              )
            )
              reached = true;
        assert.ok(reached, `${mode} ${seed} unreachable ${p.x},${p.y}`);
      }
    }
  assert.equal(themes.size, 3);
});
test("shared movement normalizes diagonal speed, collides and spends sprint stamina without stopping movement", () => {
  const map = { walls: [{ x: 200, y: 50, w: 60, h: 400 }] },
    p = { x: 100, y: 100 };
  for (let i = 0; i < 60; i++) simulate(p, { x: 1, y: 0 }, TICK, map);
  assert.ok(p.x <= 182.01);
  assert.equal(solid(p.x, p.y, map.walls), false);
  const q = { x: 500, y: 500, stamina: 100 };
  simulate(q, { x: 1, y: 1, sprint: true }, 1, { walls: [] });
  assert.ok(Math.abs(Math.hypot(q.x - 500, q.y - 500) - SPEED * 1.45) < 0.01);
  assert.equal(q.stamina, 72);
  const slowed = { x: 500, y: 500, slow: 2, tetherSlow: 2 };
  simulate(slowed, { x: 1, y: 0 }, 1, { walls: [] });
  assert.ok(slowed.x > 500 && slowed.x < 500 + SPEED * 0.6);
  move(p, 5000, -5000, map);
  assert.ok(p.x >= 18 && p.x <= WIDTH - 18 && p.y >= 18 && p.y <= HEIGHT - 18);
});
test("navigation plans around walls and through doors instead of walking into them", () => {
  const map = { walls: [{ x: 300, y: 60, w: 80, h: 900 }] },
    nav = new Navigation(map),
    start = { x: 180, y: 300 },
    goal = { x: 500, y: 300 },
    path = nav.path(start, goal);
  assert.ok(path.length > 3);
  assert.ok(path.some((p) => p.y > 980));
  let prev = start;
  for (const p of path) {
    assert.ok(lineClear(prev, p, map, 20));
    prev = p;
  }
});
function duel(mode = "tag") {
  const a = new Arena({ bots: 0, seed: 123, mode });
  a.map = { ...makeMap(1, mode), walls: [], platformer: false };
  a.nav = new Navigation(a.map);
  const p = a.add({ name: "Hunter" }),
    q = a.add({ name: "Runner" });
  Object.assign(p, {
    x: 100,
    y: 100,
    tagged: mode === "tag",
    monster: mode === "lights",
    creature: mode === "lights" ? "wraith" : null,
    immune: 0,
    ax: 1,
    ay: 0,
  });
  Object.assign(q, {
    x: 200,
    y: 100,
    tagged: false,
    monster: false,
    immune: 0,
  });
  return { a, p, q };
}
test("tag passes once, rewards the passer and protects against instant tagbacks", () => {
  const { a, p, q } = duel();
  q.x = 130;
  a.tick();
  assert.equal(p.tagged, false);
  assert.equal(q.tagged, true);
  assert.equal(p.tags, 1);
  a.tick();
  assert.equal(q.tagged, true);
  q.ghost = 1;
  p.tagged = true;
  q.tagged = false;
  p.immune = 0;
  q.immune = 0;
  a.tick();
  assert.equal(p.tagged, true);
});
test("bot fillers and role assignment keep one hunter when a human leaves", () => {
  for (const mode of ["tag", "lights"]) {
    const a = new Arena({ mode, bots: 6, seed: 42 }),
      p = a.add({ name: "Human" });
    a.fillBots();
    assert.equal(a.players.size, 6);
    for (const q of a.players.values()) {
      q.tagged = mode === "tag" && q === p;
      q.monster = mode === "lights" && q === p;
    }
    a.remove(p.id);
    assert.equal(a.players.size, 6);
    assert.equal(
      [...a.players.values()].filter((p) => p.tagged || p.monster).length,
      1,
    );
  }
});
test("taser is a travelling shot, slows both players without stunning and breaks behind walls", () => {
  const { a, p, q } = duel("battle");
  a.attack(p.id);
  assert.equal(a.projectiles.length, 1);
  assert.equal(q.slow, 0);
  for (let i = 0; i < 8; i++) a.tick();
  assert.equal(a.tethers.length, 1);
  assert.ok(q.slow > 0);
  assert.ok(p.tetherSlow > 0);
  assert.ok(p.cooldown > 0);
  a.attack(p.id);
  assert.equal(a.projectiles.length, 0);
  a.map.walls = [{ x: 150, y: 0, w: 20, h: 250 }];
  a.tick();
  assert.equal(a.tethers.length, 0);
});
test("walls stop taser projectiles; friendly survivors cannot be tethered", () => {
  const { a, p, q } = duel("lights");
  p.monster = false;
  p.tagged = false;
  a.attack(p.id);
  for (let i = 0; i < 25; i++) a.tick();
  assert.equal(a.tethers.length, 0);
  const d = duel("battle");
  d.a.map.walls = [{ x: 150, y: 0, w: 20, h: 250 }];
  d.a.attack(d.p.id);
  for (let i = 0; i < 20; i++) d.a.tick();
  assert.equal(d.a.tethers.length, 0);
});
test("class ultimates require charge and decoys are real moving entities", () => {
  const { a, p, q } = duel("battle");
  a.ultimate(p.id);
  assert.equal(a.fields.length, 0);
  p.ultimate = 100;
  a.ultimate(p.id);
  assert.equal(p.ultimate, 0);
  assert.ok(p.chargeTime > 0);
  q.x = p.x + 60;
  a.tick();
  assert.ok(q.slow > 0);
  p.classId = "courier";
  p.chargeTime = 0;
  p.cooldown = 0;
  a.ability(p.id);
  assert.equal(a.decoys.length, 1);
  const x = a.decoys[0].x;
  a.tick();
  assert.ok(a.decoys[0].x > x);
  p.ultimate = 100;
  a.ultimate(p.id);
  assert.ok(p.dash > 0 && p.ghost > 0);
});
test("skill checks use server timing and proximity; failures alert only the creature", () => {
  const { a, p, q } = duel("lights"),
    g = a.generators[0];
  Object.assign(q, { x: g.x, y: g.y });
  a.interact(q.id);
  let c = a.checks.get(q.id);
  assert.ok(c);
  a.time = c.start + c.duration * c.target;
  a.skill(q.id);
  assert.equal(g.progress, 12.5);
  assert.equal(q.repairs, 1);
  a.interact(q.id);
  a.skill(q.id);
  assert.equal(g.progress, 7.5);
  assert.ok(a.snapshot(p.id).alert);
  assert.equal(a.snapshot(q.id).alert, null);
  q.x = 2300;
  q.y = 1500;
  a.interact(q.id);
  assert.equal(a.checks.has(q.id), false);
});
test("repairing all generators opens an exit and escaping resolves the team round", () => {
  const { a, p, q } = duel("lights");
  for (const g of a.generators) {
    Object.assign(q, { x: g.x, y: g.y });
    for (let i = 0; i < 8; i++) {
      a.interact(q.id);
      const c = a.checks.get(q.id);
      a.time = c.start + c.duration * c.target;
      a.skill(q.id);
    }
  }
  assert.equal(a.exitOpen, true);
  Object.assign(q, a.exit);
  a.interact(q.id);
  assert.equal(q.escaped, true);
  a.tick();
  assert.equal(a.phase, "results");
  assert.equal(a.result, "Survivors escaped");
});
test("creatures have distinct abilities, limited vision, attacks, and spectating never reveals distant enemies", () => {
  const { a, p, q } = duel("lights");
  Object.assign(p, { x: 100, y: 100 });
  Object.assign(q, { x: 1800, y: 1300 });
  assert.equal(
    a.snapshot(q.id).players.some((x) => x.id === p.id),
    false,
  );
  assert.equal(a.snapshot(q.id).roster.length, 2);
  assert.equal(a.snapshot(q.id).vision, 300);
  for (const type of Object.keys(CREATURES)) {
    p.creature = type;
    p.cooldown = 0;
    p.ultimate = 100;
    a.ability(p.id);
    assert.ok(p.cooldown > 0);
    a.ultimate(p.id);
    assert.equal(p.ultimate, 0);
  }
  assert.ok(a.blackout > 0 && a.reveal > 0 && p.dash > 0);
  q.x = p.x + 40;
  q.y = p.y;
  q.immune = 0;
  a.attack(p.id);
  assert.equal(q.hp, 2);
  q.hp = 1;
  q.immune = 0;
  p.attackCd = 0;
  a.attack(p.id);
  assert.equal(q.dead, true);
});
test("input floods cannot buy speed and stale input expires", () => {
  const { a, p } = duel();
  p.x = 500;
  p.y = 500;
  for (let i = 1; i <= 500; i++) a.input(p.id, { seq: i, x: 100, y: 0 });
  assert.equal(p.queue.length, 12);
  a.tick();
  assert.ok(p.x - 500 <= SPEED * 1.07 * TICK + 0.01);
  for (let i = 0; i < 60; i++) a.tick();
  const x = p.x;
  a.tick();
  assert.equal(p.x, x);
});
test("round reset clears class cooldowns, death and objectives, and randomizes the creature", () => {
  const a = new Arena({ mode: "lights", seed: 10 });
  const old = a.map.seed;
  for (const p of a.players.values()) {
    p.dead = true;
    p.cooldown = 10;
    p.escaped = true;
  }
  a.finish("Test");
  a.remaining = 0.001;
  a.tick();
  assert.equal(a.round, 2);
  assert.notEqual(a.map.seed, old);
  assert.equal(a.phase, "playing");
  assert.equal([...a.players.values()].filter((p) => p.monster).length, 1);
  assert.ok(
    [...a.players.values()].every(
      (p) => !p.dead && !p.escaped && p.cooldown === 0,
    ),
  );
});
test("survivor bots repair generators without bypassing timed checks", () => {
  const a = new Arena({ bots: 0, mode: "lights", seed: 88 }),
    hunter = a.add({ name: "Hunter" }),
    bot = a.add({ name: "Worker" }, true);
  hunter.monster = true;
  hunter.x = 80;
  hunter.y = 80;
  bot.monster = false;
  bot.immune = 0;
  Object.assign(bot, { x: a.generators[4].x, y: a.generators[4].y });
  for (let i = 0; i < 1200; i++) a.tick();
  assert.ok(bot.repairs > 0);
  assert.ok(a.generators.some((g) => g.progress > 0));
  assert.ok(a.events.some((e) => e.type === "repair"));
});
test("profiles sanitize markup and reject unknown cosmetics", () => {
  assert.deepEqual(
    profile({ name: "<Bob>\x00", color: "url(x)", cosmetic: "admin" }),
    { name: "Bob", color: "#a9f36b", cosmetic: "classic" },
  );
});
function wait(ws, type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Timed out: " + type)),
      4000,
    );
    const on = (data) => {
      const m = JSON.parse(data);
      if (m.type === type) {
        clearTimeout(timer);
        ws.off("message", on);
        resolve(m);
      }
    };
    ws.on("message", on);
  });
}
async function host(t, dir = temp()) {
  const game = createGameServer({ dataDir: dir });
  await new Promise((r) => game.server.listen(0, "127.0.0.1", r));
  t.after(() => game.close());
  return { game, url: `http://127.0.0.1:${game.server.address().port}`, dir };
}
async function post(url, path, data, cookie) {
  const response = await fetch(url + path, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(data),
  });
  return {
    response,
    data: await response.json(),
    cookie: response.headers.get("set-cookie")?.split(";")[0],
  };
}
test("accounts persist hashed passwords and sessions, log in case-insensitively and retain unlocks across restart", async (t) => {
  const { game, url, dir } = await host(t);
  const registered = await post(url, "/api/register", {
    username: "SavedRunner",
    password: "PasswordExample42",
  });
  assert.equal(registered.response.status, 200);
  assert.ok(registered.cookie);
  assert.ok(registered.response.headers.get("set-cookie").includes("HttpOnly"));
  assert.equal(registered.data.user.credits, 100);
  const wrong = await post(url, "/api/login", {
    username: "SavedRunner",
    password: "incorrect123",
  });
  assert.equal(wrong.response.status, 401);
  assert.equal(game.accounts.db.users.length, 1);
  const duplicate = await post(url, "/api/register", {
    username: "savedrunner",
    password: "PasswordExample42",
  });
  assert.equal(duplicate.response.status, 409);
  const invalid = await post(
    url,
    "/api/unlock",
    { classId: "__proto__" },
    registered.cookie,
  );
  assert.equal(invalid.response.status, 400);
  assert.equal(game.accounts.db.users[0].credits, 100);
  const anon = await post(url, "/api/unlock", { classId: "courier" });
  assert.equal(anon.response.status, 401);
  const unlocked = await post(
    url,
    "/api/unlock",
    { classId: "courier" },
    registered.cookie,
  );
  assert.equal(unlocked.data.user.credits, 0);
  assert.ok(unlocked.data.user.unlocked.includes("courier"));
  const socket = new WebSocket(url.replace("http", "ws"), {
    headers: { Cookie: registered.cookie },
  });
  const menuPacket = await wait(socket, "menu");
  assert.equal(menuPacket.progress.salt, undefined);
  assert.equal(menuPacket.progress.digest, undefined);
  const welcome = wait(socket, "welcome");
  socket.send(
    JSON.stringify({ type: "join", mode: "tag", name: "ForgedName" }),
  );
  const authPlayer = await welcome;
  assert.equal(game.arena.players.get(authPlayer.id).name, "SavedRunner");
  const returned = wait(socket, "menu");
  socket.send(JSON.stringify({ type: "leave" }));
  const back = await returned;
  assert.equal(back.progress.salt, undefined);
  assert.equal(back.progress.digest, undefined);
  socket.close();
  const second = createGameServer({ dataDir: dir });
  await new Promise((r) => second.server.listen(0, "127.0.0.1", r));
  t.after(() => second.close());
  const next = `http://127.0.0.1:${second.server.address().port}`,
    me = await (
      await fetch(next + "/api/me", { headers: { Cookie: registered.cookie } })
    ).json();
  assert.equal(me.user.name, "SavedRunner");
  assert.equal(me.user.classId, "courier");
  const login = await post(next, "/api/login", {
    username: "savedrunner",
    password: "PasswordExample42",
  });
  assert.equal(login.response.status, 200);
  assert.equal(
    readFileSync(join(dir, "tag-accounts.json"), "utf8").includes(
      "PasswordExample42",
    ),
    false,
  );
  assert.equal(
    readFileSync(join(dir, "tag-accounts.json"), "utf8").includes(
      login.cookie.split("=")[1],
    ),
    false,
  );
  await post(next, "/api/logout", {}, login.cookie);
  const out = await (
    await fetch(next + "/api/me", { headers: { Cookie: login.cookie } })
  ).json();
  assert.equal(out.user, null);
});
test("menu connections do not spawn; clients join shared modes, select unlocked classes and leave safely", async (t) => {
  const { game, url } = await host(t);
  const a = new WebSocket(url.replace("http", "ws")),
    b = new WebSocket(url.replace("http", "ws"));
  await Promise.all([wait(a, "menu"), wait(b, "menu")]);
  assert.equal(
    [...game.arena.players.values()].filter((p) => !p.bot).length,
    0,
  );
  let progress = wait(a, "progress");
  a.send(JSON.stringify({ type: "class", classId: "guard" }));
  await progress;
  progress = wait(a, "progress");
  a.send(JSON.stringify({ type: "unlock", classId: "courier" }));
  assert.equal((await progress).progress.credits, 0);
  const wa = wait(a, "welcome"),
    wb = wait(b, "welcome");
  a.send(JSON.stringify({ type: "join", mode: "tag", name: "A" }));
  b.send(JSON.stringify({ type: "join", mode: "tag", name: "B" }));
  const [pa, pb] = await Promise.all([wa, wb]);
  assert.equal(pa.map.seed, pb.map.seed);
  assert.equal(game.arena.players.get(pa.id).classId, null);
  const error = wait(a, "error");
  a.send(JSON.stringify({ type: "class", classId: "guard" }));
  await error;
  const menu = wait(a, "menu");
  a.send(JSON.stringify({ type: "leave" }));
  await menu;
  assert.equal(game.arena.players.has(pa.id), false);
  const lights = wait(a, "welcome");
  a.send(JSON.stringify({ type: "join", mode: "lights" }));
  assert.equal((await lights).mode, "lights");
  assert.equal(
    [...game.arenas.lights.players.values()].filter((p) => p.monster).length,
    1,
  );
  const pong = wait(b, "pong");
  b.send(JSON.stringify({ type: "ping", at: 123 }));
  assert.equal((await pong).at, 123);
  a.close();
  b.close();
});

test("battle damages, eliminates, respawns and ends at ten eliminations", () => {
  const { a, p, q } = duel("battle");
  p.immune = q.immune = 0;
  q.hp = 18;
  a.attack(p.id);
  for (let i = 0; i < 9; i++) a.tick();
  assert.equal(q.dead, true);
  assert.equal(p.kills, 1);
  assert.equal(q.deaths, 1);
  for (let i = 0; i < 190; i++) a.tick();
  assert.equal(q.dead, false);
  assert.equal(q.hp, 100);
  assert.ok(q.immune > 0);
  p.kills = 9;
  q.immune = 0;
  a.damage(p, q, 100, "projectile");
  assert.equal(a.phase, "results");
  assert.equal(a.winners[0].name, p.name);
});
test("riot shield charge pushes smoothly, deals one contact hit plus wall damage and stops at cover", () => {
  const { a, p, q } = duel("battle");
  a.map.walls = [{ x: 320, y: 30, w: 30, h: 400 }];
  p.immune = q.immune = 0;
  q.x = 160;
  p.ultimate = 100;
  a.ultimate(p.id);
  a.tick();
  assert.equal(q.hp, 55);
  assert.ok(q.knockX > 0);
  const start = q.x;
  for (let i = 0; i < 40; i++) a.tick();
  assert.ok(q.x > start);
  assert.equal(q.hp, 25);
  assert.ok(q.x <= 302.01);
  assert.ok(p.x <= 302.01);
  assert.equal(
    a.events.filter((e) => e.type === "shieldhit" && e.slam).length,
    1,
  );
});
test("riot shield blocks frontal projectiles but leaves the back exposed", () => {
  const { a, p, q } = duel("battle");
  p.immune = q.immune = 0;
  p.ultimate = 100;
  a.ultimate(p.id);
  const hp = p.hp;
  a.damage(q, p, 24, "projectile");
  assert.equal(p.hp, hp);
  q.x = p.x - 100;
  a.damage(q, p, 24, "projectile");
  assert.equal(p.hp, hp - 24);
});

test("battle creates side-view platforms with safe grounded spawns", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const m = makeMap(seed, "battle");
    assert.equal(m.platformer, true);
    assert.ok(m.platforms.length >= 10);
    for (const spot of m.spots) {
      const platform = m.platforms.find((p) => p.id === spot.platformId) || {
        y: 1480,
      };
      assert.equal(spot.y + 18, platform.y);
      assert.equal(solid(spot.x, spot.y, m.walls), false);
    }
  }
});
test("classes are unavailable outside battle, including forged class requests on game actions", () => {
  for (const mode of ["tag", "lights"]) {
    const a = new Arena({ bots: 0, mode }),
      p = a.add({ classId: "courier" });
    assert.equal(p.classId, null);
    p.monster = false;
    p.classId = "guard";
    p.ultimate = 100;
    a.attack(p.id);
    a.ultimate(p.id);
    a.ability(p.id);
    assert.equal(a.projectiles.length, 0);
    assert.equal(a.decoys.length, 0);
    assert.equal(p.chargeTime, 0);
  }
});
test("tag pickups are selected per round, collected once, consumed and respawned", () => {
  const { a, p, q } = duel();
  p.immune = q.immune = 10;
  a.pickups = [{ id: "test", x: p.x, y: p.y, type: "shield", respawn: 0 }];
  assert.equal(a.powers.length, 3);
  a.tick();
  assert.equal(p.power, "shield");
  assert.ok(a.pickups[0].respawn > 8);
  a.attack(p.id);
  assert.equal(p.power, null);
  assert.equal(p.shield, 3);
  a.attack(p.id);
  assert.equal(a.projectiles.length, 0);
  p.power = "blink";
  p.ax = 1;
  p.ay = 0;
  a.map.walls = [{ x: p.x + 100, y: 0, w: 20, h: 800 }];
  const x = p.x;
  a.attack(p.id);
  assert.ok(p.x < x + 100);
  a.pickups[0].respawn = 0.001;
  a.tick();
  assert.equal(a.pickups[0].respawn, 0);
  assert.ok(a.powers.includes(a.pickups[0].type));
});

test("platform physics supports jumping, gravity, one-way landing and dropping without falling through the floor", () => {
  const map = makeMap(7, "battle"),
    platform = map.platforms[0],
    p = {
      x: platform.x + 120,
      y: platform.y - 18,
      vy: 0,
      grounded: true,
      groundId: platform.id,
      stamina: 100,
    };
  simulate(p, { x: 0, jump: true }, TICK, map);
  assert.ok(p.vy < 0);
  const top = p.y;
  for (let i = 0; i < 8; i++) simulate(p, { x: 0, jump: true }, TICK, map);
  assert.ok(p.y < top);
  for (let i = 0; i < 70; i++) simulate(p, { x: 0, jump: true }, TICK, map);
  assert.ok(p.grounded);
  assert.equal(p.y, platform.y - 18);
  simulate(p, { drop: true }, TICK, map);
  assert.ok(p.y > platform.y - 18);
  assert.equal(p.grounded, false);
  for (let i = 0; i < 100; i++) simulate(p, { x: 0 }, TICK, map);
  assert.equal(p.groundId, "floor");
  const y = p.y;
  simulate(p, { drop: true }, TICK, map);
  assert.equal(p.y, y);
});
test("platform jump edges prevent automatic bouncing and movement does not become flight", () => {
  const map = makeMap(4, "battle"),
    p = {
      x: 100,
      y: 1462,
      grounded: true,
      groundId: "floor",
      vy: 0,
      stamina: 100,
    };
  for (let i = 0; i < 100; i++)
    simulate(p, { jump: true, y: -1, x: 0 }, TICK, map);
  assert.equal(p.grounded, true);
  assert.equal(p.y, 1462);
  simulate(p, { jump: false }, TICK, map);
  simulate(p, { jump: true }, TICK, map);
  assert.ok(p.vy < 0);
});
