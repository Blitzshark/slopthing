(function (root) {
  "use strict";
  const { Game, W, H, DT, MAPS, UPGRADES, clamp } = root.LastLight,
    assets = root.LastLightAssets,
    $ = (id) => document.getElementById(id),
    canvas = $("arena"),
    ctx = canvas.getContext("2d"),
    art = root.createLastLightArt(ctx),
    SAVE = "last-light-run-v2",
    PREF = "last-light-prefs-v2";
  const DEFAULT = {
    p1up: "KeyW",
    p1down: "KeyS",
    p1left: "KeyA",
    p1right: "KeyD",
    p1dash: "Space",
    p2up: "ArrowUp",
    p2down: "ArrowDown",
    p2left: "ArrowLeft",
    p2right: "ArrowRight",
    p2dash: "Enter",
  };
  let prefs = {};
  try {
    const p = JSON.parse(localStorage.getItem(PREF) || "{}");
    if (p && typeof p === "object") prefs = p;
  } catch {}
  let binds = Object.fromEntries(
      Object.entries(DEFAULT).map(([id, key]) => [
        id,
        typeof prefs.binds?.[id] === "string" ? prefs.binds[id] : key,
      ]),
    ),
    game = null,
    inGame = false,
    paused = false,
    suspended = document.hidden,
    waiting = null,
    held = new Set(),
    latches = [false, false],
    effects = [],
    trails = [],
    previous = performance.now(),
    accumulator = 0,
    selection = [0, 0],
    draftSignature = "",
    phaseSignature = "",
    settingsWasPause = false,
    toastUntil = 0,
    lastShot = 0,
    recorded = false;
  const camera = { x: 900, y: 475, zoom: 1 },
    sounds = new Map(),
    icons = {
      damage: "DMG",
      rate: "RPM",
      pierce: "AP",
      speed: "SPD",
      health: "HP",
      regen: "KIT",
      magnet: "MAG",
      dash: "DASH",
      shield: "DEF",
      drone: "BOT",
      chain: "ARC",
      blast: "AOE",
      repair: "+",
    };
  const label = (k) =>
    ({
      Space: "SPACE",
      Enter: "ENTER",
      ArrowUp: "↑",
      ArrowDown: "↓",
      ArrowLeft: "←",
      ArrowRight: "→",
      ShiftRight: "RSHIFT",
      ShiftLeft: "LSHIFT",
      ControlRight: "RCTRL",
    })[k] || k.replace("Key", "").replace("Digit", "");
  const clock = (t) =>
    `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  $("sound").checked = prefs.sound !== false;
  $("low-effects").checked = !!prefs.low;
  $("difficulty").value = ["relaxed", "standard", "veteran"].includes(
    prefs.difficulty,
  )
    ? prefs.difficulty
    : "standard";
  function toast(t) {
    $("toast").textContent = t;
    toastUntil = performance.now() + 3000;
  }
  function savePrefs() {
    prefs = {
      ...prefs,
      binds,
      sound: $("sound").checked,
      low: $("low-effects").checked,
      difficulty: $("difficulty").value,
    };
    try {
      localStorage.setItem(PREF, JSON.stringify(prefs));
    } catch {}
  }
  function sound(name, volume = 0.16) {
    if (!$("sound").checked || !assets.sounds[name]) return;
    let pool = sounds.get(name);
    if (!pool) {
      pool = Array.from({ length: 3 }, () => {
        const audio = new Audio(assets.sounds[name]);
        audio.preload = "auto";
        return audio;
      });
      sounds.set(name, pool);
    }
    const audio = pool.find((a) => a.paused || a.ended);
    if (audio) {
      audio.volume = volume;
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
  }
  function saveRun() {
    if (!game || game.phase === "over") return false;
    try {
      localStorage.setItem(SAVE, JSON.stringify(game.serialize()));
      return true;
    } catch {
      return false;
    }
  }
  function readRun() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVE) || "null");
      return Game.restore(data);
    } catch {
      return null;
    }
  }
  function menuState() {
    const saved = readRun();
    $("continue").hidden = !saved || saved.phase === "over";
    if (saved && saved.phase !== "over")
      $("continue").firstChild.textContent = `CONTINUE · WAVE ${saved.wave} `;
    $("best").textContent = prefs.bestWave
      ? `BEST WAVE ${String(prefs.bestWave).padStart(2, "0")}`
      : "BEST WAVE —";
    $("coop").firstChild.textContent = saved
      ? "NEW CO-OP RUN "
      : "PLAY TOGETHER ";
  }
  function clearInput() {
    held.clear();
    latches = [false, false];
  }
  function begin(count, existing = null) {
    clearInput();
    game =
      existing ||
      new Game({ count, difficulty: $("difficulty").value, seed: Date.now() });
    inGame = true;
    paused = false;
    recorded = false;
    selection = [0, 0];
    effects = [];
    trails = [];
    draftSignature = phaseSignature = "";
    accumulator = 0;
    previous = performance.now();
    camera.x = W / 2;
    camera.y = H / 2;
    camera.zoom = 1;
    for (const id of ["menu", "over", "pause", "settings", "credits"])
      $(id).hidden = true;
    $("hud").hidden = false;
    $("p2-hud").hidden = game.count === 1;
    savePrefs();
    saveRun();
    sound("click");
    ui();
  }
  $("coop").onclick = () => begin(2);
  $("solo").onclick = () => begin(1);
  $("continue").onclick = () => {
    const saved = readRun();
    if (saved) begin(saved.count, saved);
    else {
      menuState();
      toast("No saved run was found.");
    }
  };
  function menu() {
    saveRun();
    inGame = false;
    paused = false;
    clearInput();
    for (const id of ["hud", "pause", "upgrades", "over", "settings"])
      $(id).hidden = true;
    $("menu").hidden = false;
    menuState();
  }
  function pause() {
    if (!inGame || game.phase === "over" || !$("settings").hidden) return;
    paused = !paused;
    clearInput();
    $("pause").hidden = !paused;
    if (paused) saveRun();
    previous = performance.now();
    accumulator = 0;
  }
  $("pause-button").onclick = pause;
  $("resume").onclick = pause;
  $("save-exit").onclick = () => {
    if (!saveRun())
      toast("Browser storage is unavailable; this run cannot be saved.");
    menu();
  };
  $("over-menu").onclick = () => {
    game = null;
    menu();
  };
  $("again").onclick = () => begin(game?.count || 2);
  function settings() {
    if (!$("settings").hidden) {
      $("settings").hidden = true;
      paused = settingsWasPause;
      waiting = null;
      clearInput();
      return;
    }
    settingsWasPause = paused;
    paused = true;
    clearInput();
    $("settings").hidden = false;
    renderBinds();
  }
  for (const id of [
    "menu-settings",
    "pause-settings",
    "draft-settings",
    "settings-close",
  ])
    $(id).onclick = settings;
  $("sound").onchange = () => {
    savePrefs();
    if (!$("sound").checked)
      for (const pool of sounds.values()) for (const a of pool) a.pause();
  };
  $("low-effects").onchange = savePrefs;
  $("difficulty").onchange = savePrefs;
  $("reset-binds").onclick = () => {
    binds = { ...DEFAULT };
    savePrefs();
    renderBinds();
  };
  $("fullscreen").onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else
      document.documentElement
        .requestFullscreen?.()
        .catch(() => toast("Fullscreen is unavailable in this window."));
  };
  $("credits-open").onclick = () => ($("credits").hidden = false);
  $("credits-close").onclick = () => ($("credits").hidden = true);
  function hints() {
    $("p1-move-hint").textContent = ["up", "left", "down", "right"]
      .map((k) => label(binds["p1" + k]))
      .join(" ");
    $("p2-move-hint").textContent = ["up", "left", "down", "right"].every(
      (k) => binds["p2" + k] === DEFAULT["p2" + k],
    )
      ? "ARROW KEYS"
      : ["up", "left", "down", "right"]
          .map((k) => label(binds["p2" + k]))
          .join(" ");
    $("p1-dash-hint").textContent = label(binds.p1dash) + " TO DASH";
    $("p2-dash-hint").textContent =
      (binds.p2dash === "Enter" ? "ENTER / RSHIFT" : label(binds.p2dash)) +
      " TO DASH";
  }
  function renderBinds() {
    hints();
    const target = $("bindings");
    target.replaceChildren();
    for (let id = 0; id < 2; id++) {
      const column = document.createElement("section"),
        title = document.createElement("h4");
      column.className = "bind-column";
      title.textContent = "PLAYER " + (id + 1);
      column.append(title);
      for (const [action, text] of Object.entries({
        up: "Up",
        down: "Down",
        left: "Left",
        right: "Right",
        dash: "Dash",
      })) {
        const k = "p" + (id + 1) + action,
          row = document.createElement("div"),
          span = document.createElement("span"),
          b = document.createElement("button");
        row.className = "binding";
        span.textContent = text;
        b.textContent = waiting === k ? "PRESS KEY" : label(binds[k]);
        b.className = waiting === k ? "waiting" : "";
        b.onclick = () => {
          waiting = k;
          renderBinds();
        };
        row.append(span, b);
        column.append(row);
      }
      target.append(column);
    }
  }
  function bind(code) {
    const other = Object.keys(binds).find(
      (k) => k !== waiting && binds[k] === code,
    );
    if (other) binds[other] = binds[waiting];
    binds[waiting] = code;
    waiting = null;
    savePrefs();
    renderBinds();
  }
  function choose(id) {
    if (!game || game.phase !== "upgrade") return;
    game.choose(id, selection[id]);
    sound("bank", 0.14);
    draftSignature = "";
    ui();
    saveRun();
  }
  function draftKeys(e) {
    if (game.phase !== "upgrade" || paused || e.repeat) return false;
    for (let id = 0; id < game.count; id++) {
      const p = game.players[id];
      if (p.ready) continue;
      const prefix = "p" + (id + 1),
        left = binds[prefix + "left"],
        right = binds[prefix + "right"],
        confirm = id === 0 ? "Space" : "Enter";
      if (e.code === left || e.code === right) {
        const n = p.cards.length;
        selection[id] = (selection[id] + (e.code === right ? 1 : -1) + n) % n;
        draftSignature = "";
        ui();
        return true;
      }
      if (e.code === confirm) {
        choose(id);
        return true;
      }
    }
    return false;
  }
  window.addEventListener("keydown", (e) => {
    if (waiting) {
      e.preventDefault();
      if (e.code === "Escape") {
        waiting = null;
        renderBinds();
      } else bind(e.code);
      return;
    }
    if (e.code === "Escape") {
      e.preventDefault();
      if (!$("credits").hidden) {
        $("credits").hidden = true;
        return;
      }
      if (!$("settings").hidden) {
        settings();
        return;
      }
      pause();
      return;
    }
    if (!inGame || !$("settings").hidden || paused) return;
    if (e.code === "KeyP" && !Object.values(binds).includes(e.code)) {
      e.preventDefault();
      pause();
      return;
    }
    if (draftKeys(e)) {
      e.preventDefault();
      return;
    }
    if (game.phase !== "playing") return;
    if (
      Object.values(binds).includes(e.code) ||
      (e.code === "ShiftRight" && binds.p2dash === "Enter")
    ) {
      e.preventDefault();
      held.add(e.code);
      if (!e.repeat)
        for (let id = 0; id < game.count; id++)
          if (
            e.code === binds["p" + (id + 1) + "dash"] ||
            (id === 1 && e.code === "ShiftRight" && binds.p2dash === "Enter")
          )
            latches[id] = true;
    }
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  function suspend() {
    suspended = true;
    clearInput();
    saveRun();
  }
  function focus() {
    suspended = document.hidden;
    clearInput();
    previous = performance.now();
    accumulator = 0;
  }
  window.addEventListener("blur", suspend);
  window.addEventListener("focus", focus);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? suspend() : focus(),
  );
  window.addEventListener("pagehide", saveRun);
  window.addEventListener("beforeunload", saveRun);
  function inputs() {
    return game.players.map((_, i) => {
      const p = "p" + (i + 1),
        c = {
          x:
            Number(held.has(binds[p + "right"])) -
            Number(held.has(binds[p + "left"])),
          y:
            Number(held.has(binds[p + "down"])) -
            Number(held.has(binds[p + "up"])),
          dash: latches[i],
        };
      latches[i] = false;
      return c;
    });
  }
  function renderDraft() {
    const signature =
      game.wave +
      "|" +
      game.gems +
      "|" +
      game.players
        .map(
          (p) =>
            p.ready +
            ":" +
            p.cards.join(",") +
            ":" +
            selection[p.id] +
            ":" +
            p.rerolled,
        )
        .join("|");
    if (signature === draftSignature) return;
    draftSignature = signature;
    $("cleared").textContent =
      "WAVE " + String(game.wave).padStart(2, "0") + " COMPLETE";
    $("draft-salvage").textContent = game.gems + " SALVAGE";
    $("draft-help").textContent =
      game.count === 1
        ? label(binds.p1left) +
          " / " +
          label(binds.p1right) +
          " TO SELECT · SPACE TO CONFIRM"
        : "P1: " +
          label(binds.p1left) +
          " / " +
          label(binds.p1right) +
          " + SPACE · P2: " +
          label(binds.p2left) +
          " / " +
          label(binds.p2right) +
          " + ENTER";
    const root = $("drafts");
    root.classList.toggle("solo", game.count === 1);
    root.replaceChildren();
    for (const p of game.players) {
      const section = document.createElement("section");
      section.className =
        "draft-player" + (p.id === 1 ? " p2" : "") + (p.ready ? " ready" : "");
      const header = document.createElement("div");
      header.className = "draft-label";
      const name = document.createElement("span"),
        status = document.createElement("small");
      name.textContent = "PLAYER " + (p.id + 1);
      status.textContent = p.ready
        ? "READY · WAITING FOR TEAMMATE"
        : "CHOOSE ONE UPGRADE";
      header.append(name, status);
      section.append(header);
      const cards = document.createElement("div");
      cards.className = "cards";
      p.cards.forEach((id, index) => {
        const u = UPGRADES.find((u) => u.id === id),
          b = document.createElement("button");
        b.className =
          "upgrade-card" +
          ((p.ready ? p.choice : selection[p.id]) === index ? " selected" : "");
        b.disabled = p.ready;
        const type = document.createElement("span"),
          icon = document.createElement("span"),
          title = document.createElement("strong"),
          desc = document.createElement("span"),
          level = document.createElement("span");
        type.className = "kind";
        type.textContent = u.kind;
        icon.className = "upgrade-icon";
        icon.textContent = icons[id];
        icon.style.color = u.color;
        title.textContent = u.name;
        desc.className = "effect";
        desc.textContent = u.text;
        level.className = "level";
        level.textContent =
          "LEVEL " +
          ((p.levels[id] || 0) + 1) +
          (u.max < 100 ? " / " + u.max : "");
        b.append(type, icon, title, desc, level);
        b.onclick = () => {
          selection[p.id] = index;
          choose(p.id);
        };
        cards.append(b);
      });
      section.append(cards);
      const tools = document.createElement("div"),
        hint = document.createElement("small"),
        roll = document.createElement("button");
      tools.className = "draft-tools";
      hint.textContent = p.ready
        ? "Selection locked"
        : p.id === 0
          ? "A / D · SPACE"
          : "← / → · ENTER";
      roll.textContent = p.rerolled ? "REROLLED" : "REROLL · 8";
      roll.disabled = p.ready || p.rerolled || game.gems < 8;
      roll.onclick = () => {
        if (game.reroll(p.id)) {
          selection[p.id] = 0;
          draftSignature = "";
          ui();
          saveRun();
          sound("click");
        }
      };
      tools.append(hint, roll);
      section.append(tools);
      root.append(section);
    }
  }
  function ui() {
    if (!game || !inGame) return;
    const key = game.wave + game.phase;
    if (phaseSignature !== key) {
      phaseSignature = key;
      clearInput();
      $("hud").hidden = game.phase === "over";
      $("upgrades").hidden = game.phase !== "upgrade";
      $("over").hidden = game.phase !== "over";
      if (game.phase === "upgrade") {
        selection = [0, 0];
        draftSignature = "";
        saveRun();
      }
      if (game.phase === "over" && !recorded) {
        recorded = true;
        prefs.bestWave = Math.max(prefs.bestWave || 0, game.wave);
        prefs.bestKills = Math.max(prefs.bestKills || 0, game.kills);
        savePrefs();
        try {
          localStorage.removeItem(SAVE);
        } catch {}
        $("over-wave").textContent = String(game.wave).padStart(2, "0");
        $("over-kills").textContent = game.kills;
        $("over-time").textContent = clock(game.totalTime);
        $("personal-stats").replaceChildren(
          ...game.players.map((p) => {
            const span = document.createElement("span");
            span.textContent = "P" + (p.id + 1) + " · " + p.kills + " DEFEATED";
            span.style.color = p.color;
            return span;
          }),
        );
        sound("vault", 0.15);
      }
    }
    if (game.phase === "upgrade") renderDraft();
    $("map-label").textContent = MAPS[game.map].name;
    $("wave-label").textContent = "WAVE " + String(game.wave).padStart(2, "0");
    $("remaining").textContent =
      game.waveKills + " / " + game.waveTotal + " DEFEATED";
    $("salvage").textContent = game.gems;
    $("clock").textContent = clock(game.totalTime);
    for (const p of game.players) {
      const prefix = "p" + (p.id + 1),
        hp = Math.ceil(p.hp);
      $(prefix + "-hud").classList.toggle("down", p.down);
      $(prefix + "-hp").textContent = p.down ? "DOWN" : hp + " / " + p.maxHp;
      $(prefix + "-health").style.width =
        clamp(p.hp / p.maxHp, 0, 1) * 100 + "%";
      const seconds = Math.max(0, p.dashReady - game.time);
      $(prefix + "-dash").textContent = p.down
        ? "TEAMMATE CAN REVIVE"
        : label(binds[prefix + "dash"]) +
          " · " +
          (seconds > 0 ? seconds.toFixed(1) + "s" : "DASH READY");
      $(prefix + "-upgrades").textContent = Object.values(p.levels).length
        ? Object.values(p.levels).reduce((n, v) => n + v, 0) + " UPGRADES"
        : p.id === 0
          ? "STARTER PISTOL"
          : "STARTER SHOTGUN";
    }
    const boss = game.enemies.find((e) => e.kind === "boss" && !e.dead);
    $("boss-hud").hidden = !boss;
    if (boss) {
      $("boss-health").style.width =
        Math.max(0, boss.hp / boss.maxHp) * 100 + "%";
      $("boss-phase").textContent = boss.enraged ? "PHASE 2" : "PHASE 1";
    }
    $("revive-hint").hidden =
      game.phase !== "playing" || !game.players.some((p) => p.down);
    $("away").hidden = !suspended || game.phase !== "playing";
  }
  function events() {
    for (const e of game.events) {
      if (e.type === "shot") {
        if (performance.now() - lastShot > 115) {
          sound("click", 0.027);
          lastShot = performance.now();
        }
      } else if (e.type === "pickup") sound("pickup", 0.12);
      else if (e.type === "dash") sound("dash", 0.2);
      else if (e.type === "hurt") sound("hit", 0.22);
      else if (e.type === "clear") sound("bank", 0.18);
      if (
        [
          "impact",
          "kill",
          "hurt",
          "dash",
          "shield",
          "revive",
          "slam",
          "arc",
          "blast",
          "phase",
          "spawn",
        ].includes(e.type)
      ) {
        effects.push({
          ...e,
          born: performance.now(),
          life:
            e.type === "arc"
              ? 180
              : e.type === "kill"
                ? 470
                : e.type === "phase"
                  ? 900
                  : 360,
        });
      }
    }
    game.events = [];
    const max = $("low-effects").checked ? 50 : 145;
    if (effects.length > max) effects.splice(0, effects.length - max);
  }
  function effect(e, now) {
    const t = clamp((now - e.born) / e.life, 0, 1);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (e.type === "arc") {
      ctx.strokeStyle = "#b4b4f1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo((e.x + e.x2) / 2 + 8, (e.y + e.y2) / 2 - 7);
      ctx.lineTo(e.x2, e.y2);
      ctx.stroke();
    } else if (e.type === "dash") {
      ctx.strokeStyle = game?.players[e.player]?.color || "#a5d9de";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 18 + t * 22, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const color =
        e.type === "hurt"
          ? "#eba17f"
          : e.type === "shield" || e.type === "revive"
            ? "#a9dfcd"
            : e.type === "phase" || e.type === "slam"
              ? "#eeb27a"
              : e.type === "blast"
                ? "#d7b5e8"
                : "#e3d299";
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = e.type === "kill" ? 2 : 1.5;
      const r =
        e.type === "slam"
          ? 150 * t
          : e.type === "blast"
            ? (e.r || 70) * t
            : e.type === "phase"
              ? 100 * t
              : e.type === "impact"
                ? 3 + t * 10
                : 12 + t * 35;
      ctx.beginPath();
      ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
      ctx.stroke();
      if (e.type === "kill" && !$("low-effects").checked)
        for (let i = 0; i < 7; i++) {
          const a = (i * Math.PI * 2) / 7 + e.id;
          ctx.fillRect(
            e.x + Math.cos(a) * t * 40,
            e.y + Math.sin(a) * t * 40,
            3,
            3,
          );
        }
    }
    ctx.restore();
  }
  function draw(now) {
    const dt = Math.min(0.08, (now - previous) / 1000);
    previous = now;
    const ticking =
      inGame &&
      game?.phase === "playing" &&
      !paused &&
      !suspended &&
      $("settings").hidden;
    if (ticking) {
      accumulator = Math.min(0.085, accumulator + dt);
      let steps = 0;
      while (accumulator >= DT && steps++ < 5) {
        game.step(inputs());
        events();
        accumulator -= DT;
        if (game.phase !== "playing") {
          accumulator = 0;
          break;
        }
      }
    } else accumulator = 0;
    const w = innerWidth,
      h = innerHeight,
      dpr = Math.min(devicePixelRatio || 1, 1.5);
    if (
      canvas.width !== Math.round(w * dpr) ||
      canvas.height !== Math.round(h * dpr)
    ) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0e1b28";
    ctx.fillRect(0, 0, w, h);
    const active = inGame && game,
      index = active ? game.map : 0,
      time = active ? game.time : now / 1000,
      players = active
        ? game.players
        : [
            {
              id: 0,
              sprite: "thief1",
              color: "#8ed9e2",
              x: 890,
              y: 540,
              angle: -0.4,
              vx: 0,
              vy: 0,
              levels: { drone: 1 },
            },
            {
              id: 1,
              sprite: "thief3",
              color: "#f1c17c",
              x: 1010,
              y: 625,
              angle: -2.7,
              vx: 0,
              vy: 0,
              levels: { shield: 1 },
              shieldAt: 0,
            },
          ],
      live = players.filter((p) => !p.down),
      track = live.length ? live : players,
      center = {
        x: track.reduce((n, p) => n + p.x, 0) / track.length,
        y: track.reduce((n, p) => n + p.y, 0) / track.length,
      };
    let desired = clamp(Math.min(w / 1220, h / 830), 0.5, 1.2);
    if (active && players.length === 2) {
      const dx = Math.abs(players[0].x - players[1].x) + 340,
        dy = Math.abs(players[0].y - players[1].y) + 330;
      desired = Math.min(desired, w / dx, (h - 145) / dy);
    }
    if (!active) desired = clamp(Math.max(w / 1440, h / 980), 0.65, 1.3);
    const zoomRate = desired < camera.zoom ? 12 : 4;
    camera.zoom += (desired - camera.zoom) * (1 - Math.exp(-zoomRate * dt));
    const z = camera.zoom,
      goal = active
        ? {
            x: w / z >= W ? W / 2 : clamp(center.x, w / z / 2, W - w / z / 2),
            y: h / z >= H ? H / 2 : clamp(center.y, h / z / 2, H - h / z / 2),
          }
        : { x: 920, y: 500 };
    camera.x += (goal.x - camera.x) * (1 - Math.exp(-8 * dt));
    camera.y += (goal.y - camera.y) * (1 - Math.exp(-8 * dt));
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(z, z);
    ctx.translate(-camera.x, -camera.y);
    art.floor(index);
    if (active) {
      art.warnings(game);
      art.drops(game, time);
    }
    const draws = [],
      alpha = ticking ? clamp(accumulator / DT, 0, 1) : 1;
    for (const p of players) {
      const draw = {
        ...p,
        x: active ? p.px + (p.x - p.px) * alpha : p.x,
        y: active ? p.py + (p.y - p.py) * alpha : p.y,
      };
      if (
        active &&
        p.dashUntil > time &&
        trails.every((q) => q.id !== p.id || now - q.born > 30)
      )
        trails.push({
          id: p.id,
          x: draw.x,
          y: draw.y,
          color: p.color,
          born: now,
        });
      draws.push({ y: draw.y, fn: () => art.body(draw, time, true) });
    }
    for (const e of active
      ? game.enemies
      : [
          {
            id: "demo",
            kind: "brute",
            x: 1150,
            y: 410,
            angle: 2.8,
            hp: 100,
            maxHp: 100,
          },
        ]) {
      const draw = {
        ...e,
        x: active ? e.px + (e.x - e.px) * alpha : e.x,
        y: active ? e.py + (e.y - e.py) * alpha : e.y,
      };
      draws.push({ y: draw.y, fn: () => art.body(draw, time) });
    }
    for (const o of MAPS[index].props)
      draws.push({ y: o.y + o.h / 2, fn: () => art.prop(o, index) });
    trails = trails
      .filter((t) => now - t.born < 190)
      .slice(-($("low-effects").checked ? 15 : 45));
    for (const t of trails) {
      ctx.fillStyle = t.color;
      ctx.globalAlpha = (1 - (now - t.born) / 190) * 0.15;
      ctx.beginPath();
      ctx.ellipse(t.x, t.y, 18, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    draws.sort((a, b) => a.y - b.y);
    for (const d of draws) d.fn();
    if (active) art.bullets(game, alpha);
    effects = effects.filter((e) => now - e.born < e.life);
    for (const e of effects) effect(e, now);
    ctx.restore();
    if (active) {
      ui();
      const intro = game.phase === "playing" && game.time - game.waveAt < 1.75;
      $("wave-intro").hidden = !intro;
      if (intro) {
        $("intro-small").textContent = MAPS[game.map].name;
        $("intro-wave").textContent =
          "WAVE " + String(game.wave).padStart(2, "0");
      }
    }
    if (now > toastUntil) $("toast").textContent = "";
    requestAnimationFrame(draw);
  }
  root.LastLightApp = {
    get game() {
      return game;
    },
    get paused() {
      return paused;
    },
    get suspended() {
      return suspended;
    },
    start: begin,
    save: saveRun,
  };
  menuState();
  hints();
  assets.promise.then(() => {});
  requestAnimationFrame(draw);
})(globalThis);
