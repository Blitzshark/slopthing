(function (root) {
  "use strict";
  const {
      Game,
      CELL: C,
      DT,
      MAPS,
      MODES,
      LEVELS,
      resolveTower,
      randomBattlefield,
      cameraLayout,
      BOSSES,
      TOWERS,
      DEF,
      STARTERS,
      ENEMIES,
      clamp,
      water,
      wavePlan,
      freshProfile,
    } = root.GridDefense,
    A = root.GridAssets,
    $ = (id) => document.getElementById(id),
    canvas = $("arena"),
    ctx = canvas.getContext("2d"),
    art = root.GridArt.create(ctx),
    STORE = "grid-defense-prefs-v3",
    SAVE = "grid-defense-run-v3";
  const p2Inspector = $("inspector").cloneNode(true);
  p2Inspector.id = "inspector-p2";
  for (const element of p2Inspector.querySelectorAll("[id]"))
    element.id += "-p2";
  $("inspector").after(p2Inspector);
  $("inspector").dataset.player = "0";
  p2Inspector.dataset.player = "1";
  $("inspector").classList.add("tower-inspector");
  p2Inspector.classList.add("tower-inspector");
  const p2Base = $("base-inspector").cloneNode(true);
  p2Base.id = "base-inspector-p2";
  for (const el of p2Base.querySelectorAll("[id]")) el.id += "-p2";
  $("base-inspector").after(p2Base);
  $("base-inspector").dataset.player = "0";
  p2Base.dataset.player = "1";
  let draftSignature = "",
    armoryWasPaused = false;
  let prefs = {};
  try {
    const stored = root.GridSafeStorage.read(localStorage, STORE, (raw) => {
      const p = JSON.parse(raw);
      return p && typeof p === "object" && !Array.isArray(p) ? p : null;
    });
    if (stored) prefs = stored.value;
  } catch {}
  function profile(old) {
    const p = freshProfile();
    if (!old || typeof old !== "object") return p;
    p.coins = Number.isFinite(old.coins)
      ? Math.max(0, Math.floor(old.coins))
      : 250;
    p.necromancer = !!old.necromancer;
    p.regent = !!old.regent;
    p.unlocked = [
      ...new Set(
        [
          ...STARTERS,
          ...(Array.isArray(old.unlocked)
            ? old.unlocked.map(resolveTower)
            : []),
        ].filter((k) => DEF[k]),
      ),
    ];
    p.loadout = [
      ...new Set(
        (Array.isArray(old.loadout)
          ? old.loadout.map(resolveTower)
          : STARTERS
        ).filter((k) => p.unlocked.includes(k)),
      ),
    ].slice(0, 5);
    for (const key of STARTERS)
      if (p.loadout.length < 5 && !p.loadout.includes(key)) p.loadout.push(key);
    return p;
  }
  delete prefs.campaign;
  prefs.profiles = [profile(prefs.profiles?.[0]), profile(prefs.profiles?.[1])];
  prefs.claimed =
    prefs.claimed && typeof prefs.claimed === "object" ? prefs.claimed : {};
  delete prefs.firstPerson;
  delete prefs.view3d;
  let count = prefs.count === 1 ? 1 : 2,
    splitScreen = !!prefs.splitScreen,
    gameMode = MODES[prefs.gameMode] ? prefs.gameMode : "defense",
    abilityKey = "",
    game = null,
    inGame = false,
    paused = false,
    suspended = document.hidden,
    active = 0,
    held = new Set(),
    nextMove = [0, 0],
    sellHold = [null, null],
    baseMenus = [false, false],
    abilityMenus = [null, null],
    armoryPlayer = 0,
    armorySlot = 4,
    armoryFocus = 0,
    armoryList = [],
    effects = [],
    notices = [],
    previous = performance.now(),
    acc = 0,
    uiKey = "",
    inspectKey = "",
    inspectKeys = ["", ""],
    armoryKey = "",
    phaseKey = "",
    toastUntil = 0,
    lastShot = 0,
    lastUI = 0,
    settingsWasPause = false,
    recorded = false;
  const camera = {
      x: MAPS[0].w * 0.63,
      y: MAPS[0].h * 0.48,
      z: 1,
      desired: 0.92,
    },
    splitCameras = [0, 1].map(() => ({ ...camera })),
    soundPools = new Map(),
    money = (n) => "$" + Math.floor(n).toLocaleString("en-US"),
    clock = (t) =>
      `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  $("sound").checked = prefs.sound !== false;
  $("low-effects").checked = !!prefs.low;
  $("impact-flashes").checked = prefs.impactFlashes !== false;
  $("shared-cash").checked = prefs.shared !== false;
  $("auto-waves").checked = !!prefs.auto;
  $("difficulty").value = ["relaxed", "standard", "veteran"].includes(
    prefs.difficulty,
  )
    ? prefs.difficulty
    : "standard";
  function savePrefs() {
    prefs = {
      ...prefs,
      count,
      splitScreen,
      gameMode,
      shared: $("shared-cash").checked,
      auto: $("auto-waves").checked,
      sound: $("sound").checked,
      low: $("low-effects").checked,
      impactFlashes: $("impact-flashes").checked,
      difficulty: $("difficulty").value,
    };
    try {
      root.GridSafeStorage.write(
        localStorage,
        STORE,
        JSON.stringify(prefs),
        (raw) => {
          const p = JSON.parse(raw);
          return p && typeof p === "object" ? p : null;
        },
      );
    } catch {}
  }
  function toast(text) {
    $("toast").textContent = text;
    toastUntil = performance.now() + 2800;
  }
  function sound(name, volume = 0.15) {
    if (!$("sound").checked || !A.sounds[name]) return;
    let pool = soundPools.get(name);
    if (!pool) {
      pool = Array.from({ length: 3 }, () => {
        const a = new Audio(A.sounds[name]);
        a.preload = "auto";
        return a;
      });
      soundPools.set(name, pool);
    }
    const a = pool.find((a) => a.paused || a.ended);
    if (a) {
      a.volume = volume;
      a.currentTime = 0;
      a.play().catch(() => {});
    }
  }
  let lastAutoSave = performance.now();
  function readRun() {
    try {
      const result = root.GridSafeStorage.read(localStorage, SAVE, (raw) =>
        Game.restore(JSON.parse(raw)),
      );
      if (result?.recovered)
        $("save-status").textContent =
          "Recovered the previous valid checkpoint.";
      return result?.value || null;
    } catch {
      return null;
    }
  }
  function saveRun() {
    if (!game || game.phase === "over") return false;
    try {
      const ok = root.GridSafeStorage.write(
        localStorage,
        SAVE,
        JSON.stringify(game.serialize()),
        (raw) => Game.restore(JSON.parse(raw)),
      );
      $("save-status").textContent = ok
        ? "Checkpoint saved on this device."
        : "Could not save. Browser storage may be full or unavailable.";
      return ok;
    } catch {
      $("save-status").textContent = "Saving is unavailable in this browser.";
      return false;
    }
  }
  $("checkpoint-save").onclick = () =>
    toast(saveRun() ? "Checkpoint saved." : "Could not save on this device.");
  function clearInput() {
    abilityMenus = [null, null];
    abilityKey = "";
    held.clear();
    sellHold = [null, null];
    nextMove = [0, 0];
  }
  function towerIcon(canvas, kind, level = 1, state = null) {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    if (state?.mimic) c.filter = "grayscale(1) brightness(1.6)";
    root.GridArt.icon(
      c,
      canvas.width / 2,
      canvas.height / 2,
      kind,
      canvas.width *
        (kind === "cathedral-bell"
          ? 0.3
          : kind === "grandmaster"
            ? 0.4
            : ["reaper", "boxer"].includes(kind)
              ? 0.48
              : kind === "hydra"
                ? 0.36
                : 0.78),
      level,
      -Math.PI / 2,
      0,
      0,
      state,
    );
    c.restore();
  }
  function menuState() {
    $("menu").classList.toggle("enemy-lobby", gameMode === "enemy");
    $("enemy-lobby-help").hidden = gameMode !== "enemy";
    $("play").firstChild.textContent =
      gameMode === "enemy" ? "START ASSAULT " : "START DEFENSE ";
    const allUnlocked = prefs.profiles.every((p) =>
      TOWERS.every((d) => p.unlocked.includes(d.id)),
    );
    $("unlock-all").disabled = allUnlocked;
    $("unlock-all").textContent = allUnlocked
      ? "ALL TOWERS UNLOCKED"
      : "UNLOCK ALL TOWERS · U";
    $("mode-coop").classList.toggle("selected", count === 2);
    $("mode-solo").classList.toggle("selected", count === 1);
    $("menu-coins").textContent = "VIEW ALL TOWERS";
    $("unlock-all").hidden = true;
    $("best").textContent = prefs.best
      ? "BEST WAVE " + prefs.best
      : "BEST WAVE —";
    const saved = readRun();
    $("continue").hidden = !saved || saved.phase === "over";
    if (saved)
      $("continue").firstChild.textContent =
        "CONTINUE · WAVE " +
        (saved.phase === "build" ? saved.wave + 1 : saved.wave) +
        " ";
    $("split-choice").hidden = count !== 2;
    $("mode-description").textContent = MODES[gameMode].desc;
    $("game-modes").replaceChildren(
      ...Object.entries(MODES).map(([id, d]) => {
        const b = document.createElement("button");
        b.textContent = d.name;
        b.className = id === gameMode ? "selected" : "";
        b.onclick = () => {
          gameMode = id;
          savePrefs();
          menuState();
        };
        return b;
      }),
    );
    $("lobby-loadouts").replaceChildren(
      ...prefs.profiles.slice(0, count).map((p, id) => {
        const row = document.createElement("section"),
          head = document.createElement("header"),
          icons = document.createElement("div"),
          edit = document.createElement("button");
        row.className = "lobby-loadout p" + (id + 1);
        head.textContent = "PLAYER " + (id + 1) + " · FIVE RANDOM TOWERS";
        icons.className = "lobby-towers";
        for (const key of p.loadout) {
          const c = document.createElement("canvas");
          c.width = 52;
          c.height = 52;
          c.title = DEF[key].name;
          const cc = c.getContext("2d");
          cc.fillStyle = "#b6cbbd";
          cc.font = "bold 32px sans-serif";
          cc.textAlign = "center";
          cc.fillText("?", 26, 38);
          icons.append(c);
        }
        edit.textContent = "VIEW TOWER POOL";
        edit.onclick = () => {
          armoryPlayer = id;
          showArmory();
        };
        row.append(head, icons, edit);
        return row;
      }),
    );
  }
  function unlockAllTowers() {
    for (const p of prefs.profiles) p.unlocked = TOWERS.map((d) => d.id);
    armoryKey = "";
    savePrefs();
    menuState();
    toast("All towers are available in random drafts.");
  }
  $("unlock-all").onclick = unlockAllTowers;
  $("mode-coop").onclick = () => {
    count = 2;
    savePrefs();
    menuState();
  };
  $("mode-solo").onclick = () => {
    count = 1;
    savePrefs();
    menuState();
  };
  $("difficulty").onchange = savePrefs;
  $("shared-cash").onchange = savePrefs;
  function start(existing = null) {
    game =
      existing ||
      new Game({
        count,
        ...randomBattlefield(
          (Date.now() ^ Math.floor(Math.random() * 4294967296)) >>> 0,
        ),
        speed:
          Number.isInteger(prefs.speed) && prefs.speed >= 1 && prefs.speed <= 20
            ? prefs.speed
            : 1,
        mode: gameMode,
        shared: $("shared-cash").checked,
        difficulty: $("difficulty").value,
        auto: $("auto-waves").checked,
        randomized: true,
        evolutions: prefs.profiles.map((p) => !!p.necromancer),
        regents: prefs.profiles.map((p) => !!p.regent),
        loadouts: prefs.profiles.map((p) => p.loadout),
      });
    inGame = true;
    paused = false;
    baseMenus = [false, false];
    $("base-inspector").hidden = $("base-inspector-p2").hidden = true;
    active = 0;
    recorded = false;
    effects = [];
    notices = [];
    uiKey = inspectKey = phaseKey = abilityKey = "";
    clearInput();
    acc = 0;
    previous = performance.now();
    camera.x = game.players[0].x;
    camera.y = game.players[0].y;
    camera.desired = 0.92;
    camera.z = 0.9;
    splitCameras.forEach((cam, id) =>
      Object.assign(cam, {
        x: game.players[id]?.x || camera.x,
        y: game.players[id]?.y || camera.y,
        z: 0.9,
        desired: 0.92,
      }),
    );
    syncSplit();
    for (const id of [
      "menu",
      "result",
      "pause",
      "settings",
      "armory",
      "credits",
    ])
      $(id).hidden = true;
    $("hud").hidden = false;
    $("p2-wallet").hidden = game.count === 1;
    $("inspector-p2").hidden = game.count === 1;
    $("hud").classList.toggle("two-player", game.count === 2);
    $("auto-waves").checked = game.auto;
    for (const id of ["hotbars", "ability-rails"])
      $(id).hidden = game.mode === "enemy";
    $("enemy-command").hidden = game.mode !== "enemy";
    buildHotbars();
    savePrefs();
    saveRun();
    sound("click");
    ui();
  }
  $("play").onclick = () => start();
  $("continue").onclick = () => {
    const saved = readRun();
    if (saved) start(saved);
    else {
      toast("No saved defense found.");
      menuState();
    }
  };
  $("again").onclick = () => start();
  function menu() {
    saveRun();
    inGame = false;
    paused = false;
    clearInput();
    for (const id of ["hud", "pause", "result", "settings"])
      $(id).hidden = true;
    $("menu").hidden = false;
    menuState();
  }
  $("save-exit").onclick = () => {
    if (!saveRun())
      toast("Browser storage is unavailable; this defense cannot be saved.");
    menu();
  };
  $("result-menu").onclick = () => {
    game = null;
    menu();
  };
  $("endless").onclick = () => {
    if (game.continueEndless()) {
      recorded = false;
      phaseKey = "";
      $("result").hidden = true;
      $("hud").hidden = false;
      saveRun();
      ui();
    }
  };
  function pause() {
    if (
      !inGame ||
      ["won", "over"].includes(game.phase) ||
      !$("settings").hidden
    )
      return;
    paused = !paused;
    clearInput();
    $("pause").hidden = !paused;
    if (paused) saveRun();
    acc = 0;
    previous = performance.now();
  }
  $("pause-open").onclick = pause;
  $("resume").onclick = pause;
  function settings() {
    if (!$("settings").hidden) {
      $("settings").hidden = true;
      paused = settingsWasPause;
      clearInput();
      return;
    }
    settingsWasPause = paused;
    paused = true;
    clearInput();
    $("settings").hidden = false;
  }
  for (const id of ["settings-open", "pause-settings", "settings-close"])
    $(id).onclick = settings;
  $("sound").onchange = () => {
    savePrefs();
    if (!$("sound").checked)
      for (const pool of soundPools.values()) for (const a of pool) a.pause();
  };
  $("low-effects").onchange = savePrefs;
  $("impact-flashes").onchange = savePrefs;
  function syncSplit() {
    $("split-lobby").checked = $("split-setting").checked = splitScreen;
    const enabled =
      inGame &&
      game?.count === 2 &&
      (splitScreen ||
        game.airstrikes.length > 0 ||
        game.droneOrders.length > 0);
    $("hud").classList.toggle("split-screen", enabled);
    $("split-divider").hidden = !enabled;
    inspectKey = "";
  }
  function setSplit(value) {
    splitScreen = value;
    syncSplit();
    savePrefs();
    if (inGame) {
      layoutInspectors();
      ui();
    }
  }
  $("split-lobby").onchange = () => setSplit($("split-lobby").checked);
  $("split-setting").onchange = () => setSplit($("split-setting").checked);
  syncSplit();

  $("auto-waves").onchange = () => {
    if (game) game.auto = $("auto-waves").checked;
    savePrefs();
    saveRun();
  };
  $("fullscreen").onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen?.()
      : document.documentElement
          .requestFullscreen?.()
          .catch(() => toast("Fullscreen is unavailable here."));
  $("credits-open").onclick = () => ($("credits").hidden = false);
  $("credits-close").onclick = () => ($("credits").hidden = true);
  const towerPreview = new root.GridAlmanac.TowerPreview("scout"),
    previewCanvas = $("preview-canvas"),
    previewCtx = previewCanvas.getContext("2d"),
    previewArt = root.GridArt.create(previewCtx);
  let previewPaused = false,
    previewEffects = [],
    previewMeterAt = 0;
  function layoutPreview() {
    if ($("armory").hidden || $("tower-preview").hidden) return;
    const shift =
      innerWidth > 660
        ? Math.min(
            0,
            $("loadout-slots").getBoundingClientRect().top -
              $("tower-preview").parentElement.getBoundingClientRect().top,
          )
        : 0;
    $("tower-preview").style.marginTop = shift + "px";
  }
  window.addEventListener("resize", layoutPreview);
  function combatReadout(d, s) {
    const values =
      d.id === "mirror" && s.level >= 2
        ? [
            ["DPS", Math.round(s.damage / s.rate)],
            ["BEAM", "SUSTAINED"],
            ["RANGE", (s.range / C).toFixed(1)],
          ]
        : d.id === "hydra"
          ? [
              [
                "BREATH DPS",
                Math.round((s.damage / Math.max(0.12, s.rate)) * 1.65),
              ],
              ["RECOVERY", s.level >= 5 ? "2.6s" : "3.2s"],
              ["RANGE", (s.range / C).toFixed(1)],
            ]
          : d.id === "boxer"
            ? [
                ["DAMAGE", (s.minDamage ?? 9) + "–" + (s.maxDamage ?? 23)],
                ["FLURRY", "5 SECONDS"],
                ["RANGE", (s.range / C).toFixed(1)],
              ]
            : d.id === "flame"
              ? [
                  ["DPS", Math.round(s.damage / Math.max(0.08, s.rate))],
                  ["FIRING", "CONTINUOUS"],
                  ["RANGE", (s.range / C).toFixed(1)],
                ]
              : [
                  ["DAMAGE", Math.round(s.damage * 10) / 10],
                  ["INTERVAL", s.rate.toFixed(2) + "s"],
                  ["RANGE", (s.range / C).toFixed(1)],
                ];
    values.push(
      ["HIDDEN", s.hidden ? "YES" : "LEVEL " + d.hiddenLevel],
      [
        "AIR",
        s.air ? "YES" : d.airLevel ? "LEVEL " + d.airLevel : "GROUND ONLY",
      ],
    );
    return values;
  }
  function previewUi() {
    $("preview-evolution-controls").hidden = !["reaper", "gargoyle"].includes(
      towerPreview.kind,
    );
    $("preview-necro").textContent =
      towerPreview.kind === "gargoyle"
        ? towerPreview.tower.regent
          ? "O · GARGOYLE VIEW"
          : "O · OBSIDIAN REGENT VIEW"
        : towerPreview.tower.necromancer
          ? "O · REAPER VIEW"
          : "O · NECROMANCER VIEW";
    const p = towerPreview,
      g = p.game,
      t = p.tower,
      d = DEF[p.kind],
      s = p.stats;
    $("preview-name").textContent = t.regent
      ? "Obsidian Regent"
      : t.necromancer
        ? "Necromancer"
        : d.name;
    $("preview-tier").textContent =
      t.necromancer || t.regent
        ? "ULTRA EVOLUTION · MAX LEVEL"
        : "LEVEL " + p.level + " · " + g.upgradeName(p.kind, p.level);
    const income = g.income(t),
      helper = g.towers.find((q) => q !== t),
      values = income
        ? [
            ["PER WAVE", money(income)],
            ["ROLE", "INCOME"],
            ["RANGE", (s.range / C).toFixed(1)],
          ]
        : d.passive && p.kind !== "mimic"
          ? [
              ["ALLY DMG", helper ? Math.round(g.stats(helper).damage) : "—"],
              [
                "ALLY RATE",
                helper ? g.stats(helper).rate.toFixed(2) + "s" : "—",
              ],
              ["RANGE", (s.range / C).toFixed(1)],
            ]
          : combatReadout(d, s);

    $("preview-stats").replaceChildren(
      ...values.map(([label, value]) => {
        const span = document.createElement("span"),
          caption = document.createElement("small"),
          b = document.createElement("b");
        caption.textContent = label;
        b.textContent = value;
        span.append(caption, b);
        return span;
      }),
    );
    $("preview-mechanic").textContent = t.regent
      ? "Obsidian Regent retains its passive dives. Obsidian Verdict summons four suspended blades, then a colossal finishing sword."
      : t.necromancer
        ? "Charged soul slashes slow enemies and steal damage power, growing exponentially to a 50× strike. Dread Dominion transforms the whole map for 30 combat seconds."
        : p.level === 1
          ? d.desc
          : g.upgradeNote({ ...t, level: p.level - 1 });
    $("preview-down").disabled = p.level === 1 || !!t.necromancer || !!t.regent;
    $("preview-up").disabled = p.level >= g.maxLevel(p.kind);
    $("preview-pause").innerHTML =
      "<kbd>P</kbd> " + (previewPaused ? "PLAY" : "PAUSE");
    $("preview-note").textContent =
      p.kind === "mimic"
        ? "Copies the adjacent Scout at its current tier. Dissolves after 30 combat seconds; preview repeats."
        : p.kind === "mirror"
          ? p.level >= 3
            ? "A steady beam links up to five mirrors per player. Each relay adds 60% base damage."
            : "Upgrade to Long Exposure for a slowing beam; Reflect unlocks at stage 3."
          : p.kind === "warden" && p.game.airstrikeFor(0)
            ? "MISSILE CAMERA · WASD / arrows · E / Enter boost · F strike."
            : p.kind === "magician"
              ? "52-card deck every 15s. Rabbit emerges at the thrown hat."
              : p.kind === "sniper"
                ? "Max level: automatic Execution every 10s. No active ability."
                : p.kind === "driller" && p.level >= 3
                  ? "Burrows when needed every 5–10s. Holes recover after 18 combat seconds."
                  : p.kind === "warden" ||
                      (["ranger", "magician"].includes(p.kind) && p.level >= 6)
                    ? "Allies enter at the base on the right and advance toward enemies."
                    : income
                      ? "A test payout every 6s represents wave income. Free preview upgrades."
                      : d.passive
                        ? "Support shown beside a Scout. Free preview upgrades."
                        : p.kind === "mirror" && p.level >= 2
                          ? "Reinforced test targets show sustained beams and the overheat cycle."
                          : "500 HP targets + bosses · Free abilities · Loadouts start at level 1.";
    previewAbilityUi();
  }
  function previewTier(delta) {
    if (towerPreview.setLevel(towerPreview.level + delta)) {
      previewUi();
    }
  }
  function previewAbilityUi() {
    const g = towerPreview.game,
      t = towerPreview.tower,
      d = DEF[t.kind],
      unlocked = g.abilityUnlocked(t);
    if (t.kind === "mirror") {
      $("preview-note").textContent =
        t.mirrorCoolUntil > g.time
          ? "COOLING · " +
            Math.ceil(t.mirrorCoolUntil - g.time) +
            "s · laser resumes automatically."
          : t.mirrorBeam && !t.mirrorBeam.idle
            ? "LASER HELD · " +
              Math.max(0, 8 - (t.mirrorHeat || 0)).toFixed(1) +
              "s until overheat."
            : t.level >= 2
              ? "Light charges through each mirror in order. More mirrors add damage, reach and charge time; eight seconds of firing, then four of cooling."
              : "Upgrade for a sustained laser; Reflect links the spaced mirrors.";
    }
    if (root.GridCurios.ids.includes(t.kind)) {
      const notes = {
        pinball:
          t.level >= 6
            ? "JACKPOT · 1 in 8 launches: one giant 8-ball, 40× direct damage and match cash on impact."
            : "PHYSICAL RICOCHETS · +25% damage per contact · Multiball from level 3.",
        stitchwitch:
          "THREADS LAID · " +
          (t.stitches?.length || 0) +
          " · F unzips the network from level 5.",
        bubbleworks:
          "BUBBLES · " +
          (t.bubbles?.length || 0) +
          " · Drift backward, then burst into nearby enemies.",
        "wrecking-ball": t.swing
          ? "SWINGING · Damage follows the steel ball's actual contact."
          : "IDLE MOMENTUM · Builds a heavier opening swing from level 3. No active ability.",
      };
      $("preview-note").textContent = notes[t.kind];
    }
    if (root.GridOddities.ids.includes(t.kind)) {
      $("preview-note").textContent =
        t.kind === "paperwright"
          ? "PAPER CUT · Physical folds leave a three-second bleed. No active ability."
          : t.kind === "mycelium"
            ? "COLONIES · " +
              (t.colonies?.length || 0) +
              " · Infected enemy deaths grow temporary mushrooms."
            : t.kind === "beekeeper"
              ? "NECTAR · " +
                (t.nectar || 0) +
                " / 5 · HIVES " +
                (t.hives?.length || 0) +
                "/4 · Max level F summons Queen Bee and consumes the hives."
              : "SCRAP · " +
                (t.scrapCharge || 0) +
                " / 3 · Orbiting plates launch a piercing volley.";
    }
    if (root.GridRelics.ids.includes(t.kind)) {
      $("preview-note").textContent =
        t.kind === "cathedral-bell"
          ? "RESONANCE · Light tolls; every third hit shatters. Max level: F winds up a broad stun ring."
          : "ROYAL COURT · Pawn → knight → bishop → rook → queen as upgrades unlock. No active ability.";
    }
    if (root.GridWorkshop.ids.includes(t.kind)) {
      $("preview-note").textContent =
        t.kind === "pressure-chef"
          ? "STICKY DUMPLINGS · Visible fuse, local blast and lingering heat at higher tiers."
          : "CROSSING SIGNAL · Watch the warning lights, then the freight train crosses the road.";
    }
    if (t.kind === "paint-mixer")
      $("preview-note").textContent =
        t.level >= 6
          ? "CHOSEN PIGMENT · " +
            ["RED", "BLUE", "YELLOW"][t.chosenPaint ?? 0] +
            " · Matching dominant coats take +35% defense damage."
          : "Mix paint hits into burning orange, poisonous green or armor-breaking purple.";
    if (t.kind === "gargoyle")
      $("preview-note").textContent = t.regent
        ? "OBSIDIAN REGENT · F: OBSIDIAN VERDICT · Y: TRANSFORMATION"
        : "PETRIFIED " +
          (t.petrifiedCount || 0) +
          "/50 · O: ULTRA PREVIEW · Y: TRANSFORMATION";
    if (t.necromancer)
      $("preview-note").textContent =
        "NEXT SLASH ×" +
        (t.soulMultiplier || 1).toFixed(1) +
        " · 50× CAP · F: DREAD DOMINION";
    if (t.kind === "photocopier")
      $("preview-note").textContent =
        t.level >= 6
          ? "BOSS EDITION · Every fourth scan can print a weakened boss. Maximum two copies."
          : "Every fourth scan prints a fragile paper decoy. Boss copies unlock at maximum level.";
    if (t.kind === "hydra") {
      $("preview-note").textContent =
        t.hydraDigestUntil > g.time
          ? "DIGESTING · " +
            Math.ceil(t.hydraDigestUntil - g.time) +
            "s · heads resume after recovery."
          : t.hydraFeed?.until > g.time
            ? "FEEDING · " + t.hydraMealCount + " swallowed."
            : "Three independent breath bursts. Max level: F feeds, then six seconds of digestion.";
    }
    if (t.kind === "warden")
      $("preview-note").textContent = g.airstrikeFor(0)
        ? "MISSILE CAMERA · WASD / arrows · E / Enter boost · F strike."
        : "Max level: first-person missile. WASD / arrows steer; E / Enter instantly triples descent speed; F strikes.";
    $("preview-ability").hidden = !unlocked;
    if (t.kind === "rail-marshal" && unlocked) {
      const o = g.railOrderFor(0);
      $("preview-note").textContent = o
        ? "WASD / arrows dock on boundary wall · Q rotate at corners · E / Enter confirm."
        : "LEVEL 4 · One tunnel per placed tower. Almanac allows repeated trials.";
      $("preview-ability").textContent = o
        ? "E / F · CONFIRM TUNNEL"
        : "F · PLACE TUNNEL";
      $("preview-ability").disabled = previewPaused;
      return;
    }
    if (t.kind === "drone") {
      const o = g.droneOrderFor(0),
        free = g.droneAvailable(t);
      $("preview-note").textContent = o
        ? "1 / 2 / 3 group size · Q select drone · arrows/WASD aim · E deploy · Esc cancel."
        : free.length +
          " drones ready · F choose patrol · Left / Right view aircraft.";
      $("preview-ability").disabled = previewPaused || (!o && !free.length);
      $("preview-ability").textContent = o
        ? "E / F · DEPLOY DRONES " + o.indices.map((i) => i + 1).join(" + ")
        : free.length
          ? "F · DEPLOY · " + free.length + " READY"
          : "DRONES ON MISSION / REARMING";
      return;
    }
    if (t.kind === "photocopier")
      $("preview-note").textContent =
        "INK " +
        (t.ink ?? g.inkCapacity(t)) +
        "/" +
        g.inkCapacity(t) +
        (t.inkRefillUntil > g.time
          ? " · REFILLING " + (t.inkRefillUntil - g.time).toFixed(1) + "s"
          : " · Empty cartridges refill automatically in three seconds.");
    const cooling =
      t.disabledUntil > g.time ||
      t.hydraDigestUntil > g.time ||
      t.hydraFeed?.until > g.time;
    $("preview-ability").disabled = previewPaused || cooling;
    $("preview-ability").textContent = cooling
      ? (t.kind === "hydra"
          ? t.hydraFeed?.until > g.time
            ? "FEEDING"
            : "DIGESTING"
          : "COOLING") +
        " · " +
        Math.ceil(
          Math.max(
            t.disabledUntil || 0,
            t.hydraDigestUntil || 0,
            t.hydraFeed?.until || 0,
          ) - g.time,
        ) +
        "s"
      : g.airstrikeFor(0)
        ? "F · STRIKE · E BOOST"
        : "F · " +
          (t.regent
            ? "OBSIDIAN VERDICT"
            : t.necromancer
              ? "DREAD DOMINION"
              : d.ability.toUpperCase()) +
          " · NO COOLDOWN";
  }
  $("preview-ability").onclick = () => {
    if (previewPaused || DEF[towerPreview.kind].activeAbility === false) return;
    const result = towerPreview.game.airstrikeFor(0)
      ? towerPreview.game.diveAirstrike(0)
      : towerPreview.useAbility();
    if (!result.ok) toast(result.reason);
    previewUi();
  };
  $("preview-up").onclick = () => previewTier(1);
  $("preview-down").onclick = () => previewTier(-1);
  $("preview-reset").onclick = () => {
    towerPreview.restart();
    previewEffects = [];
    previewUi();
  };
  $("preview-pause").onclick = () => {
    previewPaused = !previewPaused;
    previewUi();
  };
  function drawPreview(dt, now) {
    const p = towerPreview,
      g = p.game;
    const wantedHeight = g.evolutionScene
      ? 360
      : p.tower.verdict?.until > g.time
        ? 420
        : p.kind === "wrecking-ball" ||
            p.tower.blackHole?.until > g.time ||
            p.tower.lastRites?.until > g.time
          ? 360
          : 260;
    if (previewCanvas.height !== wantedHeight)
      previewCanvas.height = wantedHeight;
    const c = previewCtx,
      w = previewCanvas.width,
      h = previewCanvas.height;
    if (!previewPaused && !suspended) {
      if (g.railOrderFor(0) && now / 1000 >= nextMove[0]) {
        const x =
            Number(held.has("KeyD") || held.has("ArrowRight")) -
            Number(held.has("KeyA") || held.has("ArrowLeft")),
          y =
            Number(held.has("KeyS") || held.has("ArrowDown")) -
            Number(held.has("KeyW") || held.has("ArrowUp"));
        if (x || y) {
          g.aimRailTunnel(0, x, y);
          nextMove[0] = now / 1000 + 0.12;
        }
      }
      if (g.droneOrderFor(0) && now / 1000 >= nextMove[0]) {
        const x =
            Number(held.has("KeyD") || held.has("ArrowRight")) -
            Number(held.has("KeyA") || held.has("ArrowLeft")),
          y =
            Number(held.has("KeyS") || held.has("ArrowDown")) -
            Number(held.has("KeyW") || held.has("ArrowUp"));
        if (x || y) {
          g.aimDrones(0, x, y);
          nextMove[0] = now / 1000 + 0.12;
        }
      }
      if (g.airstrikeFor(0))
        g.guideAirstrike(
          0,
          Number(held.has("KeyD") || held.has("ArrowRight")) -
            Number(held.has("KeyA") || held.has("ArrowLeft")),
          Number(held.has("KeyS") || held.has("ArrowDown")) -
            Number(held.has("KeyW") || held.has("ArrowUp")),
        );
      for (const e of p.advance(dt))
        if (
          [
            "beam",
            "arc",
            "blast",
            "impact",
            "flame",
            "pulse",
            "cash",
            "signature",
            "deadshot",
            "airstrike",
          ].includes(e.type)
        ) {
          if (e.type === "flame")
            previewEffects = previewEffects.filter(
              (old) => old.type !== "flame" || old.x !== e.x || old.y !== e.y,
            );
          previewEffects.push({ ...e, born: now });
        }
    }
    previewEffects = previewEffects
      .filter((e) => now - e.born < 300)
      .slice(-60);
    if (g.airstrikeFor(0)) {
      root.GridMissile.draw(
        c,
        g,
        g.airstrikeFor(0),
        { x: 0, y: 0, w, h },
        $("low-effects").checked,
      );
      previewAbilityUi();
      return;
    }
    c.clearRect(0, 0, w, h);
    c.fillStyle = "#19343e";
    c.fillRect(0, 0, w, h);
    let droneFocus = null;
    if (p.kind === "drone") {
      const order = g.droneOrderFor(0),
        missions = p.tower.droneMissions || [],
        i = Number.isInteger(g._previewDroneFocus)
          ? g._previewDroneFocus
          : Math.max(0, missions.findIndex(Boolean));
      const point = order
          ? { x: (order.c + 0.5) * C, y: (order.r + 0.5) * C }
          : g.dronePosition(p.tower, i),
        old = g._previewCamera || point,
        f = 1 - Math.exp(-7 * dt);
      droneFocus = g._previewCamera = {
        x: old.x + (point.x - old.x) * f,
        y: old.y + (point.y - old.y) * f,
      };
    }
    const reinforcement =
        !!p.tower.necromancer ||
        p.kind === "gargoyle" ||
        p.kind === "warden" ||
        (["ranger", "magician"].includes(p.kind) && p.level >= 6),
      scale =
        p.kind === "wrecking-ball"
          ? Math.min(w / (C * 13), h / (g.stats(p.tower).range * 2 + 70))
          : reinforcement
            ? w / g.arena.w
            : w / (C * 13),
      focusX =
        p.kind === "drone"
          ? droneFocus.x
          : p.kind === "mirror" && p.level >= 3
            ? (p.tower.x +
                Math.max(
                  p.tower.x,
                  ...g.towers.filter((t) => t.mirrorPanel).map((t) => t.x),
                )) /
              2
            : p.tower.x;
    c.save();
    const shock = !$("low-effects").checked
      ? previewEffects.findLast(
          (e) => e.type === "deadshot" && now - e.born < 180,
        )
      : null;
    if (shock) {
      const a = (now - shock.born) / 180;
      c.translate(
        Math.sin(a * 43) * 4 * (1 - a),
        Math.cos(a * 59) * 3 * (1 - a),
      );
    }
    const baseFrame = {
      x: reinforcement ? g.arena.w / 2 : focusX,
      y:
        p.tower.verdict?.until > g.time
          ? 45
          : p.kind === "drone"
            ? droneFocus.y
            : p.kind === "wrecking-ball"
              ? p.tower.y
              : (h / 2 - 5) / scale,
      z: scale,
    };
    const castFrame = root.GridCasting.frame(
      g.evolutionScene,
      p.tower,
      { w, h },
      baseFrame,
    );
    const oldFrame = g._previewCastCamera || baseFrame,
      ease = 1 - Math.exp(-9 * dt);
    const frame = (g._previewCastCamera = {
      x: oldFrame.x + (castFrame.x - oldFrame.x) * ease,
      y: oldFrame.y + (castFrame.y - oldFrame.y) * ease,
      z: oldFrame.z + (castFrame.z - oldFrame.z) * ease,
    });
    c.translate(w / 2, h / 2);
    c.scale(frame.z, frame.z);
    c.translate(-frame.x, -frame.y);
    c.strokeStyle = "#39535b55";
    c.lineWidth = 1;
    for (let x = 0; x < g.arena.w; x += C) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, g.arena.h);
      c.stroke();
    }
    for (let y = 0; y < g.arena.h; y += C) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(g.arena.w, y);
      c.stroke();
    }
    c.fillStyle = "#718176";
    c.fillRect(0, C * 3, g.arena.w, C);
    c.fillStyle = "#8c998233";
    c.fillRect(0, C * 3 + 5, g.arena.w, C - 10);
    c.strokeStyle = "#d9d4b266";
    c.lineWidth = 1.5;
    c.setLineDash([9, 19]);
    c.beginPath();
    c.moveTo(0, C * 3.5);
    c.lineTo(g.arena.w, C * 3.5);
    c.stroke();
    c.setLineDash([]);
    if (reinforcement) {
      c.fillStyle = "#abc2a2";
      c.fillRect(g.arena.w - 17, C * 3 - 7, 14, C + 14);
      c.fillStyle = "#d9dfbf";
      c.font = "10px system-ui";
      c.textAlign = "right";
      c.fillText("BASE", g.arena.w - 9, C * 3 - 13);
    }
    if (root.GridDefense.HIGH_TOWERS.has(p.kind)) {
      c.fillStyle = "#516964";
      c.fillRect(4 * C, C + 7, 3 * C, C - 7);
      c.fillStyle = "#9ba98c";
      c.fillRect(4 * C, C, 3 * C, C - 9);
      c.fillStyle = "#e0d8b7";
      c.font = "10px monospace";
      c.fillText("HIGH GROUND", 4 * C + 5, C - 5);
    }
    c.globalAlpha = 0.25;
    if (!g.evolutionScene) previewArt.range(p.tower, g);
    c.globalAlpha = 1;
    if (g.necroDomain) root.GridNecroArt.domainGround(c, g);
    previewArt.groundChanges(g);
    previewArt.voidGround(g);
    previewArt.bearTraps(g);
    root.GridNecroArt.castBackdrop(c, g, g.evolutionScene, now);
    for (const t of g.towers) previewArt.tower(t, g);
    const lateCast = ["singularity", "last-rites"].includes(
      g.evolutionScene?.kind,
    );
    if (!lateCast)
      root.GridNecroArt.castForeground(c, g, g.evolutionScene, now);
    for (const e of g.enemies)
      previewArt.enemy(e, g, g.frameAlpha, $("low-effects").checked);
    if (lateCast) root.GridNecroArt.castForeground(c, g, g.evolutionScene, now);
    previewArt.sniperScopes(g);
    previewArt.melee(g, $("low-effects").checked);
    previewArt.reaping(g, $("low-effects").checked);
    previewArt.shots(g, $("low-effects").checked);
    previewArt.streams(g, $("low-effects").checked);
    previewArt.mirrorBeams(g, $("low-effects").checked);
    previewArt.specialists(g, $("low-effects").checked);
    previewArt.droneOrders(g);
    previewArt.baseSaws(g, g.frameAlpha, $("low-effects").checked);
    previewArt.aircraft(g);
    previewArt.devices(g, g.frameAlpha);
    previewArt.hats(g);
    previewArt.undeadHands(g, $("low-effects").checked);
    previewArt.airstrikeTargets(g);
    root.GridNecroArt.domainSky(c, g, $("low-effects").checked);
    for (const e of previewEffects) {
      const f = (now - e.born) / 300;
      c.save();
      c.globalAlpha = 1 - f;
      c.strokeStyle = e.color || "#cee2cd";
      c.fillStyle = e.color || "#ead2a0";
      c.lineWidth = e.type === "beam" ? 2.2 : 1.4;
      if (e.type === "deadshot") {
        root.GridHardware.deadshot(c, e, f, $("low-effects").checked);
      } else if (e.family === "crossbow") {
        root.GridHardware.arrowImpact(c, e, f, $("low-effects").checked);
      } else if (e.type === "airstrike") {
        root.GridHardware.deadshot(
          c,
          { ...e, x2: e.x, y2: e.y },
          f,
          $("low-effects").checked,
        );
        c.strokeStyle = "#f3bc73";
        c.beginPath();
        c.arc(e.x, e.y, (e.r || 80) * f, 0, Math.PI * 2);
        c.stroke();
      } else if (e.element) {
        root.GridHardware.orbImpact(c, e, f, $("low-effects").checked);
      } else if (
        (e.type === "pulse" || e.type === "signature") &&
        e.form === "clock"
      ) {
        root.GridHardware.clockPulse(c, e, f);
      } else if (e.type === "beam" || e.type === "arc") {
        c.beginPath();
        c.moveTo(e.x, e.y);
        if (e.type === "arc")
          c.lineTo((e.x + e.x2) / 2 + 6, (e.y + e.y2) / 2 - 8);
        c.lineTo(e.x2, e.y2);
        c.stroke();
      } else if (e.type === "flame") {
        root.GridHardware.flame(c, e, f, g.time, $("low-effects").checked);
      } else if (e.type === "cash") {
        c.font = "bold 15px system-ui";
        c.textAlign = "center";
        c.fillText("+" + money(e.value), e.x, e.y - 30 - f * 15);
      } else {
        c.beginPath();
        c.arc(
          e.x,
          e.y,
          e.type === "blast" ? (e.r || 30) * f : 3 + f * 8,
          0,
          Math.PI * 2,
        );
        c.stroke();
      }
      c.restore();
    }
    c.restore();
    if (now - previewMeterAt > 150) {
      previewAbilityUi();
      const stats = p.stats,
        key = [stats.damage, stats.rate, stats.range].join(":");
      if ($("preview-stats").dataset.key !== key) {
        $("preview-stats").dataset.key = key;
        previewUi();
      }
      $("preview-meter").textContent =
        g.income(p.tower) > 0
          ? money(p.payouts) + " EARNED"
          : Math.round(g.players[0].damage).toLocaleString() +
            " DAMAGE · " +
            g.kills +
            " KOs";
      previewMeterAt = now;
    }
  }
  function showArmory() {
    armoryWasPaused = paused;
    if (inGame) {
      paused = true;
      clearInput();
    }
    $("armory").hidden = false;
    $("armory").querySelector(".armory-wrap").scrollTop = 0;
    armoryFocus = 0;
    armoryKey = "";
    armory();
  }
  $("armory-open").onclick = showArmory;
  $("armory-close").onclick = () => {
    $("armory").hidden = true;
    if (inGame) paused = armoryWasPaused;
    menuState();
  };
  $("armory-p1").onclick = () => {
    armoryPlayer = 0;
    armoryKey = "";
    armory();
  };
  $("armory-p2").onclick = () => {
    armoryPlayer = 1;
    armoryKey = "";
    armory();
  };
  function armory() {
    const p = prefs.profiles[armoryPlayer],
      key =
        armoryFocus +
        ":" +
        armoryPlayer +
        ":" +
        armorySlot +
        ":" +
        p.coins +
        ":" +
        p.loadout.join(",") +
        ":" +
        p.unlocked.join(",") +
        ":" +
        A.ready +
        ":" +
        $("tower-search").value +
        ":" +
        $("rarity-filter").value +
        ":" +
        $("role-filter").value +
        ":" +
        $("owned-filter").checked;
    if (armoryKey === key) return;
    armoryKey = key;
    $("armory-p1").classList.toggle("selected", armoryPlayer === 0);
    $("armory-p2").classList.toggle("selected", armoryPlayer === 1);
    $("armory-coins").textContent = TOWERS.length + " TOWERS IN POOL";
    $("replace-hint").textContent =
      "All towers are available in random drafts. This range is for testing; it does not change your hand.";
    const slots = $("loadout-slots");
    slots.replaceChildren();
    p.loadout.forEach((kind, i) => {
      const b = document.createElement("button"),
        icon = document.createElement("canvas"),
        name = document.createElement("span"),
        num = document.createElement("small");
      b.className = "loadout-slot" + (i === armorySlot ? " selected" : "");
      icon.width = 50;
      icon.height = 50;
      towerIcon(icon, kind);
      name.textContent = DEF[kind].name;
      num.textContent = "SLOT " + (i + 1) + " · LV 1";
      name.append(num);
      b.append(icon, name);
      b.onclick = () => {
        armorySlot = i;
        armoryKey = "";
        armory();
      };
      slots.append(b);
    });
    const catalog = $("tower-catalog");
    catalog.replaceChildren();
    const search = $("tower-search").value.trim().toLowerCase();
    const filtered = TOWERS.filter(
      (d) =>
        (!search ||
          [d.name, d.desc, d.tag, d.ability]
            .join(" ")
            .toLowerCase()
            .includes(search)) &&
        ($("rarity-filter").value === "all" ||
          d.rarity === $("rarity-filter").value) &&
        ($("role-filter").value === "all" ||
          d.family === $("role-filter").value) &&
        (!$("owned-filter").checked || p.unlocked.includes(d.id)),
    );
    $("catalog-count").textContent =
      filtered.length +
      " / " +
      TOWERS.length +
      " TOWERS · " +
      TOWERS.length +
      " IN THE RANDOM DRAFT POOL";
    armoryList = filtered;
    armoryFocus = clamp(armoryFocus, 0, Math.max(0, filtered.length - 1));
    for (const d of filtered) {
      const unlocked = p.unlocked.includes(d.id),
        equipped = p.loadout.includes(d.id),
        card = document.createElement("article"),
        head = document.createElement("div"),
        icon = document.createElement("canvas"),
        copy = document.createElement("div"),
        name = document.createElement("h3"),
        tag = document.createElement("span"),
        desc = document.createElement("p"),
        ability = document.createElement("small"),
        button = document.createElement("button");
      card.className = "catalog-card";
      card.classList.toggle(
        "keyboard-selected",
        filtered.indexOf(d) === armoryFocus,
      );
      card.setAttribute(
        "aria-selected",
        String(filtered.indexOf(d) === armoryFocus),
      );
      card.dataset.kind = d.id;
      card.dataset.startLevel = "1";
      card.dataset.rarity = d.rarity;
      card.style.setProperty("--tower-color", d.color);
      head.className = "catalog-head";
      card.onclick = (event) => {
        if (event.target.closest("button")) return;
        armoryFocus = filtered.indexOf(d);
        armoryKey = "";
        armory();
      };
      icon.width = 64;
      icon.height = 64;
      towerIcon(icon, d.id, 1);
      name.textContent = d.name;
      tag.textContent =
        d.rarity.toUpperCase() + " · BASE LV 1 · " + money(d.price);
      copy.append(name, tag);
      head.append(icon, copy);
      desc.textContent =
        d.desc +
        (root.GridDefense.HIGH_TOWERS.has(d.id)
          ? " HIGH GROUND ONLY."
          : d.id === "mimic"
            ? " MATCHES ITS SOURCE'S TERRAIN."
            : " LOW GROUND ONLY.");
      ability.textContent = d.passiveText
        ? d.passiveText
        : d.id === "mirror"
          ? "STAGE 3 PASSIVE · REFLECT · LIMIT 5 PER PLAYER"
          : d.activeAbility === false && !d.passiveLevel
            ? "NO ACTIVE ABILITY"
            : d.activeAbility === false
              ? "LV " +
                d.passiveLevel +
                " PASSIVE · " +
                d.ability +
                " · EVERY 10s"
              : "LV " +
                d.abilityLevel +
                " / WAVE " +
                d.abilityWave +
                " · " +
                d.ability;
      button.textContent = "VIEW IN TEST RANGE";
      button.disabled = false;
      button.onclick = () => {
        armoryFocus = filtered.indexOf(d);
        armoryKey = "";
        armory();
      };
      card.append(head, desc, ability, button);
      catalog.append(card);
    }
    $("tower-preview").hidden = !filtered.length;
    const selected = filtered[armoryFocus];
    if (selected && towerPreview.select(selected.id)) previewEffects = [];
    if (selected) previewUi();
    layoutPreview();
  }
  for (const family of [...new Set(TOWERS.map((d) => d.family))].sort()) {
    const option = document.createElement("option");
    option.value = family;
    option.textContent = family.toUpperCase();
    $("role-filter").append(option);
  }
  for (const id of [
    "tower-search",
    "rarity-filter",
    "role-filter",
    "owned-filter",
  ])
    $(id).addEventListener(id === "tower-search" ? "input" : "change", () => {
      armoryFocus = 0;
      armoryKey = "";
      armory();
    });
  $("preview-necro").onclick = () => {
    const p = towerPreview;
    if (!["reaper", "gargoyle"].includes(p.kind)) return;
    if (p.tower.necromancer || p.tower.regent) p.restart();
    else {
      p.setLevel(6);
      if (p.kind === "gargoyle") p.game.previewRegent(p.tower);
      else p.game.previewNecromancer(p.tower);
    }
    previewUi();
  };
  $("preview-transform").onclick = () => {
    const p = towerPreview;
    if (!["reaper", "gargoyle"].includes(p.kind)) return;
    p.setLevel(6);
    if (p.kind === "gargoyle") p.game.previewRegent(p.tower, true);
    else p.game.previewNecromancer(p.tower, true);
    previewUi();
  };
  function towerService(id, kind) {
    if (!game || paused || suspended || id >= game.count) return;
    const t = game.towerAt(game.players[id].c, game.players[id].r);
    resultAction(
      kind === "evolve" ? game.evolve(id, t) : game.refillInk(id, t),
    );
    inspectKey = "";
    ui();
    saveRun();
  }
  for (const id of [0, 1]) {
    const suffix = id ? "-p2" : "";
    $("evolve-button" + suffix).onclick = () => towerService(id, "evolve");
    $("service-button" + suffix).onclick = () => towerService(id, "ink");
  }
  function abilityKinds(id) {
    return [...new Set(game.abilities(id).map((t) => t.kind))];
  }
  function chooseAbility(id) {
    baseMenus[id] = false;
    const kinds = abilityKinds(id);
    if (game.phase !== "playing") {
      toast("Abilities are used during a wave.");
      return;
    }
    if (!abilityMenus[id] && kinds.length > 1) {
      const selected = game.towerAt(game.players[id].c, game.players[id].r);
      abilityMenus[id] = {
        kind: kinds.includes(selected?.kind) ? selected.kind : kinds[0],
      };
      for (const key of Object.values(MOVE[id])) held.delete(key);
      abilityKey = "";
      ui();
      return;
    }
    const kind = abilityMenus[id]?.kind || kinds[0];
    const candidates = game
      .abilities(id)
      .filter((t) => t.kind === kind)
      .sort((a, b) => a.abilityReady - b.abilityReady);
    const tower =
      candidates.find(
        (t) =>
          t.abilityReady <= game.time &&
          t.stunUntil <= game.time &&
          !(t.disabledUntil > game.time) &&
          !t.railTunnelUsed,
      ) || candidates[0];
    if (!tower) {
      abilityMenus[id] = null;
      abilityKey = "";
      toast("No unlocked ability.");
      return;
    }
    const result = game.ability(id, tower);
    if (result.ok) abilityMenus[id] = null;
    abilityKey = "";
    resultAction(result);
  }
  function remoteAbilities() {
    if (game.phase !== "playing") abilityMenus = [null, null];
    for (const p of game.players)
      if (
        abilityMenus[p.id] &&
        !abilityKinds(p.id).includes(abilityMenus[p.id].kind)
      )
        abilityMenus[p.id] = null;
    const unlocked = game.players.map((p) => game.abilities(p.id));
    const key =
      unlocked
        .flat()
        .map((t) =>
          [
            t.id,
            t.level,
            !!t.necromancer,
            !!t.regent,
            Math.ceil(t.abilityReady - game.time),
            t.stunUntil > game.time,
            t.activeUntil > game.time,
            game.phase,
            t.lastHarvest === game.wave,
            t.railTunnelUsed,
            t.kind === "drone" ? game.droneAvailable(t).join(",") : "",
            Math.ceil((t.disabledUntil || 0) - game.time),
            t.hydraFeed?.until > game.time,
            t.hydraMealCount,
            Math.ceil((t.hydraDigestUntil || 0) - game.time),
          ].join(":"),
        )
        .join("|") +
      "|pilots:" +
      game.airstrikes.map((a) => a.owner).join(",") +
      "|base:" +
      baseMenus.join(",") +
      "|select:" +
      abilityMenus.map((m) => m?.kind || "").join(",") +
      "|orders:" +
      game.droneOrders.map((o) => o.owner).join(",") +
      "|rail:" +
      game.railOrders.map((o) => o.owner).join(",");
    $("hud").classList.toggle(
      "has-abilities",
      unlocked.some((a) => a.length),
    );
    $("hud").classList.toggle("choosing-p1", !!abilityMenus[0]);
    $("hud").classList.toggle("choosing-p2", !!abilityMenus[1]);
    if (abilityKey === key) return;
    abilityKey = key;
    $("ability-rails").replaceChildren(
      ...game.players.map((p) => {
        const rail = document.createElement("section");
        rail.className =
          "ability-rail p" +
          (p.id + 1) +
          (abilityMenus[p.id] ? " choosing" : "");
        rail.hidden =
          !unlocked[p.id].length ||
          !!game.airstrikeFor(p.id) ||
          !!game.droneOrderFor(p.id) ||
          !!game.railOrderFor(p.id) ||
          baseMenus[p.id];
        const header = document.createElement("header");
        header.textContent =
          "P" +
          (p.id + 1) +
          (abilityMenus[p.id]
            ? p.id
              ? " · ↑/↓ CHOOSE · / USE"
              : " · W/S CHOOSE · F USE"
            : " ABILITIES · " + (p.id ? "/" : "F"));
        rail.append(header);
        for (const kind of [...new Set(unlocked[p.id].map((t) => t.kind))]) {
          const towers = unlocked[p.id]
              .filter((t) => t.kind === kind)
              .sort((a, b) => a.abilityReady - b.abilityReady),
            ready = towers.filter(
              (t) =>
                t.abilityReady <= game.time &&
                t.stunUntil <= game.time &&
                !(t.disabledUntil > game.time) &&
                !t.railTunnelUsed &&
                (t.kind !== "drone" || game.droneAvailable(t).length > 0) &&
                !(t.kind === "farm" && t.lastHarvest === game.wave),
            ),
            t = ready[0] || towers[0],
            d = DEF[kind],
            button = document.createElement("button"),
            icon = document.createElement("canvas"),
            copy = document.createElement("span"),
            name = document.createElement("b"),
            state = document.createElement("small"),
            fill = document.createElement("i");
          button.className =
            "remote-ability" +
            (ready.length ? " ready" : "") +
            (abilityMenus[p.id]?.kind === kind ? " ability-selected" : "");
          button.dataset.kind = kind;
          button.title = t.regent
            ? "Obsidian Verdict: suspended obsidian swords strike in sequence and finish with a colossal blade."
            : t.necromancer
              ? "Creates a 30-second domain, summons demons and empowers nearby towers."
              : d.abilityText;
          icon.width = 42;
          icon.height = 42;
          towerIcon(icon, kind, t.level);
          name.textContent = t.regent
            ? "Obsidian Verdict"
            : t.necromancer
              ? "Dread Dominion"
              : d.ability;
          state.textContent = t.railTunnelUsed
            ? "TUNNEL PLACED"
            : game.phase !== "playing"
              ? "NEXT WAVE"
              : t.kind === "drone"
                ? game.droneAvailable(t).length +
                  " READY · " +
                  (game.droneCount(t) - game.droneAvailable(t).length) +
                  " AWAY"
                : t.hydraFeed?.until > game.time
                  ? "FEEDING · " + (t.hydraMealCount || 0) + " SWALLOWED"
                  : t.hydraDigestUntil > game.time
                    ? "DIGESTING · " +
                      Math.ceil(t.hydraDigestUntil - game.time) +
                      "s"
                    : t.disabledUntil > game.time
                      ? "COOLING " +
                        Math.ceil(t.disabledUntil - game.time) +
                        "s"
                      : ready.length
                        ? ready.length + " READY / " + towers.length
                        : t.stunUntil > game.time
                          ? "DISRUPTED"
                          : t.kind === "farm" && t.lastHarvest === game.wave
                            ? "HARVESTED"
                            : Math.max(
                                1,
                                Math.ceil(t.abilityReady - game.time),
                              ) +
                              "s · " +
                              towers.length +
                              " TOWER" +
                              (towers.length > 1 ? "S" : "");
          copy.append(name, state);
          fill.style.width =
            clamp(
              1 -
                (t.abilityReady - game.time) /
                  (t.regent ? 65 : t.necromancer ? 90 : d.cooldown),
              0,
              1,
            ) *
              100 +
            "%";
          button.append(icon, copy, fill);
          button.disabled = game.phase !== "playing" || !ready.length;
          button.onclick = () => {
            if (paused || suspended) return;
            abilityMenus[p.id] = null;
            resultAction(game.ability(p.id, t));
            abilityKey = "";
          };
          rail.append(button);
        }
        return rail;
      }),
    );
    for (const rail of $("ability-rails").querySelectorAll(".choosing")) {
      const selected = rail.querySelector(".ability-selected");
      if (
        selected &&
        selected.offsetTop + selected.offsetHeight >
          rail.clientHeight + rail.scrollTop
      )
        rail.scrollTop =
          selected.offsetTop + selected.offsetHeight - rail.clientHeight + 6;
    }
  }
  function resultAction(result) {
    if (result?.ok) {
      sound("click");
      inspectKey = "";
      saveRun();
    } else if (result?.reason) toast(result.reason);
    ui();
  }
  function action(id, name) {
    if (
      !game ||
      paused ||
      suspended ||
      !["build", "playing"].includes(game.phase)
    )
      return;
    if (game.mode === "enemy") {
      if (name === "place") resultAction(game.deployEnemy(id));
      else if (name === "upgrade") {
        game.cycleEnemyCards(id);
        enemyCommandUI();
      }
      return;
    }
    active = id;
    const p = game.players[id];
    if (!p) return;
    if (game.railOrderFor(id)) {
      if (name === "place" || name === "ability")
        resultAction(game.confirmRailTunnel(id));
      return;
    }
    if (game.droneOrderFor(id)) {
      if (name === "place" || name === "ability")
        resultAction(game.deployDrones(id));
      return;
    }
    if (game.airstrikeFor(id)) {
      if (name === "place") game.boostAirstrike(id);
      if (name === "ability") resultAction(game.diveAirstrike(id));
      return;
    }
    if (baseMenus[id]) {
      if (name === "place" || name === "upgrade")
        resultAction(
          game.buyBaseUpgrade(id, name === "place" ? "saw" : "armor"),
        );
      if (name !== "ability") return;
    }
    const t = game.towerAt(p.c, p.r);
    if (name === "place") {
      if (t) {
        inspectKey = "";
        ui();
        return;
      }
      resultAction(game.place(id));
    } else if (name === "upgrade") resultAction(game.upgrade(id, t));
    else if (name === "ability") {
      chooseAbility(id);
    } else if (name === "sell") resultAction(game.sell(id, t));
    else if (name === "priority") {
      game.setPriority(id, t);
      inspectKey = "";
      ui();
      saveRun();
    }
  }
  for (const id of [0, 1]) {
    const suffix = id ? "-p2" : "";
    for (const [button, name] of [
      ["build-button", "place"],
      ["upgrade-button", "upgrade"],
      ["ability-button", "ability"],
      ["sell", "sell"],
      ["priority", "priority"],
    ])
      $(button + suffix).onclick = () => action(id, name);
    $("inspector" + suffix).addEventListener("pointerdown", () => {
      active = id;
    });
  }
  function redrawDraft(id) {
    if (paused || !game || id >= game.count) return;
    const result = game.rerollDraft(id);
    resultAction(result);
    draftSignature = "";
    ui();
    saveRun();
  }
  for (const id of [0, 1]) $("redraw-" + id).onclick = () => redrawDraft(id);
  let speedSaveTimer;
  function setSpeed(value) {
    if (!game || game.speed === value || !game.setSpeed(value)) return;
    prefs.speed = value;
    savePrefs();
    clearTimeout(speedSaveTimer);
    speedSaveTimer = setTimeout(saveRun, 250);
    ui();
  }
  for (const button of $("speed-controls").querySelectorAll("button"))
    button.onclick = () => setSpeed(+button.dataset.speed);
  $("speed-range").oninput = () => setSpeed(+$("speed-range").value);
  $("speed-range").addEventListener("keydown", (e) => {
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "End",
      ].includes(e.code)
    )
      e.stopPropagation();
  });
  $("speed-controls").addEventListener(
    "wheel",
    (e) => {
      if (!inGame || !game || !e.deltaY) return;
      e.preventDefault();
      setSpeed(clamp(game.speed + (e.deltaY < 0 ? 1 : -1), 1, 20));
    },
    { passive: false },
  );
  function toggleAutoWaves() {
    if (!inGame || !game) return;
    game.auto = !game.auto;
    $("auto-waves").checked = game.auto;
    savePrefs();
    saveRun();
    ui();
  }
  $("auto-wave-toggle").onclick = toggleAutoWaves;
  $("start-wave").onclick = () => {
    if (!paused && game.startWave()) {
      phaseKey = "";
      saveRun();
      sound("vault", 0.14);
      ui();
    } else toast("Place an attacking tower before starting.");
  };
  const MOVE = [
      { up: "KeyW", left: "KeyA", down: "KeyS", right: "KeyD" },
      {
        up: "ArrowUp",
        left: "ArrowLeft",
        down: "ArrowDown",
        right: "ArrowRight",
      },
    ],
    ACTIONS = [
      {
        place: "KeyE",
        upgrade: "KeyR",
        ability: "KeyF",
        sell: "KeyX",
        priority: "KeyT",
      },
      {
        place: "Enter",
        upgrade: "ShiftRight",
        ability: "Slash",
        sell: "Backspace",
        priority: "NumpadDecimal",
      },
    ];
  function armoryKeyboard(e) {
    const focused = document.activeElement;
    if (focused?.matches("input,select")) {
      if (e.code === "Enter") {
        e.preventDefault();
        focused.blur();
      } else if (e.code === "Escape") {
        e.preventDefault();
        focused.blur();
      } else return;
      return;
    }

    if (e.code === "KeyY") {
      e.preventDefault();
      if (!e.repeat) $("preview-transform").click();
      return;
    }
    if (e.code === "KeyO") {
      e.preventDefault();
      if (!e.repeat) $("preview-necro").click();
      return;
    }

    if (towerPreview?.game.railOrderFor(0)) {
      const g = towerPreview.game;
      if (
        [
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
        ].includes(e.code)
      ) {
        e.preventDefault();
        held.add(e.code);
        return;
      }
      if (
        ["KeyQ", "ControlRight", "KeyE", "Enter", "KeyF", "Escape"].includes(
          e.code,
        )
      ) {
        e.preventDefault();
        if (!e.repeat) {
          if (e.code === "Escape") g.cancelRailTunnel(0);
          else if (["KeyQ", "ControlRight"].includes(e.code))
            g.rotateRailTunnel(0);
          else resultAction(g.confirmRailTunnel(0));
          previewUi();
        }
        return;
      }
    }

    if (
      towerPreview?.kind === "rail-marshal" &&
      towerPreview.level >= 4 &&
      !document.activeElement?.matches("input,select,textarea") &&
      ["KeyW", "KeyS", "ArrowUp", "ArrowDown", "KeyQ"].includes(e.code)
    ) {
      e.preventDefault();
      return;
    }

    if (towerPreview?.kind === "drone") {
      const g = towerPreview.game,
        t = towerPreview.tower,
        o = g.droneOrderFor(0),
        flying = t.droneMissions?.some(Boolean);
      if (o || flying) {
        if (e.code === "Escape" && o) {
          e.preventDefault();
          g.cancelDroneOrder(0);
          previewUi();
          return;
        }
        const n = ["Digit1", "Digit2", "Digit3"].indexOf(e.code) + 1;
        if (o && (n || e.code === "KeyQ")) {
          e.preventDefault();
          g.selectDrones(0, n || o.indices.length, !n);
          previewUi();
          return;
        }
        if (
          !o &&
          ["ArrowLeft", "ArrowRight", "KeyA", "KeyD", "KeyQ"].includes(e.code)
        ) {
          e.preventDefault();
          const n = g.droneCount(t),
            direction = ["ArrowLeft", "KeyA"].includes(e.code) ? -1 : 1;
          g._previewDroneFocus =
            ((g._previewDroneFocus || 0) + direction + n) % n;
          return;
        }
        if (
          [
            "KeyW",
            "KeyA",
            "KeyS",
            "KeyD",
            "ArrowUp",
            "ArrowDown",
            "ArrowLeft",
            "ArrowRight",
          ].includes(e.code)
        ) {
          e.preventDefault();
          held.add(e.code);
          return;
        }
        if (["KeyE", "Enter", "KeyF"].includes(e.code)) {
          e.preventDefault();
          if (!e.repeat) {
            if (o) g.deployDrones(0);
            else towerPreview.useAbility();
            previewUi();
          }
          return;
        }
      }
    }
    if (towerPreview?.game.airstrikeFor(0)) {
      const g = towerPreview.game;
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
        ].includes(e.code)
      ) {
        e.preventDefault();
        held.add(e.code);
        return;
      }
      if (["KeyE", "Enter", "KeyF"].includes(e.code)) {
        e.preventDefault();
        if (e.code === "KeyF") g.diveAirstrike(0);
        else g.boostAirstrike(0);
        return;
      }
    }

    const columns = Math.max(
      1,
      getComputedStyle($("tower-catalog")).gridTemplateColumns.split(" ")
        .length,
    );
    const directions = {
      KeyA: -1,
      ArrowLeft: -1,
      KeyD: 1,
      ArrowRight: 1,
      KeyW: -columns,
      ArrowUp: -columns,
      KeyS: columns,
      ArrowDown: columns,
      PageDown: columns * 3,
      PageUp: -columns * 3,
    };
    if (Object.hasOwn(directions, e.code)) {
      e.preventDefault();
      armoryFocus = clamp(
        armoryFocus + directions[e.code],
        0,
        Math.max(0, armoryList.length - 1),
      );
    } else if (e.code === "Home" || e.code === "End") {
      e.preventDefault();
      armoryFocus = e.code === "Home" ? 0 : Math.max(0, armoryList.length - 1);
    } else if (e.code === "KeyQ") {
      e.preventDefault();
      if (e.repeat) return;
      armoryPlayer = 1 - armoryPlayer;
    } else if (/^Digit[0-9]$/.test(e.code)) {
      e.preventDefault();
      const n = +e.code.at(-1);
      armoryPlayer = n >= 1 && n <= 5 ? 0 : 1;
      armorySlot = armoryPlayer === 0 ? n - 1 : n === 0 ? 4 : n - 6;
    } else if (e.code === "Tab") {
      e.preventDefault();
      armorySlot = (armorySlot + (e.shiftKey ? -1 : 1) + 5) % 5;
    } else if (e.code === "KeyE" || e.code === "Enter") {
      e.preventDefault();
      if (e.repeat) return;
      const card = $("tower-catalog").children[armoryFocus];
      const button = card?.querySelector("button");
      if (button && !button.disabled) button.click();
      else if (button)
        toast(
          button.textContent === "EQUIPPED"
            ? "This base tower is already equipped."
            : "Not enough coins to unlock this tower.",
        );
      return;
    } else if (e.code === "Slash") {
      e.preventDefault();
      $("tower-search").focus();
      return;
    } else if (["KeyZ", "KeyX", "KeyP", "KeyF"].includes(e.code)) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === "KeyF") $("preview-ability").click();
      else if (e.code === "KeyP") $("preview-pause").click();
      else previewTier(e.code === "KeyX" ? 1 : -1);
      return;
    } else if (e.code === "KeyR") {
      e.preventDefault();
      if (e.repeat) return;
      const select = $("rarity-filter");
      select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
      armoryFocus = 0;
    } else if (e.code === "KeyG") {
      e.preventDefault();
      if (e.repeat) return;
      const select = $("role-filter");
      select.selectedIndex = (select.selectedIndex + 1) % select.options.length;
      armoryFocus = 0;
    } else if (e.code === "Escape") {
      e.preventDefault();
      $("armory-close").click();
      return;
    } else return;
    armoryKey = "";
    armory();
    $("tower-catalog").children[armoryFocus]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey && e.code !== "ControlRight") || e.metaKey || e.altKey)
      return;
    if (
      (inGame && game?.evolutionScene) ||
      (!$("armory").hidden && towerPreview.game.evolutionScene)
    ) {
      e.preventDefault();
      return;
    }
    if (!$("armory").hidden) {
      armoryKeyboard(e);
      return;
    }
    if (
      !inGame &&
      $("menu").hidden === false &&
      !document.activeElement?.matches("input,select")
    ) {
      if (e.code === "KeyU") {
        e.preventDefault();
        if (!e.repeat) unlockAllTowers();
        return;
      }
      if (e.code === "KeyV" && count === 2) {
        e.preventDefault();
        if (!e.repeat) setSplit(!splitScreen);
        return;
      }
      if (e.code === "KeyB" || e.code === "KeyN") {
        e.preventDefault();
        armoryPlayer = e.code === "KeyN" ? 1 : 0;
        showArmory();
        return;
      }
      if (
        (e.code === "Enter" || e.code === "Space") &&
        !["BUTTON", "A"].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        if (!e.repeat) start();
        return;
      }
    }
    if (
      e.code === "KeyV" &&
      inGame &&
      game.count === 2 &&
      $("settings").hidden
    ) {
      e.preventDefault();
      if (!e.repeat) setSplit(!splitScreen);
      return;
    }
    if (e.code === "KeyP" && inGame && paused && $("settings").hidden) {
      e.preventDefault();
      pause();
      return;
    }
    if (e.code === "KeyI" && inGame) {
      e.preventDefault();
      if (!e.repeat) showArmory();
      return;
    }
    if (
      inGame &&
      game.randomized &&
      game.phase === "build" &&
      game.wave === 0 &&
      ["KeyC", "ControlRight"].includes(e.code)
    ) {
      e.preventDefault();
      if (!e.repeat) redrawDraft(e.code === "KeyC" ? 0 : 1);
      return;
    }
    if (
      inGame &&
      ["KeyG", "NumpadAdd", "KeyJ", "NumpadSubtract"].includes(e.code)
    ) {
      e.preventDefault();
      if (!e.repeat)
        towerService(
          ["NumpadAdd", "NumpadSubtract"].includes(e.code) ? 1 : 0,
          ["KeyG", "NumpadAdd"].includes(e.code) ? "evolve" : "ink",
        );
      return;
    }
    if (e.code === "KeyK" && inGame) {
      e.preventDefault();
      if (!e.repeat)
        toast(
          saveRun() ? "Checkpoint saved." : "Could not save on this device.",
        );
      return;
    }
    if (e.code === "Escape") {
      e.preventDefault();
      if (inGame && abilityMenus.some(Boolean)) {
        abilityMenus = [null, null];
        abilityKey = "";
        ui();
        return;
      }
      if (inGame && !paused && game.railOrders.length) {
        const o = game.railOrderFor(active) || game.railOrders[0];
        resultAction(game.cancelRailTunnel(o.owner));
        return;
      }
      if (inGame && !paused && game.droneOrders.length) {
        const o = game.droneOrderFor(active) || game.droneOrders[0];
        resultAction(game.cancelDroneOrder(o.owner));
        return;
      }
      if (!$("credits").hidden) {
        $("credits").hidden = true;
        return;
      }
      if (!$("armory").hidden) {
        $("armory-close").click();
        return;
      }
      if (!$("settings").hidden) {
        settings();
        return;
      }
      pause();
      return;
    }
    if (
      !inGame ||
      paused ||
      !$("settings").hidden ||
      ["over", "won"].includes(game.phase)
    )
      return;
    if (game.mode === "enemy" && enemyCommandKey(e)) return;
    for (let id = 0; id < game.count; id++) {
      if (!abilityMenus[id]) continue;
      const up = id ? "ArrowUp" : "KeyW",
        down = id ? "ArrowDown" : "KeyS";
      if ([up, down].includes(e.code)) {
        e.preventDefault();
        if (e.repeat) return;
        const kinds = abilityKinds(id),
          index = kinds.indexOf(abilityMenus[id].kind);
        abilityMenus[id].kind =
          kinds[
            (index + (e.code === up ? -1 : 1) + kinds.length) % kinds.length
          ];
        active = id;
        abilityKey = "";
        ui();
        return;
      }
    }
    for (let id = 0; id < game.count; id++)
      if (game.railOrderFor(id) && e.code === (id ? "ControlRight" : "KeyQ")) {
        e.preventDefault();
        if (!e.repeat) game.rotateRailTunnel(id);
        return;
      }
    if (["KeyB", "KeyN"].includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) toggleBase(e.code === "KeyB" ? 0 : 1);
      return;
    }
    for (let id = 0; id < game.count; id++) {
      const o = game.droneOrderFor(id);
      if (!o) continue;
      const number =
        (id
          ? ["Digit6", "Digit7", "Digit8"]
          : ["Digit1", "Digit2", "Digit3"]
        ).indexOf(e.code) + 1;
      if (number || e.code === (id ? "ShiftRight" : "KeyQ")) {
        e.preventDefault();
        if (!e.repeat)
          game.selectDrones(id, number || o.indices.length, !number);
        return;
      }
    }
    const known =
      e.code === "Tab" ||
      e.code === "Space" ||
      e.code === "KeyP" ||
      e.code === "KeyO" ||
      e.code === "BracketLeft" ||
      e.code === "BracketRight" ||
      e.code === "Period" ||
      MOVE.some((m) => Object.values(m).includes(e.code)) ||
      ACTIONS.some((a) => Object.values(a).includes(e.code)) ||
      /^Digit[0-9]$|^Numpad[1-5]$/.test(e.code);
    if (!known) return;
    e.preventDefault();
    held.add(e.code);
    if (e.repeat) return;
    // Missile commands consume their own keys before builder/ability actions.
    // In solo, both keyboard layouts operate the same missile.
    const missileOwner =
      game.count === 1 ? 0 : ["Enter", "Slash"].includes(e.code) ? 1 : 0;
    if (
      game.airstrikeFor(missileOwner) &&
      ["KeyE", "Enter", "KeyF", "Slash"].includes(e.code)
    ) {
      if (["KeyE", "Enter"].includes(e.code)) game.boostAirstrike(missileOwner);
      else resultAction(game.diveAirstrike(missileOwner));
      return;
    }
    if (e.code === "BracketLeft" || e.code === "BracketRight") {
      setSpeed(clamp(game.speed + (e.code === "BracketRight" ? 1 : -1), 1, 20));
      return;
    }
    if (e.code === "KeyO") {
      toggleAutoWaves();
      return;
    }
    if (e.code === "KeyP") {
      pause();
      return;
    }
    if (e.code === "Space") {
      if (game.phase === "build") $("start-wave").click();
      return;
    }
    if (e.code === "Period" && game.count === 2) {
      action(1, "priority");
      return;
    }
    for (let id = 0; id < game.count; id++) {
      if (Object.values(MOVE[id]).includes(e.code)) {
        active = id;
        nextMove[id] = 0;
      }
      const nums =
        id === 0
          ? ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"]
          : ["Digit6", "Digit7", "Digit8", "Digit9", "Digit0"];
      let slot = nums.indexOf(e.code);
      if (id === 1 && /^Numpad[1-5]$/.test(e.code))
        slot = Number(e.code.at(-1)) - 1;
      if (slot >= 0) {
        active = id;
        game.select(id, slot);
        inspectKey = "";
        ui();
      }
      for (const [name, code] of Object.entries(ACTIONS[id]))
        if (e.code === code) {
          if (name === "sell") {
            sellHold[id] = {
              start: performance.now() / 1000,
              cell: game.players[id].c + "," + game.players[id].r,
              done: false,
            };
          } else action(id, name);
        }
    }
  });
  window.addEventListener("keyup", (e) => {
    held.delete(e.code);
    for (let id = 0; id < 2; id++)
      if (e.code === ACTIONS[id].sell) sellHold[id] = null;
  });
  function inputs() {
    const realTime = performance.now() / 1000;
    for (let id = 0; id < game.count; id++) {
      const p = game.players[id],
        m = MOVE[id],
        x = Number(held.has(m.right)) - Number(held.has(m.left)),
        y = Number(held.has(m.down)) - Number(held.has(m.up));
      if (game.railOrderFor(id)) {
        if ((x || y) && realTime >= nextMove[id]) {
          game.aimRailTunnel(id, x, y);
          nextMove[id] = realTime + 0.12;
          active = id;
        }
        continue;
      }
      if (game.droneOrderFor(id)) {
        if ((x || y) && realTime >= nextMove[id]) {
          game.aimDrones(id, x, y);
          nextMove[id] = realTime + 0.12;
          active = id;
        }
        continue;
      }
      if (game.airstrikeFor(id)) {
        game.guideAirstrike(
          id,
          game.count === 1
            ? Number(held.has("KeyD") || held.has("ArrowRight")) -
                Number(held.has("KeyA") || held.has("ArrowLeft"))
            : x,
          game.count === 1
            ? Number(held.has("KeyS") || held.has("ArrowDown")) -
                Number(held.has("KeyW") || held.has("ArrowUp"))
            : y,
        );
        continue;
      }
      if (abilityMenus[id]) continue;
      if ((x || y) && realTime >= nextMove[id]) {
        game.moveCursor(id, x, y);
        nextMove[id] = realTime + (x && y ? 0.17 : 0.12);
        active = id;
        inspectKey = "";
      }
      const sell = sellHold[id];
      if (sell && held.has(ACTIONS[id].sell) && !sell.done) {
        const cell = p.c + "," + p.r;
        if (sell.cell !== cell) {
          sell.start = realTime;
          sell.cell = cell;
        }
        if (realTime - sell.start > 0.65) {
          sell.done = true;
          action(id, "sell");
        }
      }
    }
  }
  function suspend() {
    suspended = true;
    clearInput();
    saveRun();
  }
  function focus() {
    suspended = document.hidden;
    clearInput();
    previous = performance.now();
    acc = 0;
  }
  window.addEventListener("blur", suspend);
  window.addEventListener("focus", focus);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? suspend() : focus(),
  );
  window.addEventListener("pagehide", saveRun);
  window.addEventListener("beforeunload", saveRun);
  function screenToCell(x, y) {
    const split =
        (splitScreen ||
          game?.airstrikes.length > 0 ||
          game?.droneOrders.length > 0 ||
          game?.railOrders.length > 0) &&
        game?.count === 2,
      views = cameraLayout(innerWidth, innerHeight, game?.count || 1, split),
      id = split ? (x < innerWidth / 2 ? 0 : 1) : active,
      v = views[split ? id : 0],
      cam = split ? splitCameras[id] : camera;
    if (split) active = id;
    return {
      c: Math.floor(((x - v.cx) / cam.z + cam.x) / C),
      r: Math.floor(((y - v.cy) / cam.z + cam.y) / C),
    };
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (!inGame || paused || !$("settings").hidden) return;
    const cell = screenToCell(e.clientX, e.clientY);
    if (game.airstrikeFor(active)) return;
    const order = game.droneOrderFor(active);
    if (order) {
      order.c = clamp(cell.c, 0, game.arena.cols - 1);
      order.r = clamp(cell.r, 0, game.arena.rows - 1);
    } else game.setCursor(active, cell.c, cell.r);
    inspectKey = "";
    ui();
  });
  canvas.addEventListener("dblclick", (e) => {
    if (inGame && !paused) {
      const p = game.players[active];
      if (!game.towerAt(p.c, p.r)) action(active, "place");
    }
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      if (inGame && !paused) {
        e.preventDefault();
        const cam =
          (splitScreen ||
            game.airstrikes.length > 0 ||
            game.droneOrders.length > 0) &&
          game.count === 2
            ? splitCameras[e.clientX < innerWidth / 2 ? 0 : 1]
            : camera;
        cam.desired = clamp(
          cam.desired * (e.deltaY > 0 ? 0.9 : 1.1),
          0.35,
          1.5,
        );
      }
    },
    { passive: false },
  );
  function buildHotbars() {
    if (game.mode === "enemy") {
      $("hotbars").replaceChildren();
      return;
    }
    const root = $("hotbars");
    root.classList.toggle("solo", game.count === 1);
    root.replaceChildren();
    for (const p of game.players) {
      const bar = document.createElement("section");
      bar.className = "hotbar" + (p.id ? " p2" : "");
      bar.dataset.player = p.id;
      const header = document.createElement("div"),
        name = document.createElement("b"),
        hint = document.createElement("span"),
        slots = document.createElement("div");
      header.className = "hotbar-header";
      name.textContent =
        "PLAYER " +
        (p.id + 1) +
        (game.randomized ? " · RANDOM DRAFT" : " · FIVE-SLOT LOADOUT");
      hint.textContent = p.id
        ? "ARROWS · ENTER BUILD · SHIFT UPGRADE · / ABILITY"
        : "WASD · E BUILD · R UPGRADE · F ABILITY";
      const baseButton = document.createElement("button");
      baseButton.className = "base-open";
      baseButton.textContent = "BASE · " + (p.id ? "N" : "B");
      baseButton.onclick = () => toggleBase(p.id);
      header.append(name, hint, baseButton);
      slots.className = "tower-slots";
      p.loadout.forEach((key, i) => {
        const b = document.createElement("button"),
          cap = document.createElement("kbd"),
          icon = document.createElement("canvas"),
          title = document.createElement("b"),
          cost = document.createElement("small");
        b.className = "tower-slot";
        b.dataset.slot = i;
        b.title = DEF[key].name;
        cap.textContent = p.id ? ["6", "7", "8", "9", "0"][i] : i + 1;
        icon.width = 56;
        icon.height = 56;
        towerIcon(icon, key);
        title.textContent = DEF[key].name;
        cost.textContent = money(DEF[key].price);
        b.append(cap, icon, title, cost);
        b.onclick = () => {
          active = p.id;
          game.select(p.id, i);
          inspectKey = "";
          ui();
        };
        slots.append(b);
      });
      bar.append(header, slots);
      root.append(bar);
    }
  }
  function layoutInspectors() {
    for (let id = 0; id < game.count; id++) {
      const panel = $("inspector" + (id ? "-p2" : "")),
        rail = $("ability-rails").querySelector(".p" + (id + 1));
      if (rail)
        rail.style.maxHeight = abilityMenus[id]
          ? Math.max(160, innerHeight - rail.offsetTop - 180) + "px"
          : game.count === 2
            ? Math.min(104, Math.max(60, innerHeight * 0.12)) + "px"
            : "";
      let top =
        game.count === 2 && rail && !rail.hidden
          ? rail.offsetTop + rail.offsetHeight + 8
          : 112;
      if (innerWidth <= 1000 && $("hud").classList.contains("has-boss"))
        top = Math.max(top, 205);
      const available = Math.max(180, innerHeight - top - 155);
      panel.style.top = top + "px";
      panel.style.maxHeight = available + "px";
      panel.classList.toggle("compact", available < 480);
      panel.classList.toggle("short", available < 340);
      const base = $("base-inspector" + (id ? "-p2" : ""));
      base.style.top = top + "px";
      base.style.maxHeight = available + "px";
    }
  }
  function toggleBase(id) {
    abilityMenus[id] = null;
    abilityKey = "";
    if (
      !inGame ||
      !game.players[id] ||
      paused ||
      game.airstrikeFor(id) ||
      game.droneOrderFor(id)
    )
      return;
    baseMenus[id] = !baseMenus[id];
    active = id;
    inspectKey = "";
    ui();
  }
  for (const id of [0, 1]) {
    const suffix = id ? "-p2" : "";
    $("base-close" + suffix).onclick = () => toggleBase(id);
    for (const kind of ["saw", "armor"])
      $("base-" + kind + suffix).onclick = () => {
        if (!paused && !suspended) resultAction(game.buyBaseUpgrade(id, kind));
      };
  }
  function baseInspector(id) {
    const suffix = id ? "-p2" : "",
      panel = $("base-inspector" + suffix);
    panel.hidden =
      !baseMenus[id] || !!game.airstrikeFor(id) || !!game.droneOrderFor(id);
    if (panel.hidden) return;
    $("base-owner" + suffix).textContent = "PLAYER " + (id + 1) + " · BASE";
    $("base-close" + suffix).textContent = (id ? "N" : "B") + " · CLOSE";
    $("base-wallet" + suffix).textContent =
      (game.shared ? "SHARED CASH " : "YOUR CASH ") + money(game.balance(id));
    $("base-saw-key" + suffix).textContent = id ? "ENTER" : "E";
    $("base-armor-key" + suffix).textContent = id ? "RSHIFT" : "R";
    for (const slot of ["saw", "armor"]) {
      const kind = game.baseOfferKind(slot),
        data = root.GridExpedition.upgrades[kind],
        button = $("base-" + slot + suffix);
      button.disabled =
        !data ||
        game.baseUpgrades[kind] ||
        game.balance(id) < game.baseUpgradeCost(slot);
      button.classList.toggle("installed", !!game.baseUpgrades[kind]);
      button.querySelector("b").textContent = data
        ? data.name + " · " + money(game.baseUpgradeCost(slot))
        : "ALL UPGRADES INSTALLED";
      button.querySelector("span").textContent = data
        ? data.note
        : "New offers appear every five waves.";
    }
    $("base-status" + suffix).textContent =
      "NEXT OFFERS: AFTER WAVE " +
      (Math.floor(game.wave / 5) + 1) * 5 +
      " · INSTALLED: " +
      Object.keys(root.GridExpedition.upgrades)
        .filter((k) => game.baseUpgrades[k])
        .map((k) => root.GridExpedition.upgrades[k].name)
        .join(" · ");
  }
  function inspector(id) {
    const $ = (key) => document.getElementById(key + (id ? "-p2" : ""));
    const p = game.players[id];
    if (!p) return;
    $("inspector").hidden =
      !!game.airstrikeFor(id) || !!game.droneOrderFor(id) || baseMenus[id];
    if (game.airstrikeFor(id) || game.droneOrderFor(id) || baseMenus[id])
      return;
    const t = game.towerAt(p.c, p.r),
      d = DEF[t?.kind || p.loadout[p.slot]],
      relay =
        !!t?.mirrorPanel ||
        (!t && d.id === "mirror" && game.mirrorReflectUnlocked(id)),
      maxLevel = game.maxLevel(t || d.id),
      key = [
        relay,
        game.towers.length,
        p.id,
        p.c,
        p.r,
        p.slot,
        t?.id,
        t?.level,
        t?.priority,
        t?.mimic ? Math.ceil(t.mimicUntil - game.elapsed) : 0,
        t?.chilledUntil > game.time,
        t?.scorchedUntil > game.time,
        t?.activeUntil > game.time,
        Math.floor(game.balance(id)),
        game.phase,
        A.ready,
      ].join("|");
    if (key !== inspectKeys[id]) {
      inspectKeys[id] = key;
      $("inspect-owner").textContent = t
        ? "P" +
          (t.owner + 1) +
          " · LV " +
          t.level +
          " · " +
          game.upgradeName(t.kind, t.level)
        : "PLAYER " + (id + 1) + " · BUILD";
      $("inspect-owner").style.color = t
        ? game.players[t.owner].color
        : p.color;
      $("inspect-cell").textContent =
        String.fromCharCode(65 + (p.c % 26)) +
        (Math.floor(p.c / 26) ? Math.floor(p.c / 26) + 1 : "") +
        " · " +
        (p.r + 1);
      $("inspector").classList.toggle("empty", !t);
      $("inspect-name").textContent = t?.regent
        ? "Obsidian Regent"
        : t?.necromancer
          ? "Necromancer"
          : t?.mimic
            ? "Mimic · " + d.name
            : relay
              ? "Relay Mirror"
              : d.name;
      $("inspect-kind").textContent =
        (root.GridDefense.HIGH_TOWERS.has(d.id)
          ? "HIGH GROUND · "
          : d.id === "mimic"
            ? "SOURCE TERRAIN · "
            : "LOW GROUND · ") + d.tag;
      $("inspect-kind").title = $("inspect-kind").textContent;
      $("inspect-name").title = $("inspect-name").textContent;
      towerIcon(
        $("inspect-icon"),
        d.id,
        relay ? 3 : t?.level || 1,
        relay ? { mirrorPanel: true } : t,
      );
      $("inspect-desc").textContent = relay
        ? "The oldest Reflect cannon powers one ray through every owned reflector exactly once. Each relay adds 60% base damage and extends range through connected mirrors. The beam charges along every link before reaching an enemy."
        : t?.mimic
          ? "Temporary " +
            d.name +
            " copy · " +
            Math.ceil(t.mimicUntil - game.elapsed) +
            " combat seconds left. Uses unlocked abilities automatically; no upgrades."
          : t?.regent
            ? "An evolved winged guardian. Claws nearby enemies, casts razor feathers at distant targets, dives every seven seconds and unleashes Obsidian Verdict."
            : t?.necromancer
              ? "Charged soul slashes slow enemies and steal damage power up to a 50× strike. Dread Dominion summons demons, transforms the map and strengthens nearby towers."
              : d.desc;
      const stats = t
          ? game.stats(t)
          : { damage: d.damage, rate: d.rate, range: d.range * C },
        data = relay
          ? [
              ["ROLE", "RELAY"],
              ["DAMAGE", "+60%"],
              ["LINK", "AUTO"],
              ["PATH", "ONCE"],
              ["LIMIT", "5 / P"],
            ]
          : d.id === "farm" || (d.family === "industry" && d.trait !== "bounty")
            ? [
                [
                  "INCOME",
                  money(game.income(t || { kind: d.id, level: 1, owner: id })),
                ],
                ["PAYOUT", "WAVE END"],
                ["LIMIT", "3 / P"],
              ]
            : d.id === "beacon"
              ? [
                  [
                    "DAMAGE",
                    "+" +
                      Math.round((0.18 + ((t?.level || 1) - 1) * 0.08) * 100) +
                      "%",
                  ],
                  ["RANGE", (stats.range / C).toFixed(1)],
                  ["STACKING", "NO"],
                ]
              : d.passive
                ? [
                    ["ROLE", d.tag],
                    ["RANGE", (stats.range / C).toFixed(1)],
                    ["TYPE", "SUPPORT"],
                  ]
                : combatReadout(d, stats);
      $("inspect-stats").replaceChildren(
        ...data.map(([label, value]) => {
          const div = document.createElement("div"),
            b = document.createElement("b"),
            s = document.createElement("span");
          b.textContent = value;
          s.textContent = label;
          div.append(b, s);
          return div;
        }),
      );
      const preview = $("upgrade-preview");
      preview.hidden = !t || relay || t.mimic;
      if (t) {
        const next = { ...t, level: Math.min(maxLevel, t.level + 1) },
          n = game.stats(next);
        preview.replaceChildren();
        const title = document.createElement("b"),
          line = document.createElement("span"),
          note = document.createElement("small");
        title.textContent =
          t.level >= maxLevel
            ? "MASTERY COMPLETE"
            : "LV " + next.level + " · " + game.upgradeName(t.kind, next.level);
        const comparisons =
          game.income(t) > 0
            ? [["INCOME", money(game.income(t)), money(game.income(next))]]
            : ["flame", "mirror"].includes(d.id)
              ? [
                  [
                    "DPS",
                    Math.round(stats.damage / Math.max(0.08, stats.rate)),
                    Math.round(n.damage / Math.max(0.08, n.rate)),
                  ],
                  [
                    "RANGE",
                    (stats.range / C).toFixed(1),
                    (n.range / C).toFixed(1),
                  ],
                ]
              : d.passive
                ? [
                    [
                      "RANGE",
                      (stats.range / C).toFixed(1),
                      (n.range / C).toFixed(1),
                    ],
                  ]
                : [
                    ["DAMAGE", Math.round(stats.damage), Math.round(n.damage)],
                    [
                      "INTERVAL",
                      stats.rate.toFixed(2) + "s",
                      n.rate.toFixed(2) + "s",
                    ],
                    [
                      "RANGE",
                      (stats.range / C).toFixed(1),
                      (n.range / C).toFixed(1),
                    ],
                  ];
        line.className = "upgrade-comparison";
        for (const [label, from, to] of comparisons) {
          const stat = document.createElement("span"),
            caption = document.createElement("small"),
            value = document.createElement("b");
          caption.textContent = label;
          value.textContent = from + " → " + to;
          stat.append(caption, value);
          line.append(stat);
        }
        note.textContent = game
          .upgradeNote(t)
          .replace(game.upgradeName(t.kind, next.level) + " · ", "");
        if (t.level < maxLevel) {
          const model = document.createElement("canvas");
          model.width = 60;
          model.height = 60;
          model.className = "next-tier-icon";
          towerIcon(model, d.id, next.level);
          const pair = document.createElement("div"),
            current = document.createElement("canvas"),
            arrow = document.createElement("span");
          pair.className = "tier-models";
          current.width = current.height = 60;
          arrow.textContent = "→";
          towerIcon(current, d.id, t.level);
          pair.append(current, arrow, model);
          preview.append(pair);
        }
        preview.append(title, line, note);
      }
      $("build-button").hidden = !!t;
      $("upgrade-button").hidden = !t;
      $("tower-tools").hidden = !t;
      $("build-label").textContent =
        (relay ? "PLACE RELAY · " : "PLACE · ") + money(d.price);
      $("build-key").textContent = id ? "ENTER" : "E";
      $("upgrade-key").textContent = id ? "RSHIFT" : "R";
      $("ability-key").textContent = id ? "/" : "F";
      $("ability-name").textContent = t?.regent
        ? "OBSIDIAN VERDICT"
        : t?.necromancer
          ? "DREAD DOMINION"
          : d.ability.toUpperCase();
      $("ability-desc").textContent = t?.regent
        ? "Obsidian Verdict: summons four colossal obsidian blades and a larger finishing sword. The guardian channels from its perch; all strikes stay near the tower."
        : t?.necromancer
          ? "Creates a full-map domain for 30 seconds: slows enemies, empowers nearby towers and spawns demons and temporary monster towers."
          : d.abilityText;
      $("build-button").disabled = !game.placement(id).ok;
      if (t) {
        $("upgrade-label").textContent = t.mimic
          ? "TEMPORARY COPY"
          : t.level >= maxLevel
            ? relay
              ? "RELAY MIRROR"
              : "MAXIMUM LEVEL"
            : "UPGRADE · " + money(game.upgradeCost(t));
        $("upgrade-button").disabled =
          t.level >= maxLevel ||
          !game.canUpgrade(id, t) ||
          game.balance(id) < game.upgradeCost(t);
        $("priority").textContent =
          (id ? ". · " : "T · ") + "TARGET: " + t.priority.toUpperCase();
        $("sell").textContent =
          (id ? "HOLD BACKSPACE" : "HOLD X") +
          " · SELL " +
          money(t.spent * 0.7);
        $("sell").disabled = t.owner !== id;
        $("priority").disabled = relay || !game.canControl(id, t);
        $("placement-reason").textContent =
          t.owner !== id && !game.shared
            ? "Upgrades use your wallet. Only the owner can sell."
            : t.kind === "farm"
              ? "Income goes to " +
                (game.shared
                  ? "the shared bank."
                  : "Player " + (t.owner + 1) + ".")
              : "Change targeting with " +
                (id ? "Period" : "T") +
                ". Hold " +
                (id ? "Backspace" : "X") +
                " to sell.";
      } else
        $("placement-reason").textContent = game.placement(id).ok
          ? "Select a tile, then place your tower."
          : game.placement(id).reason;
    }
    $("evolve-button").hidden =
      !t ||
      !["reaper", "gargoyle"].includes(t.kind) ||
      !!t.mimic ||
      !!t.necromancer ||
      !!t.regent;
    $("evolve-button").disabled = !game.canEvolve(id, t);
    const regent = t?.kind === "gargoyle";
    $("evolve-button").textContent =
      (regent
        ? "OBSIDIAN REGENT · " + (t?.petrifiedCount || 0) + "/50 PETRIFIED"
        : "NECROMANCER · " + (t?.minionKills || 0) + "/50 MINIONS") +
      " · " +
      (id ? "NUM +" : "G");
    $("evolve-button").title = regent
      ? "Reach level 6 and petrify 50 distinct enemies with this tower."
      : "Reach level 6 and defeat 50 minions with this tower.";
    $("service-button").hidden = !t || t.kind !== "photocopier";
    if (t?.kind === "photocopier") {
      const left = Math.max(0, (t.inkRefillUntil || 0) - game.time);
      $("service-button").disabled =
        left > 0 || (t.ink ?? game.inkCapacity(t)) >= game.inkCapacity(t);
      $("service-button").textContent =
        left > 0
          ? "REFILLING · " + left.toFixed(1) + "s"
          : "INK " +
            (t.ink ?? game.inkCapacity(t)) +
            "/" +
            game.inkCapacity(t) +
            " · REFILL " +
            (id ? "NUM −" : "J");
    }
    const cooldown = t ? Math.max(0, t.abilityReady - game.time) : 0,
      activeLeft = t ? Math.max(0, t.activeUntil - game.time) : 0,
      stunned = t && t.stunUntil > game.time,
      allowed =
        t &&
        game.canControl(id, t) &&
        game.abilityUnlocked(t) &&
        game.phase === "playing" &&
        !stunned &&
        cooldown <= 0 &&
        !(t.kind === "farm" && t.lastHarvest === game.wave);
    $("ability-wrap").hidden = !t || !!t.mimic || !game.abilityUnlocked(t);
    $("ability-button").disabled = !allowed;
    $("ability-state").textContent =
      !t || !game.abilityUnlocked(t)
        ? "LEVEL " + d.abilityLevel + " · WAVE " + d.abilityWave
        : stunned
          ? "DISRUPTED"
          : activeLeft > 0
            ? "ACTIVE · " + Math.ceil(activeLeft) + "s"
            : t.kind === "farm" && t.lastHarvest === game.wave
              ? "HARVESTED THIS WAVE"
              : cooldown > 0
                ? "RECHARGING · " + Math.ceil(cooldown) + "s"
                : game.phase === "build"
                  ? "READY FOR NEXT WAVE"
                  : "READY";
    $("ability-fill").style.width =
      (t && game.abilityUnlocked(t)
        ? clamp(
            1 - cooldown / (t.regent ? 65 : t.necromancer ? 90 : d.cooldown),
            0,
            1,
          ) * 100
        : 0) + "%";
  }
  function ui() {
    if (!game || !inGame) return;
    const signature = game.players.map((p) => p.loadout.join(",")).join("|");
    if (signature !== draftSignature) {
      draftSignature = signature;
      buildHotbars();
      inspectKey = "";
    }
    const canRedraw =
      game.randomized && game.phase === "build" && game.wave === 0;
    $("draft-controls").hidden = !canRedraw;
    for (const id of [0, 1]) {
      const b = $("redraw-" + id);
      b.hidden = id >= game.count;
      b.disabled = !canRedraw || !!game.draftRolls[id];
      b.textContent =
        (id ? "RCTRL" : "C") +
        " · P" +
        (id + 1) +
        (game.draftRolls[id] ? " REDRAW USED" : " REDRAW");
    }

    const effectiveSplit =
      game.count === 2 &&
      (splitScreen ||
        game.airstrikes.length > 0 ||
        game.droneOrders.length > 0);
    if ($("hud").classList.contains("split-screen") !== effectiveSplit)
      syncSplit();
    $("hud").classList.toggle("preparing", game.phase === "build");
    const phase = game.phase + ":" + game.wave;
    if (phaseKey !== phase) {
      phaseKey = phase;
      clearInput();
      $("result").hidden = !["won", "over"].includes(game.phase);
      $("hud").hidden = ["won", "over"].includes(game.phase);
      if (["won", "over"].includes(game.phase) && !recorded) {
        recorded = true;
        prefs.best = Math.max(
          prefs.best || 0,
          game.phase === "won" ? game.wave : Math.max(0, game.wave - 1),
        );
        savePrefs();
        $("result-kicker").textContent =
          game.phase === "won" ? "BASE SECURED" : "DEFENSE ENDED";
        $("result-title").textContent =
          game.phase === "won"
            ? "All " + MODES[game.mode].waves + " waves held."
            : "Base overrun.";
        $("result-wave").textContent = String(game.wave).padStart(2, "0");
        $("result-kills").textContent = game.kills;
        $("result-coins").textContent = game.coinsEarned;
        $("result-summary").textContent =
          clock(game.elapsed) +
          " · " +
          game.leaks +
          " leaks · " +
          Math.ceil(game.baseHp) +
          " base health remaining";
        $("result-party").replaceChildren(
          ...game.players.map((p) => {
            const row = document.createElement("p");
            const label = document.createElement("b");
            label.textContent = "PLAYER " + (p.id + 1);
            const stats = document.createElement("span");
            stats.textContent =
              p.kills +
              " kills · " +
              Math.round(p.damage).toLocaleString() +
              " damage";
            row.append(label, stats);
            return row;
          }),
        );
        $("endless").hidden = game.phase !== "won";
        if (game.phase === "over")
          try {
            root.GridSafeStorage.clear(localStorage, SAVE);
          } catch {}
        else saveRun();
        sound("vault", 0.18);
      }
      if (game.phase === "build") saveRun();
    }
    if (game.mode === "enemy") {
      enemyCommandUI();
      return;
    }
    $("enemy-command").hidden = true;
    $("auto-wave-toggle").hidden = false;
    for (const p of game.players) {
      const pre = "p" + (p.id + 1);
      $(pre + "-wallet").hidden = !!game.airstrikeFor(p.id);
      $(pre + "-cash").textContent = money(game.balance(p.id));
      $(pre + "-wallet-label").textContent = game.shared
        ? game.count > 1
          ? "SHARED CASH +10%"
          : "CASH"
        : "PERSONAL CASH";
      $(pre + "-built").textContent =
        game.towers.filter((t) => t.owner === p.id).length + " / 18 TOWERS";
    }
    $("map-label").textContent =
      game.arena.name + " · " + MODES[game.mode].name.toUpperCase();
    $("wave-label").textContent =
      game.phase === "build"
        ? game.wave
          ? "WAVE " + (game.wave + 1) + " PREP"
          : "PREPARATION"
        : "WAVE " + String(game.wave).padStart(2, "0");
    $("base-hp").textContent = Math.ceil(game.baseHp) + " / " + game.baseMax;
    $("base-fill").style.width = (game.baseHp / game.baseMax) * 100 + "%";
    $("base-fill").style.background =
      game.baseHp < game.baseMax * 0.3 ? "#e79b7d" : "#b3d99b";
    $("wave-remaining").textContent =
      game.phase === "build"
        ? "PLACE, UPGRADE, THEN START"
        : game.enemies.length + game.queue.length + " ENEMIES REMAIN";
    $("wave-progress-fill").style.width =
      (game.phase === "build"
        ? 0
        : Math.min(
            100,
            (game.waveResolved / Math.max(1, game.waveTotal)) * 100,
          )) + "%";
    $("clock").textContent = clock(game.elapsed);
    $("wave-action").hidden = game.phase !== "build";
    $("start-wave").firstChild.textContent =
      "START WAVE " + (game.wave + 1) + " ";
    $("start-wave").disabled = !game.canStart();
    const preview = wavePlan(game.wave + 1, game.count, game.seed, game.mode),
      intel = root.GridDefense.waveIntel(preview),
      attackers = game.towers.filter(
        (t) => !DEF[t.kind].passive && game.stats(t).damage > 0,
      ),
      warning = [];
    if (
      intel.stealthAir &&
      !attackers.some((t) => game.stats(t).air && game.stats(t).hidden)
    )
      warning.push("HIDDEN AIR COVER NEEDED");
    if (intel.hidden && !attackers.some((t) => game.stats(t).hidden))
      warning.push("HIDDEN DETECTION NEEDED");
    if (intel.air && !attackers.some((t) => game.stats(t).air))
      warning.push("AIR COVER NEEDED");
    const first = Object.keys(root.GridEnemyRoster.definitions).filter(
      (k) => root.GridEnemyRoster.info[k][0] === game.wave + 1,
    );
    $("wave-preview").textContent =
      (game.auto && game.wave
        ? "AUTO IN " +
          Math.max(0, Math.ceil(game.prepUntil - game.time)) +
          "s · "
        : "") +
      preview.length +
      " UNITS" +
      (intel.air ? " · " + intel.air + " AIR" : "") +
      (intel.hidden ? " · " + intel.hidden + " HIDDEN" : "") +
      (intel.boss ? " · BOSS WAVE" : "") +
      (first.length
        ? " · NEW: " +
          first.map((k) => ENEMIES[k].name.toUpperCase()).join(", ")
        : "") +
      (warning.length ? " · " + warning.join(" · ") : "");
    $("wave-preview").classList.toggle("coverage-warning", warning.length > 0);
    const bosses = game.enemies
        .filter((e) => !e.dead && e.kind === "boss")
        .sort(
          (a, b) =>
            game.arena.paths[a.lane].total -
            a.progress -
            (game.arena.paths[b.lane].total - b.progress),
        ),
      b = bosses[0] || game.enemies.find((e) => !e.dead && e.miniboss);
    $("boss-panel").hidden = !b;
    $("hud").classList.toggle("has-boss", !!b);
    $("boss-panel").dataset.rank = b?.kind === "boss" ? "boss" : "miniboss";
    if (b) {
      $("boss-name").textContent =
        (b.name || ENEMIES[b.kind].name).toUpperCase() +
        (bosses.length > 1 ? " + " + (bosses.length - 1) + " BOSSES" : "");
      $("boss-hp").textContent =
        Math.ceil(b.hp).toLocaleString() +
        " / " +
        Math.ceil(b.maxHp).toLocaleString() +
        " HP";
      $("boss-phase").textContent =
        b.skillWarnUntil > game.time
          ? "CHARGING · " +
            (BOSSES[b.bossType]?.skill || "ATTACK").toUpperCase()
          : b.attackWarnUntil > game.time
            ? "AIMING · VOLLEY"
            : "PHASE " + b.phase;
      $("boss-phase").textContent +=
        " · BASE HIT " + Math.ceil(game.baseDamage(b));
      $("boss-panel").title = b.lore || BOSSES[b.bossType]?.skill || b.name;
      $("boss-fill").style.width = Math.max(0, b.hp / b.maxHp) * 100 + "%";
    }
    for (const bar of $("hotbars").children) {
      const id = +bar.dataset.player,
        p = game.players[id];
      bar.hidden = !!game.airstrikeFor(id) || !!game.droneOrderFor(id);
      bar.classList.toggle("active", active === id);
      for (const button of bar.querySelectorAll(".tower-slot")) {
        const slot = +button.dataset.slot;
        button.classList.toggle("selected", slot === p.slot);
        button.classList.toggle(
          "poor",
          game.balance(id) < DEF[p.loadout[slot]].price,
        );
      }
    }
    remoteAbilities();
    layoutInspectors();
    if (inspectKey === "") {
      inspectKeys = ["", ""];
      inspectKey = "valid";
    }
    for (let id = 0; id < game.count; id++) {
      inspector(id);
      baseInspector(id);
    }
    for (const button of $("speed-controls").querySelectorAll("button")) {
      button.classList.toggle("selected", +button.dataset.speed === game.speed);
      button.setAttribute(
        "aria-pressed",
        String(+button.dataset.speed === game.speed),
      );
    }
    $("speed-range").value = game.speed;
    $("speed-value").textContent = game.speed + "×";
    $("speed-range").setAttribute(
      "aria-valuetext",
      game.speed + " times normal speed",
    );
    $("auto-wave-toggle").textContent =
      "O · AUTO WAVES " + (game.auto ? "ON" : "OFF");
    $("auto-wave-toggle").setAttribute("aria-pressed", String(game.auto));
    $("away").hidden = !suspended || !inGame;
  }
  function enemyCommandKey(e) {
    const q = game.invasion;
    for (let id = 0; id < game.count; id++) {
      const digits = id
          ? ["Digit6", "Digit7", "Digit8", "Digit9", "Digit0"]
          : ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"],
        slot = digits.indexOf(e.code);
      if (slot >= 0) {
        e.preventDefault();
        if (!e.repeat) q.slots[id] = slot;
        enemyCommandUI();
        return true;
      }
      if (e.code === (id ? "Enter" : "KeyE")) {
        e.preventDefault();
        if (!e.repeat) resultAction(game.deployEnemy(id));
        enemyCommandUI();
        return true;
      }
      if (e.code === (id ? "ShiftRight" : "KeyR")) {
        e.preventDefault();
        if (!e.repeat) game.cycleEnemyCards(id);
        enemyCommandUI();
        return true;
      }
      if (e.code === (id ? "ControlRight" : "KeyQ")) {
        e.preventDefault();
        if (!e.repeat)
          q.lanes[id] = (q.lanes[id] + 1) % game.arena.paths.length;
        enemyCommandUI();
        return true;
      }
    }
    if (
      [
        "KeyB",
        "KeyN",
        "KeyG",
        "NumpadAdd",
        "KeyJ",
        "NumpadSubtract",
        "KeyF",
        "Slash",
        "KeyO",
        "KeyC",
      ].includes(e.code)
    ) {
      e.preventDefault();
      return true;
    }
    return false;
  }
  function enemyCommandUI() {
    const q = game.invasion;
    $("enemy-command").hidden = false;
    for (const id of [
      "hotbars",
      "inspector",
      "inspector-p2",
      "base-inspector",
      "base-inspector-p2",
      "ability-rails",
      "draft-controls",
      "auto-wave-toggle",
      "boss-panel",
    ])
      $(id).hidden = true;
    $("map-label").textContent = game.arena.name + " · ENEMY COMMAND";
    $("wave-label").textContent =
      game.phase === "build" ? "PLAN THE ASSAULT" : "DEFENSE TIER " + q.tier;
    $("base-hp").textContent =
      Math.max(0, Math.ceil(game.baseHp)) + " / " + game.baseMax + " · AI BASE";
    $("base-fill").style.width =
      Math.max(0, (game.baseHp / game.baseMax) * 100) + "%";
    $("wave-remaining").textContent =
      game.phase === "build"
        ? "INSPECT THE DEFENSE · SPACE TO START"
        : game.enemies.length +
          " DEPLOYED · " +
          Math.max(0, Math.ceil(240 - (game.time - q.started))) +
          "s REMAIN";
    $("clock").textContent = clock(game.elapsed);
    $("wave-progress-fill").style.width =
      (1 - game.baseHp / game.baseMax) * 100 + "%";
    $("wave-action").hidden = game.phase !== "build";
    $("start-wave").disabled = !game.canStart();
    $("start-wave").firstChild.textContent = "BEGIN ASSAULT ";
    $("away").hidden = !suspended;
    for (const p of game.players) {
      const pre = "p" + (p.id + 1);
      $(pre + "-cash").textContent = money(game.balance(p.id));
      $(pre + "-wallet-label").textContent = game.shared
        ? "DEPLOYMENT RESERVES · SHARED"
        : "DEPLOYMENT RESERVES";
      $(pre + "-built").textContent = q.deployed[p.id] + " UNITS SENT";
    }
    const signature =
      game.count +
      ":" +
      q.tier +
      ":" +
      q.pages.join() +
      ":" +
      q.slots.join() +
      ":" +
      Math.floor(game.balance(0)) +
      ":" +
      Math.floor(game.balance(1)) +
      ":" +
      game.phase;
    const box = $("enemy-command");
    if (box.dataset.signature !== signature) {
      box.dataset.signature = signature;
      box.replaceChildren();
      for (const p of game.players) {
        const row = document.createElement("section");
        row.className = "enemy-deck";
        const title = document.createElement("b");
        title.textContent =
          "P" +
          (p.id + 1) +
          " · " +
          (p.id
            ? "6–0 select · Enter deploy · RShift cards"
            : "1–5 select · E deploy · R more cards");
        row.append(title);
        const slots = document.createElement("div");
        slots.className = "enemy-cards";
        game.enemyCards(p.id).forEach(([kind, cost], i) => {
          const button = document.createElement("button"),
            icon = document.createElement("canvas"),
            label = document.createElement("span");
          icon.width = 72;
          icon.height = 48;
          const c = icon.getContext("2d");
          c.translate(36, 24);
          root.GridEnemyArt.body(
            c,
            {
              kind,
              progress: 25,
              look: { scale: 0.65 },
              air: ENEMIES[kind].air,
            },
            ENEMIES[kind],
            0,
            0,
            performance.now() / 1000,
            true,
          );
          label.textContent =
            (p.id ? [6, 7, 8, 9, 0][i] : i + 1) +
            " · " +
            ENEMIES[kind].name +
            " · $" +
            cost;
          button.className = q.slots[p.id] === i ? "selected" : "";
          button.classList.toggle("poor", game.balance(p.id) < cost);
          button.title =
            root.GridEnemyRoster.info[kind]?.[2] || ENEMIES[kind].name;
          button.append(icon, label);
          button.onclick = () => {
            q.slots[p.id] = i;
            enemyCommandUI();
          };
          slots.append(button);
        });
        row.append(slots);
        const deploy = document.createElement("button");
        deploy.textContent = (p.id ? "ENTER" : "E") + " · DEPLOY";
        deploy.onclick = () => {
          resultAction(game.deployEnemy(p.id));
          enemyCommandUI();
        };
        const page = document.createElement("button");
        page.textContent = (p.id ? "RSHIFT" : "R") + " · NEXT CARDS";
        page.onclick = () => {
          game.cycleEnemyCards(p.id);
          enemyCommandUI();
        };
        row.append(deploy, page);
        box.append(row);
      }
    }
    $("speed-range").value = game.speed;
    $("speed-value").textContent = game.speed + "×";
    if (["won", "over"].includes(game.phase)) {
      $("result-kicker").textContent =
        game.phase === "won" ? "DEFENSE BREACHED" : "ASSAULT ENDED";
      $("result-title").textContent =
        game.phase === "won" ? "Your army broke through." : "The defense held.";
      $("result-summary").textContent = q.reason;
      $("endless").hidden = true;
    }
  }
  function handleEvents(g, real) {
    for (const e of g.events) {
      if (real) {
        if (e.type === "shot" && performance.now() - lastShot > 140) {
          sound("click", 0.025);
          lastShot = performance.now();
        } else if (e.type === "build" || e.type === "upgrade")
          sound("click", 0.13);
        else if (e.type === "deadshot" || e.type === "airstrike") {
          sound("hit", 0.3);
          sound("dash", 0.18);
        } else if (e.type === "ability") sound("dash", 0.15);
        else if (e.type === "leak") {
          sound("hit", 0.18);
          notices.push({
            text: "BASE HIT · −" + e.damage,
            until: performance.now() + 2200,
          });
        } else if (e.type === "clear") {
          const paid = Number(prefs.claimed[g.runId]) || 0;
          if (e.wave > paid) {
            for (let i = 0; i < g.count; i++)
              prefs.profiles[i].coins += e.coins;
            prefs.claimed[g.runId] = e.wave;
            const keys = Object.keys(prefs.claimed);
            while (keys.length > 20) delete prefs.claimed[keys.shift()];
            prefs.best = Math.max(prefs.best || 0, e.wave);
            savePrefs();
          }
          sound("bank", 0.2);
          notices.push({
            text: "WAVE CLEAR · +" + e.coins + " COINS EACH",
            until: performance.now() + 3400,
          });
        } else if (e.type === "bossphase")
          notices.push({
            text: e.name.toUpperCase() + " · PHASE 2",
            until: performance.now() + 2200,
          });
      }
      if (e.type === "flame")
        effects = effects.filter(
          (old) => old.type !== "flame" || old.x !== e.x || old.y !== e.y,
        );
      if (
        [
          "signature",
          "pulse",
          "arc",
          "beam",
          "blast",
          "flame",
          "freeze",
          "ice",
          "heal",
          "jam",
          "destroy",
          "build",
          "upgrade",
          "cash",
          "ability",
          "bossphase",
          "bossstrike",
          "bossimpact",
          "bossfire",
          "impact",
          "bosswarn",
          "deadshot",
          "airstrike",
        ].includes(e.type)
      )
        effects.push({
          ...e,
          born: performance.now(),
          life:
            e.type === "deadshot"
              ? 420
              : e.element
                ? 420
                : e.type === "impact"
                  ? 180
                  : e.type === "upgrade"
                    ? 700
                    : e.type === "signature"
                      ? e.mythic
                        ? 1800
                        : 1000
                      : e.type === "pulse"
                        ? 750
                        : e.type === "beam"
                          ? e.small
                            ? 95
                            : 220
                          : e.type === "flame"
                            ? 230
                            : e.type === "cash"
                              ? 950
                              : e.type === "bossphase"
                                ? 1000
                                : 450,
        });
    }
    g.events = [];
    if (notices.length > 3) notices = notices.slice(-3);
    const max = $("low-effects").checked ? 45 : 150;
    if (effects.length > max) effects.splice(0, effects.length - max);
  }
  function effect(e, now) {
    const t = clamp((now - e.born) / e.life, 0, 1);
    ctx.save();
    ctx.globalAlpha = 1 - t;
    if (e.type === "deadshot") {
      root.GridHardware.deadshot(ctx, e, t, $("low-effects").checked);
      ctx.restore();
      return;
    }
    if (e.type === "upgrade") {
      const radius = 22 + t * 20;
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = e.color || "#bdd7cd";
      ctx.lineWidth = 2;
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(sx * radius, sy * (radius - 9));
          ctx.lineTo(sx * radius, sy * radius);
          ctx.lineTo(sx * (radius - 9), sy * radius);
          ctx.stroke();
        }
      ctx.fillStyle = "#e8eee1";
      ctx.fillRect(-21, -25 + t * 50, 42, 1.5);
      ctx.restore();
      return;
    }
    if (e.family === "crossbow") {
      root.GridHardware.arrowImpact(ctx, e, t, $("low-effects").checked);
      ctx.restore();
      return;
    }
    if (e.type === "airstrike") {
      root.GridHardware.deadshot(
        ctx,
        { ...e, x2: e.x, y2: e.y },
        t,
        $("low-effects").checked,
      );
      ctx.strokeStyle = "#e9ad67";
      ctx.lineWidth = 5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(e.x, e.y, (e.r || 100) * t, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (e.element) {
      root.GridHardware.orbImpact(ctx, e, t, $("low-effects").checked);
      ctx.restore();
      return;
    }
    if (e.type === "impact" || e.type === "bossimpact") {
      const color = e.color || "#efd19c",
        cold = ["cryo", "freezer", "frost", "crystal"].includes(
          e.family || e.form,
        ),
        size = e.type === "bossimpact" ? e.r || 32 : cold ? 12 : 9;
      ctx.translate(e.x, e.y);
      const radius = 3 + t * size;
      if (!$("low-effects").checked) {
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.6);
        glow.addColorStop(0, color + "55");
        glow.addColorStop(1, color + "00");
        ctx.fillStyle = glow;
        ctx.fillRect(-radius * 1.6, -radius * 1.6, radius * 3.2, radius * 3.2);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = cold ? 1.5 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      const n = $("low-effects").checked ? 3 : 6;
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n + e.id;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radius * 0.45, Math.sin(a) * radius * 0.45);
        ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }
    if ((e.type === "pulse" || e.type === "signature") && e.form === "clock") {
      root.GridHardware.clockPulse(ctx, e, t);
      ctx.restore();
      return;
    }
    if (e.type === "signature" || e.type === "pulse") {
      root.GridArt.signature(ctx, e, t, $("low-effects").checked);
      ctx.restore();
      return;
    }
    if (e.type === "arc" || e.type === "beam") {
      ctx.strokeStyle = e.color || "#c7b1ec";
      ctx.lineWidth = e.big ? 8 : e.type === "arc" ? 2 : e.small ? 2.5 : 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      if (e.type === "arc") {
        const dx = e.x2 - e.x,
          dy = e.y2 - e.y,
          len = Math.hypot(dx, dy) || 1;
        for (let i = 1; i < 7; i++) {
          const a = i / 7,
            jitter = Math.sin(e.id * 2 + i * 7) * 8;
          ctx.lineTo(
            e.x + dx * a - (dy / len) * jitter,
            e.y + dy * a + (dx / len) * jitter,
          );
        }
      }
      ctx.lineTo(e.x2, e.y2);
      if (!$("low-effects").checked) {
        ctx.save();
        ctx.globalAlpha *= 0.22;
        ctx.lineWidth *= 4;
        ctx.stroke();
        ctx.restore();
      }
      ctx.stroke();
      if (e.big || e.type === "beam") {
        ctx.strokeStyle = "#fff0d8";
        ctx.lineWidth = e.big ? 2 : 0.8;
        ctx.stroke();
      }
    } else if (e.type === "cash") {
      ctx.fillStyle = "#e8d392";
      ctx.font = "bold 12px ui-monospace,monospace";
      ctx.textAlign = "center";
      ctx.fillText("+" + money(e.value), e.x, e.y - 15 - t * 35);
    } else if (e.type === "flame") {
      root.GridHardware.flame(
        ctx,
        e,
        t,
        game?.time || 0,
        $("low-effects").checked,
      );
    } else {
      const color =
          e.color ||
          (e.type === "freeze" || e.type === "ice"
            ? "#a9e7f0"
            : e.type === "heal"
              ? "#bcdf9d"
              : e.type === "jam"
                ? "#e4ac82"
                : e.type === "destroy"
                  ? "#efd5a0"
                  : e.type === "build" || e.type === "upgrade"
                    ? "#b5e0c7"
                    : "#edb987"),
        radius =
          e.type === "freeze" || e.type === "heal"
            ? e.r * t
            : e.type === "blast"
              ? (e.r || 48) * t
              : e.type === "bossphase"
                ? 90 * t
                : e.type === "ability"
                  ? 35 + t * 35
                  : 8 + t * 25;
      ctx.strokeStyle = color;
      ctx.lineWidth = e.type === "blast" ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      if (e.type === "blast") {
        const glow = ctx.createRadialGradient(
          e.x,
          e.y,
          0,
          e.x,
          e.y,
          Math.max(1, radius),
        );
        glow.addColorStop(0, "#fff1ca88");
        glow.addColorStop(0.35, color + "55");
        glow.addColorStop(1, color + "00");
        ctx.fillStyle = glow;
        ctx.fill();
        ctx.strokeStyle = "#e5cba688";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, radius * 1.12, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (
        (e.type === "destroy" || e.type === "blast") &&
        !$("low-effects").checked
      ) {
        ctx.fillStyle = color;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + e.id;
          ctx.fillRect(
            e.x + Math.cos(a) * t * 35,
            e.y + Math.sin(a) * t * 35,
            3,
            3,
          );
        }
      }
    }
    ctx.restore();
  }
  function demoGame() {
    const g = new Game({
      count: 1,
      map: 0,
      seed: 3,
      loadouts: [["scout", "cannon", "tesla", "farm", "sniper"]],
    });
    g.cash = 1e6;
    for (const [slot, c, r, level] of [
      [0, 5, 6, 2],
      [1, 8, 9, 2],
      [2, 15, 10, 2],
      [3, 19, 8, 3],
      [4, 24, 8, 3],
    ]) {
      g.select(0, slot);
      g.setCursor(0, c, r);
      const result = g.place(0);
      if (result.ok) result.tower.level = level;
    }
    g.wave = 5;
    g.startWave();
    g.baseHp = 1e6;
    g.events = [];
    return g;
  }
  let demo = demoGame();
  function renderView(g, v, camera, dt, now, alpha) {
    const missile = inGame && g.airstrikeFor(v.id === null ? 0 : v.id);
    if (missile) {
      root.GridMissile.draw(
        ctx,
        g,
        missile,
        { x: v.x, y: v.y, w: v.w, h: v.h },
        $("low-effects").checked,
      );
      return;
    }
    const m = g.arena,
      controllers = g.airstrikes || [],
      tracked = (v.id === null ? g.players : [g.players[v.id]]).map((p) => {
        const a = controllers.find((a) => a.owner === p.id);
        const order = g.railOrderFor(p.id) || g.droneOrderFor(p.id);
        return a
          ? { ...p, c: a.x / C - 0.5, r: a.y / C - 0.5 }
          : order
            ? { ...p, c: order.c, r: order.r }
            : p;
      }),
      cx = inGame ? v.cx : v.w / 2,
      cy = inGame ? v.cy : v.h / 2;
    let desired = inGame ? camera.desired : Math.max(v.w / 1800, v.h / 1100),
      goal;
    if (inGame) {
      if (v.id === null) {
        const cs = tracked.map((p) => p.c),
          rs = tracked.map((p) => p.r);
        desired = Math.min(
          desired,
          v.usableW / ((Math.max(...cs) - Math.min(...cs) + 7) * C),
          v.usableH / ((Math.max(...rs) - Math.min(...rs) + 7) * C),
        );
      }
      if (held.has("Tab"))
        desired = Math.min(v.usableW / m.w, v.usableH / m.h) * 0.96;
      const x =
          tracked.reduce((n, p) => n + (p.c + 0.5) * C, 0) / tracked.length,
        y = tracked.reduce((n, p) => n + (p.r + 0.5) * C, 0) / tracked.length;
      goal = {
        x:
          v.usableW / desired >= m.w
            ? m.w / 2
            : clamp(x, v.usableW / desired / 2, m.w - v.usableW / desired / 2),
        y:
          v.usableH / desired >= m.h
            ? m.h / 2
            : clamp(y, v.usableH / desired / 2, m.h - v.usableH / desired / 2),
      };
    } else goal = { x: m.w * 0.65, y: m.h * 0.48 };
    const caster = g.towers.find((t) => t.id === g.evolutionScene?.towerId);
    if (caster) {
      const focus = root.GridCasting.frame(g.evolutionScene, caster, v, {
        ...goal,
        z: desired,
      });
      goal = { x: focus.x, y: focus.y };
      desired = focus.z;
    }
    camera.z +=
      (desired - camera.z) *
      (1 - Math.exp(-(desired < camera.z ? 12 : 6) * dt));
    camera.x += (goal.x - camera.x) * (1 - Math.exp(-10 * dt));
    camera.y += (goal.y - camera.y) * (1 - Math.exp(-10 * dt));
    ctx.save();
    ctx.beginPath();
    ctx.rect(v.x, v.y, v.w, v.h);
    ctx.clip();
    const shock =
      !$("low-effects").checked && inGame
        ? effects.findLast(
            (e) =>
              ["deadshot", "airstrike"].includes(e.type) &&
              now - e.born < 180 &&
              Math.abs((e.x2 ?? e.x) - camera.x) * camera.z < v.w * 0.65 &&
              Math.abs((e.y2 ?? e.y) - camera.y) * camera.z < v.h * 0.65,
          )
        : null;
    if (shock) {
      const age = (now - shock.born) / 180,
        amplitude = 6 * (1 - age);
      ctx.translate(
        Math.sin(age * 43) * amplitude,
        Math.cos(age * 59) * amplitude * 0.65,
      );
    }
    ctx.translate(cx, cy);
    ctx.scale(camera.z, camera.z);
    ctx.translate(-camera.x, -camera.y);
    const visible = (o, r = 65) =>
      o.x + r >= camera.x - (cx - v.x) / camera.z &&
      o.x - r <= camera.x + (v.x + v.w - cx) / camera.z &&
      o.y + r >= camera.y - (cy - v.y) / camera.z &&
      o.y - r <= camera.y + (v.y + v.h - cy) / camera.z;
    art.floor(g.arena);
    art.decor(g, visible);
    if (g.necroDomain) root.GridNecroArt.domainGround(ctx, g);
    art.pathIndicators(g);
    art.base(g, g.time);
    if (inGame && g.mode !== "enemy" && !g.evolutionScene)
      for (const p of tracked) {
        if (g.airstrikeFor(p.id)) continue;
        const t = g.towerAt(p.c, p.r);
        if (t) art.range(t, g);
        else {
          const d = DEF[p.loadout[p.slot]],
            ghost = {
              x: (p.c + 0.5) * C,
              y: (p.r + 0.5) * C,
              kind: d.id,
              level: d.id === "mirror" && g.mirrorReflectUnlocked(p.id) ? 3 : 1,
              mirrorPanel: d.id === "mirror" && g.mirrorReflectUnlocked(p.id),
              activeUntil: 0,
              rallyUntil: 0,
            };
          art.range(ghost, g);
        }
      }
    art.groundChanges(g);
    art.voidGround(g);
    art.bearTraps(g);
    root.GridNecroArt.castBackdrop(ctx, g, g.evolutionScene, now);
    for (const t of g.towers) if (visible(t)) art.tower(t, g);
    const lateCast = ["singularity", "last-rites"].includes(
      g.evolutionScene?.kind,
    );
    if (!lateCast)
      root.GridNecroArt.castForeground(ctx, g, g.evolutionScene, now);
    for (const e of g.enemies
      .filter((e) =>
        visible(
          e,
          e.kind === "boss" &&
            (e.skillWarnUntil > g.time || e.warnUntil > g.time)
            ? e.skillRadius || C * 5
            : 85,
        ),
      )
      .sort((a, b) => a.y - b.y))
      art.enemy(e, g, alpha, $("low-effects").checked);
    if (lateCast)
      root.GridNecroArt.castForeground(ctx, g, g.evolutionScene, now);
    art.sniperScopes(g);
    art.melee(g, $("low-effects").checked);
    art.reaping(g, $("low-effects").checked);
    art.shots(g, $("low-effects").checked);
    art.streams(g, $("low-effects").checked);
    art.mirrorBeams(g, $("low-effects").checked);
    art.specialists(g, $("low-effects").checked);
    art.droneOrders(g);
    art.baseSaws(g, alpha, $("low-effects").checked);
    art.aircraft(g);
    art.devices(g, alpha);
    art.hats(g);
    art.undeadHands(g, $("low-effects").checked);
    art.airstrikeTargets(g);
    art.bossHazards(g);
    art.bossProjectiles(g);
    art.atmosphere(g, $("low-effects").checked);
    root.GridNecroArt.domainSky(ctx, g, $("low-effects").checked);
    if (inGame && g.mode !== "enemy" && !g.evolutionScene)
      for (const p of g.players)
        if (!g.airstrikeFor(p.id))
          art.cursor(
            p,
            g,
            alpha,
            v.id === null ? p.id === active : p.id === v.id,
          );
    for (const e of effects) effect(e, now);
    ctx.restore();
    const order = g.droneOrderFor(v.id === null ? active : v.id);
    if (order && inGame) {
      ctx.save();
      ctx.fillStyle = "#17343deb";
      ctx.fillRect(v.x + v.w * 0.1, v.y + 155, v.w * 0.8, 62);
      ctx.fillStyle = "#e2dec1";
      ctx.textAlign = "center";
      ctx.font = "bold 11px monospace";
      ctx.fillText(
        "P" +
          (order.owner + 1) +
          " · DRONES " +
          (order.indices || []).map((i) => i + 1).join(" + "),
        v.x + v.w / 2,
        v.y + 174,
      );
      ctx.font = "10px monospace";
      ctx.fillText(
        order.owner ? "6/7/8 GROUP · SHIFT DRONE" : "1/2/3 GROUP · Q DRONE",
        v.x + v.w / 2,
        v.y + 190,
      );
      ctx.font = "9px monospace";
      ctx.fillText(
        (order.owner ? "ARROWS MOVE · ENTER DEPLOY" : "WASD MOVE · E DEPLOY") +
          " · ESC CANCEL",
        v.x + v.w / 2,
        v.y + 205,
      );
      ctx.restore();
    }
    if ($("impact-flashes").checked && shock && now - shock.born < 42) {
      ctx.save();
      ctx.fillStyle = "#f7e8d5";
      ctx.globalAlpha = 0.12;
      ctx.fillRect(v.x, v.y, v.w, v.h);
      ctx.restore();
    }
  }
  function draw(now) {
    const dt = Math.min(0.08, (now - previous) / 1000);
    previous = now;
    const sceneGame =
      inGame && game?.evolutionScene
        ? game
        : !$("armory").hidden && towerPreview.game.evolutionScene
          ? towerPreview.game
          : null;
    const scene = sceneGame?.evolutionScene;
    if (scene) {
      if (!suspended && (sceneGame !== game || !paused)) {
        scene.remaining = Math.max(0, scene.remaining - dt);
        if (scene.remaining <= 0) {
          sceneGame.finishEvolution();
          if (sceneGame === towerPreview.game) previewUi();
          inspectKey = "";
          saveRun();
        }
      }
      const caster = sceneGame.towers.find((t) => t.id === scene.towerId);
      if (caster) {
        if (sceneGame.evolutionScene === scene)
          caster.castPose = root.GridCasting.progress(scene);
        else delete caster.castPose;
      }
    }
    const canTick =
      !scene &&
      inGame &&
      !paused &&
      !suspended &&
      $("settings").hidden &&
      !["won", "over"].includes(game.phase);
    if (canTick) {
      game.advance(dt, () => {
        inputs();
      });
      handleEvents(game, true);
      acc = game.frameAlpha * DT;
    } else {
      acc = 0;
      if (game) game.resetFrameClock();
    }
    if (!inGame && $("armory").hidden) {
      demo.step(Math.min(dt, 0.04));
      handleEvents(demo, false);
      if (demo.phase !== "playing") demo = demoGame();
    }
    if (!$("armory").hidden && !$("tower-preview").hidden) drawPreview(dt, now);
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
    ctx.fillStyle = "#17333c";
    ctx.fillRect(0, 0, w, h);
    if (canTick && now - lastAutoSave >= 15000) {
      saveRun();
      lastAutoSave = now;
    }
    const g = inGame ? game : demo,
      split =
        inGame &&
        g.count === 2 &&
        (splitScreen ||
          g.airstrikes.length > 0 ||
          g.droneOrders.length > 0 ||
          g.railOrders.length > 0),
      views = cameraLayout(w, h, inGame ? g.count : 1, split),
      alpha = canTick ? clamp(acc / DT, 0, 1) : 1;
    effects = effects.filter((e) => now - e.born < e.life);
    for (const v of views)
      renderView(g, v, split ? splitCameras[v.id] : camera, dt, now, alpha);
    if (inGame) {
      if (now - lastUI > 100) {
        ui();
        lastUI = now;
      }
      notices = notices.filter((n) => n.until > now);
      const signature = notices.map((n) => n.text).join("|");
      if ($("notices").dataset.key !== signature) {
        $("notices").dataset.key = signature;
        $("notices").replaceChildren(
          ...notices.map((n) => {
            const d = document.createElement("div");
            d.className = "notice";
            d.textContent = n.text;
            return d;
          }),
        );
      }
    }
    if (now > toastUntil) $("toast").textContent = "";
    requestAnimationFrame(draw);
  }
  let guideWasPaused = false;
  const fieldGuide = root.GridFieldGuide.create({
    context: () => game || demo,
    onOpen: () => {
      guideWasPaused = paused;
      paused = true;
      clearInput();
      if (inGame) saveRun();
    },
    onClose: () => {
      paused = guideWasPaused;
      clearInput();
    },
  });
  root.GridDefenseApp = {
    get game() {
      return game;
    },
    get preview() {
      return towerPreview;
    },
    get active() {
      return active;
    },
    start,
    get views() {
      return cameraLayout(
        innerWidth,
        innerHeight,
        game?.count || 1,
        (splitScreen ||
          game?.airstrikes.length > 0 ||
          game?.droneOrders.length > 0 ||
          game?.railOrders.length > 0) &&
          game?.count === 2,
      ).map((v) => ({
        ...v,
        camera: { ...(v.id === null ? camera : splitCameras[v.id]) },
      }));
    },
    get splitScreen() {
      return splitScreen;
    },
    save: saveRun,
    fieldGuide,
    get paused() {
      return paused;
    },
  };
  menuState();
  A.promise.then(() => {
    menuState();
    armoryKey = "";
    if (!$("armory").hidden) armory();
    if (inGame) {
      buildHotbars();
      inspectKey = "";
    }
  });
  requestAnimationFrame(draw);
})(globalThis);
