import test from "node:test";
import assert from "node:assert/strict";
import { Match } from "../battle.js";
import { PIECES, blocked, COVER } from "../public/rules.js";
const capture = () => {
  const m = new Match("TEST", () => 0.5);
  m.people = { w: true, b: true };
  assert.ok(m.move("w", "e2", "e4"));
  assert.ok(m.move("b", "d7", "d5"));
  assert.ok(m.move("w", "e4", "d5"));
  return m;
};
test("legal moves and capture combat preserve the board until a duel is decided", () => {
  const m = capture();
  assert.equal(m.phase, "duel");
  assert.equal(m.chess.get("d5").color, "b");
  assert.equal(m.chess.get("e4").color, "w");
  assert.equal(m.duel.players.w.type, "p");
  assert.equal(m.move("b", "e7", "e5"), false);
  m.resolve("w");
  assert.equal(m.chess.get("d5").color, "w");
  assert.equal(m.chess.get("e4"), undefined);
  assert.equal(m.chess.turn(), "b");
});
test("defenders hold their piece and the attacking piece is removed on a lost duel", () => {
  const m = capture();
  m.resolve("b");
  assert.equal(m.chess.get("d5").color, "b");
  assert.equal(m.chess.get("e4"), undefined);
  assert.equal(m.chess.turn(), "b");
  assert.equal(m.phase, "board");
});
test("castling, en passant and automatic queen promotion use legal chess rules", () => {
  const m = new Match("T");
  m.people = { w: true, b: true };
  m.chess.load("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
  assert.ok(m.move("w", "e1", "g1"));
  assert.equal(m.chess.get("f1").type, "r");
  m.chess.load("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
  assert.ok(m.move("w", "e5", "d6"));
  m.resolve("w");
  assert.equal(m.chess.get("d5"), undefined);
  assert.equal(m.chess.get("d6").color, "w");
  m.chess.load("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  assert.ok(m.move("w", "a7", "a8"));
  assert.equal(m.chess.get("a8").type, "q");
});
test("an eliminated attacking king ends the match", () => {
  const m = new Match("T");
  m.people = { w: true, b: true };
  m.chess.load("4k3/8/8/8/8/8/4p3/4K3 w - - 0 1");
  assert.ok(m.move("w", "e1", "e2"));
  m.resolve("b");
  assert.equal(m.phase, "finished");
  assert.match(m.result, /Black wins/);
});
test("all six pieces have distinct loadouts; shots respect cover and magazines reload", () => {
  assert.equal(new Set(Object.values(PIECES).map((p) => p.gun)).size, 6);
  const m = capture();
  m.time = m.duel.start;
  const p = m.duel.players.w,
    q = m.duel.players.b;
  m.duel.arena.cover = COVER;
  p.x = q.x = 4;
  p.z = 10;
  q.z = -10;
  p.yaw = 0;
  m.shoot(p);
  assert.equal(q.health, 100);
  p.x = q.x = 8;
  p.nextFire = 0;
  m.shoot(p);
  assert.ok(q.health < 100);
  assert.ok(m.events.some((e) => e.type === "shot" && e.piece === "p"));
  p.ammo = 0;
  m.tick();
  assert.ok(p.reloadUntil > m.time);
  for (let i = 0; i < 90; i++) m.tick();
  assert.equal(p.ammo, PIECES.p.mag);
});
test("movement is bounded and stale inputs expire; timeout favors the healthier piece", () => {
  const m = capture();
  m.time = m.duel.start;
  const p = m.duel.players.w;
  m.input("w", { forward: 999, strafe: 999, yaw: NaN, pitch: Infinity });
  for (let i = 0; i < 800; i++) {
    m.input("w", { forward: 1, strafe: 1, yaw: 0 });
    m.tick();
  }
  assert.ok(!blocked(p.x, p.z, 0.4, m.duel.arena.cover, m.duel.arena.bounds));
  m.duel.players.w.health = 90;
  m.duel.players.b.health = 10;
  m.time = m.duel.end;
  m.tick();
  assert.equal(m.phase, "board");
  assert.equal(m.chess.get("d5").color, "w");
});
test("bot backfill plays board turns and moves around arena cover", () => {
  const m = new Match("T", () => 0.5);
  m.people.w = true;
  m.move("w", "e2", "e4");
  for (let i = 0; i < 100; i++) m.tick();
  assert.equal(m.chess.turn(), "w");
  const d = capture();
  d.people.b = null;
  for (let i = 0; i < 350; i++) d.tick();
  assert.ok(d.duel.players.b.z > -18);
});
test("each piece fires its own weapon with visible shot events and enforced fire rate", () => {
  for (const type of Object.keys(PIECES)) {
    const m = capture();
    m.time = m.duel.start;
    const p = m.duel.players.w,
      q = m.duel.players.b;
    p.type = type;
    p.ammo = PIECES[type].mag;
    m.duel.arena.cover = [];
    p.x = q.x = 8;
    p.z = 10;
    q.z = -10;
    p.yaw = 0;
    p.pitch = -0.025;
    m.shoot(p);
    assert.equal(p.ammo, PIECES[type].mag - 1);
    assert.equal(
      m.events.filter((e) => e.type === "shot").length,
      PIECES[type].pellets,
    );
    assert.ok(q.health < 100, type);
    m.shoot(p);
    assert.equal(p.ammo, PIECES[type].mag - 1);
  }
});
