import test from "node:test";
import assert from "node:assert/strict";
import { roundController } from "../rounds.js";
const actor = (id, team, x = 0) => ({
  id,
  team,
  x,
  y: 0,
  z: 0,
  health: 100,
  inLobby: false,
  roundKills: 0,
  roundDeaths: 0,
});
test("rounds last 120 seconds or end when either team reaches 50 kills", () => {
  const r = roundController({ map: "training" }),
    a = actor("a", 0),
    b = actor("b", 1, 20),
    ally = actor("c", 0);
  r.start(10, [a, b, ally], "tdm");
  assert.equal(r.state.endsAt, 130);
  assert.equal(r.score(a, ally), false);
  for (let i = 0; i < 50; i++) r.score(a, b);
  r.tick(25, 0.016, [a, b]);
  assert.equal(r.state.phase, "intermission");
  assert.equal(r.state.winner, 0);
  assert.equal(r.state.reason, "KILL LIMIT");
  assert.equal(a.roundKills, 50);
  r.start(140, [a, b], "tdm");
  r.tick(260, 0, [a, b]);
  assert.equal(r.state.phase, "intermission");
  assert.equal(r.state.winner, null);
  assert.equal(a.roundKills, 0);
});
test("Secure captures, pauses while contested and awards the point leader at the timer", () => {
  const r = roundController({ map: "training" }),
    a = actor("a", 0),
    b = actor("b", 1, 20);
  r.start(0, [a, b], "secure");
  for (let i = 0; i < 70; i++) r.tick(i * 0.1, 0.1, [a, b]);
  assert.equal(r.state.owner, 0);
  assert.ok(r.state.points[0] > 1);
  b.x = 0;
  const points = r.state.points[0];
  for (let i = 0; i < 10; i++) r.tick(8 + i * 0.1, 0.1, [a, b]);
  assert.equal(r.state.contested, true);
  assert.equal(r.state.points[0], points);
  r.tick(120, 0, [a, b]);
  assert.equal(r.state.winner, 0);
  assert.equal(r.state.reason, "TIME LIMIT");
});
test("lobby players do not capture, score kills or accumulate reward participation", () => {
  const r = roundController({ map: "training" }),
    a = actor("a", 0),
    b = actor("b", 1, 20);
  a.inLobby = true;
  r.start(0, [b], "secure");
  for (let i = 0; i < 30; i++) r.tick(i, 0.1, [a, b]);
  assert.equal(r.state.owner, null);
  assert.equal(r.score(a, b), false);
  assert.ok(!r.state.participants.has("a"));
  assert.ok(r.state.participants.get("b").seconds > 0);
});

test("Bomb persists round wins and map until four wins; next-mode votes include Bomb", () => {
  const r = roundController({ map: "desert" });
  const players = [
    { id: "a", team: 0 },
    { id: "b", team: 1 },
  ];
  r.start(0, players, "bomb");
  for (let i = 0; i < 4; i++) {
    r.state.mapVotes.set("a", "depot");
    r.state.votes.set("a", "tdm");
    assert.equal(r.state.mapId, "desert");
    r.finish(i * 20 + 10, 1, "BOMB DEFUSED");
    assert.equal(r.snapshot(10).matchWins[1], i + 1);
    assert.equal(r.state.matchOver, i === 3);
    if (i < 3) {
      assert.equal(r.nextMode(), "bomb");
      r.start(i * 20 + 15, players, r.nextMode());
    }
  }
  assert.equal(r.nextMode(), "tdm");
  r.start(100, players, r.nextMode());
  assert.equal(r.state.mapId, "depot");
  assert.deepEqual(r.state.matchWins, [0, 0]);
  r.state.votes.set("a", "bomb");
  assert.equal(r.nextMode(), "bomb");
});

test("Secure score limit is objective-based and ignores the TDM kill limit", () => {
  const r = roundController({ map: "training", duration: 600 });
  const a = actor("a", 0),
    b = actor("b", 1, 20);
  r.start(0, [a, b], "secure");
  r.state.kills[0] = 50;
  r.tick(1, 0.1, [a, b]);
  assert.equal(r.state.phase, "active");
  r.state.points[1] = 150;
  r.tick(2, 0.1, [a, b]);
  assert.equal(r.state.reason, "SCORE LIMIT");
  assert.equal(r.state.winner, 1);
});
