document.addEventListener("DOMContentLoaded", function () {
  "use strict";
  const D = DungeonData,
    C = DungeonCore,
    Progression = DungeonProgression,
    Campaigns = DungeonCampaigns,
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
      race: "KeyT",
      next: "KeyN",
    };
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch (_) {}
  let profile = C.profile(stored.profile),
    settings = {
      sound: true,
      music: true,
      reduced: false,
      autoEquip: false,
      p2Scheme: "arrowcluster",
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
    selectedCampaign = stored.selectedCampaign || "heartfire",
    shopTab = "class",
    shopPlayer = 0,
    codeMessage = "",
    codeSuccess = false,
    doorTransition = null,
    qteState = null,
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
  if (settings.controlsVersion !== 2) { settings.p2Scheme = "arrowcluster"; settings.controlsVersion = 2; }
  if (!Controls.schemes[settings.p2Scheme]) settings.p2Scheme = "arrowcluster";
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
          selectedCampaign,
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
            Object.values(D.classes).filter(c => Progression.owns(profile, "class", c.id))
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
        ? "<kbd>WASD</kbd> Move <kbd>Mouse</kbd> Aim <kbd>Click / F</kbd> Attack<br><kbd>Space</kbd> Dodge <kbd>Q</kbd> Weapon <kbd>T</kbd> Innate <kbd>E</kbd> Interact <kbd>R</kbd> Potion"
        : "<kbd>WASD</kbd> Move <kbd>F</kbd> Attack · auto-aim<br><kbd>Space</kbd> Dodge <kbd>Q</kbd> Weapon <kbd>T</kbd> Innate <kbd>E</kbd> Interact <kbd>R</kbd> Potion";
  }
  function renderCampaigns() {
    if (!Campaigns.canPlay(profile, selectedCampaign)) selectedCampaign = "heartfire";
    $("campaign-select").hidden = selectedMode !== "campaign";
    $("campaign-select").innerHTML = '<div class="eyebrow">Campaigns</div>' + Campaigns.list().map(c => {
      const unlocked = Campaigns.canPlay(profile, c.id), completed = profile.completedCampaigns?.includes(c.id);
      return '<button class="campaign-card ' + (c.id === selectedCampaign ? 'selected' : '') + '" data-campaign="' + c.id + '" ' + (unlocked ? '' : 'disabled') + '><b>' + esc(c.name) + (completed ? ' ◆' : '') + '</b><small>' + esc(unlocked ? c.subtitle + ' · ' + c.difficulty : c.unlockText) + '</small></button>';
    }).join('');
  }
  function renderShops() {
    shopPlayer = Math.min(shopPlayer, partyConfig.length - 1);
    $("camp-shop-target").innerHTML = partyConfig.map((p, i) => '<button data-shop-player="' + i + '" class="' + (i === shopPlayer ? 'selected' : '') + '">' + (i === 0 ? 'P1' : p.controller === 'ai' ? 'Ally ' + i : 'P2') + '</button>').join('');
    $("camp-shop-tabs").innerHTML = [['class','Classes'],['race','Races'],['codes','Codes']].map(([id,name]) => '<button data-shop-tab="' + id + '" class="' + (shopTab === id ? 'selected' : '') + '">' + name + '</button>').join('');
    $("camp-shop-target").hidden = shopTab === "codes";
    if (shopTab === "codes") {
      $("meta-upgrades").innerHTML = '<form class="code-form" data-code-form><label for="ember-code">Redeem an ember code</label><p>Codes can be used once in this save.</p><div class="code-input-row"><input id="ember-code" name="code" type="text" maxlength="64" placeholder="Enter code" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="primary" type="submit">Redeem</button></div><p class="code-message ' + (codeSuccess ? 'success' : 'error') + '" role="status">' + esc(codeMessage) + '</p></form>';
      return;
    }
    const set = shopTab === 'class' ? Progression.classes : Progression.races;
    $("meta-upgrades").innerHTML = Object.values(set).map(entry => {
      const owned = Progression.owns(profile, shopTab, entry.id), member = partyConfig[shopPlayer];
      const active = shopTab === 'class' ? member.classId === entry.id : (member.raceId || 'human') === entry.id;
      return '<article class="shop-card ' + (owned ? 'shop-owned ' : '') + (active ? 'selected' : '') + '"><header>' + (shopTab === 'race' ? '<canvas class="race-preview" width="42" height="54" data-race-portrait="' + entry.id + '"></canvas>' : '') + '<b>' + esc(entry.name) + '</b><span class="shop-price">' + esc(entry.rarity || (owned ? 'Owned' : entry.cost + ' embers')) + '</span></header><p>' + esc(entry.description) + '</p><button data-shop-item="' + shopTab + ':' + entry.id + '" ' + (active || (!owned && profile.embers < entry.cost) ? 'disabled' : '') + '>' + (active ? 'Selected' : owned ? 'Choose' : 'Unlock · ' + entry.cost + ' embers') + '</button></article>';
    }).join('') + '<label class="auto-equip-option"><input type="checkbox" data-auto-default ' + (settings.autoEquip ? 'checked' : '') + '> Automatically equip better gear on new runs</label>';
    portraits();
  }
  function redeemCode(input) {
    const result = Progression.redeem(profile, input);
    profile = C.profile(result.profile);
    codeSuccess = result.ok;
    codeMessage = result.ok ? result.amount.toLocaleString() + " embers added." : result.reason === "already-redeemed" ? "This code has already been redeemed." : result.reason === "balance-limit" ? "Spend some embers before redeeming this code." : "That code isn't valid.";
    persist(); menu();
    return result;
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
      arena: "An endless gauntlet. Bosses grow stronger; loot improves each cycle.",
      hallway: "Follow a winding hall. Fight deeper patrols and search side rooms.",
      minigames: "Compete in a random challenge. Solo play adds a rival. No gear required.",
    }[selectedMode];
    $("new-run").textContent = {
      campaign: "Begin campaign",
      arena: "Enter boss arena",
      hallway: "Enter the descent",
      minigames: "Play a random camp game",
    }[selectedMode];
    profile.selectedClass = selected;
    $("classes").innerHTML = Object.values(D.classes)
      .map(
        (c) =>
          '<button class="class-card ' +
          (c.id === selected ? "selected" : "") +
          (Progression.owns(profile, "class", c.id) ? "" : " locked") +
          '" ' + (Progression.owns(profile, "class", c.id) ? "" : "disabled") + ' data-class="' +
          c.id +
          '"><canvas width="78" height="90" data-portrait="' +
          c.id +
          '"></canvas><b>' +
          c.name +
          "</b><small>" +
          (Progression.owns(profile, "class", c.id) ? c.hp + " health" : "Unlock in shop") +
          " · " +
          c.skill +
          "</small></button>",
      )
      .join("");
    $("class-detail").textContent = D.classes[selected].description;
    $("embers").textContent = profile.embers + " embers";
    $("music-toggle").textContent = settings.music ? "Music: On" : "Music: Off";
    $("music-toggle").setAttribute("aria-pressed", String(settings.music));
    renderShops();
    renderCampaigns();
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
          { knight: "knight_m", arcanist: "wizzard_m", rogue: "elf_m", necromancer: "necromancer" }[
            el.dataset.portrait
          ],
          { classId: el.dataset.portrait, raceId: partyConfig[0]?.raceId || 'human' },
        ),
      );
    document.querySelectorAll('[data-race-portrait]').forEach(el => {
      const cls = partyConfig[shopPlayer]?.classId || selected;
      view.portrait(el, { knight: 'knight_m', arcanist: 'wizzard_m', rogue: 'elf_m', necromancer: 'necromancer' }[cls], { classId: cls, raceId: el.dataset.racePortrait });
    });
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
        campaignId: selectedCampaign,
        autoEquipOnPickup: settings.autoEquip,
        mode: selectedMode === "arena" ? "arena" : selectedMode === "hallway" ? "hallway" : "adventure",
      });
    if (!restored && game.mode === "adventure") {
      let variant =
        (Math.imul(game.seed >>> 0, 2654435761) >>> 0) %
        DungeonStory.variantCount;
      if (variant === settings.lastStoryVariant)
        variant = (variant + 1) % DungeonStory.variantCount;
      game.story.variant = variant;
      settings.lastStoryVariant = variant;
    }
    partyConfig = game.party.map((p) => ({ ...p }));
    if (!restored) game.players.forEach((_, i) => game.setAutoEquipOnPickup?.(settings.autoEquip, i));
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
    runningMode = game.mode === "arena" ? "arena" : game.mode === "hallway" ? "hallway" : "campaign";
    coop = (game.players?.length || 1) > 1;
    resolveBindings();
    document.body.classList.toggle("coop", (game.players?.length || 1) > 1);
    document.body.classList.remove("mode-minigames");
    document.body.classList.toggle("mode-arena", runningMode === "arena");
    document.body.classList.toggle("mode-hallway", runningMode === "hallway");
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
    qteState = null;
    doorTransition = null;
    $("door-fade").style.opacity = "0";
    $("encounter-qte").hidden = true;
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
    qteState = null;
    doorTransition = null;
    $("door-fade").style.opacity = "0";
    $("encounter-qte").hidden = true;
    saveRun();
    mini = null;
    story = null;
    companion = null;
    companions = {};
    $("story-panel").hidden = true;
    document.body.classList.remove("coop", "mode-minigames", "mode-arena", "mode-hallway");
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
              (o.sold || game.players[inventoryPlayer].coins < (game.offerPrice?.(o, inventoryPlayer) ?? o.price)
                ? "disabled"
                : "") +
              ">" +
              (o.sold ? "Sold" : (game.offerPrice?.(o, inventoryPlayer) ?? o.price) + " gold") +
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
        '</button></div><div class="settings-row"><div>Music<small>Medieval fantasy music</small></div><button data-setting="music">' +
        (settings.music ? "On" : "Off") +
        '</button></div><div class="settings-row"><div>Reduced flashes<small>Disable the damage flash</small></div><button data-setting="reduced">' +
        (settings.reduced ? "On" : "Off") +
        '</button></div><h3 style="margin-top:20px">Player 2 controls</h3><p>Arrow cluster is the default for Player 2. Choose Number pad only if your keyboard has one.</p><div class="actions">' +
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
  function paper(entry) {
    const sequence = Array.isArray(entry.sequence) ? entry.sequence : [];
    open("", "", '<article class="paper-scroll"><canvas id="paper-model" width="320" height="420" aria-hidden="true"></canvas><div class="paper-writing"><h2>' + esc(entry.title || 'Inscription') + '</h2><p>' + esc(entry.text || '') + '</p>' + (sequence.length ? '<div class="paper-runes">' + sequence.map((symbol, i) => '<span><small>' + (i + 1) + '</small>' + esc(symbol) + '</span>').join('') + '</div>' : '') + '<footer>' + label(settings.keys.interact) + ' / Esc · Put away</footer></div></article>', 'paper');
    const c = $("paper-model").getContext('2d');
    c.clearRect(0, 0, 320, 420); c.imageSmoothingEnabled = false;
    c.fillStyle = '#080f1655'; c.fillRect(17, 14, 294, 397);
    c.fillStyle = '#c5a775'; c.beginPath();
    c.moveTo(12, 10); c.lineTo(268, 10); c.lineTo(305, 47); c.lineTo(305, 398);
    for (let x = 304; x >= 12; x -= 12) c.lineTo(x, 398 + (Math.floor(x / 12) % 3 - 1) * 3);
    c.lineTo(12, 10); c.closePath(); c.fill();
    c.fillStyle = '#e0c99a'; c.fillRect(17, 15, 283, 379);
    c.fillStyle = '#af8f5d44';
    for (let i = 0; i < 380; i++) c.fillRect(20 + (i * 71) % 276, 18 + (i * 53) % 371, 1 + i % 2, 1);
    c.fillStyle = '#8e683e22'; c.fillRect(20, 170, 276, 2); c.fillRect(134, 16, 2, 376);
    c.fillStyle = '#f1dfb4'; c.beginPath(); c.moveTo(267, 10); c.lineTo(267, 48); c.lineTo(305, 48); c.closePath(); c.fill();
    c.strokeStyle = '#9b7e51'; c.lineWidth = 1; c.strokeRect(27, 28, 263, 347);
    c.fillStyle = '#883f38'; c.beginPath(); c.arc(263, 349, 12, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#b86b4e'; c.fillRect(261, 341, 4, 16); c.fillRect(255, 347, 16, 4);
  }
  function credits() {
    open(
      "The people behind the pixels",
      "Credits",
      '<div class="credits"><h3>DungeonTileset II · 0x72</h3><p>Heroes, creatures, dungeon tiles, props and weapons use the matching DungeonTileset II v1.7 sprite pack by 0x72, released under CC0.</p><p><a href="https://0x72.itch.io/dungeontileset-ii" target="_blank" rel="noopener">Visit the artist’s original pack</a></p><h3>Necromancer · Kenney</h3><p>The compact skeletal character comes from <a href="https://kenney.nl/assets/tiny-dungeon" target="_blank" rel="noopener">Tiny Dungeon by Kenney</a>, CC0. Its native sprite uses an in-game dark robe palette and small antler details.</p><p>The source record, pinned import manifest and complete CC0 license are included in the repository under public/pixel-assets. Frames are packed without resizing or recoloring.</p><p>Music, spell effects and additional animated creatures come from the <a href="https://github.com/sparklinlabs/superpowers-asset-packs" target="_blank" rel="noopener">Superpowers packs by Pixel-boy / Sparklin Labs</a>; wood and metal impacts use <a href="https://kenney.nl/assets/impact-sounds" target="_blank" rel="noopener">Impact Sounds by Kenney</a>. These CC0 assets, source records and licenses are packaged locally. No account, server or network connection is needed.</p></div>',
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
        : "Party defeated",
      "Expedition complete",
      "<p>" +
        (r.won
          ? game.mode === "arena"
            ? "The raid is defeated. Your party has conquered the gauntlet."
            : "The three guardians have fallen. You carry the light back to the surface."
          : game.mode === "hallway" ? "Everyone is down. Your checkpoint embers are saved. Start a new descent to explore another passage." : game.mode === "arena" ? "Everyone is down. Your checkpoint embers are saved; begin a new gauntlet whenever you are ready." : "Your equipment remains below. The embers you gathered will strengthen your next descent.") +
        '</p><div class="result-stats"><div><b>' +
        r.embers +
        "</b><small>Embers earned</small></div><div><b>" +
        r.kills +
        "</b><small>Foes defeated</small></div><div><b>" +
        (game.mode === "arena" ? (game.arena.clearedWaves ?? game.arena.defeated.length) : game.mode === "hallway" ? game.hallway.depth : r.floor + '/3') +
        '</b><small>' + (game.mode === "arena" ? 'Encounters cleared' : 'Depth reached') + '</small></div></div><div class="actions"><button class="primary" data-action="retry">New expedition</button><button data-action="camp">Return to camp</button></div>',
      "result",
    );
  }
  function events() {
    if (!game) return;
    for (const e of game.events.splice(0)) {
      view.event(e, game);
      sound.event(e, game);
      if (e.type === "notice") {
        const modifier = game.arena && D.arenaModifiers[game.arena.modifier];
        if (!modifier || (!e.text.includes(modifier.name) && !e.text.includes(modifier.description))) notice(e.text);
      }
      if (e.type === "paper") paper(e);
      if (e.type === "hallwayevent" && e.event?.text) paper(e.event);
      if (e.type === "room" && view.lastRoom && !story) beginDoorFade();
      if (e.type === "encounter") beginEncounter(e);
      if (e.type === "merchant") {
        inventoryPlayer = e.playerIndex || 0;
        merchant();
      }
      if (e.type === "levelup")
        notice(
          "Level " + game.p.level + " · health restored and damage increased.",
        );

      if (e.type === "result") {
        if (e.won && runningMode === "campaign") {
          game.profile = Campaigns.complete(game.profile, game.campaignId || selectedCampaign);
          profile = C.profile(game.profile);
          beginStory("ending", result);
        }
        else result();
      }
      if (e.type === "room" || e.type === "puzzle" || e.type === "item")
        saveRun();
      if (e.type === "arenaclear" || e.type === "checkpoint") saveRun();
    }
  }
  function beginDoorFade() {
    const old = document.createElement('canvas'), world = $("world");
    old.width = world.width; old.height = world.height;
    old.getContext('2d').drawImage(world, 0, 0);
    const curtain = document.createElement('canvas'); curtain.width = old.width; curtain.height = old.height;
    $("door-fade").replaceChildren(curtain);
    $("door-fade").style.background = 'transparent';
    $("door-fade").style.opacity = '1';
    doorTransition = { old, curtain, time: 0, duration: .58 };
  }
  function transitionFrame(dt) {
    if (!doorTransition) return;
    const f = doorTransition; f.time += dt;
    const progress = Math.min(1, f.time / f.duration), c = f.curtain.getContext('2d');
    c.clearRect(0, 0, f.curtain.width, f.curtain.height);
    if (progress < .5) c.drawImage(f.old, 0, 0);
    c.fillStyle = 'rgba(0,0,0,' + (progress < .5 ? progress * 2 : (1 - progress) * 2) + ')';
    c.fillRect(0, 0, f.curtain.width, f.curtain.height);
    if (progress >= 1) { doorTransition = null; $("door-fade").style.opacity = '0'; }
  }
  function beginEncounter(e) {
    const keys = ['KeyF', 'KeyE', 'Space'];
    qteState = { id: e.id || game.encounter?.id, keys: [game.pick(keys), game.pick(keys)], progress: 0 };
    mouse.down = false; once = {};
  }
  function encounterHud() {
    const active = game?.encounter && !game.encounter.resolved && qteState;
    $("encounter-qte").hidden = !active;
    if (!active) { qteState = null; return; }
    const e = game.encounter;
    $("encounter-qte").innerHTML = '<div class="eyebrow">' + esc(e.title || 'Ambush') + '</div><p>Keep your footing</p><div class="qte-progress">' + qteState.keys.map((key,i) => '<kbd class="qte-key ' + (i < qteState.progress ? 'complete' : i === qteState.progress ? 'current' : '') + '">' + label(key) + '</kbd>').join('') + '</div><div class="qte-timer"><i style="width:' + Math.max(0, Math.min(100, e.ttl / (e.maxTtl || 3) * 100)) + '%"></i></div>';
  }
  function hint() {
    const r = game.room,
      players = game.players || [game.p],
      types = [
        "chest",
        "rune",
        "inscription",
        "hallwayEvent",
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
          "Stand beside your ally to fill the revive circle"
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
            ? "Down · stand nearby to revive"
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
      "race-hud",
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
        ability?.name || "No weapon skill";
      $("p2-skill-hud").disabled = !ability || ally.hp <= 0;
      $("p2-skill-status").textContent =
        ally.skillCooldown > 0 ? Math.ceil(ally.skillCooldown) + "s" : "Ready";
      $("p2-potion-count").textContent = ally.potions + " / " + ally.maxPotions;
      $("p2-race-name").textContent = game.raceAbility?.(hi)?.name || "Innate";
      $("p2-race-status").textContent = ally.raceCooldown > 0 ? Math.ceil(ally.raceCooldown) + 's' : 'Ready';
      $("p2-race-hud").disabled = ally.hp <= 0;
      for (const [id, action] of Object.entries({
        "p2-attack-hud": "attack",
        "p2-skill-hud": "skill",
        "p2-race-hud": "race",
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
        $(id).disabled = ally.hp <= 0 || (id === "p2-skill-hud" && !ability);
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
      runningMode === "hallway" ? "The Long Descent · " + game.hallway.depth : runningMode === "arena"
        ? "Boss arena · Encounter " + game.arena.wave
        : f.name;
    $("room-name").textContent = game.room.name;
    $("gold").textContent =
      game.players.length > 1
        ? game.players
            .map((p, i) => playerName(i) + " " + p.coins)
            .join(" · ") + " gold"
        : p.coins + " gold";
    $("seal-count").textContent =
      Number(game.seals.puzzle) + Number(game.seals.miniboss) + " / 2 seals";
    if (game.mode === "arena")
      $("seal-count").textContent = game.arena.version === 3 ? "Cycle " + game.arena.cycle + " · " + game.arena.round + "/" + game.arena.limit : "Round " + game.arena.wave + " of " + game.arena.limit;
    if (game.mode === "hallway")
      $("seal-count").textContent = game.hallway.batchesCleared + " / 5 patrols";
    $("skill-name").textContent =
      D.weaponAbilities?.[p.weaponId]?.name || "No weapon skill";
    $("skill-hud").disabled = !D.weaponAbilities?.[p.weaponId] || p.hp <= 0;
    $("race-name").textContent = game.raceAbility?.(0)?.name || "Innate";
    $("race-status").textContent = p.raceCooldown > 0 ? Math.ceil(p.raceCooldown) + 's' : 'Ready';
    $("race-hud").disabled = p.hp <= 0;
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
    let title = "", text = "";
    if (game.mode === "hallway") {
      title = "Depth " + game.hallway.depth;
      text = game.hallway.objective || "Follow the passage north.";
    } else if (game.mode !== "arena") {
      if (r.puzzle && !r.puzzle.solved) {
        title = "Seal chamber";
        text = r.puzzle.kind === "runes" ? "Read the note, then enter the rune sequence." : r.puzzle.kind === "crates" ? "Place both crates on the plates." : "Redirect the beam into the receiver.";
      } else if (!r.cleared && r.type === "combat") {
        title = "Clear the room";
        text = game.enemies.filter(e => e.hp > 0).length + " enemies · " + (r.pendingSpawns?.length || 0) + " approaching";
      } else if (r.type === "entrance") {
        title = "Open the guardian door";
        text = Number(game.seals.puzzle) + Number(game.seals.miniboss) + " / 2 seals recovered";
      } else if (r.type === "boss" && r.cleared) {
        title = "Passage open"; text = label(settings.keys.interact) + " · Use the stairs";
      }
    }
    if (game.mode === "arena" && game.arena.waiting && game.arena.version === 3) {
      const recovering = game.players.some(p => p.hp <= 0);
      title = recovering ? "Recover your party" : "Encounter cleared";
      text = recovering ? "Stand beside a fallen ally. The next encounter waits until everyone is up." : "Next encounter in " + Math.ceil(game.arena.nextIn ?? 8) + "s · " + label(settings.keys.inventory) + " Gear · " + label(settings.keys.next) + " Continue now";
    }
    $("objective").hidden = !title && !text;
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
      "race-hud": "race",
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
    startMini("random");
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
    mini.start(id, { party: partyConfig, versus: true });
    activeMiniId = mini.id;
    mini.aiPartner = aiPartner;
    $("menu").hidden = true;
    $("shade").hidden = true;
    $("hud").hidden = false;
    $("modal").hidden = true;
    $("story-panel").hidden = true;
    document.body.classList.toggle("coop", coop);
    document.body.classList.remove("mode-arena", "mode-hallway");
    document.body.classList.add("mode-minigames");
    miniHud();
    const definition = mini.challenge || mini.game || mini.games?.find(g => g.id === id) || DungeonMinigames.games?.find(g => g.id === id);
    open(definition?.name || 'Camp challenge', mini.variant?.name || 'How to play',
      '<p>' + esc(definition?.goal || mini.instruction) + '</p><ol>' + (definition?.instructions || [definition?.description || '']).map(line => '<li>' + esc(line) + '</li>').join('') + '</ol><p>' + esc(mini.variant?.description || '') + '</p><small>' + esc(definition?.controls || 'WASD / arrows move · Attack interacts · Dodge avoids hazards') + '</small><div class="actions"><button class="primary" data-action="mini-begin">Ready · Enter</button><button data-action="camp">Return to camp</button></div>', 'minigame-intro');
    return mini;
  }
  function finishMini(result) {
    const own = result.ranking?.find(row => row.playerIndex === 0 || row.id === 0);
    const earned = Math.min(18, 3 + Math.floor((own?.score ?? result.score ?? 0) / 80));
    profile.embers += earned;
    persist();
    open(
      result.title || "Challenge complete",
      "Camp games · Versus",
      "<p>" +
        esc(result.text || "") + '</p>' + (result.ranking ? '<div class="versus-ranking">' + result.ranking.map((row, i) => '<div class="' + (i === 0 ? 'winner' : '') + '"><b>' + (i + 1) + '. ' + esc(row.name || 'P' + ((row.playerIndex ?? row.id ?? i) + 1)) + '</b><span>' + Math.floor(row.score || 0) + '</span></div>').join('') + '</div>' : '') +
        '<div class="result-stats"><div><b>' +
        Math.floor(result.score || 0) +
        "</b><small>Score</small></div><div><b>" +
        earned +
        '</b><small>Embers earned</small></div></div><div class="actions"><button data-action="mini-random" class="primary">Next random challenge</button><button data-action="camp">Return to camp</button></div>',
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
      mini.challenge?.name || mini.game?.name || mini.games?.find((g) => g.id === activeMiniId)?.name || "Camp games";
    $("room-name").textContent = "Versus · " + mini.players.length + " competitors";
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
    $("objective").hidden = false;
    $("objective").innerHTML =
      "<b>" +
      esc(mini.instruction || "Finish with the highest score.") +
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
      "race-hud",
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
    const id = ["awakening", "bargain", "archive"][game.chapterIndex ?? game.floorIndex];
    if (game.room.type === "entrance" && !game.story?.seen?.includes(id))
      beginStory(id);
  }
  function arenaIntermission() {
    saveRun();
    open(
      "Encounter cleared",
      "Arena · Encounter " + game.arena.wave + (game.arena.version === 3 ? " · Cycle " + game.arena.cycle : " / " + game.arena.limit),
      '<p>The gauntlet continues. Enemies and equipment grow stronger each cycle. Every few minibosses, a giant raid guards the next cycle.</p><div class="pause-actions"><button class="primary" data-action="next-arena">Enter the next chamber</button><button data-action="arena-gear">Inspect equipment</button><button data-action="camp">Save & return to camp</button></div>',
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
      race: second ? once.race2 : once.race,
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
        if (!modal && !document.hidden && !doorTransition && game.status === "active") {
          game.advance(dt, {
            players: game.players.map((_, i) => playerInput(i, dt)),
          });
          once = {};
        }
        events();
        encounterHud();
        if (!story) {
          const input = playerInput(0);
          view.reduced = settings.reduced;
          view.draw(game, dt, {
            paused: !!modal || document.hidden || !!doorTransition,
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
          game.arena.version !== 3 &&
          game.arena.waiting && !game.cinematic && !doorTransition && game.players.every(p => p.hp > 0)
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
    transitionFrame(dt);
    sound.setScene(running && game && (game.mode === "arena" || game.enemies.some(e => e.hp > 0 && (e.boss || e.miniboss))) ? "boss" : "dungeon");
    requestAnimationFrame(frame);
  }
  document.addEventListener("keydown", (e) => {
    sound.unlock();
    if (e.target.closest?.("[data-code-form]")) return;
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
    if (modal === "inventory" && e.code === "KeyB") {
      game.equipBest?.(inventoryPlayer); inventory(inventoryPlayer); saveRun(); return;
    }
    if (modal === "paper" && [settings.keys.interact, "Enter"].includes(e.code)) { e.preventDefault(); close(); return; }
    if (modal === "minigame-intro" && e.code === "Enter") { e.preventDefault(); close(); return; }
    if (modal) return;
    if (qteState && game?.encounter && !doorTransition) {
      e.preventDefault();
      if (e.code === qteState.keys[qteState.progress]) {
        qteState.progress++;
        if (qteState.progress >= qteState.keys.length) { game.resolveEncounter?.(true); qteState = null; keys.clear(); }
      } else if (["KeyF", "KeyE", "Space"].includes(e.code)) {
        game.resolveEncounter?.(false); qteState = null; keys.clear();
      }
      return;
    }
    if (!running) {
      if (e.code === "Enter" && e.target.tagName !== "BUTTON") launch();
      return;
    }
    const secondAction =
      secondHuman() >= 0 ? Controls.p2Action(e.code, settings.p2Scheme) : null;
    if (e.code === settings.keys.next && game?.mode === "arena" && game.arena.version === 3 && game.arena.waiting && game.players.every(p => p.hp > 0)) {
      game.nextArenaBoss(); saveRun(); return;
    }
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
    if (e.code === settings.keys.race) once.race = true;
    if (secondAction === "dodge") once.dodge2 = true;
    if (secondAction === "skill") once.skill2 = true;
    if (secondAction === "race") once.race2 = true;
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
    if (b.hasAttribute("data-music-toggle")) { settings.music = !settings.music; sound.set(settings); persist(); menu(); return; }
    if (b.dataset.shopTab) { shopTab = b.dataset.shopTab; renderShops(); return; }
    if (b.dataset.shopPlayer !== undefined) { shopPlayer = Number(b.dataset.shopPlayer); renderShops(); return; }
    if (b.dataset.shopItem) {
      const [kind, id] = b.dataset.shopItem.split(':');
      if (!Progression.owns(profile, kind, id)) {
        const purchased = Progression.purchase(profile, kind, id); if (!purchased) return;
        profile = C.profile(purchased);
      }
      profile = C.profile(Progression.select(profile, kind, id) || profile);
      if (kind === 'class') partyConfig[shopPlayer].classId = id;
      if (kind === 'race') partyConfig[shopPlayer].raceId = id;
      selected = partyConfig[0].classId;
      setParty(partyConfig); return;
    }
    if (b.dataset.campaign && Campaigns.canPlay(profile, b.dataset.campaign)) { selectedCampaign = b.dataset.campaign; menu(); persist(); return; }
    if (b.dataset.equipBest !== undefined) { inventoryPlayer = Number(b.dataset.equipBest); game.equipBest?.(inventoryPlayer); inventory(inventoryPlayer); saveRun(); return; }
    if (b.dataset.salvageItem) {
      const gold = game.salvageItem(b.dataset.salvageItem, inventoryPlayer);
      if (gold) { notice('Salvaged for ' + gold + ' gold.'); inventory(inventoryPlayer); saveRun(); }
      return;
    }
    if (b.dataset.salvageAll !== undefined) {
      inventoryPlayer = Number(b.dataset.salvageAll);
      game.salvageAll(inventoryPlayer); inventory(inventoryPlayer); saveRun(); return;
    }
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
    if (a === "mini-begin") close();
    if (a === "camp") camp();
    if (a === "retry") {
      if (mini) startMini(activeMiniId);
      else start();
    }
    if (a === "mini-retry") startMini(activeMiniId);
    if (a === "mini-random") startMini("random");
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
  document.addEventListener('submit', e => {
    if (!e.target.matches('[data-code-form]')) return;
    e.preventDefault();
    redeemCode(new FormData(e.target).get('code'));
  });
  document.addEventListener('change', e => {
    if (e.target.dataset.autoEquip !== undefined && game) {
      const index = Number(e.target.dataset.autoEquip);
      game.setAutoEquipOnPickup?.(e.target.checked, index);
      if (e.target.checked) game.equipBest?.(index);
      saveRun();
    }
    if (e.target.hasAttribute('data-auto-default')) { settings.autoEquip = e.target.checked; persist(); }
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
    get audio() { return sound; },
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
