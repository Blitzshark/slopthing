(function (root) {
  "use strict";
  const D = root.IslandData,
    F = root.TideData,
    W = root.IslandWorld,
    G = root.IslandGame,
    A = root.TideAudio,
    $ = (id) => document.getElementById(id),
    KEY = "low-tide-island-v2";
  let settings = {
      quality: "high",
      sensitivity: 1,
      sound: true,
      ambience: true,
      reduced: false,
    },
    game = new G.Game(),
    playing = false,
    ready = false,
    held = new Set(),
    primaryHeld = false,
    primaryPressed = false,
    aim = false,
    buildKind = null,
    buildAngle = 0,
    buildInfo = null,
    npc = null,
    shopTab = "sell",
    journalTab = "goals",
    station = "bench",
    notices = [],
    lastHud = 0,
    lastSave = 0,
    catchTimer = 0,
    catchHide = 0,
    toastTimer = 0,
    saveOK = true,
    touch = { x: 0, z: 0, up: false, down: false },
    dragLook = false,
    dragPoint = null;
  function read(raw) {
    const data = JSON.parse(raw);
    if (!data || data.version !== 2) return null;
    const g = G.Game.restore(data.game);
    if (!g) return null;
    return { game: g, settings: data.settings || {} };
  }
  let loaded = false;
  for (const key of [KEY, KEY + "-backup"])
    try {
      const s = read(localStorage.getItem(key));
      if (s) {
        game = s.game;
        settings = { ...settings, ...s.settings };
        loaded = true;
        break;
      }
    } catch {}
  if (!loaded)
    try {
      const old = JSON.parse(localStorage.getItem("low-tide-save-v1"));
      if (old?.game?.profile?.version === 1) {
        game = new G.Game(G.migrate(old.game.profile));
        settings = { ...settings, ...old.settings };
      }
    } catch {}
  settings.quality = settings.quality === "low" ? "low" : "high";
  settings.sensitivity = Number.isFinite(settings.sensitivity)
    ? W.clamp(settings.sensitivity, 0.4, 2)
    : 1;
  let scene;
  try {
    scene = new root.Island3D.IslandScene($("island"), game, settings, (v) => {
      $("asset-progress").firstElementChild.style.width = v * 100 + "%";
      $("loading-copy").textContent =
        "Preparing local models · " + Math.round(v * 100) + "%";
    });
    scene.pending
      .then(() => {
        ready = true;
        $("play").disabled = false;
        $("play").firstChild.nodeValue = "Set sail ";
        $("loading-copy").textContent =
          "Ready. All models are bundled for offline play.";
        $("asset-progress").firstElementChild.style.width = "100%";
      })
      .catch((error) => {
        $("loading-copy").textContent =
          "Could not prepare the island: " + error.message;
        console.error(error);
      });
  } catch (error) {
    $("loading-copy").textContent =
      "This 3D game needs WebGL 2. Enable hardware acceleration in your browser, then reload.";
    console.error(error);
  }
  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function save() {
    try {
      const next = JSON.stringify({ version: 2, game: game.save(), settings }),
        old = localStorage.getItem(KEY);
      if (old) {
        let valid = false;
        try {
          valid = !!read(old);
        } catch {}
        if (valid) localStorage.setItem(KEY + "-backup", old);
      }
      localStorage.setItem(KEY, next);
      saveOK = true;
    } catch {
      saveOK = false;
    }
    $("save-status").textContent = saveOK
      ? "Fully offline. Progress saves automatically on this device."
      : "Storage is unavailable. This island will last for this session only.";
    return saveOK;
  }
  function preferences() {
    $("quality").value = settings.quality;
    $("sensitivity").value = settings.sensitivity;
    $("sound").checked = settings.sound;
    $("ambience").checked = settings.ambience;
    $("reduced").checked = settings.reduced;
    document.body.classList.toggle("reduced", settings.reduced);
    A.set(settings.sound, settings.ambience);
    if (scene) {
      scene.renderer.shadowMap.enabled = settings.quality !== "low";
      scene.settings = settings;
    }
  }
  function clearInput() {
    held.clear();
    primaryHeld = false;
    primaryPressed = false;
    touch = { x: 0, z: 0, up: false, down: false };
    dragLook = false;
    dragPoint = null;
  }
  function unlockMouse() {
    if (document.pointerLockElement) document.exitPointerLock();
    clearInput();
  }
  function lockMouse() {
    if (!playing || !ready || document.querySelector("dialog[open]")) return;
    try {
      const r = $("island").requestPointerLock();
      r?.catch(() => {});
    } catch {}
  }
  function toast(text) {
    clearTimeout(toastTimer);
    $("toast").textContent = text;
    $("toast").hidden = false;
    toastTimer = setTimeout(() => ($("toast").hidden = true), 3500);
  }
  function notice(text, reward = false) {
    notices.push({ text, reward, until: performance.now() + 5500 });
    notices = notices.slice(-3);
  }
  function result(q, target = "shop-status") {
    if (q?.ok) {
      A.play("upgrade");
      save();
      if ($(target))
        $(target).textContent = q.value
          ? "Traded for " + q.value + " coins."
          : "Done.";
      hud();
      return true;
    }
    if (q?.reason) {
      if ($(target)) $(target).textContent = q.reason;
      else toast(q.reason);
    }
    return false;
  }
  function open(id) {
    unlockMouse();
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    if (id === "inventory") renderInventory();
    if (id === "build-menu") renderBuilds();
    if (id === "craft-menu") renderCraft();
    if (id === "npc-dialog") renderNPC();
    if (id === "journal") renderJournal();
    if (id === "map-dialog") renderMap();
    if (id === "credits") renderCredits();
    if (id === "pause")
      $("pause-summary").textContent =
        game.p.rep +
        " reputation · " +
        game.p.coins +
        " coins · " +
        game.p.buildings.length +
        " camp structures";
    $(id).showModal();
    save();
  }
  function close(id) {
    $(id).close();
    clearInput();
    lastHud = 0;
  }
  function menu() {
    playing = false;
    unlockMouse();
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    $("menu").hidden = false;
    $("hud").hidden = true;
    $("menu-species").textContent =
      Object.keys(game.p.collection).length + " / 48 FISH DISCOVERED";
    $("menu-state").textContent = game.p.buildings.length
      ? game.p.buildings.length + " CAMP STRUCTURES"
      : "A NEW SHORE";
    buildKind = null;
    scene?.updateGhost(null);
    save();
  }
  function play() {
    if (!ready) return;
    playing = true;
    $("menu").hidden = true;
    $("hud").hidden = false;
    clearInput();
    A.unlock();
    preferences();
    lockMouse();
    hud();
    save();
  }
  function doInteract() {
    if (!playing || document.querySelector("dialog[open]")) return;
    const q = game.interact();
    events();
    save();
    if (q?.kind === "npc") {
      npc = q.npc;
      shopTab = "sell";
      open("npc-dialog");
    } else if (q?.kind === "craft" || q?.kind === "cook") {
      station = q.kind === "cook" ? "fire" : "bench";
      open("craft-menu");
    }
    hud();
  }
  function placeOrUse(pressed) {
    if (buildKind) {
      if (pressed && buildInfo?.valid) {
        const q = game.build(buildKind, buildInfo.x, buildInfo.z, buildAngle);
        if (q.ok) {
          A.play("upgrade");
          events();
          save();
        } else toast(q.reason);
      }
      return;
    }
    game.primary(pressed);
    events();
  }
  function events() {
    for (const e of game.events) {
      scene?.event(e);
      if (e.type === "notice") notice(e.text);
      else if (e.type === "quest") {
        notice(
          e.name +
            " complete · +" +
            e.coins +
            " coins · +" +
            e.rep +
            " reputation",
          true,
        );
        A.play("commission");
        save();
      } else if (e.type === "gather" || e.type === "loot") {
        const text = Object.entries(e.items || {})
          .map(([id, n]) => "+" + n + " " + D.items[id].name.toLowerCase())
          .join(" · ");
        notice(text || "Supplies recovered.");
        A.play("sale");
        save();
      } else if (e.type === "craft" || e.type === "build") {
        A.play("upgrade");
        save();
      } else if (e.type === "fishcatch") {
        showCatch(e);
        A.play("catch", F.fishById[e.fish].tier);
        save();
      } else if (e.type === "bite") A.play("bite");
      else if (e.type === "cast") A.play("cast");
      else if (e.type === "shot") A.play(e.tool);
      else if (e.type === "swing") A.play("swing");
      else if (e.type === "impact" || e.type === "hit") A.play("impact");
      else if (e.type === "hurt") {
        document.body.classList.add("hurt");
        setTimeout(() => document.body.classList.remove("hurt"), 280);
        A.play("lost");
      } else if (e.type === "event") {
        const d = D.events.find((q) => q.id === e.id);
        notice(d.name + " · " + d.desc, true);
        save();
      } else if (e.type === "discover") {
        notice(e.name + " discovered.", true);
        save();
      } else if (e.type === "rescue") {
        save();
      } else if (e.type === "eat") {
        A.play("cast");
        save();
      }
    }
    game.events = [];
  }
  function showCatch(c) {
    const f = F.fishById[c.fish];
    clearTimeout(catchTimer);
    clearTimeout(catchHide);
    $("catch-card").hidden = false;
    $("catch-card").classList.remove("fading");
    $("catch-tag").textContent = c.newSpecies
      ? "NEW DISCOVERY"
      : F.rarity[f.tier].name.toUpperCase();
    $("catch-name").textContent = f.name;
    $("catch-lore").textContent = f.lore;
    $("catch-weight").textContent = c.weight.toFixed(2) + " kg";
    $("catch-value").textContent = "◈ " + c.value;
    $("catch-perfect").textContent = c.perfect
      ? "Perfect catch · +30% value"
      : "";
    root.TideRender.portrait($("catch-art"), f);
    catchTimer = setTimeout(() => {
      $("catch-card").classList.add("fading");
      catchHide = setTimeout(() => ($("catch-card").hidden = true), 500);
    }, 8000);
  }
  const toolSymbols = {
    axe: "⌁",
    pick: "⛏",
    rod: "⌇",
    speargun: "➜",
    repeater: "≋",
    rifle: "↠",
  };
  function belt() {
    const root = $("toolbelt");
    root.replaceChildren();
    for (const [i, t] of D.tools.entries()) {
      const owned = game.p.equipment.includes(t.id),
        b = el(
          "button",
          (game.p.slot === i ? "selected " : "") + (!owned ? "locked" : ""),
        );
      b.append(
        el("small", "", t.key),
        el("b", "", toolSymbols[t.id] || "·"),
        el("span", "", t.id === "repeater" ? "Twin spear" : t.name),
      );
      b.setAttribute(
        "aria-label",
        "Equip " + t.name + (owned ? "" : " (craft first)"),
      );
      b.onclick = () => {
        if (game.select(i)) {
          aim = false;
          save();
          hud();
        }
        events();
      };
      root.append(b);
    }
  }
  function hud() {
    if (!playing) return;
    const p = game.player,
      town = game.nearTown(),
      rank =
        game.p.rep >= 70
          ? "ISLAND STEWARD"
          : game.p.rep >= 35
            ? "SETTLER"
            : game.p.rep >= 12
              ? "HOMESTEADER"
              : "CASTAWAY";
    $("location").textContent = game.underwater
      ? "Below the tide"
      : town
        ? town.name
        : Math.hypot(p.x - 133, p.z + 80) < 50
          ? "Reef Island"
          : "Lantern Isle";
    $("rank").textContent = rank;
    $("coins").textContent = Math.floor(game.p.coins).toLocaleString();
    $("rep").textContent = game.p.rep;
    $("clock").textContent =
      "DAY " +
      String(game.day).padStart(2, "0") +
      " · " +
      String(Math.floor(game.hour)).padStart(2, "0") +
      ":" +
      String(Math.floor((game.hour % 1) * 60)).padStart(2, "0");
    for (const k of ["health", "food", "water", "stamina"]) {
      $(k + "-number").textContent = Math.ceil(p[k]);
      $(k + "-fill").style.width = p[k] + "%";
    }
    $("equipped-name").textContent = game.tool.name;
    $("ammo-display").textContent = game.reloadState
      ? "RELOADING…"
      : game.tool.mag
        ? game.p.mags[game.tool.id] + " / " + game.p.inventory[game.tool.ammo]
        : game.driving
          ? "E · LEAVE BOAT"
          : game.tool.id === "rod"
            ? "SHORE & BOAT FISHING"
            : "GATHERING TOOL";
    $("weapon-tip").textContent = game.driving
      ? "WASD steer · Shift boost"
      : game.tool.mag
        ? "R reload · RMB toggle aim"
        : game.tool.desc;
    const q = D.quests.find((q) => !game.p.claimed.includes(q.id));
    $("objective").hidden = !q;
    if (q) {
      $("quest-name").textContent = q.name;
      $("quest-copy").textContent = q.desc;
      const n = Math.min(q.target, game.metric(q.metric));
      $("quest-progress").textContent = n + " / " + q.target;
      $("quest-fill").style.width = (n / q.target) * 100 + "%";
      $("quest-reward").textContent = "◈ " + q.coins;
    }
    $("event-card").hidden = !game.event;
    if (game.event) {
      $("event-name").textContent = game.event.name;
      $("event-copy").textContent = game.event.desc;
      $("event-time").textContent =
        Math.ceil(game.p.event.until - game.p.time) + "s remaining";
    }
    document.body.classList.toggle("submerged", game.underwater);
    $("air-panel").hidden = !game.underwater;
    $("air-count").textContent = Math.ceil(p.air) + "s";
    $("air-fill").style.width = (p.air / game.maxAir) * 100 + "%";
    $("air-fill").style.background = p.air < 15 ? "#d29c88" : "#b4ded0";
    $("air-tip").textContent =
      p.air < 15
        ? "Air is low. Hold Space to surface."
        : "Space ascend · C descend · F headlamp";
    $("look-hint").hidden =
      document.pointerLockElement === $("island") ||
      !!document.querySelector("dialog[open]") ||
      !!game.fishing ||
      !!buildKind;
    const target = game.interactTarget();
    let title = "",
      action = "";
    if (game.fishing) {
      title = {
        cast: "Casting…",
        wait: "Watch the bobber.",
        bite: "A bite! Click or press Space.",
        reel: "Keep the fish inside your window.",
      }[game.fishing.phase];
      action =
        game.fishing.phase === "reel"
          ? "HOLD TO RISE · RELEASE TO LOWER"
          : "E · REEL IN LINE";
    } else if (target) {
      title = target.name || target.type;
      action =
        target.type === "npc"
          ? "E · TALK / TRADE"
          : target.type === "boat"
            ? game.driving
              ? "E · LEAVE BOAT"
              : "E · BOARD BOAT"
            : "E · INTERACT";
    } else if (game.driving) {
      title = "On the water";
      action = "WASD STEER · SHIFT BOOST · E LEAVE";
    } else {
      const dir = game.direction(),
        r = game.world.resources
          .map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) }))
          .filter(
            (o) =>
              o.d < 3.6 &&
              !(game.p.removed[o.q.id] > game.p.time) &&
              (!o.q.event || game.event?.id === o.q.event) &&
              ((o.q.x - p.x) * dir.x + (o.q.z - p.z) * dir.z) /
                Math.max(0.01, o.d) >
                0.65,
          )
          .sort((a, b) => a.d - b.d)[0]?.q;
      if (r && ["tree", "rock", "ore", "crystal"].includes(r.kind)) {
        title = {
          tree: "Timber",
          rock: "Stone",
          ore: "Iron ore",
          crystal: "Sea crystal",
        }[r.kind];
        action =
          "LMB · " +
          (r.kind === "tree" ? "AXE" : "PICKAXE") +
          " · " +
          Math.max(0, r.hp - (game.p.resourceHits[r.id] || 0)) +
          " HITS";
      }
    }
    $("target-title").textContent = title;
    $("target-action").textContent = action;
    $("target-prompt").hidden = !title || !!buildKind;
    $("reel-panel").hidden = game.fishing?.phase !== "reel";
    const signature = game.p.equipment.join(",") + "|" + game.p.slot;
    if ($("toolbelt").dataset.key !== signature) {
      $("toolbelt").dataset.key = signature;
      belt();
    }
  }
  function reelHud() {
    const q = game.fishing;
    if (q?.phase !== "reel") return;
    const size = 0.37 + game.p.upgrades.rod * 0.025;
    $("reel-window").style.top = (q.bar - size / 2) * 100 + "%";
    $("reel-window").style.height = size * 100 + "%";
    $("reel-marker").style.top = q.fishY * 100 + "%";
    $("reel-percent").textContent = Math.round(q.progress * 100) + "%";
    $("reel-fill").style.width = q.progress * 100 + "%";
    $("line-percent").textContent = Math.round(q.hp * 100) + "%";
    $("line-fill").style.width = q.hp * 100 + "%";
  }
  const itemSymbols = {
    wood: "▱",
    stone: "◆",
    fiber: "⌁",
    metal: "⬡",
    scrap: "⚙",
    crystal: "◇",
    artifact: "✧",
    coconut: "◒",
    berries: "●",
    water: "◡",
    fish: "∿",
    cooked: "≋",
    vegetable: "✿",
    seeds: "⋮",
    boards: "▤",
    spears: "→",
    ammo: "⋮",
  };
  function renderInventory() {
    const grid = $("inventory-grid");
    grid.replaceChildren();
    for (const [id, d] of Object.entries(D.items)) {
      const n = game.p.inventory[id];
      if (!n) continue;
      const card = el("article", "item-card");
      card.style.setProperty("--item-color", d.color);
      card.append(
        el("div", "item-symbol", itemSymbols[id] || "·"),
        el("h3", "", d.name),
      );
      const row = el("div");
      row.append(el("b", "", n), el("span", "", "◈ " + d.price + " ea"));
      card.append(row);
      if (d.food || d.water) {
        const b = el("button", "", d.water && !d.food ? "Drink" : "Eat");
        b.onclick = () => {
          game.eat(id);
          events();
          save();
          renderInventory();
          hud();
        };
        card.append(b);
      }
      grid.append(card);
    }
    if (!grid.children.length)
      grid.append(
        el(
          "p",
          "empty",
          "Your pack is empty. Gather supplies from the island.",
        ),
      );
    const catches = $("catch-grid");
    catches.replaceChildren();
    $("catch-count").textContent = game.p.catches.length;
    for (const [index, c] of game.p.catches.entries()) {
      const f = F.fishById[c.fish],
        card = el("article", "fish-entry"),
        can = el("canvas");
      can.width = 220;
      can.height = 125;
      root.TideRender.portrait(can, f);
      card.append(
        can,
        el("h3", "", f.name),
        el("small", "", c.weight.toFixed(2) + " kg · ◈ " + c.value),
      );
      const b = el("button", "text-button", "Prepare for cooking");
      b.onclick = () => {
        game.prepareCatch(index);
        events();
        save();
        renderInventory();
      };
      card.append(b);
      catches.append(card);
    }
    if (!catches.children.length)
      catches.append(
        el(
          "p",
          "empty",
          "Equip your rod, face the sea and click to cast. Preparing a rod catch adds one fresh fish to your food supplies.",
        ),
      );
  }
  function costList(cost) {
    const list = el("div", "cost-list");
    for (const [id, n] of Object.entries(cost)) {
      const own = game.p.inventory[id] || 0;
      list.append(
        el(
          "span",
          own < n ? "missing" : "",
          n + " " + D.items[id].name + " · " + own + "/" + n,
        ),
      );
    }
    return list;
  }
  function renderBuilds() {
    const grid = $("build-grid");
    grid.replaceChildren();
    for (const b of D.builds) {
      const card = el("article", "action-card");
      card.append(
        el("div", "card-symbol", b.icon),
        el("h3", "", b.name),
        el("p", "", b.desc),
        costList(b.cost),
      );
      const button = el("button");
      button.append(el("b", "", "Select blueprint"), el("span", "", "→"));
      button.onclick = () => {
        buildKind = b.id;
        buildAngle = 0;
        close("build-menu");
        lockMouse();
      };
      card.append(button);
      grid.append(card);
    }
  }
  function renderCraft() {
    const grid = $("craft-grid");
    grid.replaceChildren();
    $("craft-eyebrow").textContent =
      station === "fire" ? "BY THE FIRE" : "THE WORKSHOP";
    $("craft-heading").textContent =
      station === "fire" ? "A warm meal." : "Make something useful.";
    for (const r of D.recipes.filter((r) =>
      station === "fire" ? r.fire : !r.fire,
    )) {
      const done =
          (r.gear && game.p.equipment.includes(r.id)) ||
          (r.upgrade && game.p.upgrades[r.upgrade] >= r.max),
        card = el("article", "action-card");
      card.append(
        el("div", "card-symbol", r.gear ? "→" : r.upgrade ? "↑" : "⌁"),
        el("h3", "", r.name),
        el("p", "", r.desc),
        costList(r.cost),
      );
      const b = el("button");
      b.append(
        el(
          "b",
          "",
          done
            ? "Completed"
            : r.upgrade
              ? "Upgrade · " + (game.p.upgrades[r.upgrade] + 1) + " / " + r.max
              : "Craft",
        ),
        el("span", "", done ? "✓" : "→"),
      );
      b.disabled = !!done || !game.affordable(r.cost);
      b.setAttribute("aria-label", (done ? "Completed " : "Craft ") + r.name);
      b.onclick = () => {
        const q = game.craft(r.id, station);
        if (result(q, "craft-status")) {
          events();
          renderCraft();
        }
      };
      card.append(b);
      grid.append(card);
    }
  }
  const lines = {
    trader:
      "Bring back what the island gives you. I can turn a full pack into a better start.",
    builder:
      "Build outside the village streets. A shelter and a workbench will change what you can do here.",
    grower:
      "Plant a few seeds and give them time. A garden feeds you long after the first harvest.",
    diver:
      "There are wrecks east of the dock. Take air, take a speargun, and leave enough breath to come back.",
    fisher:
      "The ripples are a good sign. Keep a little fish for supper, and sell the rest.",
  };
  function renderNPC() {
    if (!npc) return;
    $("npc-name").textContent = npc.name;
    $("npc-role").textContent =
      {
        trader: "MARKET TRADER",
        builder: "ISLAND BUILDER",
        grower: "GARDENER",
        diver: "REEF DIVER",
        fisher: "FISHER",
      }[npc.role] || "TOWNSPERSON";
    $("npc-line").textContent = lines[npc.role] || lines.trader;
    $("shop-coins").textContent = Math.floor(game.p.coins).toLocaleString();
    for (const b of document.querySelectorAll("[data-shop]"))
      b.classList.toggle("selected", b.dataset.shop === shopTab);
    const list = $("shop-list");
    list.replaceChildren();
    $("npc-workshop").hidden = npc.role !== "builder";
    if (shopTab === "sell") {
      if (game.p.catches.length) {
        const row = el("div", "shop-row"),
          text = el("div");
        text.append(
          el("b", "", "Rod catches"),
          el(
            "small",
            "",
            game.p.catches.length +
              " fish · ◈ " +
              game.p.catches.reduce((a, b) => a + b.value, 0) +
              " before market bonuses",
          ),
        );
        const b = el("button", "", "Sell all catches");
        b.onclick = () => {
          if (result(game.sell("catches"))) {
            events();
            renderNPC();
          }
        };
        row.append(text, b);
        list.append(row);
      }
      for (const [id, d] of Object.entries(D.items))
        if (game.p.inventory[id]) {
          const row = el("div", "shop-row"),
            text = el("div"),
            buttons = el("div");
          text.append(
            el("b", "", d.name),
            el(
              "small",
              "",
              game.p.inventory[id] + " in pack · ◈ " + d.price + " each",
            ),
          );
          for (const [label, n] of [
            ["Sell 1", 1],
            ["Sell all", game.p.inventory[id]],
          ]) {
            const b = el("button", "", label);
            b.onclick = () => {
              if (result(game.sell(id, n))) {
                events();
                renderNPC();
              }
            };
            buttons.append(b);
          }
          row.append(text, buttons);
          list.append(row);
        }
      if (!list.children.length)
        list.append(
          el(
            "p",
            "empty",
            "Your pack is empty. Gather, fish or dive for something to trade.",
          ),
        );
    } else if (shopTab === "buy") {
      for (const [id, cost] of Object.entries({
        water: 10,
        coconut: 12,
        seeds: 14,
        fish: 25,
        spears: 5,
        ammo: 7,
        scrap: 38,
        metal: 25,
      })) {
        const row = el("div", "shop-row"),
          text = el("div");
        text.append(
          el("b", "", D.items[id].name),
          el("small", "", "◈ " + cost + " each"),
        );
        const b = el("button", "", "Buy · " + cost);
        b.disabled = game.p.coins < cost;
        b.onclick = () => {
          if (result(game.buy(id))) {
            renderNPC();
          }
        };
        row.append(text, b);
        list.append(row);
      }
    } else {
      const needs = {
          builder: { wood: 12, stone: 8 },
          grower: { vegetable: 5 },
          diver: { scrap: 5 },
          fisher: { fish: 4 },
          trader: { boards: 4 },
        }[npc.role] || { boards: 4 },
        card = el("div", "contract-card");
      card.append(
        el("h3", "", "Local work"),
        el(
          "p",
          "",
          "Deliver these supplies for double their normal value and 6 reputation. You can take this work again.",
        ),
        costList(needs),
      );
      const b = el("button", "primary", "Deliver supplies");
      b.disabled = !game.affordable(needs);
      b.onclick = () => {
        if (result(game.deliver(npc.role))) {
          events();
          renderNPC();
        }
      };
      card.append(b);
      list.append(card);
    }
  }
  function renderJournal() {
    for (const b of document.querySelectorAll("[data-journal]"))
      b.classList.toggle("selected", b.dataset.journal === journalTab);
    const root = $("journal-content");
    root.replaceChildren();
    if (journalTab === "goals") {
      for (const q of D.quests) {
        const done = game.p.claimed.includes(q.id),
          row = el("article", "goal-row" + (done ? " complete" : "")),
          text = el("div"),
          n = Math.min(q.target, game.metric(q.metric)),
          track = el("div", "goal-track"),
          fill = el("i");
        fill.style.width = (n / q.target) * 100 + "%";
        track.append(fill);
        text.append(
          el("h3", "", (done ? "✓ " : "") + q.name),
          el("p", "", q.desc),
          track,
        );
        row.append(
          text,
          el(
            "span",
            "",
            done
              ? "COMPLETE"
              : n +
                  " / " +
                  q.target +
                  " · ◈ " +
                  q.coins +
                  " · +" +
                  q.rep +
                  " REP",
          ),
        );
        root.append(row);
      }
    } else {
      const label = el(
          "p",
          "dialog-copy",
          Object.keys(game.p.collection).length +
            " / 48 species discovered. Rod catches keep their original field-guide records.",
        ),
        grid = el("div", "fish-grid");
      root.append(label, grid);
      for (const f of F.fish) {
        const known = game.p.collection[f.id],
          card = el("article", "fish-entry" + (!known ? " unknown" : "")),
          can = el("canvas");
        can.width = 190;
        can.height = 120;
        globalThis.TideRender.portrait(can, f, "standard", !!known);
        card.style.setProperty("--fish-color", F.rarity[f.tier].color);
        card.append(
          can,
          el("h3", "", known ? f.name : "Undiscovered"),
          el(
            "small",
            "",
            known
              ? F.rarity[f.tier].name.toUpperCase()
              : F.regions.find((r) => r.id === f.region).name,
          ),
          el(
            "p",
            "",
            known ? f.lore : "A shape still waiting beneath the tide.",
          ),
        );
        if (known)
          card.append(
            el(
              "small",
              "",
              known.count + " caught · best " + known.best.toFixed(2) + " kg",
            ),
          );
        grid.append(card);
      }
    }
  }
  function renderMap() {
    const can = $("map-canvas"),
      c = can.getContext("2d"),
      w = can.width,
      h = can.height,
      s = Math.min(w, h) / 440,
      ox = w / 2,
      oy = h / 2;
    c.fillStyle = "#244d5c";
    c.fillRect(0, 0, w, h);
    const sample = 3;
    for (let z = -220; z < 220; z += sample)
      for (let x = -220; x < 220; x += sample) {
        const y = W.terrain(x, z);
        c.fillStyle =
          y < 0
            ? y < -5
              ? "#274c5b"
              : "#42777b"
            : y < 1.7
              ? "#d2c69d"
              : y > 7
                ? "#82927a"
                : "#8aa276";
        c.fillRect(ox + x * s, oy + z * s, sample * s + 0.5, sample * s + 0.5);
      }
    c.font = "10px system-ui";
    c.textAlign = "center";
    for (const t of W.towns) {
      c.fillStyle = "#2b514f";
      c.fillRect(ox + t.x * s - 4, oy + t.z * s - 4, 8, 8);
      c.fillStyle = "#263e42";
      c.fillText(t.name, ox + t.x * s, oy + t.z * s - 11);
    }
    for (const q of game.world.loot.filter(
      (q) => q.id.startsWith("wreck") && !game.p.looted.includes(q.id),
    )) {
      const x = ox + q.x * s,
        y = oy + q.z * s;
      c.strokeStyle = "#d9c28b";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x - 3, y - 3);
      c.lineTo(x + 3, y + 3);
      c.moveTo(x + 3, y - 3);
      c.lineTo(x - 3, y + 3);
      c.stroke();
    }
    for (const b of game.p.buildings) {
      c.fillStyle = "#ead9a7";
      c.fillRect(ox + b.x * s - 2, oy + b.z * s - 2, 4, 4);
    }
    const p = game.player;
    c.save();
    c.translate(ox + p.x * s, oy + p.z * s);
    c.rotate(-p.yaw);
    c.fillStyle = "#fff2c9";
    c.strokeStyle = "#274b54";
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(-5, 6);
    c.lineTo(0, 3);
    c.lineTo(5, 6);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  function renderCredits() {
    const root = $("credits-content");
    root.replaceChildren();
    const groups = [
      {
        name: "Kay Lousberg / KayKit",
        text: "Rigged characters with idle, walk, run, interact and combat animations; town buildings, nature and tools. CC0.",
        url: "https://kaylousberg.com",
        licenses: ["kaykit-adventurers.txt", "kaykit-medieval.txt"],
      },
      {
        name: "Kenney",
        text: "Blaster and repeater models, with embedded textures. CC0 artwork.",
        url: "https://kenney.nl/assets",
        licenses: ["kenney-assets-cc0.txt", "kenney-fps-mit.txt"],
      },
      {
        name: "para / MakeHuman · arm rig adapted by zees-games",
        text: "Rigged first-person arms. CC0. The hand skeleton is posed and animated in this game.",
        url: "https://opengameart.org/content/fps-arms-rigged-only",
        licenses: ["fps-arms-para.txt"],
      },
      {
        name: "Three.js",
        text: "3D rendering, glTF loading and skeletal animation. MIT license.",
        url: "https://threejs.org",
        licenses: ["three-mit.txt"],
      },
    ];
    for (const g of groups) {
      const row = el("section", "credit-row");
      row.append(el("h3", "", g.name), el("p", "", g.text));
      const link = el("a", "", g.url);
      link.href = g.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      row.append(link);
      for (const name of g.licenses) {
        const details = el("details"),
          summary = el("summary", "", "License: " + name),
          pre = el(
            "pre",
            "",
            root.ISLAND_LICENSES?.[name] ||
              globalThis.ISLAND_LICENSES?.[name] ||
              "License included in the repository.",
          );
        details.append(summary, pre);
        row.append(details);
      }
      root.append(row);
    }
  }
  $("play").onclick = play;
  $("menu-settings").onclick = () => open("settings");
  $("menu-credits").onclick = () => open("credits");
  $("credits-open").onclick = () => open("credits");
  $("pause-open").onclick = () => open("pause");
  $("resume").onclick = () => close("pause");
  $("save-menu").onclick = menu;
  $("pause-settings").onclick = () => open("settings");
  $("inventory-open").onclick = () => open("inventory");
  $("build-open").onclick = () => open("build-menu");
  $("map-open").onclick = () => open("map-dialog");
  $("journal-open").onclick = () => open("journal");
  $("npc-craft").onclick = () => {
    station = "bench";
    open("craft-menu");
  };
  $("cancel-fishing").onclick = () => {
    game.cancelFishing();
    hud();
  };
  for (const b of document.querySelectorAll("[data-close]"))
    b.onclick = () => close(b.dataset.close);
  for (const b of document.querySelectorAll("[data-shop]"))
    b.onclick = () => {
      shopTab = b.dataset.shop;
      renderNPC();
    };
  for (const b of document.querySelectorAll("[data-journal]"))
    b.onclick = () => {
      journalTab = b.dataset.journal;
      renderJournal();
    };
  for (const d of document.querySelectorAll("dialog")) {
    d.addEventListener("close", clearInput);
    d.addEventListener("click", (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        close(d.id);
    });
  }
  $("quality").onchange = () => {
    settings.quality = $("quality").value;
    preferences();
    save();
  };
  $("sensitivity").oninput = () => {
    settings.sensitivity = Number($("sensitivity").value);
    save();
  };
  for (const id of ["sound", "ambience", "reduced"])
    $(id).onchange = () => {
      settings[id] = $(id).checked;
      preferences();
      save();
    };
  $("island").addEventListener("pointerdown", (e) => {
    if (!playing || !ready || document.querySelector("dialog[open]")) return;
    if (e.pointerType === "touch") {
      dragLook = true;
      dragPoint = { x: e.clientX, y: e.clientY };
      return;
    }
    if (document.pointerLockElement !== $("island")) {
      lockMouse();
      return;
    }
    if (e.button === 2) {
      if (buildKind) {
        buildKind = null;
        scene.updateGhost(null);
      } else if (game.tool.mag) aim = !aim;
      return;
    }
    if (e.button === 0) {
      primaryHeld = true;
      primaryPressed = true;
    }
  });
  window.addEventListener("pointerup", () => {
    primaryHeld = false;
    dragLook = false;
    dragPoint = null;
  });
  window.addEventListener("pointercancel", clearInput);
  $("island").addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("mousemove", (e) => {
    if (
      !playing ||
      document.querySelector("dialog[open]") ||
      document.pointerLockElement !== $("island")
    )
      return;
    game.player.yaw -= e.movementX * 0.0021 * settings.sensitivity;
    game.player.pitch = W.clamp(
      game.player.pitch - e.movementY * 0.0021 * settings.sensitivity,
      -1.35,
      1.35,
    );
  });
  $("island").addEventListener("pointermove", (e) => {
    if (!dragLook || !dragPoint) return;
    game.player.yaw -= (e.clientX - dragPoint.x) * 0.005;
    game.player.pitch = W.clamp(
      game.player.pitch - (e.clientY - dragPoint.y) * 0.005,
      -1.35,
      1.35,
    );
    dragPoint = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (!playing) {
      if (e.code === "Enter" && ready) {
        e.preventDefault();
        play();
      }
      return;
    }
    if (
      [
        "Space",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Tab",
      ].includes(e.code)
    )
      e.preventDefault();
    held.add(e.code);
    if (e.repeat) return;
    if (/^Digit[1-6]$/.test(e.code)) {
      game.select(Number(e.code.slice(-1)) - 1);
      aim = false;
      events();
      save();
      hud();
      return;
    }
    switch (e.code) {
      case "KeyE":
        doInteract();
        break;
      case "KeyI":
      case "Tab":
        open("inventory");
        break;
      case "KeyB":
        open("build-menu");
        break;
      case "KeyM":
        open("map-dialog");
        break;
      case "KeyJ":
        open("journal");
        break;
      case "KeyV":
        game.p.firstPerson = !game.p.firstPerson;
        save();
        break;
      case "KeyR":
        if (buildKind) buildAngle += Math.PI / 2;
        else game.reload();
        events();
        break;
      case "KeyF":
        if (scene) scene.lantern = scene.lantern === false;
        break;
      case "Space":
        if (game.fishing || game.tool.id === "rod") primaryPressed = true;
        break;
      case "Escape":
        e.preventDefault();
        if (buildKind) {
          buildKind = null;
          scene.updateGhost(null);
        } else open("pause");
        break;
    }
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    clearInput();
    if (document.hidden) save();
    A.suspend(document.hidden);
  });
  window.addEventListener("pagehide", save);
  const track = $("reel-track");
  track.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    track.setPointerCapture(e.pointerId);
    primaryHeld = true;
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    track.addEventListener(event, () => (primaryHeld = false));
  for (const b of document.querySelectorAll("[data-move]")) {
    const name = b.dataset.move;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      if (name === "left") touch.x = -1;
      if (name === "right") touch.x = 1;
      if (name === "forward") touch.z = 1;
      if (name === "back") touch.z = -1;
    });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(event, () => {
        if (name === "left" || name === "right") touch.x = 0;
        else touch.z = 0;
      });
  }
  $("touch-interact").onclick = doInteract;
  $("touch-primary").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    primaryHeld = true;
    primaryPressed = true;
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    $("touch-primary").addEventListener(event, () => (primaryHeld = false));
  for (const [id, key] of [
    ["touch-up", "up"],
    ["touch-down", "down"],
  ]) {
    $(id).addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      touch[key] = true;
    });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
      $(id).addEventListener(event, () => (touch[key] = false));
  }
  preferences();
  menu();
  let previous = performance.now();
  function frame(now) {
    const dt = Math.min(0.07, (now - previous) / 1000);
    previous = now;
    const paused =
      !playing || document.hidden || !!document.querySelector("dialog[open]");
    let moving = false,
      sprinting = false;
    if (ready && !paused) {
      const x =
          Number(held.has("KeyD") || held.has("ArrowRight")) -
          Number(held.has("KeyA") || held.has("ArrowLeft")) +
          touch.x,
        z =
          Number(held.has("KeyW") || held.has("ArrowUp")) -
          Number(held.has("KeyS") || held.has("ArrowDown")) +
          touch.z,
        reel =
          primaryHeld ||
          held.has("Space") ||
          held.has("KeyW") ||
          held.has("ArrowUp"),
        crouch = held.has("KeyC") || touch.down,
        jump = held.has("Space") || touch.up;
      moving = !!(x || z);
      sprinting = held.has("ShiftLeft") || held.has("ShiftRight");
      if (
        primaryPressed ||
        (primaryHeld && game.tool.id !== "rod" && !game.fishing)
      )
        placeOrUse(primaryPressed);
      primaryPressed = false;
      game.advance(dt, { x, z, reel, crouch, jump, sprint: sprinting });
      events();
      reelHud();
      if (buildKind) {
        const dir = game.direction(),
          bx = game.player.x + dir.x * 4,
          bz = game.player.z + dir.z * 4,
          valid = scene.updateGhost(buildKind, bx, bz, buildAngle);
        buildInfo = { x: bx, z: bz, valid: valid.ok };
        $("build-status").hidden = false;
        const d = D.builds.find((b) => b.id === buildKind);
        $("build-label").textContent = d.name;
        $("build-reason").textContent = valid.ok
          ? "Ready to place."
          : valid.reason;
        $("build-reason").style.color = valid.ok ? "#b8d5b1" : "#d7ac98";
        $("build-cost").textContent = Object.entries(d.cost)
          .map(([k, n]) => n + " " + D.items[k].name.toLowerCase())
          .join(" · ");
      } else {
        $("build-status").hidden = true;
        scene.updateGhost(null);
      }
      if (now - lastHud > 100) {
        hud();
        lastHud = now;
      }
      if (now - lastSave > 12000) {
        save();
        lastSave = now;
      }
    } else game.acc = 0;
    if (scene)
      scene.render(dt, {
        playing,
        paused: document.hidden || !!document.querySelector("dialog[open]"),
        aim,
        moving,
        sprinting,
      });
    notices = notices.filter((n) => n.until > now);
    const signature = notices.map((n) => n.text).join("|");
    if ($("notices").dataset.key !== signature) {
      $("notices").dataset.key = signature;
      $("notices").replaceChildren(
        ...notices.map((n) =>
          el("div", "notice" + (n.reward ? " reward" : ""), n.text),
        ),
      );
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  root.LowTideIsland = {
    get game() {
      return game;
    },
    get scene() {
      return scene;
    },
    get ready() {
      return ready;
    },
    get playing() {
      return playing;
    },
    play,
    open,
    save,
    menu,
  };
})(globalThis);
