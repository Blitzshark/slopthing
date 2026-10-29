import { randomUUID } from "node:crypto";
export const MODES = { tdm: "TEAM DEATHMATCH", secure: "SECURE" };
export function roundController({
  duration = 120,
  killLimit = 50,
  intermission = 8,
} = {}) {
  const r = {
    id: randomUUID(),
    number: 0,
    phase: "idle",
    mode: "tdm",
    started: 0,
    endsAt: 0,
    nextAt: 0,
    kills: [0, 0],
    points: [0, 0],
    control: 0,
    owner: null,
    contested: false,
    winner: null,
    reason: "",
    destroyed: false,
    nuke: null,
    participants: new Map(),
    votes: new Map(),
  };
  function start(time, players, mode) {
    Object.assign(r, {
      id: randomUUID(),
      number: r.number + 1,
      phase: "active",
      mode: MODES[mode] ? mode : r.mode,
      started: time,
      endsAt: time + duration,
      nextAt: 0,
      kills: [0, 0],
      points: [0, 0],
      control: 0,
      owner: null,
      contested: false,
      winner: null,
      reason: "",
      destroyed: false,
      nuke: null,
      participants: new Map(),
    });
    for (const p of players) {
      p.roundKills = 0;
      p.roundDeaths = 0;
      p.nukeUsed = false;
      p.ultimate = 0;
      r.participants.set(p.id, {
        id: p.id,
        accountId: p.accountId || null,
        joined: time,
        seconds: 0,
        team: p.team,
      });
    }
    return r;
  }
  function join(p, time) {
    if (!r.participants.has(p.id))
      r.participants.set(p.id, {
        id: p.id,
        accountId: p.accountId || null,
        joined: time,
        seconds: 0,
        team: p.team,
      });
  }
  function finish(time, winner, reason) {
    if (r.phase !== "active") return false;
    r.phase = "intermission";
    r.winner = winner;
    r.reason = reason;
    r.nextAt = time + intermission;
    r.nuke = null;
    return true;
  }
  function score(killer, victim) {
    if (
      r.phase !== "active" ||
      killer.inLobby ||
      victim.inLobby ||
      killer.team === victim.team ||
      killer.kind ||
      victim.kind
    )
      return false;
    r.kills[killer.team]++;
    killer.roundKills = (killer.roundKills || 0) + 1;
    victim.roundDeaths = (victim.roundDeaths || 0) + 1;
    return true;
  }
  function tick(time, dt, players) {
    if (r.phase !== "active") return;
    for (const p of players)
      if (!p.inLobby) {
        join(p, time);
        const entry = r.participants.get(p.id);
        entry.seconds += dt;
        entry.accountId = p.accountId || entry.accountId;
      }
    if (r.mode === "secure") {
      const near = players.filter(
          (p) =>
            !p.inLobby && p.health > 0 && Math.hypot(p.x, p.z) < 7 && p.y < 3,
        ),
        teams = new Set(near.map((p) => p.team));
      r.contested = teams.size > 1;
      if (teams.size === 1) {
        const team = [...teams][0];
        r.control = Math.max(
          -1,
          Math.min(1, r.control + ((team === 0 ? -1 : 1) * dt) / 5),
        );
        if (r.control <= -1) r.owner = 0;
        else if (r.control >= 1) r.owner = 1;
        else r.owner = null;
      }
      if (r.owner !== null && !r.contested) r.points[r.owner] += dt;
    }
    if (r.kills.some((k) => k >= killLimit))
      return finish(time, r.kills[0] >= killLimit ? 0 : 1, "KILL LIMIT");
    if (time >= r.endsAt) {
      const scores = r.mode === "secure" ? r.points.map(Math.floor) : r.kills;
      return finish(
        time,
        scores[0] === scores[1] ? null : scores[0] > scores[1] ? 0 : 1,
        "TIME LIMIT",
      );
    }
  }
  function nextMode() {
    const totals = { tdm: 0, secure: 0 };
    for (const m of r.votes.values()) if (MODES[m]) totals[m]++;
    return totals.secure > totals.tdm
      ? "secure"
      : totals.tdm > totals.secure
        ? "tdm"
        : r.mode;
  }
  function snapshot(time) {
    return {
      id: r.id,
      number: r.number,
      phase: r.phase,
      mode: r.mode,
      remaining: Math.max(0, r.endsAt - time),
      intermission: Math.max(0, r.nextAt - time),
      kills: r.kills,
      points: r.points.map(Math.floor),
      control: r.control,
      owner: r.owner,
      contested: r.contested,
      winner: r.winner,
      reason: r.reason,
      destroyed: r.destroyed,
      nuke: r.nuke
        ? { ...r.nuke, remaining: Math.max(0, r.nuke.at - time) }
        : null,
      killLimit,
      duration,
    };
  }
  return { state: r, start, join, finish, score, tick, nextMode, snapshot };
}
