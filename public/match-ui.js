import { drawMap } from "./radar.js";
import { MAPS } from "./maps.js";
import { ULTIMATES } from "./ultimates.js";
export const spectatorTargets = (players, selfId) =>
  players.filter((p) => p.id !== selfId && !p.inLobby && p.health > 0);
export function createMatchUI({ send, onJoin, onLobby, keyLabel }) {
  const $ = (id) => document.getElementById(id);
  let snapshot = {
      phase: "idle",
      mode: "tdm",
      kills: [0, 0],
      points: [0, 0],
      remaining: 120,
    },
    players = [],
    self = {},
    received = 0,
    target = null,
    cameraMode = "third",
    preferred = "tdm";
  function targets() {
    return spectatorTargets(players, self.id);
  }
  function isSpectating() {
    return (
      !!self.spectating ||
      (!self.inLobby && (self.health <= 0 || snapshot.phase === "intermission"))
    );
  }
  function selectValid() {
    const list = targets();
    if (!list.some((p) => p.id === target)) target = list[0]?.id || null;
    return list;
  }
  function cycle(delta) {
    const list = selectValid();
    if (list.length)
      target =
        list[
          (list.findIndex((p) => p.id === target) + delta + list.length) %
            list.length
        ].id;
  }
  $("spectate-prev").onclick = () => cycle(-1);
  $("spectate-next").onclick = () => cycle(1);
  $("spectate-camera").onclick = () =>
    (cameraMode = cameraMode === "first" ? "third" : "first");
  $("spectate-player").onchange = (e) => (target = e.target.value);
  $("join-round").onclick = () => {
    send({ type: "join", mode: preferred });
    onJoin();
  };
  $("leave-round").onclick = () => {
    send({ type: "lobby" });
    onLobby();
  };
  for (const mode of ["tdm", "secure", "bomb"])
    $("mode-" + mode).onclick = () => {
      preferred = mode;
      send({ type: "vote", mode });
    };
  $("spectate-match").onclick = () =>
    send({ type: "spectate", enabled: !self.spectating });
  $("launch-nuke").onclick = () => send({ type: "nuke" });
  $("activate-ultimate").onclick = () => send({ type: "ultimate" });
  let votedMap = null;
  for (const container of [$("map-vote"), $("result-map-vote")])
    for (const [id, map] of Object.entries(MAPS).filter(
      ([id]) => id !== "training",
    )) {
      const b = document.createElement("button");
      b.dataset.map = id;
      b.title = map.description;
      const preview = document.createElement("canvas"),
        name = document.createElement("span");
      preview.width = 100;
      preview.height = 62;
      drawMap(preview.getContext("2d"), id, 100, 62);
      name.textContent = map.name;
      b.append(preview, name);
      b.onclick = () => {
        votedMap = id;
        send({ type: "map-vote", map: id });
      };
      container.append(b);
    }
  function update(round, list, local, now) {
    snapshot = round || snapshot;
    players = list;
    self = local;
    received = now;
    const choices = selectValid(),
      select = $("spectate-player");
    const signature = choices
      .map((p) => p.id + ":" + p.username + ":" + p.team)
      .join("|");
    if (select.dataset.signature !== signature) {
      select.dataset.signature = signature;
      select.replaceChildren();
      for (const p of choices) {
        const option = document.createElement("option");
        option.value = p.id;
        option.textContent = `${p.team === 0 ? "BLUE" : "RED"} · ${p.username}`;
        select.append(option);
      }
    }
    select.value = target || "";
  }
  function render(now, weapon) {
    const spectating = isSpectating(),
      watch = targets().find((p) => p.id === target);
    document.body.classList.toggle("lobby", !!self.inLobby);
    document.body.classList.toggle("spectating", spectating);
    $("lobby-panel").hidden = !self.inLobby;
    $("spectate-match").textContent = self.spectating
      ? "BACK TO TRAINING"
      : "SPECTATE MATCH";
    $("spectator-panel").hidden = !spectating;
    $("leave-round").hidden = !!self.inLobby;
    const time =
      snapshot.phase === "active"
        ? Math.max(0, snapshot.remaining - (now - received))
        : snapshot.phase === "idle"
          ? snapshot.duration || 120
          : 0;
    const seconds = Math.ceil(time);
    $("round-time").textContent =
      `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    $("round-mode").textContent =
      snapshot.mode === "bomb"
        ? "BOMB"
        : snapshot.mode === "secure"
          ? "SECURE"
          : "TEAM DEATHMATCH";
    $("blue-score").hidden = $("red-score").hidden =
      !!self.inLobby && !self.spectating;
    $("blue-score").textContent =
      snapshot.mode === "bomb"
        ? snapshot.matchWins?.[0] || 0
        : snapshot.mode === "secure"
          ? snapshot.points?.[0] || 0
          : snapshot.kills?.[0] || 0;
    $("red-score").textContent =
      snapshot.mode === "bomb"
        ? snapshot.matchWins?.[1] || 0
        : snapshot.mode === "secure"
          ? snapshot.points?.[1] || 0
          : snapshot.kills?.[1] || 0;
    $("round-condition").textContent =
      snapshot.mode === "bomb"
        ? `ROUND ${snapshot.matchRound || 1} · FIRST TO ${snapshot.roundTarget || 4} ROUNDS · ONE LIFE`
        : snapshot.mode === "secure"
          ? `HOLD THE ZONE · FIRST TO ${snapshot.scoreTarget || 150} POINTS`
          : `2 MINUTES · FIRST TO ${snapshot.killLimit || 50} TEAM KILLS`;
    $("lobby-mode").textContent =
      snapshot.phase === "active"
        ? `CURRENT: ${snapshot.mode === "bomb" ? "BOMB" : snapshot.mode === "secure" ? "SECURE" : "TEAM DEATHMATCH"}`
        : "CHOOSE THE NEXT MODE";
    for (const mode of ["tdm", "secure", "bomb"])
      $("mode-" + mode).classList.toggle("selected", mode === preferred);
    const names = { tdm: "TEAM DEATHMATCH", secure: "SECURE", bomb: "BOMB" };
    $("join-round").textContent =
      snapshot.phase === "active"
        ? "JOIN " + names[snapshot.mode]
        : "START " + names[preferred];
    $("mode-help").textContent = {
      tdm: "Next mode vote: Team Deathmatch. Two minutes or 50 team kills. Respawn with three random guns.",
      secure:
        "Next mode vote: Secure. Hold the marked zone. First to 150 points or highest score at time limit.",
      bomb: "Next mode vote: Bomb. Attackers hold E at A/B to plant; defenders hold E to defuse. One life per round. First team to four round wins.",
    }[preferred];
    $("spectator-name").textContent = watch
      ? `${watch.username} · ${watch.health} HP · ${watch.roundKills || 0} KILLS`
      : "WAITING FOR PLAYERS";
    $("spectate-camera").textContent =
      cameraMode === "first" ? "FIRST PERSON" : "THIRD PERSON";
    $("spectator-help").textContent =
      `${keyLabel("spectatePrev")} / ${keyLabel("spectateNext")} SWITCH · ${keyLabel("spectateCamera")} CAMERA`;
    const ultimate = ULTIMATES[weapon],
      meter = Math.floor(self.ultimate || 0);
    $("open-gunsmith").disabled = !self.inLobby && snapshot.phase === "active";
    $("open-gunsmith").title = self.inLobby
      ? "Edit saved weapon builds"
      : "Return to lobby to edit builds";
    $("map-label").textContent =
      (MAPS[snapshot.mapId]?.name || "") +
      (snapshot.weather ? " · " + snapshot.weather.label : "");
    for (const b of document.querySelectorAll("[data-map]")) {
      b.classList.toggle("selected", b.dataset.map === votedMap);
      b.querySelector("span").textContent =
        MAPS[b.dataset.map].name +
        " · " +
        (snapshot.mapVotes?.[b.dataset.map] || 0);
    }
    const bomb = snapshot.bomb;
    $("bomb-status").hidden =
      (self.inLobby && !self.spectating) ||
      snapshot.mode !== "bomb" ||
      snapshot.phase !== "active";
    $("bomb-status").textContent = !bomb
      ? ""
      : bomb.armed
        ? `BOMB PLANTED · ${Math.max(0, bomb.remaining - (now - received)).toFixed(1)}s · ${Math.round((bomb.defuseProgress / 5) * 100)}% DEFUSED`
        : bomb.plantProgress > 0
          ? `PLANTING · ${Math.round((bomb.plantProgress / 3) * 100)}%`
          : bomb.carrier === self.id
            ? `BOMB CARRIER · HOLD ${keyLabel("interact")} AT A OR B TO PLANT`
            : self.team === 0
              ? "ATTACK · ESCORT THE BOMB CARRIER"
              : "DEFEND A / B · HOLD " +
                keyLabel("interact") +
                " NEAR PLANTED BOMB TO DEFUSE";
    $("ultimate-name").textContent = ultimate?.name || "ULTIMATE";
    $("ultimate-fill").style.width = meter + "%";
    $("ultimate-key").textContent =
      `${keyLabel("ultimate")} · ${self.power ? "ACTIVE" : meter >= 100 ? "READY" : meter + "%"}`;
    $("ultimate-description").textContent = ultimate?.description || "";
    $("activate-ultimate").disabled =
      !!self.inLobby ||
      self.health <= 0 ||
      snapshot.phase !== "active" ||
      meter < 100 ||
      !!self.power;
    $("ultimate-state").textContent = self.power
      ? `${ULTIMATES[self.power.weapon]?.name} · ${self.power.charges ? self.power.charges + " SHOTS · " : ""}${self.power.remaining.toFixed(1)}s`
      : "";
    $("launch-nuke").hidden = !self.nukeReady;
    $("launch-nuke").disabled =
      self.health <= 0 || snapshot.phase !== "active" || !!snapshot.nuke;
    $("launch-nuke").textContent = `${keyLabel("nuke")} · LAUNCH NUKE`;
    $("nuke-warning").hidden =
      (self.inLobby && !self.spectating) || !snapshot.nuke;
    $("nuke-warning").textContent = snapshot.nuke
      ? `NUCLEAR STRIKE · ${Math.max(0, snapshot.nuke.remaining - (now - received)).toFixed(1)}s`
      : "";
    $("secure-status").hidden =
      (self.inLobby && !self.spectating) ||
      snapshot.mode !== "secure" ||
      snapshot.phase !== "active";
    $("secure-status").textContent = snapshot.contested
      ? "SECURE · CONTESTED"
      : snapshot.owner === null
        ? `SECURE · CAPTURING ${Math.round(Math.abs(snapshot.control || 0) * 100)}%`
        : `${snapshot.owner === 0 ? "BLUE" : "RED"} CONTROLS THE ZONE`;
    if (self.inLobby && !self.spectating) {
      $("round-mode").textContent = "TRAINING RANGE";
      $("round-time").textContent = "LOBBY";
      $("round-condition").textContent = "PRACTICE · JOIN WHEN READY";
      $("map-label").textContent = "TRAINING RANGE · DAYTIME";
    }
    const ended =
      snapshot.phase === "intermission" && (!self.inLobby || self.spectating);
    const countdown = Math.max(
      0,
      Math.ceil((snapshot.intermission || 0) - (now - received)),
    );
    const ready = ended && countdown <= 3 && countdown > 0;
    $("round-ready").hidden = !ready;
    $("round-ready").querySelector("b").textContent = countdown;
    $("round-result").hidden = !ended || ready;
    if (ended) {
      $("round-winner").textContent =
        snapshot.winner === null
          ? "DRAW"
          : `${snapshot.winner === 0 ? "BLUE" : "RED"} ${snapshot.matchOver ? "VICTORY" : "ROUND WON"}`;
      $("round-reason").textContent =
        `${snapshot.reason} · ${snapshot.matchOver ? "NEXT MATCH" : "NEXT ROUND"} IN ${Math.max(0, Math.ceil(snapshot.intermission - (now - received)))}s`;
      const table = $("round-scoreboard");
      const tableSignature = players
        .filter((p) => !p.inLobby)
        .map((p) =>
          [p.id, p.username, p.team, p.roundKills, p.roundDeaths].join(":"),
        )
        .join("|");
      if (table.dataset.signature === tableSignature) return;
      table.dataset.signature = tableSignature;
      table.replaceChildren();
      for (const p of [...players]
        .filter((p) => !p.inLobby)
        .sort((a, b) => (b.roundKills || 0) - (a.roundKills || 0))) {
        const row = document.createElement("div");
        row.textContent = `${p.team === 0 ? "BLUE" : "RED"} · ${p.username}    ${p.roundKills || 0} K / ${p.roundDeaths || 0} D`;
        table.append(row);
      }
    }
  }
  return {
    update,
    render,
    isSpectating,
    cycle,
    toggleCamera() {
      cameraMode = cameraMode === "first" ? "third" : "first";
    },
    view() {
      const list = selectValid();
      return {
        target: list.find((p) => p.id === target) || null,
        mode: cameraMode,
      };
    },
    round: () => snapshot,
  };
}
