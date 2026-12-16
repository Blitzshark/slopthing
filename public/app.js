(function (root) {
  "use strict";
  const D = root.RaidData,
    C = root.RaidCore,
    A = root.RaidAudio,
    $ = (id) => document.getElementById(id),
    KEY = "breach-field-v1";
  let profile = C.profile(),
    settings = {
      quality: "balanced",
      sensitivity: 1,
      fov: 74,
      sound: true,
      touch: matchMedia("(pointer:coarse)").matches,
      markers: true,
    },
    binds = { ...D.bindings },
    game = null,
    scene = null,
    ready = false,
    playing = false,
    aim = false,
    held = new Set(),
    pressed = false,
    capture = null,
    lastHUD = 0,
    lastStep = 0,
    toastTimer,
    hitTimer,
    damageTimer,
    feed = [],
    touch = { x: 0, z: 0, jump: false },
    drag = null;
  for (const key of [KEY, KEY + "-backup"])
    try {
      const raw = JSON.parse(localStorage.getItem(key));
      if (raw?.version === 1) {
        profile = C.profile(raw.profile);
        if (raw.settings) settings = { ...settings, ...raw.settings };
        for (const k of Object.keys(binds))
          if (
            typeof raw.binds?.[k] === "string" &&
            /^[A-Za-z0-9]{2,24}$/.test(raw.binds[k])
          )
            binds[k] = raw.binds[k];
        break;
      }
    } catch {}
  settings.quality = ["high", "balanced", "low"].includes(settings.quality)
    ? settings.quality
    : "balanced";
  settings.fov = C.clamp(Number(settings.fov) || 74, 65, 95);
  settings.sensitivity = C.clamp(Number(settings.sensitivity) || 1, 0.3, 2);
  function el(tag, cls = "", text = "") {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    return n;
  }
  function save() {
    try {
      const value = JSON.stringify({ version: 1, profile, settings, binds }),
        old = localStorage.getItem(KEY);
      if (old) {
        try {
          const p = JSON.parse(old);
          if (p.version === 1) localStorage.setItem(KEY + "-backup", old);
        } catch {}
      }
      localStorage.setItem(KEY, value);
      $("save-status").textContent = "SINGLE PLAYER · OFFLINE · SAVED LOCALLY";
    } catch {
      $("save-status").textContent = "STORAGE UNAVAILABLE · SESSION ONLY";
    }
  }
  function label(code) {
    return (
      {
        Mouse0: "LMB",
        Mouse1: "MMB",
        Mouse2: "RMB",
        Mouse3: "MOUSE 4",
        Mouse4: "MOUSE 5",
        ShiftLeft: "SHIFT",
        ShiftRight: "R SHIFT",
        ControlLeft: "CTRL",
        AltLeft: "ALT",
        Space: "SPACE",
        ArrowUp: "UP",
        ArrowDown: "DOWN",
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
      }[code] || code.replace(/^Key|^Digit/, "").toUpperCase()
    );
  }
  function down(action) {
    return held.has(binds[action]);
  }
  function clear() {
    held.clear();
    pressed = false;
    touch = { x: 0, z: 0, jump: false };
    drag = null;
  }
  function toast(text) {
    $("toast").hidden = false;
    $("toast").textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("toast").hidden = true), 4200);
  }
  function unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
    clear();
  }
  function lock() {
    if (
      !playing ||
      !ready ||
      settings.touch ||
      document.querySelector("dialog[open]")
    )
      return;
    try {
      const p = $("world").requestPointerLock();
      p?.catch(() => toast("Click the scene to enable mouse look."));
    } catch {
      toast("Click and drag to look, or enable mouse capture in your browser.");
    }
  }
  function open(id) {
    unlock();
    aim = false;
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    if (id === "settings") renderSettings();
    if (id === "armory") renderArmory();
    if (id === "credits") renderCredits();
    if (id === "map-dialog") renderMap();
    if (id === "pause")
      $("pause-detail").textContent = game
        ? game.contract.name +
          " · " +
          Math.floor(game.t / 60) +
          "m " +
          Math.floor(game.t % 60) +
          "s · " +
          game.kills +
          " eliminations"
        : "Your operation is paused.";
    $(id).showModal();
    save();
  }
  function close(id) {
    $(id).close();
    capture = null;
    clear();
  }
  function menu() {
    playing = false;
    aim = false;
    unlock();
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    $("menu").hidden = false;
    $("hud").hidden = true;
    scene?.clearRaid();
    if (scene) scene.game = null;
    game = null;
    renderMenu();
    save();
  }
  function renderMenu() {
    const list = $("contracts");
    list.replaceChildren();
    for (const [i, c] of D.contracts.entries()) {
      const b = el(
          "button",
          "contract" + (profile.selected === c.id ? " selected" : ""),
        ),
        text = el("div");
      b.append(el("span", "number", "0" + (i + 1)));
      text.append(el("b", "", c.name), el("small", "", c.area));
      b.append(text, el("span", "", "→"));
      b.onclick = () => {
        profile.selected = c.id;
        renderMenu();
        save();
      };
      list.append(b);
    }
    const c = D.contracts.find((c) => c.id === profile.selected);
    $("op-area").textContent = c.area;
    $("op-name").textContent = c.name;
    $("op-brief").textContent = c.brief;
    $("op-type").textContent = c.type;
    $("op-reward").textContent =
      "+" +
      Math.round(c.reward * D.difficulties[profile.difficulty].reward) +
      " CR";
    $("difficulty").value = profile.difficulty;
    $("career-summary").textContent =
      profile.credits.toLocaleString() +
      " CR · " +
      profile.stats.extractions +
      " EXTRACTIONS";
    const loadout = $("loadout");
    loadout.replaceChildren();
    for (const w of D.weapons.filter((w) => w.id !== "pistol")) {
      const own = profile.unlocked.includes(w.id),
        b = el(
          "button",
          "loadout-item" + (profile.primary === w.id ? " selected" : ""),
        );
      b.append(
        el("small", "", own ? "PRIMARY" : w.unlock + " CR"),
        el("b", "", w.name),
      );
      b.onclick = () => {
        if (own) {
          profile.primary = w.id;
          renderMenu();
          save();
        } else open("armory");
      };
      loadout.append(b);
    }
    if (scene?.ready && !playing) scene.preview(c.map, c.light);
  }
  function deploy() {
    if (!ready) return;
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    game = new C.Raid(profile, profile.selected, profile.difficulty);
    scene.attach(game);
    playing = true;
    aim = false;
    $("menu").hidden = true;
    $("hud").hidden = false;
    feed = [];
    clear();
    A.unlock();
    A.set(settings.sound);
    hud();
    lock();
  }
  function renderArmory() {
    $("credits-balance").textContent = profile.credits.toLocaleString() + " CR";
    const list = $("armory-weapons");
    list.replaceChildren();
    for (const w of D.weapons) {
      const own = profile.unlocked.includes(w.id),
        card = el(
          "article",
          "card" + (profile.primary === w.id ? " selected" : ""),
        );
      card.append(
        el("small", "", w.label),
        el("h3", "", w.name),
        el("p", "", w.desc),
      );
      const b = el(
        "button",
        "",
        own
          ? w.id === "pistol"
            ? "Always equipped"
            : profile.primary === w.id
              ? "Equipped"
              : "Equip primary"
          : "Unlock · " + w.unlock + " CR",
      );
      b.disabled = w.id === "pistol" || (!own && profile.credits < w.unlock);
      b.onclick = () => {
        if (own) profile.primary = w.id;
        else if (C.purchase(profile, w.id)) {
          profile.primary = w.id;
          A.play("loot");
        }
        renderArmory();
        renderMenu();
        save();
      };
      card.append(b);
      list.append(card);
    }
    const upgrades = $("upgrades");
    upgrades.replaceChildren();
    for (const u of D.upgrades) {
      const level = profile.upgrades[u.id],
        card = el("article", "card");
      card.append(
        el("small", "", "LEVEL " + level + " / " + u.max),
        el("h3", "", u.name),
        el("p", "", u.desc),
      );
      const b = el(
        "button",
        "",
        level >= u.max
          ? "Completed"
          : "Upgrade · " + u.cost * (level + 1) + " CR",
      );
      b.disabled = level >= u.max || profile.credits < u.cost * (level + 1);
      b.onclick = () => {
        if (C.purchase(profile, u.id)) A.play("loot");
        renderArmory();
        renderMenu();
        save();
      };
      card.append(b);
      upgrades.append(card);
    }
  }
  const names = {
    forward: "Move forward",
    back: "Move backward",
    left: "Strafe left",
    right: "Strafe right",
    sprint: "Sprint",
    crouch: "Crouch / slide",
    jump: "Jump",
    interact: "Interact / extract",
    reload: "Reload",
    inspect: "Inspect weapon",
    grenade: "Throw grenade",
    heal: "Use medkit",
    leanLeft: "Lean left",
    leanRight: "Lean right",
    fire: "Fire",
    aim: "Toggle aim",
    map: "Tactical map",
    flashlight: "Flashlight",
  };
  function renderSettings() {
    for (const id of ["quality", "sensitivity", "fov"])
      $(id).value = settings[id];
    for (const id of ["sound", "touch", "markers"])
      $(id).checked = !!settings[id];
    const list = $("bindings");
    list.replaceChildren();
    for (const [action, code] of Object.entries(binds)) {
      const row = el("div", "bind-row"),
        b = el(
          "button",
          capture === action ? "capturing" : "",
          capture === action ? "PRESS A KEY" : label(code),
        );
      row.append(el("span", "", names[action] || action), b);
      b.onclick = () => {
        capture = action;
        renderSettings();
      };
      list.append(row);
    }
  }
  function bind(code) {
    if (!capture) return;
    const action = capture,
      old = binds[action];
    for (const k of Object.keys(binds))
      if (k !== action && binds[k] === code) binds[k] = old;
    binds[action] = code;
    capture = null;
    clear();
    renderSettings();
    save();
  }
  function preferences() {
    A.set(settings.sound);
    $("touch-controls").hidden = !settings.touch;
    document.body.classList.toggle("touch", !!settings.touch);
    if (scene) {
      scene.settings = settings;
      scene.renderer.shadowMap.needsUpdate = true;
    }
    save();
  }
  function renderCredits() {
    const target = $("credits-content");
    target.replaceChildren();
    const groups = [
      {
        name: "Poly Haven terrain scans",
        copy: "Grass, dirt, sand, gravel and rock scans, plus a fir extracted from the Poly Haven Pine Forest scene. CC0. Used in three distinct battlefield environments.",
        url: "https://polyhaven.com",
        files: ["terrain-polyhaven.txt", "forest-polyhaven.txt", "CC0-1.0.txt"],
      },
      {
        name: "Kammertonus / Babylon.js Assets",
        copy: "Modular building detail models, used in the outpost and industrial compounds. Artist attribution preserved; distributed under the Babylon.js Assets CC BY 4.0 license.",
        url: "https://github.com/BabylonJS/Assets/tree/master/meshes/Buildings",
        files: ["buildings-author.txt", "CC-BY-4.0.txt"],
      },
      {
        name: "J-Toastie / supplied FPS pack",
        copy: "AKM and Glock 19 models, arms and authored idle, firing and reload clips, plus the Mossberg 590 and M939 military truck. Supplied by the game owner in the earlier uploads. Materials and camera presentation adjusted. The shotgun pump and reload poses are animated locally.",
        url: "https://poly.pizza/u/J-Toastie",
        files: ["owner-supplied-fps.txt"],
      },
      {
        name: "Cesium",
        copy: "Cesium Man rig, texture and walk animation. CC BY 4.0. Body rig and walk animation adapted with a replacement helmet, cloth material, tactical equipment and procedural aiming and death poses. Original source branding is removed.",
        url: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan",
        files: ["operator-source.md", "CC-BY-4.0.txt"],
      },
      {
        name: "Gary Hsu / glTF Sample Assets",
        copy: "Flight Helmet model and PBR textures. CC0. Textures resized to 512px WebP; display stand removed and helmet fitted to the combat characters.",
        url: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/FlightHelmet",
        files: ["helmet-source.md", "CC0-1.0.txt"],
      },
      {
        name: "Poly Haven / HDRI Haven",
        copy: "Venice Sunset HDR environment. CC0. Converted to a filtered environment map locally for lighting and reflections.",
        url: "https://polyhaven.com/a/venice_sunset",
        files: ["polyhaven.txt"],
      },
      {
        name: "Babylon.js Assets contributors",
        copy: "Barrel model, CC BY 4.0, scaled and used as field cover.",
        url: "https://github.com/BabylonJS/Assets",
        files: [],
      },
      {
        name: "Three.js / three-mesh-bvh",
        copy: "Rendering, skeletal animation, postprocessing and accelerated geometry queries. MIT licenses.",
        url: "https://threejs.org",
        files: ["three-mit.txt", "three-mesh-bvh.txt"],
      },
    ];
    for (const g of groups) {
      const row = el("section");
      row.append(el("h3", "", g.name), el("p", "", g.copy));
      const a = el("a", "", g.url);
      a.href = g.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      row.append(a);
      for (const file of g.files) {
        const details = el("details"),
          s = el("summary", "", "License / source: " + file);
        details.append(
          s,
          el(
            "pre",
            "",
            root.RAID_LICENSES?.[file] || "Included in the repository.",
          ),
        );
        row.append(details);
      }
      target.append(row);
    }
  }
  function renderMap() {
    if (!game) return;
    $("map-dialog").querySelector("h2").textContent = game.map.name;
    const can = $("map-canvas"),
      c = can.getContext("2d"),
      sx = can.width / (game.map.bounds.x1 - game.map.bounds.x0 + 4),
      sy = can.height / (game.map.bounds.z1 - game.map.bounds.z0 + 4),
      x = (v) => (v - game.map.bounds.x0 + 2) * sx,
      z = (v) => (v - game.map.bounds.z0 + 2) * sy;
    c.fillStyle = "#132126";
    c.fillRect(0, 0, can.width, can.height);
    c.strokeStyle = "#53695c24";
    c.lineWidth = 1;
    for (let i = -30; i <= 30; i += 5) {
      c.beginPath();
      c.moveTo(x(i), 0);
      c.lineTo(x(i), can.height);
      c.stroke();
    }
    for (const w of game.walls) {
      if (w.destroyed) continue;
      c.fillStyle = w.kind === "curtain" ? "#655947" : "#485453";
      c.fillRect(x(w.x - w.w / 2), z(w.z - w.d / 2), w.w * sx, w.d * sy);
    }
    c.font = "13px monospace";
    c.textAlign = "center";
    for (const [i, o] of game.objectives.entries()) {
      if (o.done) continue;
      c.fillStyle = "#d7b77b";
      c.fillRect(x(o.x) - 5, z(o.z) - 5, 10, 10);
      c.fillText(String.fromCharCode(65 + i), x(o.x), z(o.z) - 12);
    }
    const ex = game.contract.extraction;
    c.strokeStyle = "#a6c3ac";
    c.lineWidth = 2;
    c.strokeRect(x(ex.x) - 13, z(ex.z) - 13, 26, 26);
    c.fillStyle = "#b9d1ba";
    c.fillText("EXTRACT", x(ex.x), z(ex.z) - 21);
    const p = game.player;
    c.save();
    c.translate(x(p.x), z(p.z));
    c.rotate(-p.yaw);
    c.fillStyle = "#eae9d3";
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(-6, 7);
    c.lineTo(0, 3);
    c.lineTo(6, 7);
    c.closePath();
    c.fill();
    c.restore();
  }
  function hud() {
    if (!game) return;
    const p = game.player,
      w = game.weapon;
    $("raid-title").textContent = game.contract.name.toUpperCase();
    $("raid-time").textContent =
      String(Math.floor(game.t / 60)).padStart(2, "0") +
      ":" +
      String(Math.floor(game.t % 60)).padStart(2, "0");
    const deg = ((((-p.yaw * 180) / Math.PI) % 360) + 360) % 360,
      dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    $("compass").textContent =
      dirs[Math.round(deg / 45) % 8] + " " + Math.round(deg) + "°";
    $("health-number").textContent = Math.ceil(p.health);
    $("health-fill").style.width = p.health + "%";
    $("armor-number").textContent = Math.ceil(p.armor);
    $("armor-fill").style.width = Math.min(100, (p.armor / 110) * 100) + "%";
    $("stamina-fill").style.width = p.stamina + "%";
    $("meds").textContent = label(binds.heal) + " · " + p.medkits + " MED";
    $("grenades").textContent =
      label(binds.grenade) + " · " + p.grenades + " FRAG";
    $("weapon-name").textContent = w.name.toUpperCase();
    $("ammo").textContent = game.mags[w.id];
    $("reserve").textContent = game.reserves[w.id];
    $("reload-label").textContent = game.reloadState
      ? "RELOADING"
      : game.mags[w.id] === 0
        ? "EMPTY · " + label(binds.reload) + " RELOAD"
        : label(binds.reload) + " RELOAD";
    $("slot-one").textContent =
      "1 " +
      D.weapons.find((w) => w.id === game.equipped[0]).name.toUpperCase();
    $("slot-two").textContent = "2 GLOCK 19";
    $("slot-one").className = game.slot === 0 ? "selected" : "";
    $("slot-two").className = game.slot === 1 ? "selected" : "";
    $("controls-line").textContent =
      label(binds.interact) +
      " INTERACT · " +
      label(binds.crouch) +
      " CROUCH / SLIDE · " +
      label(binds.leanLeft) +
      " / " +
      label(binds.leanRight) +
      " LEAN";
    const boss = game.enemies.find((e) => e.boss && e.hp > 0);
    $("boss-panel").hidden = !boss;
    if (boss) {
      $("boss-fill").style.width = (boss.hp / boss.maxHp) * 100 + "%";
      $("boss-phase").textContent = ["I", "II", "III"][boss.phase - 1];
    }
    const completed = game.objectives.filter((o) => o.done).length,
      alive = game.enemies.filter((e) => e.hp > 0).length;
    let objective;
    if (game.readyToExtract) objective = "Return to extraction";
    else if (boss) objective = "Neutralize the commander";
    else if (game.contract.id === "siege")
      objective = game.nextWaveAt
        ? "Regroup and collect supplies"
        : "Eliminate security squad " + game.wave;
    else
      objective =
        game.contract.id === "blackout"
          ? "Disable both relay stations"
          : "Recover both intelligence drives";
    $("objective-name").textContent = objective;
    $("objective-extra").textContent = game.readyToExtract
      ? "Reach the green marker. Interact and hold position."
      : game.contract.id === "siege"
        ? "SQUAD " + game.wave + " / 3 · " + alive + " HOSTILES REMAIN"
        : boss
          ? "Use cover. Watch the ground for incoming fire."
          : completed + " / " + game.objectives.length + " SECURED";
    $("objective-label").textContent = game.nextWaveAt
      ? "NEXT SQUAD IN " + Math.ceil(game.nextWaveAt - game.t) + "s"
      : "OBJECTIVE";
    $("extraction-ready").hidden = !game.readyToExtract;
    const t = game.target();
    $("interaction-prompt").hidden = !t || !!game.interaction;
    $("interact-key").textContent = label(binds.interact);
    $("interact-name").textContent = t?.name || "";
    $("look-hint").hidden =
      settings.touch ||
      document.pointerLockElement === $("world") ||
      !!document.querySelector("dialog[open]");
    const progress = game.interaction || game.healState;
    $("action-progress").hidden = !progress;
    if (progress) {
      $("action-label").textContent = game.interaction
        ? game.interaction.name
        : "Applying field dressing";
      const duration = game.interaction?.duration || 2;
      $("action-fill").style.width =
        C.clamp((game.t - progress.started) / duration, 0, 1) * 100 + "%";
    }
    document.body.classList.toggle("aiming", aim && !game.reloadState);
  }
  function markers() {
    const target = $("world-markers");
    target.replaceChildren();
    if (!settings.markers || !game || !scene?.ready) return;
    const list = game.readyToExtract
      ? [{ ...game.contract.extraction, icon: "→", kind: "extract" }]
      : game.objectives
          .filter((o) => !o.done)
          .map((o, i) => ({ ...o, icon: String.fromCharCode(65 + i) }));
    const boss = game.enemies.find((e) => e.boss && e.hp > 0);
    if (boss && !game.readyToExtract)
      list.push({ x: boss.x, z: boss.z, icon: "C" });
    for (const o of list) {
      const p = scene.project({
        x: o.x,
        y: game.floor(o.x, o.z) + 1.6,
        z: o.z,
      });
      if (!p.visible) continue;
      const m = el(
        "div",
        "world-marker" + (o.kind === "extract" ? " extract" : ""),
      );
      m.style.left = p.x + "px";
      m.style.top = p.y + "px";
      m.append(
        el("b", "", o.icon),
        el(
          "small",
          "",
          Math.round(Math.hypot(o.x - game.player.x, o.z - game.player.z)) +
            "m",
        ),
      );
      target.append(m);
    }
  }
  function events() {
    if (!game) return;
    for (const e of game.events) {
      scene.event(e);
      if (e.type === "fire") {
        const enemy = e.owner !== "player",
          at = e.origin,
          p = game.player,
          d = Math.hypot(at.x - p.x, at.z - p.z),
          pan = enemy
            ? C.clamp(
                ((at.x - p.x) * Math.cos(p.yaw) -
                  (at.z - p.z) * Math.sin(p.yaw)) /
                  Math.max(1, d),
                -1,
                1,
              )
            : 0;
        A.play(e.weapon, {
          volume: enemy ? C.clamp(1 - d / 55, 0.1, 0.65) : 0.7,
          pan,
        });
      } else if (e.type === "hit") {
        $("hit-marker").hidden = false;
        $("hit-marker").className = e.head ? "head" : "";
        clearTimeout(hitTimer);
        hitTimer = setTimeout(() => ($("hit-marker").hidden = true), 150);
        A.play("hit");
      } else if (e.type === "hurt") {
        document.body.classList.add("hurt");
        clearTimeout(damageTimer);
        damageTimer = setTimeout(
          () => document.body.classList.remove("hurt"),
          250,
        );
      } else if (e.type === "kill") {
        feed.push({
          text: e.boss
            ? "COMMANDER ELIMINATED"
            : e.head
              ? "HEADSHOT · OPERATOR ELIMINATED"
              : "OPERATOR ELIMINATED",
          until: performance.now() + 3300,
        });
      } else if (e.type === "reload") A.play("reload");
      else if (e.type === "impact" && !e.enemy)
        A.play("impact", { volume: 0.12 });
      else if (e.type === "explosion") A.play("explosion", { volume: 0.8 });
      else if (e.type === "warning") A.play("warning");
      else if (e.type === "loot") {
        toast(
          {
            ammo: "Ammunition recovered.",
            armor: "Armor replenished.",
            medkit: "Field medkit recovered.",
          }[e.kind],
        );
        A.play("loot");
      } else if (e.type === "objective") {
        toast(e.name + " secured.");
        A.play("loot");
      } else if (e.type === "boss") toast("Enemy commander located.");
      else if (e.type === "phase")
        toast(
          e.phase === 2
            ? "Heavy armor deployed. Flank the commander."
            : "Armor breached. Keep moving.",
        );
      else if (e.type === "squad" && game.wave > 1)
        toast("Security squad " + game.wave + " incoming.");
      else if (e.type === "extraction")
        toast("Commander down. Extraction is available.");
      else if (e.type === "result") {
        showResult(e);
        save();
      }
    }
    game.events = [];
  }
  function showResult(r) {
    unlock();
    aim = false;
    $("result-tag").textContent = r.success
      ? "OPERATION COMPLETE"
      : "OPERATION FAILED";
    $("result-title").textContent = r.success ? "Extracted." : "Lost contact.";
    $("result-copy").textContent = r.success
      ? "Objective secured. Your earnings have been added to the armory."
      : "Your career progress is safe. Refit and try a different route.";
    const stats = $("result-stats");
    stats.replaceChildren();
    for (const [value, name] of [
      [r.kills, "ELIMINATIONS"],
      [
        Math.floor(r.time / 60) + ":" + String(r.time % 60).padStart(2, "0"),
        "TIME",
      ],
      [r.accuracy + "%", "ACCURACY"],
      ["+" + r.reward, "CREDITS"],
    ]) {
      const div = el("div");
      div.append(el("b", "", String(value)), el("small", "", name));
      stats.append(div);
    }
    for (const d of document.querySelectorAll("dialog[open]")) d.close();
    $("result").showModal();
  }
  function action(name) {
    if (!playing || !game || game.status !== "active") return;
    if (name === "flashlight") {
      game.player.flashlight = !game.player.flashlight;
      return;
    }
    if (name === "aim") {
      aim = !aim;
      game.inspectUntil = 0;
      return;
    }
    if (name === "reload") {
      aim = false;
      game.reload();
    } else if (name === "interact") game.interact();
    else if (name === "inspect") {
      aim = false;
      game.inspect();
    } else if (name === "grenade") game.throwGrenade();
    else if (name === "heal") {
      aim = false;
      if (!game.heal())
        toast(
          game.player.medkits
            ? "Health is already full."
            : "No medkits remaining.",
        );
    } else if (name === "map") open("map-dialog");
    else if (name === "fire") pressed = true;
  }
  function process(code, repeated) {
    held.add(code);
    if (repeated) return;
    const name = Object.keys(binds).find((k) => binds[k] === code);
    if (name) action(name);
  }
  window.addEventListener("keydown", (e) => {
    if (capture) {
      e.preventDefault();
      if (e.code === "Escape") {
        capture = null;
        renderSettings();
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey) bind(e.code);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector("dialog[open]")) return;
    if (e.code === "Escape" && playing && game?.status === "active") {
      e.preventDefault();
      open("pause");
      return;
    }
    if (!playing) return;
    if (
      ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
        e.code,
      )
    )
      e.preventDefault();
    if (e.code === "Digit1" || e.code === "Digit2") {
      aim = false;
      game.select(e.code === "Digit1" ? 0 : 1);
      return;
    }
    process(e.code, e.repeat);
  });
  window.addEventListener("keyup", (e) => held.delete(e.code));
  window.addEventListener(
    "mousedown",
    (e) => {
      if (capture) {
        e.preventDefault();
        bind("Mouse" + e.button);
      }
    },
    true,
  );
  window.addEventListener("mouseup", (e) => held.delete("Mouse" + e.button));
  $("world").addEventListener("pointerdown", (e) => {
    if (!playing || document.querySelector("dialog[open]")) return;
    if (e.pointerType === "touch") {
      drag = { x: e.clientX, y: e.clientY };
      return;
    }
    if (document.pointerLockElement !== $("world")) {
      lock();
      if (!document.pointerLockElement) drag = { x: e.clientX, y: e.clientY };
      return;
    }
    process("Mouse" + e.button, false);
  });
  $("world").addEventListener("contextmenu", (e) => e.preventDefault());
  $("world").addEventListener("auxclick", (e) => e.preventDefault());
  window.addEventListener("mousemove", (e) => {
    if (
      !playing ||
      !game ||
      document.querySelector("dialog[open]") ||
      document.pointerLockElement !== $("world")
    )
      return;
    game.player.yaw -= e.movementX * 0.002 * settings.sensitivity;
    game.player.pitch = C.clamp(
      game.player.pitch - e.movementY * 0.002 * settings.sensitivity,
      -1.4,
      1.4,
    );
  });
  $("world").addEventListener("pointermove", (e) => {
    if (!drag || !game || document.pointerLockElement === $("world")) return;
    game.player.yaw -= (e.clientX - drag.x) * 0.004;
    game.player.pitch = C.clamp(
      game.player.pitch - (e.clientY - drag.y) * 0.004,
      -1.4,
      1.4,
    );
    drag = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener("pointerup", () => (drag = null));
  window.addEventListener("blur", () => {
    clear();
    save();
  });
  document.addEventListener("visibilitychange", () => {
    clear();
    A.suspend(document.hidden);
    save();
  });
  window.addEventListener("pagehide", save);
  $("deploy").onclick = deploy;
  $("settings-open").onclick = () => open("settings");
  $("credits-open").onclick = () => open("credits");
  $("armory-open").onclick = () => open("armory");
  $("pause-open").onclick = () => open("pause");
  $("pause-settings").onclick = () => open("settings");
  $("resume").onclick = () => {
    close("pause");
    lock();
  };
  $("abandon").onclick = () => {
    game.finish(false);
    events();
  };
  $("return-menu").onclick = menu;
  $("result").addEventListener("cancel", (e) => {
    e.preventDefault();
    menu();
  });
  $("difficulty").onchange = () => {
    profile.difficulty = $("difficulty").value;
    renderMenu();
    save();
  };
  for (const b of document.querySelectorAll("[data-close]"))
    b.onclick = () => close(b.dataset.close);
  for (const d of document.querySelectorAll("dialog"))
    d.addEventListener("close", () => {
      capture = null;
      clear();
    });
  $("reset-binds").onclick = () => {
    binds = { ...D.bindings };
    capture = null;
    renderSettings();
    save();
  };
  for (const id of ["quality", "sensitivity", "fov"])
    $(id).onchange = () => {
      settings[id] = id === "quality" ? $(id).value : Number($(id).value);
      preferences();
    };
  for (const id of ["sound", "touch", "markers"])
    $(id).onchange = () => {
      settings[id] = $(id).checked;
      preferences();
    };
  for (const b of document.querySelectorAll("[data-move]")) {
    const a = b.dataset.move;
    b.onpointerdown = (e) => {
      e.preventDefault();
      if (a === "forward") touch.z = 1;
      if (a === "back") touch.z = -1;
      if (a === "left") touch.x = -1;
      if (a === "right") touch.x = 1;
      b.setPointerCapture(e.pointerId);
    };
    b.onpointerup = b.onpointercancel = () => {
      if (a === "forward" || a === "back") touch.z = 0;
      else touch.x = 0;
    };
  }
  $("touch-fire").onpointerdown = (e) => {
    e.preventDefault();
    held.add(binds.fire);
    pressed = true;
    e.target.setPointerCapture(e.pointerId);
  };
  $("touch-fire").onpointerup = $("touch-fire").onpointercancel = () =>
    held.delete(binds.fire);
  $("touch-aim").onclick = () => action("aim");
  $("touch-use").onclick = () => action("interact");
  $("touch-reload").onclick = () => action("reload");
  $("touch-jump").onpointerdown = (e) => {
    touch.jump = true;
    e.target.setPointerCapture(e.pointerId);
  };
  $("touch-jump").onpointerup = $("touch-jump").onpointercancel = () =>
    (touch.jump = false);
  try {
    scene = new root.Raid3D.RaidScene($("world"), settings, (v) => {
      $("asset-fill").style.width = v * 100 + "%";
      $("asset-copy").textContent =
        "Preparing equipment · " + Math.round(v * 100) + "%";
    });
    scene.pending
      .then(() => {
        ready = true;
        $("deploy").disabled = false;
        $("deploy").firstElementChild.textContent = "Deploy";
        $("asset-copy").textContent =
          "Ready · all assets included for offline play";
        renderMenu();
      })
      .catch((e) => {
        $("asset-copy").textContent = "Could not prepare assets: " + e.message;
        console.error(e);
      });
  } catch (e) {
    $("asset-copy").textContent =
      "WebGL 2 is required. Enable hardware acceleration and reload.";
    console.error(e);
  }
  renderMenu();
  preferences();
  let previous = performance.now();
  function frame(now) {
    const dt = Math.min(0.08, (now - previous) / 1000);
    previous = now;
    const paused =
      document.hidden || !!document.querySelector("dialog[open]") || !playing;
    const run = game && game.status === "active" && !paused;
    if (run) {
      const x =
          Number(down("right") || held.has("ArrowRight")) -
          Number(down("left") || held.has("ArrowLeft")) +
          touch.x,
        z =
          Number(down("forward") || held.has("ArrowUp")) -
          Number(down("back") || held.has("ArrowDown")) +
          touch.z;
      game.aim = aim;
      if (pressed || down("fire")) game.fire(pressed);
      pressed = false;
      game.advance(dt, {
        x,
        z,
        aim,
        sprint: down("sprint"),
        crouch: down("crouch"),
        jump: down("jump") || touch.jump,
        lean: Number(down("leanRight")) - Number(down("leanLeft")),
      });
      if (
        now - lastStep > (game.player.sprinting ? 310 : 500) &&
        Math.hypot(game.player.vx, game.player.vz) > 1 &&
        game.player.grounded
      ) {
        lastStep = now;
        A.play("step", { volume: 0.3 });
      }
      if (now - lastHUD > 100) {
        hud();
        lastHUD = now;
      }
    } else if (game) game.acc = 0;
    if (game?.events.length) events();
    if (scene)
      scene.render(dt, { playing, paused, aim: aim && !game?.reloadState });
    if (playing && scene?.ready) markers();
    feed = feed.filter((f) => f.until > now).slice(-3);
    const sig = feed.map((f) => f.text).join("|");
    if ($("kill-feed").dataset.key !== sig) {
      $("kill-feed").dataset.key = sig;
      $("kill-feed").replaceChildren(...feed.map((f) => el("div", "", f.text)));
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  root.BREACH = {
    get game() {
      return game;
    },
    get profile() {
      return profile;
    },
    get settings() {
      return settings;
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
    deploy,
    menu,
    open,
    save,
  };
})(globalThis);
