import { chooseWeather } from "./public/weather.js";
import { randomUUID } from "node:crypto";
import { MAPS, mapInfo } from "./public/maps.js";
export const MODES = { bomb: "BOMB", tdm: "TEAM DEATHMATCH", secure: "SECURE" };
export function roundController({
  duration = 120,
  killLimit = 50,
  intermission = 12,
  map = "depot",
} = {}) {
  const r = {
    weather: chooseWeather(map),
    mapId: MAPS[map] ? map : "depot",
    mapVotes: new Map(),
    bomb: null,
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
    matchWins: [0, 0],
    matchRound: 0,
    matchOver: false,
  };
  function start(time, players, mode) {
    const continuing =
      r.number > 0 && r.mode === "bomb" && mode === "bomb" && !r.matchOver;
    const selectedMap = continuing ? r.mapId : nextMap();
    if (!continuing) {
      r.matchWins = [0, 0];
      r.matchRound = 0;
    }
    r.matchRound++;
    r.matchOver = false;
    Object.assign(r, {
      id: randomUUID(),
      number: r.number + 1,
      phase: "active",
      mode: MODES[mode] ? mode : r.mode,
      mapId: selectedMap,
      weather: chooseWeather(selectedMap),
      bomb: {
        carrier: players.find((p) => p.team === 0)?.id || null,
        dropped: null,
        site: null,
        plantedAt: 0,
        plantProgress: 0,
        defuseProgress: 0,
        actor: null,
        armed: false,
      },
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
    if (!continuing) {
      r.mapVotes.clear();
      r.votes.clear();
    }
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
    if (r.mode === "bomb" && winner !== null) r.matchWins[winner]++;
    r.matchOver = r.mode !== "bomb" || r.matchWins.some((n) => n >= 4);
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
    if (r.mode === "bomb") {
      const bomb = r.bomb,
        alive = players.filter((p) => !p.inLobby && p.health > 0),
        attackers = alive.filter((p) => p.team === 0),
        defenders = alive.filter((p) => p.team === 1);
      const carrier = alive.find((p) => p.id === bomb.carrier);
      if (!bomb.armed && !carrier) {
        const previous = players.find((p) => p.id === bomb.carrier);
        if (previous) bomb.dropped = { x: previous.x, z: previous.z };
        bomb.carrier = null;
        if (!bomb.dropped && attackers.length) bomb.carrier = attackers[0].id;
        else if (bomb.dropped) {
          const pickup = attackers.find(
            (p) => Math.hypot(p.x - bomb.dropped.x, p.z - bomb.dropped.z) < 2,
          );
          if (pickup) {
            bomb.carrier = pickup.id;
            bomb.dropped = null;
          }
        }
      }
      const sites = mapInfo(r.mapId).sites;
      if (!bomb.armed) {
        const planter = alive.find(
          (p) =>
            p.id === bomb.carrier &&
            p.interact &&
            p.grounded !== false &&
            Math.hypot(p.vx || 0, p.vz || 0) < 1.2 &&
            sites.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 4),
        );
        if (planter) {
          bomb.actor = planter.id;
          bomb.plantProgress += dt;
          if (bomb.plantProgress >= 3) {
            bomb.armed = true;
            bomb.plantedAt = time;
            bomb.site = sites.find(
              ([x, z]) => Math.hypot(planter.x - x, planter.z - z) < 4,
            );
            bomb.carrier = null;
            bomb.actor = null;
          }
        } else {
          bomb.plantProgress = 0;
          bomb.actor = null;
        }
      } else {
        const defuser = defenders.find(
          (p) =>
            p.interact &&
            Math.hypot(p.x - bomb.site[0], p.z - bomb.site[1]) < 3 &&
            Math.hypot(p.vx || 0, p.vz || 0) < 1.2,
        );
        if (defuser) {
          if (bomb.actor !== defuser.id) bomb.defuseProgress = 0;
          bomb.actor = defuser.id;
          bomb.defuseProgress += dt;
          if (bomb.defuseProgress >= 5) return finish(time, 1, "BOMB DEFUSED");
        } else {
          bomb.defuseProgress = 0;
          bomb.actor = null;
        }
        if (time >= bomb.plantedAt + 40)
          return finish(time, 0, "BOMB DETONATED");
      }
      if (
        players.some((p) => p.team === 0) &&
        players.some((p) => p.team === 1)
      ) {
        if (!defenders.length) return finish(time, 0, "DEFENDERS ELIMINATED");
        if (!attackers.length && !bomb.armed)
          return finish(time, 1, "ATTACKERS ELIMINATED");
      }
      if (time >= r.endsAt && !bomb.armed) return finish(time, 1, "TIME LIMIT");
      return;
    }
    if (r.mode === "secure") {
      const near = players.filter(
          (p) =>
            !p.inLobby &&
            p.health > 0 &&
            Math.hypot(
              p.x - mapInfo(r.mapId).secure[0],
              p.z - mapInfo(r.mapId).secure[1],
            ) < 7 &&
            p.y < 3,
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
    if (r.mode === "secure" && r.points.some((n) => n >= 150))
      return finish(time, r.points[0] >= 150 ? 0 : 1, "SCORE LIMIT");
    if (r.mode === "tdm" && r.kills.some((k) => k >= killLimit))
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
    if (r.mode === "bomb" && !r.matchOver && r.number > 0) return "bomb";
    const totals = Object.fromEntries(
      Object.keys(MODES).map((mode) => [mode, 0]),
    );
    for (const m of r.votes.values()) if (MODES[m]) totals[m]++;
    return Object.keys(MODES).sort(
      (a, b) =>
        totals[b] - totals[a] || (a === r.mode ? -1 : b === r.mode ? 1 : 0),
    )[0];
  }
  function nextMap() {
    const counts = new Map();
    for (const id of r.mapVotes.values())
      if (MAPS[id]) counts.set(id, (counts.get(id) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || r.mapId;
  }
  function snapshot(time) {
    return {
      mapId: r.mapId,
      weather: r.weather,
      mapVotes: Object.fromEntries(
        Object.keys(MAPS).map((id) => [
          id,
          [...r.mapVotes.values()].filter((v) => v === id).length,
        ]),
      ),
      bomb:
        r.mode === "bomb" && r.bomb
          ? {
              ...r.bomb,
              remaining: r.bomb.armed
                ? Math.max(0, 40 - (time - r.bomb.plantedAt))
                : 0,
            }
          : null,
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
      scoreTarget: 150,
      matchWins: [...r.matchWins],
      matchRound: r.matchRound,
      matchOver: r.matchOver,
      roundTarget: 4,
      duration,
    };
  }
  return {
    state: r,
    start,
    join,
    finish,
    score,
    tick,
    nextMode,
    nextMap,
    snapshot,
  };
}
