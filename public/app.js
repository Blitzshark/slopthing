(function (root) {
  "use strict";
  const D = root.TideData,
    W = root.TideWorld,
    G = root.TideGame,
    A = root.TideAudio,
    $ = (id) => document.getElementById(id),
    KEY = "low-tide-save-v1";
  let game = new G.Game(),
    settings = { sound: true, ambience: true, reduced: false },
    playing = false,
    held = new Set(),
    reelPointer = false,
    touch = { x: 0, y: 0 },
    harborTab = "refit",
    lastHud = 0,
    lastSave = 0,
    returnHeld = 0,
    notices = [],
    toastTimer = 0,
    catchTimer = 0,
    catchHide = 0,
    storageOK = true;
  function decode(text) {
    const v = JSON.parse(text);
    if (!v || v.version !== 1) return null;
    const loaded = G.Game.restore(v.game);
    if (!loaded) return null;
    return {
      game: loaded,
      settings: {
        sound: v.settings?.sound !== false,
        ambience: v.settings?.ambience !== false,
        reduced: v.settings?.reduced === true,
      },
    };
  }
  for (const key of [KEY, KEY + "-backup"])
    try {
      const loaded = decode(localStorage.getItem(key));
      if (loaded) {
        game = loaded.game;
        settings = loaded.settings;
        break;
      }
    } catch {}
  const renderer = new root.TideRender.Renderer($("sea"));
  function save() {
    try {
      const data = JSON.stringify({ version: 1, game: game.save(), settings }),
        old = localStorage.getItem(KEY);
      if (old) {
        let valid = false;
        try {
          valid = !!decode(old);
        } catch {}
        if (valid) localStorage.setItem(KEY + "-backup", old);
      }
      localStorage.setItem(KEY, data);
      storageOK = true;
    } catch {
      storageOK = false;
    }
    $("save-status").textContent = storageOK
      ? "Progress saves automatically on this device. Fully offline. No account or server needed."
      : "Browser storage is unavailable. This voyage will last for this session only.";
    return storageOK;
  }
  function clearInput() {
    held.clear();
    reelPointer = false;
    touch.x = touch.y = 0;
    returnHeld = 0;
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $("toast").textContent = message;
    $("toast").hidden = false;
    toastTimer = setTimeout(() => ($("toast").hidden = true), 3500);
  }
  function notice(text, time = 5) {
    notices.push({ text, until: performance.now() + time * 1000 });
    notices = notices.slice(-3);
    renderNotices();
  }
  function renderNotices() {
    notices = notices.filter((q) => q.until > performance.now());
    const signature = notices.map((q) => q.text).join("|");
    if ($("notices").dataset.key === signature) return;
    $("notices").dataset.key = signature;
    $("notices").replaceChildren(
      ...notices.map((q) => el("div", "notice", q.text)),
    );
  }
  function preferences() {
    renderer.reduced =
      settings.reduced || matchMedia("(prefers-reduced-motion:reduce)").matches;
    renderer.low = renderer.reduced;
    document.body.classList.toggle("reduced", renderer.reduced);
    $("sound").checked = settings.sound;
    $("ambience").checked = settings.ambience;
    $("reduced").checked = settings.reduced;
    A.set(settings.sound, settings.ambience);
  }
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function open(id) {
    if (id === "harbor" && !game.docked) {
      toast("Bring the boat back to the harbor first.");
      return;
    }
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    clearInput();
    if (id === "harbor") renderHarbor();
    if (id === "guide") renderGuide();
    if (id === "cargo") renderCargo();
    if (id === "atlas") {
      $("atlas-name").textContent = game.region.name;
      renderer.map($("map-canvas"), game);
    }
    if (id === "pause")
      $("pause-info").textContent =
        game.region.name +
        " · " +
        game.profile.cargo.length +
        " fish in the hold · saved";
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
    clearInput();
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    $("menu").hidden = false;
    $("hud").hidden = true;
    $("menu-species").textContent = game.metric("species") + " / 48";
    $("menu-region").textContent = game.region.name.toUpperCase();
    $("menu-earned").textContent = game.profile.stats.caught
      ? game.profile.stats.caught +
        " CATCHES · " +
        game.profile.coins.toLocaleString() +
        " COINS"
      : "FIRST VOYAGE";
    save();
  }
  function play() {
    playing = true;
    clearInput();
    $("menu").hidden = true;
    $("hud").hidden = false;
    A.unlock();
    preferences();
    lastHud = 0;
    save();
    hud();
  }
  function result(q) {
    if (q?.ok) {
      A.play("upgrade");
      save();
      renderHarbor();
      lastHud = 0;
    } else if (q?.reason) $("harbor-message").textContent = q.reason;
  }
  function action() {
    if (!playing || document.querySelector("dialog[open]") || document.hidden)
      return;
    game.cast();
    events();
    save();
    lastHud = 0;
  }
  function interact() {
    if (!playing || document.querySelector("dialog[open]")) return;
    if (game.phase !== "sailing") {
      game.cancelFishing();
      events();
      return;
    }
    if (game.crate()) {
      game.salvage();
      events();
      save();
      lastHud = 0;
    } else if (game.docked) open("harbor");
    else toast("E interacts with harbor docks and floating supply crates.");
  }
  function returnHome() {
    if (game.phase !== "sailing") game.cancelFishing();
    Object.assign(game.boat, {
      x: game.world.dock.x,
      y: game.world.dock.y,
      px: game.world.dock.x,
      py: game.world.dock.y,
      vx: 0,
      vy: 0,
    });
    game.profile.x = game.boat.x;
    game.profile.y = game.boat.y;
    renderer.justTravel = true;
    clearInput();
    save();
    notice("Back at the harbor. Your catch is safe.");
    lastHud = 0;
  }
  function showCatch(record) {
    const f = D.fishById[record.fish];
    clearTimeout(catchTimer);
    clearTimeout(catchHide);
    $("catch-card").hidden = false;
    $("catch-card").classList.remove("fading");
    $("catch-card").style.setProperty("--catch-color", D.rarity[f.tier].color);
    $("catch-tag").textContent = record.newSpecies ? "NEW DISCOVERY" : "LANDED";
    $("catch-rarity").textContent = D.rarity[f.tier].name.toUpperCase();
    $("catch-name").textContent = f.name;
    $("catch-lore").textContent = f.lore;
    $("catch-weight").textContent = record.weight.toFixed(2) + " kg";
    $("catch-value").textContent = "◈ " + record.value;
    $("catch-bonus").textContent = [
      record.perfect ? "Perfect catch · +30% value" : "",
      record.variant === "luminous"
        ? "Luminous variant · ×2.4 value"
        : record.variant === "gilded"
          ? "Gilded variant · ×2.4 value"
          : "",
    ]
      .filter(Boolean)
      .join(" / ");
    root.TideRender.portrait($("catch-portrait"), f, record.variant);
    catchTimer = setTimeout(() => {
      $("catch-card").classList.add("fading");
      catchHide = setTimeout(() => ($("catch-card").hidden = true), 550);
    }, 8500);
  }
  function events() {
    for (const e of game.events) {
      renderer.effect(e);
      if (e.type === "catch") {
        A.play("catch", D.fishById[e.fish].tier);
        showCatch(e);
        save();
        if (game.profile.cargo.length === game.capacity)
          notice("The hold is full. Hold R for a free tow home.", 7);
      } else if (e.type === "commission") {
        A.play("commission");
        notice(e.name + " complete · +" + e.reward + " coins", 6);
        save();
      } else if (e.type === "sale") {
        A.play("sale");
        notice(e.count + " fish sold · +" + e.amount + " coins");
      } else if (e.type === "bite") A.play("bite");
      else if (e.type === "cast") {
        $("catch-card").hidden = true;
        A.play("cast");
      } else if (e.type === "lost") A.play("lost");
      else if (e.type === "salvage") {
        A.play("sale");
        notice("Supply crate recovered · +" + e.amount + " coins");
        save();
      } else if (e.type === "travel") {
        renderer.justTravel = true;
        $("catch-card").hidden = true;
        notice(game.region.name + " · new waters, new stories.", 6);
      } else if (e.type === "notice") notice(e.text);
    }
    game.events = [];
  }
  function hud() {
    if (!playing) return;
    const p = game.profile;
    $("region-name").textContent = game.region.name;
    $("region-tag").textContent = game.region.tag;
    $("coins").textContent = p.coins.toLocaleString();
    const hours = Math.floor(game.hour),
      minutes = Math.floor((game.hour - hours) * 60);
    $("clock").textContent =
      String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
    $("weather").textContent =
      "DAY " +
      String(game.day).padStart(2, "0") +
      " · " +
      game.weather.toUpperCase();
    $("day-icon").textContent = game.night ? "☾" : "☀";
    $("hold-size").textContent = p.cargo.length + " / " + game.capacity;
    $("cargo-value").textContent =
      "◈ " + p.cargo.reduce((n, c) => n + c.value, 0).toLocaleString();
    $("bait-state").textContent = "BRIGHT BAIT " + (p.baitOn ? "ON" : "OFF");
    $("bait-count").textContent = p.bait;
    $("bait-button").classList.toggle("active", p.baitOn);
    $("lantern-button").style.opacity = game.lantern ? "1" : ".5";
    const job = game.nextJob();
    $("commission").hidden = !job;
    if (job) {
      $("job-name").textContent = job.name;
      $("job-desc").textContent = job.desc;
      const metric = Math.min(job.target, game.metric(job.metric));
      $("job-progress").textContent = metric + " / " + job.target;
      $("job-reward").textContent = "◈ " + job.reward;
      $("job-fill").style.width = (metric / job.target) * 100 + "%";
    }
    const phase = game.phase,
      near = game.nearby(),
      crate = game.crate(),
      fish = D.fishById[game.fishing?.fish];
    $("cast-button").className =
      "cast-button" +
      (phase === "waiting" || phase === "casting"
        ? " waiting"
        : phase === "bite"
          ? " bite"
          : phase === "reeling"
            ? " reeling"
            : "");
    $("cast-title").textContent = {
      sailing: "Cast line",
      casting: "Casting…",
      waiting: "Wait for the bite",
      bite: "Hook it!",
      reeling: "Hold to reel",
      omen: "Something below…",
    }[phase];
    $("cast-key").textContent =
      phase === "bite" ? "SPACE!" : phase === "reeling" ? "HOLD" : "SPACE";
    $("cast-button").disabled =
      ["casting", "waiting", "omen"].includes(phase) ||
      (phase === "sailing" && (!near || p.cargo.length >= game.capacity));
    $("interact-button").hidden =
      phase !== "sailing" || (!game.docked && !crate);
    $("interact-button").firstChild.nodeValue = crate
      ? "Recover crate "
      : "Harbor ";
    $("reel-panel").hidden = phase !== "reeling";
    if (phase === "sailing") {
      let label,
        copy,
        distance = "";
      if (p.cargo.length >= game.capacity) {
        label = "A GOOD HAUL";
        copy = "Bring your catch back to the harbor.";
        distance = "Hold R for a free tow home.";
      } else if (near) {
        label =
          near.kind === "deep" ? "DEEP WATER" : "A SCHOOL BENEATH THE SURFACE";
        copy = "Space to cast a line.";
        distance =
          near.stock +
          " catches in this shoal." +
          (p.baitOn ? " Bright bait is ready." : "") +
          (p.upgrades.sonar > 0
            ? near.kind === "deep"
              ? " Sonar: deep channel."
              : " Sonar: mixed school."
            : "");
      } else if (crate) {
        label = "WHAT THE TIDE LEFT";
        copy = "E to recover the supply crate.";
      } else if (game.docked && p.stats.caught > 0) {
        label = "WELCOME BACK";
        copy = "E to visit the harbor.";
        distance = "Sell your catch, refit, or chart a new course.";
      } else {
        const next = W.nearest(
          game.world.spots,
          game.boat.x,
          game.boat.y,
          Infinity,
          (q) => q.stock > 0,
        );
        label = p.stats.caught === 0 ? "YOUR FIRST CAST" : "FOLLOW THE RIPPLES";
        copy =
          p.stats.caught === 0
            ? "Sail toward the nearby shoal."
            : "Find a shoal and cast a line.";
        if (next) {
          const dx = next.x - game.boat.x,
            dy = next.y - game.boat.y,
            dir =
              Math.abs(dx) > Math.abs(dy)
                ? dx > 0
                  ? "east"
                  : "west"
                : dy > 0
                  ? "south"
                  : "north";
          distance =
            "Nearest shoal: " +
            Math.round(Math.hypot(dx, dy) / 3) +
            " m " +
            dir +
            ".";
        }
      }
      $("context-label").textContent = label;
      $("context-copy").textContent = copy;
      $("context-distance").textContent = distance;
    } else {
      $("context-label").textContent =
        phase === "bite"
          ? "NOW!"
          : phase === "omen"
            ? "AN OLD STORY STIRS"
            : "LINE IN THE WATER";
      $("context-copy").textContent =
        phase === "bite"
          ? "Press Space or click to hook."
          : phase === "waiting"
            ? "Watch the bobber."
            : phase === "reeling"
              ? "Keep the fish inside your window."
              : phase === "omen"
                ? "There is something very large down there."
                : "A little patience…";
      $("context-distance").textContent =
        phase === "reeling"
          ? "Hold to rise. Release to lower."
          : phase === "waiting"
            ? "The bobber will dip when a fish bites."
            : "";
    }
    if (phase === "reeling" && fish) {
      $("reel-title").textContent =
        fish.tier >= 3 ? "It is putting up a fight." : "A steady hand.";
      $("reel-fish-type").textContent = fish.tier >= 3 ? "!" : "?";
    }
  }
  function reelHud() {
    if (game.phase !== "reeling" || !game.fishing) return;
    const q = game.fishing,
      window = 0.37 + game.profile.upgrades.rod * 0.025;
    $("reel-window").style.top = (q.bar - window / 2) * 100 + "%";
    $("reel-window").style.height = window * 100 + "%";
    $("reel-marker").style.top = q.fishY * 100 + "%";
    $("reel-progress").textContent = Math.round(q.progress * 100) + "%";
    $("reel-progress-fill").style.width = q.progress * 100 + "%";
    $("line-progress").textContent = Math.round(q.hp * 100) + "%";
    $("line-fill").style.width = q.hp * 100 + "%";
    $("line-fill").style.background = q.hp < 0.3 ? "#cf8e7d" : "#dbc398";
  }
  const symbols = { rod: "⌁", line: "∞", hold: "▤", engine: "⌇", sonar: "◎" };
  function renderHarbor() {
    const p = game.profile,
      total = p.cargo.reduce((n, c) => n + c.value, 0);
    $("harbor-tag").textContent = game.region.name.toUpperCase() + " HARBOR";
    $("harbor-coins").textContent = p.coins.toLocaleString();
    $("sale-count").textContent = p.cargo.length
      ? p.cargo.length +
        (p.cargo.length === 1 ? " catch in the hold." : " catches in the hold.")
      : "Your hold is empty.";
    $("sale-note").textContent = p.cargo.length
      ? "Every catch has a place at the market."
      : "The sea has plenty more to offer.";
    $("sell").disabled = !p.cargo.length;
    $("sell-value").textContent = "◈ " + total.toLocaleString();
    for (const b of document.querySelectorAll("[data-tab]"))
      b.setAttribute("aria-selected", String(b.dataset.tab === harborTab));
    $("harbor-grid").setAttribute("aria-labelledby", "tab-" + harborTab);
    const grid = $("harbor-grid");
    grid.replaceChildren();
    if (harborTab === "refit") {
      for (const u of D.upgrades) {
        const level = p.upgrades[u.id],
          card = el("article", "upgrade-card"),
          title = el("div", "upgrade-title"),
          text = el("div"),
          pips = el("div", "upgrade-pips");
        for (let i = 0; i < u.max; i++)
          pips.append(el("i", i < level ? "on" : ""));
        text.append(el("h3", "", u.name), pips);
        title.append(el("div", "upgrade-symbol", symbols[u.id]), text);
        card.append(title, el("p", "", u.desc));
        const button = el("button"),
          cost = game.upgradeCost(u.id);
        button.append(
          el(
            "b",
            "",
            cost ? "Upgrade · level " + (level + 1) : "Fully upgraded",
          ),
          el("span", "", cost ? "◈ " + cost : "✓"),
        );
        button.disabled = !cost || p.coins < cost;
        button.setAttribute(
          "aria-label",
          cost
            ? "Upgrade " + u.name + " for " + cost + " coins"
            : u.name + " fully upgraded",
        );
        button.onclick = () => result(game.upgrade(u.id));
        card.append(button);
        grid.append(card);
      }
      const card = el("article", "upgrade-card");
      card.append(
        el("div", "upgrade-symbol", "✧"),
        el("h3", "", "Bright bait"),
        el(
          "p",
          "",
          "Five casts with a better chance of an unusual catch. Toggle B before casting.",
        ),
      );
      const b = el("button");
      b.append(el("b", "", "Restock · 5 bait"), el("span", "", "◈ 45"));
      b.disabled = p.coins < 45;
      b.onclick = () => result(game.buyBait());
      card.append(b);
      grid.append(card);
    } else if (harborTab === "charts") {
      for (const r of D.regions) {
        const card = el("article", "chart-card"),
          can = el("canvas"),
          index = D.regions.indexOf(r);
        can.width = 360;
        can.height = 130;
        drawRegionCard(can, r);
        const visited = p.visited.includes(index),
          current = p.region === index;
        card.append(
          can,
          el("h3", "", r.name),
          el("p", "", r.subtitle),
          el(
            "small",
            "",
            visited
              ? "Charted waters"
              : r.need +
                  " species discovered · " +
                  Math.min(game.metric("species"), r.need) +
                  " / " +
                  r.need,
          ),
        );
        const b = el("button");
        b.append(
          el(
            "b",
            "",
            current
              ? "Currently here"
              : visited
                ? "Set sail"
                : "Buy chart & set sail",
          ),
          el("span", "", current ? "✓" : visited ? "→" : "◈ " + r.cost),
        );
        b.disabled =
          current ||
          (!visited && (p.coins < r.cost || game.metric("species") < r.need));
        b.setAttribute(
          "aria-label",
          (visited ? "Sail to " : "Unlock chart for ") + r.name,
        );
        b.onclick = () => {
          const q = game.travel(index);
          if (q.ok) {
            events();
            save();
            renderHarbor();
            hud();
          } else $("harbor-message").textContent = q.reason;
        };
        card.append(b);
        grid.append(card);
      }
    } else
      for (const coat of D.coats) {
        const card = el(
            "article",
            "paint-card" + (p.coat === coat.id ? " selected" : ""),
          ),
          can = el("canvas");
        can.width = 320;
        can.height = 130;
        const c = can.getContext("2d");
        root.TideRender.boat(c, 160, 60, -Math.PI / 2, 0, coat.color, 0, 1.15);
        card.append(can, el("h3", "", coat.name));
        const owned = p.coats.includes(coat.id),
          b = el("button");
        b.append(
          el(
            "b",
            "",
            p.coat === coat.id ? "Equipped" : owned ? "Equip" : "Paint hull",
          ),
          el(
            "span",
            "",
            owned ? (p.coat === coat.id ? "✓" : "→") : "◈ " + coat.cost,
          ),
        );
        b.disabled = p.coat === coat.id || (!owned && p.coins < coat.cost);
        b.setAttribute("aria-label", (owned ? "Equip " : "Buy ") + coat.name);
        b.onclick = () => result(game.coat(coat.id));
        card.append(b);
        grid.append(card);
      }
    $("harbor-message").textContent =
      harborTab === "charts"
        ? "Each chart opens a different sea with twelve new species. Buy once; travel freely after."
        : harborTab === "paint"
          ? "A fresh coat of paint. All colors are cosmetic."
          : "Rod upgrades widen your reel window. Braided line forgives mistakes. Cargo racks make longer trips possible.";
  }
  function drawRegionCard(canvas, r) {
    const c = canvas.getContext("2d"),
      w = canvas.width,
      h = canvas.height,
      g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, r.sea[0]);
    g.addColorStop(1, r.sea[2]);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const rand = W.rng(D.regions.indexOf(r) * 194 + 99);
    for (let i = 0; i < 5; i++) {
      const x = rand() * w,
        y = rand() * h;
      c.fillStyle = r.edge;
      c.beginPath();
      c.ellipse(
        x,
        y,
        23 + rand() * 50,
        15 + rand() * 26,
        rand(),
        0,
        Math.PI * 2,
      );
      c.fill();
      c.fillStyle = r.land;
      c.beginPath();
      c.ellipse(x, y, 20 + rand() * 36, 12 + rand() * 18, 0.1, 0, Math.PI * 2);
      c.fill();
    }
    root.TideRender.boat(c, w * 0.6, h * 0.65, -0.3, 0, "#d8b583", 0, 0.5);
  }
  function renderGuide() {
    const filter = $("guide-region").value,
      grid = $("fish-grid");
    grid.replaceChildren();
    $("guide-count").textContent =
      game.metric("species") + " / 48 SPECIES DISCOVERED";
    for (const f of D.fish.filter(
      (f) => filter === "all" || f.region === filter,
    )) {
      const known = game.profile.collection[f.id],
        card = el("article", "fish-entry" + (!known ? " unknown" : "")),
        can = el("canvas");
      can.width = 190;
      can.height = 125;
      root.TideRender.portrait(can, f, "standard", !!known);
      card.style.setProperty("--fish-color", D.rarity[f.tier].color);
      card.append(
        can,
        el("h3", "", known ? f.name : "Undiscovered"),
        el(
          "span",
          "fish-rarity",
          known
            ? D.rarity[f.tier].name.toUpperCase()
            : D.regions.find((r) => r.id === f.region).name.toUpperCase(),
        ),
        el(
          "p",
          "",
          known ? f.lore : "A shape still waiting below the surface.",
        ),
      );
      if (known)
        card.append(
          el(
            "small",
            "",
            known.count +
              " LANDED · BEST " +
              known.best.toFixed(2) +
              " kg" +
              (known.perfect ? " · PERFECT" : ""),
          ),
        );
      grid.append(card);
    }
  }
  function renderCargo() {
    const p = game.profile,
      grid = $("cargo-grid");
    grid.replaceChildren();
    $("cargo-title").textContent = p.cargo.length
      ? "A good day on the water."
      : "Room for one more.";
    $("cargo-capacity").textContent =
      p.cargo.length + " / " + game.capacity + " SPACES";
    $("cargo-total").textContent =
      "◈ " + p.cargo.reduce((n, c) => n + c.value, 0).toLocaleString();
    if (!p.cargo.length)
      grid.append(
        el(
          "p",
          "empty-hold",
          "Your hold is empty. Look for ripples, cast a line, and bring something home.",
        ),
      );
    for (const q of p.cargo) {
      const f = D.fishById[q.fish],
        card = el("article", "cargo-item"),
        can = el("canvas");
      can.width = 220;
      can.height = 110;
      root.TideRender.portrait(can, f, q.variant);
      card.append(can, el("h3", "", f.name));
      const row = el("div");
      row.append(
        el("span", "", q.weight.toFixed(2) + " kg"),
        el("b", "", "◈ " + q.value),
      );
      card.append(
        row,
        el(
          "small",
          "",
          [
            q.perfect ? "Perfect catch" : "",
            q.variant === "standard" ? "" : q.variant + " variant",
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      grid.append(card);
    }
    $("cargo-market").firstChild.nodeValue = game.docked
      ? "Visit the fish market "
      : "Tow back to harbor ";
  }
  $("play").onclick = play;
  $("menu-guide").onclick = () => open("guide");
  $("menu-settings").onclick = () => open("settings");
  $("menu-button").onclick = () => open("pause");
  $("guide-open").onclick = () => open("guide");
  $("cargo-open").onclick = () => open("cargo");
  $("map-open").onclick = () => open("atlas");
  $("settings-open").onclick = () => open("settings");
  $("resume").onclick = () => close("pause");
  $("save-menu").onclick = menu;
  $("pause-settings").onclick = () => open("settings");
  $("interact-button").onclick = interact;
  $("bait-button").onclick = () => {
    game.toggleBait();
    events();
    save();
    hud();
  };
  $("lantern-button").onclick = () => {
    game.lantern = !game.lantern;
    hud();
  };
  $("release-line").onclick = () => {
    game.cancelFishing();
    events();
    lastHud = 0;
  };
  $("guide-region").onchange = renderGuide;
  $("cargo-market").onclick = () => {
    close("cargo");
    if (!game.docked) returnHome();
    open("harbor");
  };
  $("sell").onclick = () => {
    const q = game.sell();
    if (q.ok) {
      events();
      save();
      renderHarbor();
      hud();
    } else $("harbor-message").textContent = q.reason;
  };
  for (const b of document.querySelectorAll("[data-close]"))
    b.onclick = () => close(b.dataset.close);
  for (const b of document.querySelectorAll("[data-tab]"))
    b.onclick = () => {
      harborTab = b.dataset.tab;
      renderHarbor();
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
  $("sound").onchange = () => {
    settings.sound = $("sound").checked;
    preferences();
    save();
    if (settings.sound) A.play("cast");
  };
  $("ambience").onchange = () => {
    settings.ambience = $("ambience").checked;
    preferences();
    save();
  };
  $("reduced").onchange = () => {
    settings.reduced = $("reduced").checked;
    preferences();
    save();
  };
  $("reel-panel")
    .querySelector(".reel-track")
    .addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      reelPointer = true;
    });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    $("reel-panel")
      .querySelector(".reel-track")
      .addEventListener(event, () => (reelPointer = false));
  $("cast-button").addEventListener("click", (e) => {
    if (e.detail === 0) action();
  });
  $("cast-button").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if ($("cast-button").disabled) return;
    $("cast-button").setPointerCapture(e.pointerId);
    reelPointer = true;
    action();
  });
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
    $("cast-button").addEventListener(ev, () => (reelPointer = false));
  $("sea").addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !playing) return;
    reelPointer = true;
    action();
  });
  window.addEventListener("pointerup", () => (reelPointer = false));
  window.addEventListener("pointercancel", () => (reelPointer = false));
  for (const b of document.querySelectorAll("[data-move]")) {
    const dir = b.dataset.move,
      move = (on) => {
        if (dir === "left") touch.x = on ? -1 : 0;
        if (dir === "right") touch.x = on ? 1 : 0;
        if (dir === "up") touch.y = on ? -1 : 0;
        if (dir === "down") touch.y = on ? 1 : 0;
      };
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      move(true);
    });
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(ev, () => move(false));
  }
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (!playing) {
      if (e.code === "Enter") {
        e.preventDefault();
        play();
      }
      return;
    }
    if (
      ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
        e.code,
      )
    )
      e.preventDefault();
    held.add(e.code);
    if (e.repeat) return;
    switch (e.code) {
      case "Space":
        action();
        break;
      case "KeyE":
        interact();
        break;
      case "KeyM":
        open("atlas");
        break;
      case "KeyI":
        open("cargo");
        break;
      case "KeyJ":
        open("guide");
        break;
      case "KeyB":
        game.toggleBait();
        events();
        save();
        hud();
        break;
      case "KeyF":
        game.lantern = !game.lantern;
        hud();
        break;
      case "Escape":
        e.preventDefault();
        open("pause");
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
  preferences();
  menu();
  let previous = performance.now();
  function frame(now) {
    const dt = Math.min(0.08, (now - previous) / 1000);
    previous = now;
    const paused =
      !playing || !!document.querySelector("dialog[open]") || document.hidden;
    if (!paused) {
      const input = {
        x:
          Number(held.has("KeyD") || held.has("ArrowRight")) -
          Number(held.has("KeyA") || held.has("ArrowLeft")) +
          touch.x,
        y:
          Number(held.has("KeyS") || held.has("ArrowDown")) -
          Number(held.has("KeyW") || held.has("ArrowUp")) +
          touch.y,
        reel:
          held.has("Space") ||
          held.has("KeyW") ||
          held.has("ArrowUp") ||
          reelPointer,
      };
      game.advance(dt, input);
      events();
      reelHud();
      if (held.has("KeyR") && game.phase === "sailing" && !game.docked) {
        returnHeld += dt;
        $("return-progress").hidden = false;
        $("return-fill").style.width = (returnHeld / 1.5) * 100 + "%";
        if (returnHeld >= 1.5) returnHome();
      } else {
        returnHeld = 0;
        $("return-progress").hidden = true;
      }
      if (now - lastSave > 12000) {
        save();
        lastSave = now;
      }
      if (now - lastHud > 100) {
        hud();
        lastHud = now;
      }
    } else {
      game.acc = 0;
      returnHeld = 0;
      $("return-progress").hidden = true;
    }
    renderer.render(
      game,
      dt,
      !playing,
      document.hidden || !!document.querySelector("dialog[open]"),
    );
    renderNotices();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  root.LowTide = {
    get game() {
      return game;
    },
    get playing() {
      return playing;
    },
    play,
    save,
    open,
    menu,
    returnHome,
  };
})(globalThis);
