import { randomUUID } from "node:crypto";
import {
  ARENA,
  roundPhase,
  partyInput,
  move,
  GAMES,
  gamePoint,
  zonePoint,
  hazards,
  colorRound,
  tileColor,
  reactionTiming,
} from "./public/shared.js";
export function gameRoom({ onFinish = () => {} } = {}) {
  let round = null;
  function snapshot() {
    if (!round) return null;
    return {
      id: round.game.id,
      roundId: round.roundId,
      created: round.created,
      start: round.start,
      end: round.end,
      results: round.results,
      players: [...round.members.values()].map((p) => ({
        id: p.id,
        name: p.name,
        score: Math.round(p.score),
        progress: p.progress,
        alive: p.alive,
        collected: p.collected,
        ready: p.ready,
        coins: p.coins || 0,
        rank: p.rank || null,
      })),
    };
  }
  function join(p, id, now) {
    const game = GAMES.find((g) => g.id === id);
    if (!game) throw Error("Unknown game.");
    if (round && now < round.end) {
      if (round.game.id !== id)
        throw Error(
          "A game is already running. Join it or wait for the next round.",
        );
      if (now > round.start - 6000)
        throw Error("Round already started. Join the next round.");
    } else
      round = {
        game,
        roundId: randomUUID(),
        created: now,
        start: now + 15000,
        end: now + 15000 + game.duration * 1000,
        members: new Map(),
        results: false,
      };
    if (!round.members.has(p.id))
      round.members.set(p.id, {
        id: p.id,
        name: p.username,
        score: 0,
        progress: game.type === "sprint" ? 1 : 0,
        alive: true,
        lastHit: 0,
        lastRound: -1,
        collected: [],
        ready: false,
        activeTime: 0,
        accountId: p.accountId,
      });
    const slot = [...round.members.keys()].indexOf(p.id);
    p.x = game.type === "sprint" ? ARENA.x - 14 : ARENA.x - 9 + (slot % 6) * 3;
    p.z =
      ARENA.z +
      (game.type === "reaction"
        ? 0
        : game.type === "sprint"
          ? -6 + (slot % 6) * 2
          : 12);
    p.party = true;
    p.vx = 0;
    p.vz = 0;
    p.input = {};
    return snapshot();
  }
  function leave(id) {
    round?.members.delete(id);
    if (round && !round.members.size) round = null;
  }
  function action(p, now) {
    if (
      !round ||
      now < round.start ||
      now > round.end ||
      round.game.type !== "reaction"
    )
      return;
    const m = round.members.get(p.id);
    if (!m || Math.abs(p.x - ARENA.x) > 20 || Math.abs(p.z - ARENA.z) > 20)
      return;
    const timing = reactionTiming(round.game, (now - round.start) / 1000);
    if (m.lastRound === timing.round) return;
    m.lastRound = timing.round;
    m.score += timing.go
      ? Math.max(5, 100 - Math.floor((timing.within - timing.goAt) * 100))
      : -25;
  }
  function tick(players, now, dt) {
    if (!round) return;
    if (now >= round.end) {
      if (!round.results) {
        const sorted = [...round.members.values()].sort(
          (a, b) => b.score - a.score,
        );
        for (const member of sorted) {
          member.rank = 1 + sorted.findIndex((p) => p.score === member.score);
          member.coins =
            member.score > 0 && member.activeTime >= 5
              ? 10 +
                (member.rank === 1
                  ? 20
                  : member.rank === 2
                    ? 10
                    : member.rank === 3
                      ? 5
                      : 0)
              : 0;
        }
        onFinish({ roundId: round.roundId, players: sorted });
        round.results = true;
      }
      for (const member of round.members.values()) {
        const p = players.get(member.id);
        if (p) p.party = false;
      }
      return;
    }
    if (
      now < round.start &&
      now >= round.created + 4000 &&
      round.start - now > 3000 &&
      round.members.size &&
      [...round.members.values()].every((p) => p.ready)
    ) {
      round.start = now + 3000;
      round.end = round.start + round.game.duration * 1000;
    }
    if (now < round.start) return;
    const g = round.game,
      e = (now - round.start) / 1000;
    for (const m of round.members.values()) {
      const p = players.get(m.id);
      if (!p || !m.alive) continue;
      const inside =
        Math.abs(p.x - ARENA.x) < 20 && Math.abs(p.z - ARENA.z) < 20;
      if (!inside) continue;
      m.activeTime += dt;
      const near = (point, r = 2) =>
        Math.hypot(p.x - point.x, p.z - point.z) < r;
      if (g.type === "coin") {
        const index = Array.from({ length: 12 }, (_, i) => i).find(
          (i) => !m.collected.includes(i) && near(gamePoint(g, i)),
        );
        if (index !== undefined) {
          m.collected.push(index);
          m.progress++;
          m.score += 10;
          if (m.collected.length === 12) m.collected = [];
        }
      }
      if (g.type === "checkpoint") {
        if (near(gamePoint(g, m.progress))) {
          m.progress++;
          m.score += 20;
        }
      }
      if (g.type === "memory" && e >= 6 && m.progress < 5) {
        if (near(gamePoint(g, m.progress))) {
          m.progress++;
          m.score += 25;
        } else if (
          now - m.lastHit > 1200 &&
          Array.from({ length: 5 }, (_, i) => i).some(
            (i) => i !== m.progress && near(gamePoint(g, i)),
          )
        ) {
          m.score = Math.max(0, m.score - 10);
          m.lastHit = now;
        }
      }
      if (g.type === "zone" && near(zonePoint(g, e), 3.5)) m.score += dt * 10;
      if (g.type === "survival") {
        if (hazards(g, e).some((h) => near(h, 1.2)) && now - m.lastHit > 1200) {
          m.lastHit = now;
          m.score = Math.max(0, m.score - 20);
          m.progress++;
          if (m.progress >= 3) m.alive = false;
        }
        if (m.alive) m.score += dt * 3;
      }
      if (g.type === "color") {
        const c = colorRound(g, e);
        if (c.checking && c.round !== m.lastRound) {
          m.lastRound = c.round;
          if (tileColor(p.x, p.z) === c.color) m.score += 30;
          else m.score = Math.max(0, m.score - 15);
        }
      }
      if (g.type === "sprint") {
        if (Math.abs(p.x - (ARENA.x + (m.progress % 2 ? 14 : -14))) < 2.5) {
          m.progress++;
          m.score += 15;
        }
      }
      if (g.type === "orbit") {
        const angle = e * 0.4 * g.difficulty;
        if (
          near(
            {
              x: ARENA.x + Math.cos(angle) * 12,
              z: ARENA.z + Math.sin(angle) * 12,
            },
            3,
          )
        )
          m.score += dt * 12;
      }
    }
  }
  function member(id) {
    return round?.members.has(id) && !round.results
      ? {
          game: round.game,
          phase: roundPhase(round, Date.now()),
          player: round.members.get(id),
          start: round.start,
          end: round.end,
        }
      : null;
  }
  function ready(id) {
    const m = round?.members.get(id);
    if (m) m.ready = true;
  }
  function control(p, input, dt, now) {
    const m = round?.members.get(p.id);
    if (!m || round.results) {
      p.party = false;
      return false;
    }
    p.party = true;
    if (roundPhase(round, now) !== "play" || !m.alive) {
      p.vx = 0;
      p.vz = 0;
      return true;
    }
    move(p, partyInput(input, round.game.type), 0, dt);
    p.x = Math.max(ARENA.x - 19, Math.min(ARENA.x + 19, p.x));
    p.z = Math.max(ARENA.z - 19, Math.min(ARENA.z + 19, p.z));
    if (Math.hypot(p.vx || 0, p.vz || 0) > 0.2)
      p.yaw = Math.atan2(-p.vx, -p.vz);
    return true;
  }
  return { join, leave, action, tick, snapshot, member, ready, control };
}
