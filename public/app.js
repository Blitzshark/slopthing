document.addEventListener("DOMContentLoaded", function () {
  "use strict";
  const D = DungeonData,
    C = DungeonCore,
    Controls = DungeonControls,
    $ = (id) => document.getElementById(id),
    esc = (v) =>
      String(v ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  const KEY = "embervault-v1",
    defaults = {
      interact: "KeyE",
      skill: "KeyQ",
      potion: "KeyR",
      dodge: "Space",
      inventory: "KeyI",
      map: "KeyM",
      attack: "KeyF",
    };
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch (_) {}
  let profile = C.profile(stored.profile),
    settings = {
      sound: true,
      music: false,
      reduced: false,
      p2Scheme: "keypad",
      ...stored.settings,
      keys: { ...defaults, ...stored.settings?.keys },
    },
    saved = stored.run || null,
    coop = !!stored.coop,
    aiPartner = !!stored.aiPartner,
    companion = null,
    companions = {},
    partyConfig = C.normalizeParty(
      stored.partyConfig
        ? { party: stored.partyConfig }
        : {
            coop: !!stored.coop,
            class2: stored.selected2,
            partnerMode: stored.aiPartner ? "ai" : "human",
          },
      profile.selectedClass,
    ),
    inventorySlot = 0,
    selected2 = stored.selected2 || "rogue",
    selectedMode = stored.selectedMode || "campaign",
    runningMode = "campaign",
    mini = null,
    story = null,
    inventoryPlayer = 0,
    selected = profile.selectedClass,
    game = null,
    backdrop = null,
    view = null,
    ready = false,
    running = false,
    modal = null,
    mouse = {
      x: innerWidth / 2,
      y: innerHeight / 2,
      active: false,
      down: false,
    },
    keys = new Set(),
    once = {},
    bindWait = null,
    last = 0,
    hudClock = 0,
    saveClock = 0,
    notices = [];
  if (!Controls.schemes[settings.p2Scheme]) settings.p2Scheme = "keypad";
  const sound = new DungeonAudio();
  sound.set(settings);
  function persist() {
    try {
      localStorage.setItem(
        KEY,
        JSON.stringify({
          profile,
          settings,
          run: saved,
          coop,
          aiPartner,
          selected2,
          selectedMode,
          partyConfig,
        }),
      );
    } catch (_) {
      notice(
        "Browser storage is unavailable. Keep this tab open to retain your expedition.",
        "bad",
      );
    }
  }
  function saveRun() {
    if (game && running) {
      if (game.status === "active") {
        saved = game.save();
        saved.companions = Object.fromEntries(
          Object.entries(companions).map(([index, ai]) => [index, ai.save()]),
        );
        if (companions[1]) saved.companion = companions[1].save();
        profile = C.profile(game.profile);
      } else {
        profile = C.profile(game.profile);
        saved = null;
      }
    }
    persist();
  }
  function notice(text, type) {
    notices.push({ text, type, until: performance.now() + 4500 });
    notices = notices.slice(-3);
  }
  function open(title, kicker, html, type) {
    modal = type;
    $("modal-title").textContent = title;
    $("modal-kicker").textContent = kicker;
    $("modal-content").innerHTML = html;
    $("modal").hidden = false;
    mouse.down = false;
    keys.clear();
    once = {};
    $("close-modal").hidden = type === "result";
    $("close-modal").focus();
  }
  function close() {
    if (story) {
      story.reveal();
      return;
    }
    if (modal === "minigame-menu" && running && !game) {
      camp();
      return;
    }
    if (modal === "result") {
      camp();
      return;
    }
    modal = null;
    bindWait = null;
    $("modal").hidden = true;
    keys.clear();
    mouse.down = false;
  }
  function label(code) {
    return Controls.label(code);
  }
  function p2Keys() {
    return Controls.schemes[settings.p2Scheme].actions;
  }
  function p2Help() {
    const scheme = Controls.schemes[settings.p2Scheme];
    return (
      "P2: " +
      scheme.movement +
      " move · " +
      Object.entries(scheme.actions)
        .map(([action, code]) => label(code) + " " + action)
        .join(" · ")
    );
  }
  function resolveBindings() {
    if (humans() > 1)
      for (const action of Object.keys(settings.keys))
        if (
          Controls.reserved(settings.p2Scheme).includes(settings.keys[action])
        )
          settings.keys[action] = defaults[action];
  }
  function members() {
    return running
      ? game?.players || mini?.players || partyConfig
      : partyConfig;
  }
  function humans() {
    return members().filter((p) => (p.controller || "human") === "human")
      .length;
  }
  function secondHuman() {
    return members().findIndex((p, i) => i > 0 && p.controller === "human");
  }
  function mouseAllowed() {
    return humans() === 1;
  }
  function playerName(index) {
    const p =
      game?.players?.[index] || mini?.players?.[index] || partyConfig[index];
    if (!p) return "";
    return p.controller === "ai"
      ? "Ally " +
          members()
            .slice(0, index + 1)
            .filter((p) => p.controller === "ai").length
      : index === 0
        ? "P1"
        : "P2";
  }
  function setParty(config) {
    partyConfig = C.normalizeParty(
      { party: config },
      config[0]?.classId || selected,
    );
    selected = partyConfig[0].classId;
    coop = partyConfig.length > 1;
    aiPartner = partyConfig.some((p) => p.controller === "ai");
    menu();
    persist();
  }
  function renderParty() {
    const count = partyConfig.filter((p) => p.controller === "human").length;
    $("party-slots").innerHTML = Array.from({ length: 3 }, (_, i) => {
      const p = partyConfig[i],
        disabled = i > partyConfig.length;
      return (
        '<div class="party-slot"><div class="party-slot-title"><b>' +
        (i === 0 ? "You" : "Party slot " + (i + 1)) +
        "</b><small>" +
        (p ? D.classes[p.classId].name : "Empty") +
        '</small></div><div class="controller-options">' +
        (i === 0
          ? "<span>Human · " +
            (count === 1 ? "Mouse aim" : "Auto-aim") +
            "</span>"
          : ["off", "human", "ai"]
              .map(
                (type) =>
                  '<button data-party-controller="' +
                  i +
                  ":" +
                  type +
                  '" class="' +
                  ((p?.controller || "off") === type ? "selected" : "") +
                  '" ' +
                  (disabled ||
                  (type === "human" && count >= 2 && p?.controller !== "human")
                    ? "disabled"
                    : "") +
                  ">" +
                  { off: "Empty", human: "Human", ai: "AI" }[type] +
                  "</button>",
              )
              .join("")) +
        "</div>" +
        (p && i > 0
          ? '<div class="class-grid compact">' +
            Object.values(D.classes)
              .map(
                (c) =>
                  '<button data-party-class="' +
                  i +
                  ":" +
                  c.id +
                  '" class="' +
                  (c.id === p.classId ? "selected" : "") +
                  '">' +
                  c.name +
                  "</button>",
              )
              .join("") +
            "</div>"
          : "") +
        "</div>"
      );
    }).join("");
    $("p2-menu-controls").hidden = count < 2;
    $("p2-menu-controls").textContent =
      count >= 2
        ? p2Help() + " · Both humans auto-aim; hold the attack key to strike."
        : "";
    $("party-label").textContent =
      partyConfig.length +
      " adventurer" +
      (partyConfig.length === 1 ? "" : "s") +
      " · " +
      count +
      " human" +
      (count === 1 ? "" : "s");
    $("p1-menu-controls").innerHTML =
      count === 1
        ? "<kbd>WASD</kbd> Move <kbd>Mouse</kbd> Aim <kbd>Click / F</kbd> Attack<br><kbd>Space</kbd> Dodge <kbd>Q</kbd> Weapon skill <kbd>E</kbd> Interact <kbd>R</kbd> Potion"
        : "<kbd>WASD</kbd> Move <kbd>F</kbd> Attack · auto-aim<br><kbd>Space</kbd> Dodge <kbd>Q</kbd> Weapon skill <kbd>E</kbd> Interact <kbd>R</kbd> Potion";
  }
  function menu() {
    partyConfig[0].classId = selected;
    coop = partyConfig.length > 1;
    aiPartner = partyConfig.some((p) => p.controller === "ai");
    document
      .querySelectorAll("[data-mode]")
      .forEach((b) =>
        b.classList.toggle("selected", b.dataset.mode === selectedMode),
      );
    renderParty();
    $("mode-description").textContent = {
      campaign: "A saved expedition with story choices.",
      arena: "Three guardians, shuffled with combat modifiers.",
      minigames: "Short, replayable challenges. No gear required.",
    }[selectedMode];
    $("new-run").textContent = {
      campaign: "Begin campaign",
      arena: "Enter boss arena",
      minigames: "Choose a camp game",
    }[selectedMode];
    profile.selectedClass = selected;
    $("classes").innerHTML = Object.values(D.classes)
      .map(
        (c) =>
          '<button class="class-card ' +
          (c.id === selected ? "selected" : "") +
          '" data-class="' +
          c.id +
          '"><canvas width="78" height="90" data-portrait="' +
          c.id +
          '"></canvas><b>' +
          c.name +
          "</b><small>" +
          c.hp +
          " health · " +
          c.skill +
          "</small></button>",
      )
      .join("");
    $("class-detail").textContent = D.classes[selected].description;
    $("embers").textContent = profile.embers + " embers";
    $("meta-upgrades").innerHTML = Object.values(D.upgrades)
      .map((u) => {
        const r = profile.upgrades[u.id],
          cost = D.upgradeCost(u.id, r);
        return (
          '<div class="upgrade"><div><strong>' +
          u.name +
          " <small>" +
          r +
          "/" +
          u.max +
          " · " +
          u.description +
          '</small></strong></div><button data-upgrade="' +
          u.id +
          '" ' +
          (r >= u.max || profile.embers < cost ? "disabled" : "") +
          ">" +
          (r >= u.max ? "Mastered" : cost + " ✦") +
          "</button></div>"
        );
      })
      .join("");
    $("camp-record").textContent =
      profile.stats.runs +
      " expeditions · " +
      profile.stats.kills +
      " foes defeated · " +
      profile.stats.wins +
      " vaults restored";
    $("continue-run").hidden = !saved || !C.Game.restore(saved);
    $("continue-run").textContent =
      "Continue expedition" +
      (saved?.partnerMode === "ai"
        ? " · AI partner"
        : saved?.coop
          ? " · Local co-op"
          : "");
    portraits();
  }
  function portraits() {
    if (!view) return;
    document
      .querySelectorAll("[data-portrait]")
      .forEach((el) =>
        view.portrait(
          el,
          { knight: "knight_m", arcanist: "wizzard_m", rogue: "elf_m" }[
            el.dataset.portrait
          ],
        ),
      );
  }
  function start(continuing = false, seed) {
    sound.unlock();
    const restored = continuing && saved ? C.Game.restore(saved) : null;
    mini = null;
    story = null;
    game =
      restored ||
      new C.Game(profile, selected, seed ?? Date.now(), {
        party: partyConfig,
        mode: selectedMode === "arena" ? "arena" : "adventure",
      });
    if (!restored && game.mode !== "arena") {
      let variant =
        (Math.imul(game.seed >>> 0, 2654435761) >>> 0) %
        DungeonStory.variantCount;
      if (variant === settings.lastStoryVariant)
        variant = (variant + 1) % DungeonStory.variantCount;
      game.story.variant = variant;
      settings.lastStoryVariant = variant;
    }
    partyConfig = game.party.map((p) => ({ ...p }));
    selected = game.players[0].classId;
    companions = {};
    game.players.forEach((p, index) => {
      if (p.controller === "ai")
        companions[index] = new DungeonCompanion(
          game,
          index,
          restored
            ? saved.companions?.[index] ||
                (index === 1 ? saved.companion : null)
            : null,
        );
    });
    companion = Object.values(companions)[0] || null;
    aiPartner = Object.keys(companions).length > 0;
    runningMode = game.mode === "arena" ? "arena" : "campaign";
    coop = (game.players?.length || 1) > 1;
    resolveBindings();
    document.body.classList.toggle("coop", (game.players?.length || 1) > 1);
    document.body.classList.remove("mode-minigames");
    document.body.classList.toggle("mode-arena", runningMode === "arena");
    $("story-panel").hidden = true;
    if (restored) {
      game.profile = C.profile(profile);
      game._stats();
    }
    profile = C.profile(game.profile);
    running = true;
    modal = null;
    mouse.active = false;
    mouse.down = false;
    keys.clear();
    once = {};
    notices = [];
    $("menu").hidden = true;
    $("shade").hidden = true;
    $("hud").hidden = false;
    $("modal").hidden = true;
    view.lastRoom = null;
    view.splitBlend = 0;
    view.splitTarget = false;
    view.particles = [];
    saveRun();
    hud();
    return game;
  }
  function camp() {
    saveRun();
    mini = null;
    story = null;
    companion = null;
    companions = {};
    $("story-panel").hidden = true;
    document.body.classList.remove("coop", "mode-minigames", "mode-arena");
    running = false;
    modal = null;
    $("modal").hidden = true;
    $("hud").hidden = true;
    $("menu").hidden = false;
    $("shade").hidden = false;
    keys.clear();
    mouse.down = false;
    menu();
  }
  function pause() {
    if (!running || (game && game.status !== "active")) return;
    open(
      "Expedition paused",
      "Take a breath",
      '<p>Your expedition is saved automatically. Rooms already cleared stay cleared.</p><div class="help-grid">' +
        Object.entries({
          WASD: "P1 move & face",
          [label(settings.keys.attack)]: "P1 attack",
          [label(settings.keys.dodge)]: "P1 dodge",
          [label(settings.keys.skill)]: "P1 skill",
          [label(settings.keys.interact)]: "P1 interact",
          [label(settings.keys.potion)]: "P1 potion",
          [label(settings.keys.inventory)]: "P1 gear",
          M: "Dungeon map",
          Esc: "Pause",
          ...(humans() > 1
            ? Object.fromEntries([
                [
                  Controls.schemes[settings.p2Scheme].movement,
                  "P2 move & face",
                ],
                ...Object.entries(p2Keys()).map(([action, code]) => [
                  label(code),
                  "P2 " + action,
                ]),
              ])
            : { Mouse: "Aim", "Left click": "Attack" }),
        })
          .map(([k, v]) => "<span><kbd>" + k + "</kbd>" + v + "</span>")
          .join("") +
        '</div><div class="pause-actions"><button class="primary" data-action="resume">Return to dungeon</button><button data-open="settings">Settings & keybinds</button><button data-action="camp">Save & return to camp</button></div>',
      "pause",
    );
    saveRun();
  }
  function itemText(i) {
    if (!i) return "Empty";
    const b = (
      i.kind === "weapon" ? D.weapons : i.kind === "armor" ? D.armor : D.charms
    )[i.baseId];
    return (
      '<b class="rarity-' +
      esc(i.rarity) +
      '">' +
      esc(i.name) +
      "</b><small>" +
      esc(D.rarities[i.rarity]?.name) +
      " · " +
      esc(i.kind) +
      " · tier " +
      i.level +
      "</small><small>" +
      (i.kind === "weapon"
        ? Math.round(
            b.damage *
              i.multiplier *
              (game.players?.[inventoryPlayer]?.stats || game.stats).damage,
          ) +
          " damage · " +
          b.cooldown +
          "s · range " +
          b.range
        : esc(i.description)) +
      "</small>"
    );
  }
  function inventory(index = inventoryPlayer) {
    if (!game || !running) return;
    inventoryPlayer = index;
    const p = game.players[index];
    if (!p) return;
    open(
      playerName(index) + " · Backpack",
      p.inventory.length + "/36 slots · " + D.classes[p.classId].name,
      '<div class="inventory-party-tabs actions">' +
        game.players
          .map(
            (p, i) =>
              '<button data-inventory-player="' +
              i +
              '" class="' +
              (i === index ? "primary" : "") +
              '">' +
              playerName(i) +
              "</button>",
          )
          .join("") +
        "</div>" +
        DungeonPanels.inventoryHTML(game, index, inventorySlot),
      "inventory",
    );
    DungeonPanels.renderInventoryIcons($("modal-content"), view);
    $("modal-content")
      .querySelector('[data-slot-index="' + inventorySlot + '"]')
      ?.focus();
  }
  function merchant() {
    open(
      "The Lantern Market",
      "Mara · Player " +
        (inventoryPlayer + 1) +
        " · " +
        game.players[inventoryPlayer].coins +
        " gold",
      '<p>Equipment can be used by any class. Purchases enter your pack; equip them from Gear.</p><div class="bag-grid">' +
        game.room.offers
          .map(
            (o) =>
              '<div class="item-card"><div>' +
              (o.item
                ? itemText(o.item)
                : "<b>Healing Draught</b><small>Restore health with " +
                  label(settings.keys.potion) +
                  ".</small>") +
              '</div><button data-buy="' +
              esc(o.id) +
              '" ' +
              (o.sold || game.players[inventoryPlayer].coins < o.price
                ? "disabled"
                : "") +
              ">" +
              (o.sold ? "Sold" : o.price + " gold") +
              "</button></div>",
          )
          .join("") +
        "</div>",
      "merchant",
    );
  }
  function map() {
    if (!game) return;
    open(
      D.floors[game.floorIndex].name,
      "Discovered map · " + (game.expedition?.name || ""),
      DungeonPanels.mapHTML(game),
      "map",
    );
    DungeonPanels.drawMap($("discovery-map"), game, view);
  }
  function options() {
    open(
      "Settings",
      "Sound & controls",
      '<div class="settings-row"><div>Sound effects<small>Combat, discoveries and dungeon interactions</small></div><button data-setting="sound">' +
        (settings.sound ? "On" : "Off") +
        '</button></div><div class="settings-row"><div>Dungeon ambience<small>A quiet, original ambient score</small></div><button data-setting="music">' +
        (settings.music ? "On" : "Off") +
        '</button></div><div class="settings-row"><div>Reduced flashes<small>Disable the damage flash</small></div><button data-setting="reduced">' +
        (settings.reduced ? "On" : "Off") +
        '</button></div><h3 style="margin-top:20px">Player 2 controls</h3><p>The number pad keeps movement and actions under one hand. Use Arrow cluster if your keyboard has no number pad.</p><div class="actions">' +
        Object.entries(Controls.schemes)
          .map(
            ([id, scheme]) =>
              '<button data-p2-scheme="' +
              id +
              '" class="' +
              (id === settings.p2Scheme ? "primary" : "") +
              '">' +
              scheme.name +
              "</button>",
          )
          .join("") +
        "</div><p>" +
        esc(p2Help()) +
        '</p><h3 style="margin-top:20px">Player 1 keybinds</h3><p>WASD moves. Mouse aims whenever there is one human. Choose an action, then press a key.</p>' +
        Object.entries(settings.keys)
          .map(
            ([k, v]) =>
              '<div class="settings-row"><span>' +
              k.charAt(0).toUpperCase() +
              k.slice(1) +
              '</span><button data-bind="' +
              k +
              '">' +
              (bindWait === k ? "Press a key…" : label(v)) +
              "</button></div>",
          )
          .join("") +
        '<div class="actions"><button data-action="reset-keys">Reset controls</button><button data-action="resume">Done</button></div>',
      "settings",
    );
  }
  function credits() {
    open(
      "The people behind the pixels",
      "Credits",
      '<div class="credits"><h3>DungeonTileset II · 0x72</h3><p>Heroes, creatures, dungeon tiles, props and weapons use the matching DungeonTileset II v1.7 sprite pack by 0x72, released under CC0.</p><p><a href="https://0x72.itch.io/dungeontileset-ii" target="_blank" rel="noopener">Visit the artist’s original pack</a></p><p>The source record, pinned import manifest and complete CC0 license are included in the repository under public/pixel-assets. Frames are packed without resizing or recoloring.</p><p>Music and sound effects are generated locally. No account, server or network connection is needed.</p></div>',
      "credits",
    );
  }
  function result() {
    saveRun();
    const r = game.result || {};
    open(
      r.won
        ? game.mode === "arena"
          ? "Arena conquered"
          : "The Heartfire burns again"
        : "The flame remembers",
      "Expedition complete",
      "<p>" +
        (r.won
          ? game.mode === "arena"
            ? "Three guardians defeated. Your party has conquered the arena."
            : "The three guardians have fallen. You carry the light back to the surface."
          : "Your equipment remains below. The embers you gathered will strengthen your next descent.") +
        '</p><div class="result-stats"><div><b>' +
        r.embers +
        "</b><small>Embers earned</small></div><div><b>" +
        r.kills +
        "</b><small>Foes defeated</small></div><div><b>" +
        r.floor +
        '/3</b><small>Depth reached</small></div></div><div class="actions"><button class="primary" data-action="retry">New expedition</button><button data-action="camp">Return to camp</button></div>',
      "result",
    );
  }
  function events() {
    if (!game) return;
    for (const e of game.events.splice(0)) {
      view.event(e, game);
      sound.event(e);
      if (e.type === "notice") notice(e.text);
      if (e.type === "merchant") {
        inventoryPlayer = e.playerIndex || 0;
        merchant();
      }
      if (e.type === "levelup")
        notice(
          "Level " + game.p.level + " · health restored and damage increased.",
        );

      if (e.type === "result") {
        if (e.won && runningMode === "campaign") beginStory("ending", result);
        else result();
      }
      if (e.type === "room" || e.type === "puzzle" || e.type === "item")
        saveRun();
    }
  }
  function hint() {
    const r = game.room,
      players = game.players || [game.p],
      types = [
        "chest",
        "rune",
        "inscription",
        "reset",
        "mirror",
        "stairs",
        "merchant",
        "campfire",
        "arenaWard",
      ];
    for (const [index, p] of players.entries()) {
      if (p.hp <= 0) continue;
      const d = (f) => Math.hypot(p.x - f.x, p.y - f.y),
        key = index ? label(p2Keys().interact) : label(settings.keys.interact),
        prefix = players.length > 1 ? "P" + (index + 1) + " · " : "";
      if (players.some((a) => a !== p && a.hp <= 0 && d(a) < 2.5))
        return (
          prefix + key + " · Revive ally · costs 30% of your maximum health"
        );
      const f = r.fixtures
        .filter(
          (f) => types.includes(f.kind) && !(f.kind === "chest" && f.opened),
        )
        .sort((a, b) => d(a) - d(b))[0];
      if (f && d(f) < 2.5)
        return (
          prefix +
          key +
          " · " +
          (f.label ||
            {
              chest: "Open chest",
              rune: "Touch " + f.symbol + " rune",
              mirror: "Turn mirror",
              inscription: "Read inscription",
              stairs: "Descend",
              campfire: "Rest at the flame",
            }[f.kind] ||
            "Interact")
        );
      const exit = r.exits.find((e) => d(e) < 3);
      if (exit)
        return exit.combatLocked
          ? "Defeat the remaining enemies"
          : exit.locked
            ? "Boss door · two seals required"
            : "Walk through · " +
              (game.rooms.find((r) => r.id === exit.to)?.name || "Next room");
    }
    return "";
  }
  function hud() {
    if (mini) {
      miniHud();
      return;
    }
    if (!game) return;
    const hi = secondHuman(),
      ally = game.players[hi];
    $("party-status").hidden = false;
    $("p1-vitals").hidden = true;
    $("p2-vitals").hidden = true;
    $("p2-hotbar").hidden = !ally;
    $("party-status").innerHTML = game.players
      .map(
        (p, i) =>
          '<section class="party-member" style="--member-color:' +
          ["#dfbd7d", "#94cbb9", "#bba6dd"][i] +
          '"><div class="party-name"><b>' +
          playerName(i) +
          " · " +
          D.classes[p.classId].name +
          "</b><small>Lv " +
          p.level +
          '</small></div><div class="party-health meter"><i style="width:' +
          Math.max(0, (p.hp / p.maxHp) * 100) +
          '%"></i><span>' +
          Math.ceil(p.hp) +
          " / " +
          p.maxHp +
          '</span></div><small class="party-role">' +
          (p.hp <= 0
            ? "Down · needs revival"
            : companions[i]?.intent ||
              (i === 0 && mouseAllowed()
                ? "Mouse aim"
                : "Manual attack · auto-aim")) +
          "</small></section>",
      )
      .join("");
    $("objective").style.top =
      $("party-status").getBoundingClientRect().bottom + 12 + "px";
    for (const id of [
      "attack-hud",
      "dodge-hud",
      "skill-hud",
      "potion-hud",
      "bag-hud",
      "map-hud",
    ])
      $(id).hidden = false;
    if (ally) {
      const ability = D.weaponAbilities?.[ally.weaponId];
      $("p2-hotbar").dataset.companion = "none";
      $("p2-hotbar").querySelector(".bar-owner").textContent = "P2";
      $("p2-stamina-fill").style.width =
        (ally.stamina / ally.maxStamina) * 100 + "%";
      $("p2-skill-name").textContent =
        ability?.name || D.classes[ally.classId].skill;
      $("p2-skill-status").textContent =
        ally.skillCooldown > 0 ? Math.ceil(ally.skillCooldown) + "s" : "Ready";
      $("p2-potion-count").textContent = ally.potions + " / " + ally.maxPotions;
      for (const [id, action] of Object.entries({
        "p2-attack-hud": "attack",
        "p2-skill-hud": "skill",
        "p2-dodge-hud": "dodge",
        "p2-potion-hud": "potion",
        "p2-bag-hud": "inventory",
      }))
        $(id).querySelector("kbd").textContent = label(p2Keys()[action]);
      for (const id of [
        "p2-attack-hud",
        "p2-dodge-hud",
        "p2-skill-hud",
        "p2-potion-hud",
      ])
        $(id).disabled = ally.hp <= 0;
      $("p2-interact-key").textContent = label(p2Keys().interact);
      $("p2-move-key").textContent =
        Controls.schemes[settings.p2Scheme].movement;
      $("p2-move-label").textContent = "Move";
      $("p2-interact-label").textContent = "Interact";
    }
    const p = game.p,
      f = D.floors[game.floorIndex],
      cls = D.classes[p.classId];
    $("hero-name").textContent = cls.name;
    $("level").textContent = "Lv. " + p.level;
    $("hp-text").textContent = Math.ceil(p.hp) + " / " + p.maxHp;
    $("hp-fill").style.width = (p.hp / p.maxHp) * 100 + "%";
    $("xp-fill").style.width = (p.xp / p.nextXp) * 100 + "%";
    $("stamina-fill").style.width = (p.stamina / p.maxStamina) * 100 + "%";
    $("floor-name").textContent =
      runningMode === "arena"
        ? "Boss arena · " + game.arena.wave + "/3"
        : f.name;
    $("room-name").textContent =
      game.mode === "arena"
        ? D.arenaModifiers[game.arena.modifier].name
        : game.room.name;
    $("gold").textContent =
      game.players.length > 1
        ? game.players
            .map((p, i) => playerName(i) + " " + p.coins)
            .join(" · ") + " gold"
        : p.coins + " gold";
    $("seal-count").textContent =
      Number(game.seals.puzzle) + Number(game.seals.miniboss) + " / 2 seals";
    if (game.mode === "arena")
      $("seal-count").textContent = "Round " + game.arena.wave + " of 3";
    $("skill-name").textContent =
      D.weaponAbilities?.[p.weaponId]?.name || cls.skill;
    $("skill-status").textContent =
      p.chargeTime > 0
        ? "Charging…"
        : p.skillCooldown > 0
          ? Math.ceil(p.skillCooldown) + "s"
          : "Ready";
    $("potion-count").textContent = p.potions + " / " + p.maxPotions;
    const boss = game.enemies.find((e) => e.boss && e.hp > 0);
    $("boss").hidden = !boss;
    if (boss) {
      $("boss-name").textContent = boss.name;
      $("boss-phase").textContent = Array.from({ length: 3 }, (_, i) =>
        i < boss.phase ? "◆" : "◇",
      ).join(" ");
      $("boss-phase").setAttribute("aria-label", "Phase " + boss.phase);
      const bossColors =
        game.floorIndex === 0
          ? ["#b76859", "#e09b58", "#f3c97c"]
          : game.floorIndex === 1
            ? ["#6f9472", "#9eb975", "#c3d58f"]
            : ["#8f82be", "#aaa9dc", "#c6dce6"];
      $("boss-fill").style.background = bossColors[Math.min(2, boss.phase - 1)];
      $("boss-fill").style.width = (boss.hp / boss.maxHp) * 100 + "%";
    }
    const r = game.room;
    let title = "",
      text = "";
    if (r.puzzle && !r.puzzle.solved) {
      title =
        r.puzzle.kind === "runes"
          ? "The inscription"
          : r.puzzle.kind === "crates"
            ? "Balance the stones"
            : "Redirect the light";
      text =
        r.puzzle.kind === "runes"
          ? r.puzzle.clue + " · Touch the runes in this order."
          : r.puzzle.hint;
    } else if (!r.cleared) {
      title =
        r.type === "boss"
          ? "Defeat the guardian"
          : r.type === "miniboss"
            ? "Claim the guardian seal"
            : "Clear the crossing";
      text = "Read the warning zones. Dodge through danger.";
    } else {
      title =
        game.seals.puzzle && game.seals.miniboss
          ? "The boss door is open"
          : "Recover both seals";
      text =
        r.type === "entrance"
          ? game.room.exits
              .map(
                (e) =>
                  ({ n: "North", s: "South", e: "East", w: "West" })[e.dir] +
                  ": " +
                  game.rooms.find((r) => r.id === e.to).name,
              )
              .join(" · ")
          : r.type === "boss"
            ? "Use the stairs to continue your descent."
            : "Explore the side chambers from the crossing.";
    }
    if (game.room.type === "entrance" && game.expedition)
      text = game.expedition.description + " " + text;
    if (game.mode === "arena") {
      title = D.arenaModifiers[game.arena.modifier].name;
      text = D.arenaModifiers[game.arena.modifier].description;
    }
    if (r.type === "boss" && !r.cleared && r.terrain?.length) {
      const terrainName =
        {
          lavaVent: "Lava vents",
          sporeBed: "Spore garden",
          prismNode: "Prism batteries",
        }[r.terrain[0].kind] || "Guardian terrain";
      title =
        game.mode === "arena"
          ? terrainName + " · " + D.arenaModifiers[game.arena.modifier].name
          : terrainName;
      text =
        (game.mode === "arena"
          ? D.arenaModifiers[game.arena.modifier].description + " "
          : "") +
        (r.advantageCooldown > 0
          ? "Suppressed for " + Math.ceil(r.advantageCooldown) + "s."
          : "Use a glowing ward to suppress terrain attacks for 8 seconds.");
    }
    $("objective").innerHTML = "<b>" + esc(title) + "</b>" + esc(text);
    const h = hint();
    $("interaction").hidden = !h;
    $("interaction").textContent = h;
    notices = notices.filter((n) => n.until > performance.now());
    $("notices").innerHTML = notices
      .map(
        (n) =>
          '<div class="notice ' +
          (n.type === "bad" ? "bad" : "") +
          '">' +
          esc(n.text) +
          "</div>",
      )
      .join("");
    for (const [id, key] of Object.entries({
      "attack-hud": "attack",
      "dodge-hud": "dodge",
      "skill-hud": "skill",
      "potion-hud": "potion",
      "bag-hud": "inventory",
      "map-hud": "map",
    }))
      $(id).querySelector("kbd").textContent = label(settings.keys[key]);
  }
  function launch() {
    if (selectedMode === "minigames") miniMenu();
    else start();
  }
  function miniMenu() {
    const games =
      DungeonMinigames.games || new DungeonMinigames(view, () => {}).games;
    open(
      "Camp games",
      "One or two players",
      '<p>Short challenges between expeditions. Player 1 uses WASD + F. Player 2 uses the compact controls selected in Settings. An expedition save is kept when you play camp games.</p><div class="mini-choices">' +
        games
          .map(
            (g) =>
              '<button data-mini="' +
              g.id +
              '"><b>' +
              esc(g.name) +
              "</b><small>" +
              esc(g.description) +
              "</small></button>",
          )
          .join("") +
        "</div>",
      "minigame-menu",
    );
  }
  let activeMiniId = null;
  function startMini(id) {
    saveRun();
    game = null;
    story = null;
    companion = null;
    companions = {};
    activeMiniId = id;
    running = true;
    runningMode = "minigames";
    modal = null;
    keys.clear();
    once = {};
    mouse.down = false;
    mini = new DungeonMinigames(view, finishMini);
    mini.start(id, partyConfig);
    mini.aiPartner = aiPartner;
    $("menu").hidden = true;
    $("shade").hidden = true;
    $("hud").hidden = false;
    $("modal").hidden = true;
    $("story-panel").hidden = true;
    document.body.classList.toggle("coop", coop);
    document.body.classList.add("mode-minigames");
    miniHud();
    return mini;
  }
  function finishMini(result) {
    const earned = Math.min(18, 3 + Math.floor((result.score || 0) / 8));
    profile.embers += earned;
    persist();
    open(
      result.title || "Challenge complete",
      "Camp games",
      "<p>" +
        esc(result.text || "") +
        '</p><div class="result-stats"><div><b>' +
        Math.floor(result.score || 0) +
        "</b><small>Score</small></div><div><b>" +
        earned +
        '</b><small>Embers earned</small></div></div><div class="actions"><button data-action="mini-retry" class="primary">Play again</button><button data-action="camp">Return to camp</button><button data-action="mini-menu">Other games</button></div>',
      "result",
    );
  }
  function miniHud() {
    if (!mini) return;
    const ps = mini.players || [],
      a = ps[0] || {},
      b = ps[1];
    $("hero-name").textContent = "P1 · Camp games";
    $("level").textContent = "";
    $("hp-fill").style.width =
      ((a.hp ?? a.lives ?? 3) / (a.maxHp ?? 3)) * 100 + "%";
    $("hp-text").textContent =
      a.hp === 0 || a.alive === false ? "Out" : "Player 1";
    $("xp-fill").style.width = "0%";
    $("floor-name").textContent =
      mini.games?.find((g) => g.id === activeMiniId)?.name || "Camp games";
    $("room-name").textContent = "Shared keyboard challenge";
    $("gold").textContent = Math.floor(mini.score || 0) + " score";
    $("seal-count").textContent =
      Math.ceil(Math.max(0, (mini.duration || 60) - (mini.time || 0))) + "s";
    $("boss").hidden = true;
    $("party-status").hidden = true;
    $("p2-vitals").hidden = true;
    $("p2-hotbar").hidden = true;
    if (b) {
      $("p2-name").textContent = "P2";
      $("p2-level").textContent = "";
      $("p2-hp-fill").style.width =
        ((b.hp ?? b.lives ?? 3) / (b.maxHp ?? 3)) * 100 + "%";
      $("p2-hp-text").textContent =
        b.hp === 0 || b.alive === false ? "Out" : "Player 2";
      $("p2-status").textContent = p2Help();
    }
    $("objective").innerHTML =
      "<b>" +
      esc(mini.instruction || "Work together. Keep moving.") +
      "</b>" +
      esc(
        mini.hint ||
          "WASD / arrows move · F / J interact · Space / right Shift dodge",
      );
    $("interaction").hidden = true;
    $("notices").innerHTML = "";
    for (const id of [
      "attack-hud",
      "dodge-hud",
      "skill-hud",
      "potion-hud",
      "bag-hud",
      "map-hud",
    ])
      $(id).hidden = true;
  }
  function beginStory(id, onFinish) {
    modal = "story";
    keys.clear();
    mouse.down = false;
    $("modal").hidden = true;
    $("hud").hidden = true;
    $("story-panel").hidden = false;
    story = new DungeonStory(game, id, () => {
      story = null;
      modal = null;
      $("story-panel").hidden = true;
      $("hud").hidden = false;
      saveRun();
      onFinish?.();
    });
    $("story-choices").innerHTML = story.choices
      .map(
        (c, i) =>
          '<button data-story-choice="' +
          (i + 1) +
          '" disabled><b><kbd>' +
          (i + 1) +
          "</kbd> " +
          esc(c.title) +
          "</b><small>" +
          esc(c.description) +
          "</small></button>",
      )
      .join("");
    story.step(0);
    storyHud();
  }
  function storyHud() {
    if (!story) return;
    $("story-speaker").textContent = story.line.speaker;
    $("story-line").textContent = story.line.text;
    $("story-progress").textContent = story.ready
      ? "Choose what happens next."
      : "Chapter scene · " +
        Math.min(3, Math.floor(story.time / 4) + 1) +
        " / 3";
    $("story-reveal").hidden = story.ready;
    document
      .querySelectorAll("[data-story-choice]")
      .forEach((b) => (b.disabled = !story.ready));
  }
  function maybeStory() {
    const id = ["awakening", "bargain", "archive"][game.floorIndex];
    if (game.room.type === "entrance" && !game.story?.seen?.includes(id))
      beginStory(id);
  }
  function arenaIntermission() {
    saveRun();
    open(
      "Guardian defeated",
      "Arena · " + game.arena.wave + " / 3",
      '<p>The next guardian has a different arena modifier. Recover, compare your equipment and prepare for another fight.</p><div class="pause-actions"><button class="primary" data-action="next-arena">Face the next guardian</button><button data-action="arena-gear">Inspect equipment</button><button data-action="camp">Save & return to camp</button></div>',
      "arena-break",
    );
  }
  function playerInput(index, dt = 0) {
    if (companions[index] && game) return companions[index].step(dt);
    const list = members(),
      p = game?.players?.[index],
      member = list[index];
    if (mini && member?.controller === "ai")
      return DungeonCompanion.minigameInput(mini, index);
    const second = index > 0 && member?.controller === "human",
      controlIndex = second ? 1 : 0;
    const { x, y } = Controls.movement(keys, controlIndex, humans() > 1);
    const attack = second
      ? keys.has(p2Keys().attack) || once.attack2
      : (mouseAllowed() && mouse.down) ||
        keys.has(settings.keys.attack) ||
        once.attack;
    let aim = p
      ? {
          x: p.x + (x || y ? x : Math.cos(p.facing)) * 6,
          y: p.y + (x || y ? y : Math.sin(p.facing)) * 6,
        }
      : { x: 0, y: 0 };
    if (p && humans() >= 2) {
      const target = game.enemies
        .filter((e) => e.hp > 0 && game._lineOfSight(p, e))
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0];
      if (target) aim = { x: target.x, y: target.y };
    }
    if (index === 0 && mouse.active && mouseAllowed() && game)
      aim = view.toWorld(mouse.x, mouse.y);
    return {
      x,
      y,
      aimX: aim.x,
      aimY: aim.y,
      attack,
      attackPressed: second ? once.attack2 : once.attack,
      dodge: second ? once.dodge2 : once.dodge,
      skill: second ? once.skill2 : once.skill,
      interact: keys.has(second ? p2Keys().interact : settings.keys.interact),
    };
  }
  function fadeHotbars() {
    if (!game || !view) return;
    const points = view.screenPositions(game);
    for (const id of ["p1-hotbar", "p2-hotbar"]) {
      const bar = $(id);
      if (bar.hidden) continue;
      const r = bar.getBoundingClientRect();
      bar.classList.toggle(
        "hotbar-occluded",
        points.some(
          (p) =>
            p.x > r.left - 18 &&
            p.x < r.right + 18 &&
            p.y > r.top - 5 &&
            p.y < r.bottom + 48,
        ),
      );
    }
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (ready) {
      if (story) {
        if (!document.hidden) story.step(dt);
        story.draw(view);
        storyHud();
      } else if (running && mini) {
        if (!modal && !document.hidden)
          mini.step(
            dt,
            mini.players.map((_, i) => playerInput(i, dt)),
          );
        once = {};
        mini.draw(dt);
        hudClock += dt;
        if (hudClock > 0.08) {
          miniHud();
          hudClock = 0;
        }
      } else if (running && game) {
        if (!modal && !document.hidden && game.status === "active") {
          game.advance(dt, {
            players: game.players.map((_, i) => playerInput(i, dt)),
          });
          once = {};
        }
        events();
        if (!story) {
          const input = playerInput(0);
          view.reduced = settings.reduced;
          view.draw(game, dt, {
            paused: !!modal || document.hidden,
            aimX: input.aimX,
            aimY: input.aimY,
          });
        }
        hudClock += dt;
        if (hudClock > 0.08) {
          hud();
          fadeHotbars();
          hudClock = 0;
        }
        saveClock += dt;
        if (saveClock > 8 && !modal) {
          saveRun();
          saveClock = 0;
        }
        if (
          !modal &&
          game.status === "active" &&
          game.mode === "arena" &&
          game.arena.waiting
        )
          arenaIntermission();
        if (!modal && game.status === "active" && runningMode === "campaign")
          maybeStory();
      } else {
        view.draw(backdrop, dt, {
          menu: true,
          aimX: backdrop.p.x + 2,
          aimY: backdrop.p.y - 2,
        });
        portraits();
      }
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener("keydown", (e) => {
    sound.unlock();
    if (bindWait) {
      e.preventDefault();
      if (
        [
          "Escape",
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "Tab",
        ].includes(e.code) ||
        (humans() > 1 && Controls.reserved(settings.p2Scheme).includes(e.code))
      ) {
        bindWait = null;
        options();
        return;
      }
      const existing = Object.keys(settings.keys).find(
        (k) => settings.keys[k] === e.code,
      );
      if (existing) settings.keys[existing] = settings.keys[bindWait];
      settings.keys[bindWait] = e.code;
      bindWait = null;
      persist();
      options();
      return;
    }
    if (
      ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
        e.code,
      )
    )
      e.preventDefault();
    if (
      running &&
      !modal &&
      humans() > 1 &&
      Controls.reserved(settings.p2Scheme).includes(e.code)
    )
      e.preventDefault();
    if (e.repeat) return;
    if (e.code === "Escape") {
      if (modal) close();
      else if (running) pause();
      return;
    }
    if (story) {
      if (e.code === "Enter") story.reveal();
      if (e.code === "Digit1") story.choose(0);
      if (e.code === "Digit2") story.choose(1);
      return;
    }
    if (modal === "inventory") {
      if (e.code === settings.keys.inventory || e.code === p2Keys().inventory) {
        close();
        return;
      }
      if (
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)
      ) {
        e.preventDefault();
        inventorySlot = Math.max(
          0,
          Math.min(
            35,
            inventorySlot +
              { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[
                e.code
              ],
          ),
        );
        inventory(inventoryPlayer);
        return;
      }
      if (e.code === "Enter" || e.code === "KeyE") {
        e.preventDefault();
        const item = game.players[inventoryPlayer].inventory[inventorySlot];
        if (item) {
          game.equip(item.id, inventoryPlayer);
          inventory(inventoryPlayer);
          saveRun();
        }
        return;
      }
      if (e.code === "KeyX") {
        e.preventDefault();
        const item = game.players[inventoryPlayer].inventory[inventorySlot];
        if (item && game.dropItem?.(item.id, inventoryPlayer)) {
          inventory(inventoryPlayer);
          saveRun();
        }
        return;
      }
    }
    if (modal === "map" && e.code === settings.keys.map) {
      close();
      return;
    }
    if (modal) return;
    if (!running) {
      if (e.code === "Enter" && e.target.tagName !== "BUTTON") launch();
      return;
    }
    const secondAction =
      secondHuman() >= 0 ? Controls.p2Action(e.code, settings.p2Scheme) : null;
    if (secondAction === "inventory" && game?.players?.length > 1) {
      inventory(secondHuman());
      return;
    }
    if (e.code === settings.keys.inventory && !mini) {
      inventory(0);
      return;
    }
    if (e.code === settings.keys.map && !mini) {
      map();
      return;
    }

    keys.add(e.code);
    if (e.code === settings.keys.attack) once.attack = true;
    if (secondAction === "attack") once.attack2 = true;
    if (e.code === settings.keys.interact && game) game.interact(0);
    if (e.code === settings.keys.potion && game) game.usePotion(0);
    if (e.code === settings.keys.dodge) once.dodge = true;
    if (e.code === settings.keys.skill) once.skill = true;
    if (secondAction === "dodge") once.dodge2 = true;
    if (secondAction === "skill") once.skill2 = true;
    if (secondAction === "interact" && game) game.interact(secondHuman());
    if (secondAction === "potion" && game) game.usePotion(secondHuman());
  });
  document.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => {
    keys.clear();
    mouse.down = false;
    once = {};
    saveRun();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      keys.clear();
      mouse.down = false;
      once = {};
      saveRun();
    }
  });
  window.addEventListener("beforeunload", saveRun);
  $("world").addEventListener("pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  });
  $("world").addEventListener("pointerdown", (e) => {
    sound.unlock();
    if (e.button === 0 && running && !modal && mouseAllowed()) {
      mouse.down = true;
      once.attack = true;
    }
  });
  window.addEventListener("pointerup", () => (mouse.down = false));
  $("world").addEventListener("contextmenu", (e) => e.preventDefault());
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    sound.unlock();
    if (b.dataset.p2Scheme) {
      settings.p2Scheme = b.dataset.p2Scheme;
      resolveBindings();
      persist();
      options();
    }
    if (b.dataset.partyController) {
      const [indexString, type] = b.dataset.partyController.split(":"),
        index = Number(indexString);
      if (type === "off") partyConfig.splice(index, 1);
      else if (index === partyConfig.length)
        partyConfig.push({
          classId: index === 1 ? "rogue" : "arcanist",
          controller: type,
        });
      else partyConfig[index].controller = type;
      setParty(partyConfig);
    }
    if (b.dataset.partyClass) {
      const [indexString, classId] = b.dataset.partyClass.split(":");
      partyConfig[Number(indexString)].classId = classId;
      setParty(partyConfig);
    }
    if (b.dataset.slotIndex !== undefined) {
      inventorySlot = Number(b.dataset.slotIndex);
      inventory(inventoryPlayer);
    }
    if (b.dataset.inventoryPlayer !== undefined) {
      inventorySlot = 0;
      inventory(Number(b.dataset.inventoryPlayer));
    }
    if (b.dataset.partyGear !== undefined) {
      inventorySlot = 0;
      inventory(Number(b.dataset.partyGear));
    }
    if (b.dataset.dropItem) {
      if (game.dropItem?.(b.dataset.dropItem, inventoryPlayer)) {
        inventory(inventoryPlayer);
        saveRun();
      }
    }
    if (b.dataset.mode) {
      selectedMode = b.dataset.mode;
      menu();
      persist();
    }
    if (b.dataset.class2) {
      selected2 = b.dataset.class2;
      menu();
      persist();
    }
    if (b.dataset.mini) startMini(b.dataset.mini);
    if (b.dataset.storyChoice) story?.choose(Number(b.dataset.storyChoice) - 1);
    if (b.dataset.class) {
      selected = b.dataset.class;
      partyConfig[0].classId = selected;
      profile.selectedClass = selected;
      backdrop = new C.Game(profile, selected, 4101);
      menu();
      persist();
    }
    if (b.dataset.upgrade) {
      const next = C.purchaseUpgrade(profile, b.dataset.upgrade);
      if (next) {
        profile = next;
        menu();
        persist();
      }
    }
    if (b.dataset.open === "settings") options();
    if (b.dataset.open === "credits") credits();
    if (b.dataset.equip) {
      game.equip(b.dataset.equip, inventoryPlayer);
      inventory();
      saveRun();
    }
    if (b.dataset.buy) {
      game.buy(b.dataset.buy, inventoryPlayer);
      merchant();
      saveRun();
    }
    if (b.dataset.setting) {
      settings[b.dataset.setting] = !settings[b.dataset.setting];
      sound.set(settings);
      persist();
      options();
    }
    if (b.dataset.bind) {
      bindWait = b.dataset.bind;
      options();
    }
    const a = b.dataset.action;
    if (a === "resume") close();
    if (a === "camp") camp();
    if (a === "retry") {
      if (mini) startMini(activeMiniId);
      else start();
    }
    if (a === "mini-retry") startMini(activeMiniId);
    if (a === "mini-menu") {
      mini = null;
      miniMenu();
    }
    if (a === "arena-gear") inventory(0);
    if (a === "next-arena") {
      close();
      game.nextArenaBoss();
      saveRun();
    }
    if (a === "reset-keys") {
      settings.keys = { ...defaults };
      persist();
      options();
    }
  });
  $("new-run").onclick = launch;
  $("story-reveal").onclick = () => story?.reveal();
  $("continue-run").onclick = () => start(true);
  $("close-modal").onclick = close;
  $("pause-hud").onclick = pause;
  $("bag-hud").onclick = () => inventory(0);
  $("map-hud").onclick = map;
  $("attack-hud").onclick = () => (once.attack = true);
  $("p2-attack-hud").onclick = () => (once.attack2 = true);
  $("p2-dodge-hud").onclick = () => (once.dodge2 = true);
  $("p2-skill-hud").onclick = () => (once.skill2 = true);
  $("p2-potion-hud").onclick = () => game?.usePotion(secondHuman());
  $("p2-bag-hud").onclick = () => inventory(secondHuman());
  $("potion-hud").onclick = () => game.usePotion();
  $("skill-hud").onclick = () => (once.skill = true);
  $("dodge-hud").onclick = () => (once.dodge = true);
  const img = new Image();
  img.onload = () => {
    view = new DungeonView($("world"), img);
    backdrop = new C.Game(profile, selected, 4101);
    ready = true;
    menu();
    requestAnimationFrame(frame);
  };
  img.onerror = () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      '<div id="load-error">The sprite sheet could not be read. Download a fresh copy of PLAY.html.</div>',
    );
  };
  img.src = EmberArt.image;
  window.Embervault = {
    get companions() {
      return companions;
    },
    get party() {
      return partyConfig;
    },
    get humanCount() {
      return humans();
    },
    get companion() {
      return companion;
    },
    get controls() {
      return Controls;
    },
    get game() {
      return game;
    },
    get view() {
      return view;
    },
    get profile() {
      return profile;
    },
    get ready() {
      return ready;
    },
    get settings() {
      return settings;
    },
    get running() {
      return running;
    },
    get modal() {
      return modal;
    },
    get story() {
      return story;
    },
    get minigame() {
      return mini;
    },
    get mode() {
      return runningMode;
    },
    setMode(mode) {
      selectedMode = mode;
      menu();
    },
    setParty,
    setPartner(mode) {
      const next = partyConfig.slice();
      if (next.length === 1)
        next.push({
          classId: "rogue",
          controller: mode === "ai" ? "ai" : "human",
        });
      else next[1].controller = mode === "ai" ? "ai" : "human";
      setParty(next);
    },
    setCoop(value) {
      if (!value) setParty([partyConfig[0]]);
      else if (partyConfig.length === 1)
        setParty([...partyConfig, { classId: "rogue", controller: "human" }]);
    },
    start,
    startMini,
    save: saveRun,
    camp,
    inventory,
    map,
    pause,
  };
});
