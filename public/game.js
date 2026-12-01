(function (root) {
  "use strict";
  const {
      Game,
      CELL: C,
      DT,
      MAPS,
      MODES,
      TOWERS,
      DEF,
      EVENTS,
      ENEMIES,
      generateMap,
      stats,
      freshProfile,
      fixedView,
      clamp,
      wavePlan,
      waveEvent,
    } = root.GridDefense,
    A = root.GridAssets,
    $ = (id) => document.getElementById(id),
    canvas = $("arena"),
    ctx = canvas.getContext("2d"),
    art = root.GridArt.create(ctx),
    STORE = "grid-defense-prefs-v5",
    SAVE = "grid-defense-run-v5";
  let prefs = {};
  try {
    prefs =
      JSON.parse(
        localStorage.getItem(STORE) ||
          localStorage.getItem("grid-defense-prefs-v3") ||
          "{}",
      ) || {};
  } catch {}
  function profile(old) {
    const p = freshProfile();
    if (old) {
      p.unlocked = [
        ...new Set(["scout", ...(old.unlocked || []).filter((k) => DEF[k])]),
      ];
      const slots = Array(5).fill(null);
      (old.loadout || []).slice(0, 5).forEach((k, i) => {
        if (DEF[k] && p.unlocked.includes(k) && !slots.includes(k))
          slots[i] = k;
      });
      if (!slots.some(Boolean)) slots[0] = "scout";
      p.loadout = slots;
    }
    return p;
  }
  prefs.profiles = [profile(prefs.profiles?.[0]), profile(prefs.profiles?.[1])];
  prefs.count = prefs.count === 1 ? 1 : 2;
  prefs.map = clamp(prefs.map | 0, 0, 2);
  prefs.mode = MODES[prefs.mode || prefs.gameMode]
    ? prefs.mode || prefs.gameMode
    : "defense";
  prefs.difficulty = ["relaxed", "standard", "veteran"].includes(
    prefs.difficulty,
  )
    ? prefs.difficulty
    : "standard";
  prefs.shared = prefs.shared !== false;
  prefs.sound = prefs.sound !== false;
  prefs.low = !!prefs.low;
  prefs.auto = !!prefs.auto;
  let game = null,
    view = "lobby",
    previousView = "lobby",
    lobbySeed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0,
    navIndex = 0,
    modalIndex = 0,
    almanacOwner = 0,
    almanacKind = 0,
    almanacStage = 0,
    almanacSlot = 0,
    held = new Set(),
    moveAt = [0, 0],
    sellAt = [null, null],
    effects = [],
    noticeUntil = 0,
    toastUntil = 0,
    last = performance.now(),
    acc = 0,
    lastUI = 0,
    lastShot = 0,
    panelKeys = ["", ""],
    hotbarKey = "",
    phaseKey = "",
    suspended = document.hidden;
  const money = (n) => "$" + Math.floor(n).toLocaleString("en-US"),
    clock = (t) =>
      String(Math.floor(t / 60)).padStart(2, "0") +
      ":" +
      String(Math.floor(t % 60)).padStart(2, "0"),
    pkeys = [
      {
        up: "KeyW",
        down: "KeyS",
        left: "KeyA",
        right: "KeyD",
        place: "KeyE",
        upgrade: "KeyR",
        priority: "KeyT",
        cycle: "KeyF",
        sell: "KeyX",
      },
      {
        up: "ArrowUp",
        down: "ArrowDown",
        left: "ArrowLeft",
        right: "ArrowRight",
        place: "Enter",
        upgrade: "ShiftRight",
        priority: "NumpadDecimal",
        cycle: "Slash",
        sell: "Backspace",
      },
    ],
    pcolors = ["#8cbed7", "#e4b976"],
    sounds = new Map();
  function persist() {
    try {
      localStorage.setItem(STORE, JSON.stringify(prefs));
    } catch {}
  }
  function readRun() {
    try {
      return Game.restore(JSON.parse(localStorage.getItem(SAVE) || "null"));
    } catch {
      return null;
    }
  }
  function save() {
    if (!game || game.phase === "over") return;
    try {
      localStorage.setItem(SAVE, JSON.stringify(game.serialize()));
    } catch {}
  }
  function clear() {
    held.clear();
    moveAt = [0, 0];
    sellAt = [null, null];
    acc = 0;
  }
  function toast(text) {
    $("toast").textContent = text;
    toastUntil = performance.now() + 3000;
  }
  function notice(text, ms = 3500) {
    $("notice").textContent = text;
    noticeUntil = performance.now() + ms;
  }
  function sound(name, volume = 0.1) {
    if (!prefs.sound || !A.sounds[name]) return;
    let pool = sounds.get(name);
    if (!pool) {
      pool = Array.from({ length: 3 }, () => new Audio(A.sounds[name]));
      sounds.set(name, pool);
    }
    const a = pool.find((a) => a.paused || a.ended);
    if (a) {
      a.volume = volume;
      a.currentTime = 0;
      a.play().catch(() => {});
    }
  }
  function show(next) {
    view = next;
    clear();
    for (const id of [
      "lobby",
      "almanac",
      "pause",
      "settings",
      "result",
      "credits",
    ])
      $(id).hidden = id !== next;
    $("hud").hidden = !game || next === "lobby";
    if (next === "lobby") renderLobby();
    if (next === "almanac") renderAlmanac();
    if (next === "pause" || next === "settings" || next === "result")
      renderModal();
    if (next === "game") {
      panelKeys = ["", ""];
      updateHUD();
    }
    last = performance.now();
  }
  function portrait(canvas, kind, level = 0) {
    if (!kind) return;
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    root.GridArt.portrait(
      c,
      canvas.width / 2,
      canvas.height * 0.52,
      kind,
      level,
      Math.min(canvas.width * 0.95, canvas.height * 0.87),
    );
  }
  function slotElement(kind, key, selected = false) {
    const cell = document.createElement("div");
    cell.className =
      "loadout-cell" + (!kind ? " empty" : "") + (selected ? " selected" : "");
    if (key) {
      const cap = document.createElement("kbd");
      cap.textContent = key;
      cell.append(cap);
    }
    if (kind) {
      const icon = document.createElement("canvas");
      icon.width = 85;
      icon.height = 90;
      portrait(icon, kind);
      const title = document.createElement("span"),
        cost = document.createElement("small");
      title.textContent = DEF[kind].name;
      cost.textContent = money(DEF[kind].price);
      cell.append(icon, title, cost);
    } else {
      const span = document.createElement("span");
      span.textContent = "—";
      cell.append(span);
    }
    return cell;
  }
  function navRow(item, selected) {
    const b = document.createElement("div");
    b.className =
      "nav-row" +
      (selected ? " selected" : "") +
      (item.primary ? " primary-row" : "");
    b.setAttribute("role", "option");
    b.setAttribute("aria-selected", selected);
    const label = document.createElement("span"),
      value = document.createElement("b");
    label.textContent = item.label;
    value.textContent = item.value || "";
    b.append(label, value);
    return b;
  }
  function rotate(array, current, dir) {
    return array[(array.indexOf(current) + dir + array.length) % array.length];
  }
  function lobbyItems() {
    const saved = readRun(),
      items = [
        {
          label: "START DEFENSE",
          value: "ENTER →",
          primary: true,
          go: () => start(),
        },
      ];
    if (saved)
      items.push({
        label: "CONTINUE DEFENSE",
        value: "WAVE " + saved.wave,
        go: () => start(saved),
      });
    items.push(
      {
        label: "BATTLEFIELD",
        value: MAPS[prefs.map].name,
        change: (d) => {
          prefs.map = (prefs.map + d + 3) % 3;
        },
      },
      {
        label: "GENERATE NEW LAYOUT",
        value: "SEED " + lobbySeed,
        go: () => {
          lobbySeed = (Math.random() * 4294967296) >>> 0;
        },
      },
      {
        label: "MODE",
        value: MODES[prefs.mode].name,
        change: (d) => {
          prefs.mode = rotate(Object.keys(MODES), prefs.mode, d);
        },
      },
      {
        label: "DIFFICULTY",
        value: prefs.difficulty.toUpperCase(),
        change: (d) => {
          prefs.difficulty = rotate(
            ["relaxed", "standard", "veteran"],
            prefs.difficulty,
            d,
          );
        },
      },
      {
        label: "PLAYERS",
        value: prefs.count === 2 ? "2 · SHARED KEYBOARD" : "1 · SOLO",
        change: () => {
          prefs.count = prefs.count === 2 ? 1 : 2;
        },
      },
      {
        label: "MATCH CASH",
        value: prefs.shared ? "SHARED" : "SEPARATE",
        change: () => {
          prefs.shared = !prefs.shared;
        },
      },
      {
        label: "PLAYER 1 LOADOUT",
        value: "ALMANAC →",
        go: () => openAlmanac(0),
      },
      ...(prefs.count === 2
        ? [
            {
              label: "PLAYER 2 LOADOUT",
              value: "ALMANAC →",
              go: () => openAlmanac(1),
            },
          ]
        : []),
      {
        label: "SETTINGS",
        value: "→",
        go: () => {
          previousView = "lobby";
          modalIndex = 0;
          show("settings");
        },
      },
      {
        label: "CREDITS",
        value: "→",
        go: () => {
          previousView = "lobby";
          show("credits");
        },
      },
    );
    return items;
  }
  function renderLobby() {
    const items = lobbyItems();
    navIndex = clamp(navIndex, 0, items.length - 1);
    $("lobby-options").replaceChildren(
      ...items.map((item, i) => navRow(item, navIndex === i)),
    );
    const m = generateMap(prefs.map, lobbySeed);
    $("lobby-map").textContent = MAPS[prefs.map].name;
    $("lobby-seed").textContent = "SEED " + lobbySeed;
    $("map-meta").textContent =
      m.cols +
      " × " +
      m.rows +
      " GRID · " +
      m.paths.length +
      " ROUTE" +
      (m.paths.length > 1 ? "S" : "") +
      " · " +
      m.shape;
    art.preview($("map-preview"), m);
    $("lobby-loadouts").replaceChildren(
      ...prefs.profiles.slice(0, prefs.count).map((p, id) => {
        const section = document.createElement("section"),
          head = document.createElement("header"),
          label = document.createElement("span"),
          hint = document.createElement("span"),
          slots = document.createElement("div");
        section.className = "lobby-profile p" + (id + 1);
        label.textContent = "PLAYER " + (id + 1);
        hint.textContent = id ? "ARROWS · ENTER PLACE" : "WASD · E PLACE";
        head.append(label, hint);
        slots.className = "loadout-line";
        for (const kind of p.loadout) slots.append(slotElement(kind));
        section.append(head, slots);
        return section;
      }),
    );
  }
  function start(existing = null) {
    game =
      existing ||
      new Game({
        count: prefs.count,
        map: prefs.map,
        mode: prefs.mode,
        difficulty: prefs.difficulty,
        shared: prefs.shared,
        auto: prefs.auto,
        seed: lobbySeed,
        loadouts: prefs.profiles.map((p) => p.loadout),
      });
    lobbySeed = (Math.random() * 4294967296) >>> 0;
    panelKeys = ["", ""];
    phaseKey = "";
    hotbarKey = "";
    effects = [];
    clear();
    persist();
    show("game");
    save();
    sound("vault", 0.12);
  }
  function lobby() {
    save();
    game = null;
    modalIndex = 0;
    navIndex = 0;
    show("lobby");
  }
  function openAlmanac(owner = 0) {
    previousView = view;
    almanacOwner = owner;
    almanacStage = 0;
    almanacSlot = 0;
    almanacKind = 0;
    show("almanac");
  }
  function equip() {
    if (game) {
      toast("Loadouts are locked during a defense.");
      return;
    }
    const profile = prefs.profiles[almanacOwner],
      kind = TOWERS[almanacKind].id;
    if (!profile.unlocked.includes(kind)) profile.unlocked.push(kind);
    const old = profile.loadout.indexOf(kind),
      replaced = profile.loadout[almanacSlot];
    if (old >= 0) profile.loadout[old] = replaced;
    profile.loadout[almanacSlot] = kind;
    persist();
    renderAlmanac();
    sound("bank", 0.1);
  }
  function renderAlmanac() {
    const d = TOWERS[almanacKind],
      s = d.stages[almanacStage],
      p = prefs.profiles[almanacOwner];
    $("almanac-name").textContent = d.name;
    $("almanac-player").textContent = "PLAYER " + (almanacOwner + 1);
    $("almanac-player").style.color = pcolors[almanacOwner];
    $("almanac-description").textContent = d.desc;
    $("almanac-towers").replaceChildren(
      ...TOWERS.map((t, i) => {
        const div = document.createElement("div");
        div.className = "tower-tab" + (i === almanacKind ? " selected" : "");
        const b = document.createElement("b"),
          small = document.createElement("small");
        b.textContent = t.name;
        small.textContent = p.unlocked.includes(t.id)
          ? "OWNED"
          : t.unlock + " COINS";
        div.append(b, small);
        return div;
      }),
    );
    portrait($("almanac-model"), d.id, almanacStage);
    $("almanac-gear").textContent = "STAGE " + almanacStage + " · " + s.gear;
    $("almanac-stages").replaceChildren(
      ...d.stages.map((stage, i) => {
        const div = document.createElement("div");
        div.className = "stage-entry" + (i === almanacStage ? " selected" : "");
        const n = document.createElement("strong"),
          copy = document.createElement("div"),
          name = document.createElement("b"),
          stat = document.createElement("small"),
          price = document.createElement("span");
        n.textContent = i;
        name.textContent = stage.name;
        stat.textContent =
          stage.damage +
          (stage.burst > 1 ? " × " + stage.burst : "") +
          " DMG · " +
          stage.rate.toFixed(2) +
          "s · " +
          stage.range.toFixed(1) +
          " RANGE · " +
          Math.round(stage.pierce * 100) +
          "% PEN";
        price.textContent = money(i ? stage.cost : d.price);
        copy.append(name, stat);
        div.append(n, copy, price);
        return div;
      }),
    );
    $("almanac-passive").replaceChildren();
    const title = document.createElement("b"),
      copy = document.createElement("span");
    title.textContent = d.passive
      ? "MAX-STAGE PASSIVE · " + d.passive.toUpperCase()
      : "RIFLE & OPTICS";
    copy.textContent = d.passiveText;
    $("almanac-passive").append(title, copy);
    $("almanac-equip-label").textContent =
      "PLAYER " + (almanacOwner + 1) + " · CHOOSE A LOADOUT SLOT";
    $("almanac-slots").replaceChildren(
      ...p.loadout.map((kind, i) => {
        const div = document.createElement("div");
        div.className = "equip-slot" + (i === almanacSlot ? " selected" : "");
        div.textContent = i + 1 + " · " + (kind ? DEF[kind].name : "EMPTY");
        return div;
      }),
    );
    $("almanac-action").textContent = game
      ? "LOADOUT LOCKED DURING DEFENSE"
      : "E / ENTER · " +
        (p.unlocked.includes(d.id)
          ? "EQUIP IN SLOT " + (almanacSlot + 1)
          : "BUY FOR " + d.unlock + " COINS & EQUIP");
  }
  function modalItems() {
    if (view === "pause")
      return [
        { label: "RESUME", value: "ESC", go: () => show("game") },
        { label: "TOWER ALMANAC", value: "H", go: () => openAlmanac(0) },
        {
          label: "AUTOMATIC WAVES",
          value: game.auto ? "ON" : "OFF",
          go: () => {
            game.auto = !game.auto;
            prefs.auto = game.auto;
            persist();
            save();
          },
        },
        {
          label: "SETTINGS",
          value: "→",
          go: () => {
            previousView = "pause";
            modalIndex = 0;
            show("settings");
          },
        },
        { label: "SAVE AND RETURN TO LOBBY", value: "→", go: lobby },
      ];
    if (view === "settings")
      return [
        {
          label: "SOUND EFFECTS",
          value: prefs.sound ? "ON" : "OFF",
          go: () => {
            prefs.sound = !prefs.sound;
            persist();
          },
        },
        {
          label: "REDUCED EFFECTS",
          value: prefs.low ? "ON" : "OFF",
          go: () => {
            prefs.low = !prefs.low;
            persist();
          },
        },
        {
          label: "FULLSCREEN",
          value: "ENTER",
          go: () => {
            if (document.fullscreenElement) document.exitFullscreen?.();
            else
              document.documentElement
                .requestFullscreen?.()
                .catch(() => toast("Fullscreen unavailable."));
          },
        },
        {
          label: "BACK",
          value: "ESC",
          go: () => {
            modalIndex = 0;
            show(previousView);
          },
        },
      ];
    if (view === "result")
      return [
        ...(game.phase === "won"
          ? [
              {
                label: "CONTINUE INTO ENDLESS",
                value: "→",
                go: () => {
                  game.continueEndless();
                  phaseKey = "";
                  show("game");
                  save();
                },
              },
            ]
          : []),
        { label: "NEW DEFENSE", value: "→", go: () => start() },
        { label: "RETURN TO LOBBY", value: "→", go: lobby },
      ];
    return [];
  }
  function renderModal() {
    const list = modalItems();
    modalIndex = clamp(modalIndex, 0, list.length - 1);
    $(view + "-options").replaceChildren(
      ...list.map((item, i) => navRow(item, modalIndex === i)),
    );
  }
  function action(id, kind) {
    if (!game || view !== "game" || suspended) return;
    const p = game.players[id],
      t = p && game.towerAt(p.c, p.r);
    if (!p) return;
    let result;
    if (kind === "place") result = t ? { ok: true } : game.place(id);
    if (kind === "upgrade")
      result = t
        ? game.upgrade(id, t)
        : { ok: false, reason: "Move onto a tower to upgrade it." };
    if (kind === "priority") {
      game.setPriority(id, t);
      result = { ok: true };
    }
    if (kind === "cycle") {
      game.cycleTower(id);
      result = { ok: true };
    }
    if (kind === "sell") result = game.sell(id, t);
    if (result?.reason) toast(result.reason);
    if (result?.ok) {
      sound("click", 0.08);
      panelKeys[id] = "";
      save();
      updateHUD();
    }
  }
  function buildHotbars() {
    const key =
      game.players.map((p) => p.loadout.join(",")).join("|") + A.ready;
    if (key === hotbarKey) return;
    hotbarKey = key;
    const root = $("hotbars");
    root.className = "hotbars" + (game.count === 1 ? " solo" : "");
    root.replaceChildren(
      ...game.players.map((p) => {
        const bar = document.createElement("section"),
          head = document.createElement("div"),
          name = document.createElement("b"),
          hint = document.createElement("span"),
          slots = document.createElement("div");
        bar.className = "hotbar p" + (p.id + 1);
        bar.dataset.player = p.id;
        head.className = "hotbar-header";
        name.textContent = "PLAYER " + (p.id + 1);
        hint.textContent = p.id
          ? "ARROWS · ENTER PLACE · RSHIFT UPGRADE"
          : "WASD · E PLACE · R UPGRADE";
        head.append(name, hint);
        slots.className = "loadout-line";
        p.loadout.forEach((kind, i) =>
          slots.append(
            slotElement(
              kind,
              p.id ? (i === 4 ? "0" : String(i + 6)) : String(i + 1),
              i === p.slot,
            ),
          ),
        );
        bar.append(head, slots);
        return bar;
      }),
    );
  }
  function renderPanel(id) {
    const p = game.players[id],
      panel = $("player-panel-" + id);
    panel.hidden = !p;
    if (!p) return;
    const t = game.towerAt(p.c, p.r),
      kind = t?.kind || p.loadout[p.slot],
      d = DEF[kind],
      level = t?.level || 0,
      current = game.stats({ kind, level }),
      next = d.stages[Math.min(4, level + 1)],
      nextStats = game.stats({ kind, level: Math.min(4, level + 1) }),
      key = [
        p.c,
        p.r,
        p.slot,
        t?.id,
        t?.level,
        t?.priority,
        Math.floor(game.balance(id)),
        game.event,
        game.environment,
        A.ready,
      ].join("|");
    if (panelKeys[id] !== key) {
      panelKeys[id] = key;
      const can = t && game.canControl(id, t),
        max = t && level === 4,
        own = t && t.owner === id;
      panel.innerHTML = `<div class="player-heading"><b>PLAYER ${id + 1}</b><strong>${money(game.balance(id))}</strong></div><div class="cash-label">${game.shared ? "SHARED MATCH CASH" : "PERSONAL MATCH CASH"} · ∞ SHOP COINS</div><div class="inspect-kicker"><span>${t ? "STAGE " + level : "PLACE TOWER"}</span><span>${p.c + 1} / ${p.r + 1}</span></div><h2>${d.name}</h2><div class="inspect-role">${d.role}${t ? " · P" + (t.owner + 1) : ""}</div><div class="stage-models ${max ? "max-stage" : ""}"><div><canvas id="current-${id}" width="130" height="155"></canvas><small>${t ? "CURRENT" : "DEPLOYMENT"}</small></div>${max ? "" : `<span>→</span><div><canvas id="next-${id}" width="130" height="155"></canvas><small>NEXT STAGE</small></div>`}</div><div class="stage-title">${max ? "FULLY UPGRADED · " + d.stages[level].name : next.name}</div><div class="stats-table"></div><div class="upgrade-key ${t ? (max || !can || game.balance(id) < next.cost ? "disabled" : "") : !game.placement(id).ok ? "disabled" : ""}"><span>${t ? (max ? "MAXIMUM STAGE" : "UPGRADE · " + money(next.cost)) : "PLACE · " + money(d.price)}</span><kbd>${t ? (id ? "RSHIFT" : "R") : id ? "ENTER" : "E"}</kbd></div><p class="gear-note">${max ? d.stages[level].gear : next.gear}</p><div class="passive-status" id="passive-${id}"></div><div class="tower-actions">${t ? `<b>TARGET ${t.priority.toUpperCase()}</b> · <kbd>${id ? "NUM ." : "T"}</kbd><br />${own ? "<kbd>" + (id ? "BACKSPACE" : "X") + "</kbd> HOLD TO SELL · " + money(t.spent * 0.7) : "OWNED BY PLAYER " + (t.owner + 1)}` : `${id ? "6–0" : "1–5"} CHOOSE TOWER`}</div><p class="placement-reason">${t ? d.stages[level].note : game.placement(id).reason || "Build beside the route."}</p>`;
      portrait($("current-" + id), kind, level);
      if (!max) portrait($("next-" + id), kind, Math.min(4, level + 1));
      const entries = [
        [
          "DAMAGE",
          current.damage + (current.burst > 1 ? " ×" + current.burst : ""),
          next.damage + (next.burst > 1 ? " ×" + next.burst : ""),
        ],
        [
          "INTERVAL",
          current.rate.toFixed(2) + "s",
          nextStats.rate.toFixed(2) + "s",
        ],
        [
          "RANGE",
          (current.range / C).toFixed(1),
          (nextStats.range / C).toFixed(1),
        ],
        [
          "DPS",
          ((current.damage * current.burst) / current.rate).toFixed(1),
          ((nextStats.damage * nextStats.burst) / nextStats.rate).toFixed(1),
        ],
      ];
      const table = panel.querySelector(".stats-table");
      table.replaceChildren(
        ...entries.map(([label, a, b]) => {
          const row = document.createElement("div");
          row.className = "stat-row";
          const name = document.createElement("span"),
            from = document.createElement("b"),
            arrow = document.createElement("i"),
            to = document.createElement("b");
          name.textContent = label;
          from.textContent = a;
          arrow.textContent = max ? "" : "→";
          to.textContent = max ? "" : b;
          to.className = a === b ? "" : "improved";
          row.append(name, from, arrow, to);
          return row;
        }),
      );
    }
    const passive = $("passive-" + id);
    if (kind === "scout" && t?.level === 4) {
      const alive = game.troops.filter((u) => u.source === t.id).length;
      passive.innerHTML =
        "<b>REINFORCEMENTS · AUTOMATIC</b>" +
        (t.stunUntil > game.time
          ? "Radio disrupted."
          : game.phase === "build"
            ? "Begins when the wave starts."
            : "Next troop in " +
              Math.max(0, Math.ceil(t.nextTroop - game.time)) +
              "s · " +
              alive +
              " active") +
        "<br />Medium-range rifle · 3 contact hits";
    } else if (kind === "scout")
      passive.innerHTML =
        "<b>MAX-STAGE PASSIVE</b>Double Tap deploys one rifle troop every 10 seconds.";
    else
      passive.innerHTML =
        "<b>ARMOR PENETRATION</b>" +
        Math.round(current.pierce * 100) +
        "% of armor ignored.";
  }
  function updateHUD() {
    if (!game) return;
    buildHotbars();
    for (let id = 0; id < 2; id++) renderPanel(id);
    for (const bar of $("hotbars").children) {
      const p = game.players[+bar.dataset.player];
      [...bar.querySelector(".loadout-line").children].forEach((cell, i) =>
        cell.classList.toggle("selected", p.slot === i),
      );
    }
    $("map-name").textContent =
      MAPS[game.map].name.toUpperCase() +
      " · " +
      MODES[game.mode].name.toUpperCase();
    $("wave-name").textContent =
      game.phase === "build"
        ? "WAVE " + (game.wave + 1) + " PREPARATION"
        : "WAVE " + game.wave;
    $("base-hp").textContent = Math.ceil(game.baseHp) + " / " + game.baseMax;
    $("base-fill").style.width = (game.baseHp / game.baseMax) * 100 + "%";
    $("wave-status").textContent =
      game.phase === "build"
        ? "BUILD AND UPGRADE BEFORE DEPLOYMENT"
        : game.enemies.length + game.queue.length + " ENEMIES REMAIN";
    $("clock").textContent = clock(game.elapsed);
    $("wave-action").hidden = game.phase !== "build";
    const preview = wavePlan(game.wave + 1, game.count, game.seed, game.mode),
      event = waveEvent(game.wave + 1, game.seed);
    $("wave-preview").textContent =
      preview.length +
      " UNITS" +
      (preview.includes("miniboss") ? " · MINIBOSS" : "") +
      (preview.includes("boss") ? " · FINAL BOSS" : "") +
      (game.auto && game.wave
        ? " · AUTO " + Math.max(0, Math.ceil(game.prepUntil - game.time)) + "s"
        : "");
    const ev = EVENTS[game.event];
    $("event-banner").hidden = !ev && game.environment < 2;
    $("event-name").textContent =
      game.environment >= 2 ? "BATTLEFIELD TRANSFORMATION" : ev?.name || "";
    $("event-detail").textContent =
      game.environment >= 3
        ? "Rifts are deploying reinforcements. Tower fire is 12% slower."
        : game.environment === 2
          ? "Unstable ground. Avoid marked discharges."
          : ev?.detail || "";
    const boss = game.enemies.find((e) => e.kind === "boss");
    $("boss-panel").hidden = !boss;
    if (boss) {
      $("boss-name").textContent = boss.name;
      $("boss-phase").textContent = "PHASE " + boss.phase;
      $("boss-fill").style.width =
        Math.max(0, boss.hp / boss.maxHp) * 100 + "%";
    }
    const phase = game.phase + ":" + game.wave;
    if (phase !== phaseKey) {
      phaseKey = phase;
      if (game.phase === "build") save();
      if (game.phase === "won" || game.phase === "over") {
        $("result-label").textContent =
          game.phase === "won" ? "DEFENSE COMPLETE" : "DEFENSE ENDED";
        $("result-title").textContent =
          game.phase === "won" ? "Base secured" : "Base overrun";
        $("result-stats").textContent =
          "WAVE " + game.wave + " · " + game.kills + " ENEMIES DEFEATED";
        if (game.phase === "over")
          try {
            localStorage.removeItem(SAVE);
          } catch {}
        else save();
        modalIndex = 0;
        show("result");
      }
    }
  }
  function menuKey(code) {
    const up = ["KeyW", "ArrowUp"].includes(code),
      down = ["KeyS", "ArrowDown", "Tab"].includes(code),
      left = ["KeyA", "ArrowLeft"].includes(code),
      right = ["KeyD", "ArrowRight"].includes(code),
      confirm = ["KeyE", "Enter", "Space"].includes(code);
    if (view === "lobby") {
      const items = lobbyItems();
      if (up || down)
        navIndex = (navIndex + (up ? -1 : 1) + items.length) % items.length;
      const item = items[navIndex];
      if (left || right) item.change?.(left ? -1 : 1);
      if (confirm) {
        if (item.go) item.go();
        else item.change?.(1);
      }
      persist();
      if (view === "lobby") renderLobby();
    } else if (["pause", "settings", "result"].includes(view)) {
      const list = modalItems();
      if (up || down)
        modalIndex = (modalIndex + (up ? -1 : 1) + list.length) % list.length;
      if (confirm || left || right) list[modalIndex].go?.();
      if (["pause", "settings", "result"].includes(view)) renderModal();
    } else if (view === "almanac") {
      if (left || right)
        almanacKind =
          (almanacKind + (left ? -1 : 1) + TOWERS.length) % TOWERS.length;
      if (up || down) almanacStage = clamp(almanacStage + (up ? -1 : 1), 0, 4);
      if (code === "KeyQ") almanacOwner = 1 - almanacOwner;
      if (/^Digit[0-9]$/.test(code)) {
        const n = +code.at(-1);
        almanacOwner = n >= 1 && n <= 5 ? 0 : 1;
        almanacSlot = n >= 1 && n <= 5 ? n - 1 : n === 0 ? 4 : n - 6;
      }
      if (confirm) equip();
      if (code === "Backspace" && !game) {
        const p = prefs.profiles[almanacOwner];
        if (p.loadout.filter(Boolean).length > 1) {
          p.loadout[almanacSlot] = null;
          persist();
        } else toast("Keep at least one tower equipped.");
      }
      renderAlmanac();
    }
  }
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const known =
      /^(Key[WASDERFTXPHQ]|Arrow(Up|Down|Left|Right)|Digit[0-9]|Numpad[0-5]|NumpadDecimal|Enter|ShiftRight|Slash|Backspace|Escape|Space|Tab)$/.test(
        e.code,
      );
    if (!known) return;
    e.preventDefault();
    if (e.code === "Escape") {
      if (view === "game") {
        save();
        modalIndex = 0;
        show("pause");
      } else if (view === "pause") show("game");
      else if (
        view === "almanac" ||
        view === "settings" ||
        view === "credits"
      ) {
        modalIndex = 0;
        show(previousView);
      }
      return;
    }
    if (e.code === "KeyH" && ["lobby", "pause"].includes(view)) {
      openAlmanac(0);
      return;
    }
    if (e.code === "KeyP" && view === "pause") {
      show("game");
      return;
    }
    if (view !== "game") {
      menuKey(e.code);
      return;
    }
    held.add(e.code);
    if (e.repeat) return;
    if (e.code === "KeyP") {
      save();
      modalIndex = 0;
      show("pause");
      return;
    }
    if (e.code === "KeyH" || e.code === "Tab") {
      openAlmanac(0);
      return;
    }
    if (e.code === "Space") {
      if (!game.startWave()) toast("Place a tower before starting the wave.");
      else {
        sound("vault", 0.1);
        save();
        updateHUD();
      }
      return;
    }
    for (let id = 0; id < game.count; id++) {
      const keys = pkeys[id];
      if (Object.values(keys).slice(0, 4).includes(e.code)) moveAt[id] = 0;
      for (const actionName of ["place", "upgrade", "priority", "cycle"])
        if (e.code === keys[actionName]) action(id, actionName);
      if (/^Digit[0-9]$/.test(e.code)) {
        const n = +e.code.at(-1),
          slot = id === 0 ? n - 1 : n === 0 ? 4 : n - 6;
        if (
          (id === 0 && n >= 1 && n <= 5) ||
          (id === 1 && (n >= 6 || n === 0))
        ) {
          if (!game.select(id, slot)) toast("This loadout slot is empty.");
          updateHUD();
        }
      }
      if (id === 1 && /^Numpad[1-5]$/.test(e.code)) {
        game.select(id, +e.code.at(-1) - 1);
        updateHUD();
      }
    }
  });
  window.addEventListener("keyup", (e) => {
    held.delete(e.code);
    pkeys.forEach((k, id) => {
      if (e.code === k.sell) sellAt[id] = null;
    });
  });
  function input() {
    for (const p of game.players) {
      const k = pkeys[p.id],
        dx = +held.has(k.right) - +held.has(k.left),
        dy = +held.has(k.down) - +held.has(k.up);
      if ((dx || dy) && game.time >= moveAt[p.id]) {
        game.moveCursor(p.id, dx, dy);
        moveAt[p.id] = game.time + (dx && dy ? 0.17 : 0.12);
      }
      const t = game.towerAt(p.c, p.r);
      if (held.has(k.sell) && t && t.owner === p.id) {
        const hold = sellAt[p.id];
        if (!hold || hold.id !== t.id)
          sellAt[p.id] = { id: t.id, start: game.time };
        else if (game.time - hold.start >= 0.7) {
          action(p.id, "sell");
          sellAt[p.id] = null;
        }
      } else sellAt[p.id] = null;
    }
  }
  window.addEventListener("blur", () => {
    suspended = true;
    clear();
    save();
  });
  window.addEventListener("focus", () => {
    suspended = document.hidden;
    clear();
    last = performance.now();
  });
  document.addEventListener("visibilitychange", () => {
    suspended = document.hidden;
    clear();
    if (suspended) save();
    last = performance.now();
  });
  window.addEventListener("pagehide", save);
  window.addEventListener("beforeunload", save);
  function events() {
    for (const e of game.events) {
      if (["build", "upgrade"].includes(e.type)) sound("click", 0.1);
      if (e.type === "shot" && performance.now() - lastShot > 130) {
        sound("click", 0.02);
        lastShot = performance.now();
      }
      if (e.type === "wave")
        notice(
          "WAVE " +
            e.wave +
            (e.event ? " · " + EVENTS[e.event].name.toUpperCase() : ""),
          4000,
        );
      if (e.type === "clear") {
        notice("WAVE CLEAR · +" + money(e.bonus) + " EACH");
        sound("bank", 0.12);
        save();
      }
      if (e.type === "leak") {
        notice("BASE HIT · −" + e.damage, 2000);
        sound("hit", 0.08);
      }
      if (e.type === "bossarrival") notice(e.name.toUpperCase(), 5000);
      if (e.type === "transform") {
        notice(e.name.toUpperCase() + " · PHASE " + e.phase, 6500);
        sound("vault", 0.14);
      }
      if (
        [
          "build",
          "upgrade",
          "destroy",
          "troop",
          "troophit",
          "discharge",
          "transform",
        ].includes(e.type)
      )
        effects.push({
          ...e,
          born: performance.now(),
          life:
            e.type === "transform" ? 1700 : e.type === "destroy" ? 450 : 600,
        });
    }
    game.events = [];
    if (effects.length > (prefs.low ? 35 : 100))
      effects = effects.slice(-(prefs.low ? 35 : 100));
  }
  function drawEffect(e, now) {
    if (!Number.isFinite(e.x) || !Number.isFinite(e.y)) return;
    const t = clamp((now - e.born) / e.life, 0, 1),
      r =
        (e.type === "discharge" ? C * 1.4 : e.type === "upgrade" ? 42 : 30) * t;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle =
      e.type === "destroy"
        ? "#d7bfa0"
        : e.type === "discharge"
          ? "#e9bd80"
          : "#bdd7c2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
    ctx.stroke();
    if (!prefs.low)
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + e.id;
        ctx.fillStyle = ctx.strokeStyle;
        ctx.fillRect(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 3, 3);
      }
    ctx.restore();
  }
  function draw(now) {
    const elapsed = Math.min(0.08, (now - last) / 1000);
    last = now;
    const playing =
      view === "game" &&
      !suspended &&
      game &&
      !["won", "over"].includes(game.phase);
    if (playing) {
      acc = Math.min(0.085, acc + elapsed);
      let steps = 0;
      while (acc >= DT && steps++ < 5) {
        input();
        game.step();
        events();
        acc -= DT;
      }
    } else acc = 0;
    const width = innerWidth,
      height = innerHeight,
      dpr = Math.min(devicePixelRatio || 1, prefs.low ? 1 : 1.5);
    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#152734";
    ctx.fillRect(0, 0, width, height);
    if (game) {
      const v = fixedView(width, height, game.arena),
        alpha = playing ? clamp(acc / DT, 0, 1) : 1;
      ctx.save();
      ctx.translate(v.ox, v.oy);
      ctx.scale(v.scale, v.scale);
      art.floor(game);
      art.decor(game);
      art.route(game);
      art.base(game);
      for (const p of game.players) {
        const t = game.towerAt(p.c, p.r),
          kind = t?.kind || p.loadout[p.slot];
        if (kind)
          art.range(
            t || { kind, level: 0, x: (p.c + 0.5) * C, y: (p.r + 0.5) * C },
            game,
            p.color,
          );
      }
      art.hazards(game);
      for (const t of game.towers) art.tower(t, game);
      for (const e of game.enemies) art.enemy(e, game, alpha);
      for (const u of game.troops) art.troop(u, game, alpha);
      art.shots(game);
      for (const p of game.players) art.cursor(p, game, alpha);
      effects = effects.filter((e) => now - e.born < e.life);
      for (const e of effects) drawEffect(e, now);
      ctx.restore();
      if (now - lastUI > 100) {
        lastUI = now;
        updateHUD();
      }
    }
    if (now > noticeUntil) $("notice").textContent = "";
    if (now > toastUntil) $("toast").textContent = "";
    requestAnimationFrame(draw);
  }
  root.GridDefenseApp = {
    get game() {
      return game;
    },
    get view() {
      return view;
    },
    get paused() {
      return view !== "game" || suspended;
    },
    get layout() {
      return game && fixedView(innerWidth, innerHeight, game.arena);
    },
    start,
    save,
    refresh() {
      panelKeys = ["", ""];
      hotbarKey = "";
      updateHUD();
    },
    openAlmanac,
  };
  persist();
  renderLobby();
  A.promise.then(() => {
    if (view === "lobby") renderLobby();
    if (view === "almanac") renderAlmanac();
    panelKeys = ["", ""];
    hotbarKey = "";
  });
  requestAnimationFrame(draw);
})(globalThis);
