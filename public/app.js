(function (root) {
  "use strict";
  const R = root.DeepRules,
    A = root.DeepAudio,
    $ = (id) => document.getElementById(id),
    SAVE = "deep-cut-save-v1",
    BACKUP = SAVE + "-backup";
  let profile = R.blankProfile(),
    run = null,
    playing = false,
    busy = false,
    job = 0,
    controller = null,
    connection = { ready: false, present: false },
    shopTab = "maps",
    toastTimer = 0,
    resultTimer = 0,
    resultHide = 0,
    saveAvailable = true;
  function validEnvelope(raw) {
    if (!raw || raw.version !== 1 || !raw.profile || raw.profile.version !== 1)
      return null;
    const p = R.sanitizeProfile(raw.profile),
      r = raw.run === null ? null : R.restoreRun(raw.run);
    if (raw.run !== null && !r) return null;
    return { profile: p, run: r };
  }
  for (const key of [SAVE, BACKUP]) {
    try {
      const s = validEnvelope(JSON.parse(localStorage.getItem(key)));
      if (s) {
        profile = s.profile;
        run = s.run;
        break;
      }
    } catch {}
  }
  const scene = new root.DeepScenery.Scene($("world"));
  function save() {
    try {
      const next = JSON.stringify({ version: 1, profile, run });
      const previous = localStorage.getItem(SAVE);
      if (previous) {
        let valid = false;
        try {
          valid = !!validEnvelope(JSON.parse(previous));
        } catch {}
        if (valid) localStorage.setItem(BACKUP, previous);
      }
      localStorage.setItem(SAVE, next);
      saveAvailable = true;
    } catch {
      saveAvailable = false;
    }
    $("storage-status").textContent = saveAvailable
      ? "SAVED ON THIS DEVICE"
      : "SESSION ONLY · STORAGE UNAVAILABLE";
    return saveAvailable;
  }
  function applyPreferences() {
    document.body.dataset.theme = profile.equipped.themes;
    const reduced =
      profile.settings.reduced ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.body.dataset.reduced = String(reduced);
    scene.reduced = reduced;
    scene.low = reduced;
    scene.equip(profile.equipped.maps, profile.equipped.icons);
    A.set(profile.settings.sound);
    $("sound").checked = profile.settings.sound;
    $("reduced").checked = profile.settings.reduced;
    $("connected").checked = profile.settings.judge === "auto";
    $("map-name").textContent = R.maps
      .find((m) => m.id === profile.equipped.maps)
      .name.toUpperCase();
    updateConnection();
  }
  function updateConnection() {
    const live = connection.ready && profile.settings.judge === "auto";
    $("judge-badge").classList.toggle("connected", live);
    $("judge-badge").querySelector("span").textContent = live
      ? "CONNECTED JUDGE"
      : "COLLECTION JUDGE";
    $("connection-title").textContent = connection.ready
      ? "LIVE JUDGE AVAILABLE"
      : "COLLECTION MODE";
    $("connection-copy").textContent = connection.ready
      ? "The built-in collection handles familiar names; a connected OpenAI judge checks new answers. New answers are sent to that service when connected judging is on."
      : R.entries.length +
        " answers across " +
        R.topics.length +
        " topics work without a server or key. Open-ended judging is not connected.";
  }
  async function probe() {
    if (location.protocol === "file:") return;
    try {
      const res = await fetch("/api/status", {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: "application/json" },
      });
      if (res.ok) {
        const data = await res.json();
        connection = { ready: data.connected === true, present: true };
      }
    } catch {}
    updateConnection();
  }
  function toast(text) {
    clearTimeout(toastTimer);
    $("toast").textContent = text;
    $("toast").hidden = false;
    toastTimer = setTimeout(() => ($("toast").hidden = true), 3200);
  }
  function cancelPending() {
    job++;
    controller?.abort();
    controller = null;
    setBusy(false);
  }
  function setBusy(on) {
    busy = on;
    document.body.classList.toggle("busy", on);
    $("submit").disabled = on;
    $("guess").readOnly = on;
    $("skip").disabled = on || !run || run.skips <= 0;
    $("submit").firstChild.nodeValue = on ? "" : "↓";
  }
  function status(text, type = "") {
    const el = $("answer-status");
    el.textContent = text;
    el.className = type;
  }
  function menu() {
    cancelPending();
    playing = false;
    clearTimeout(resultTimer);
    clearTimeout(resultHide);
    $("drop-result").hidden = true;
    $("welcome").hidden = false;
    $("playfield").hidden = true;
    $("daily-finish").hidden = true;
    $("pause-run").hidden = true;
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    $("resume").hidden = !run || run.complete;
    $("start").firstChild.nodeValue =
      run && !run.complete ? "Start a new dive " : "Start a dive ";
    $("personal-best").textContent = profile.best.toLocaleString() + " m";
    $("discovered").textContent = profile.collection.length.toLocaleString();
    renderStats();
    renderHistory();
    save();
  }
  function seed() {
    const n = new Uint32Array(1);
    crypto.getRandomValues(n);
    return n[0];
  }
  function start(mode = "endless", resume = false) {
    cancelPending();
    if (!resume || !run) run = R.createRun(seed(), mode);
    playing = true;
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    $("welcome").hidden = true;
    $("playfield").hidden = run.complete;
    $("daily-finish").hidden = !run.complete;
    $("pause-run").hidden = run.complete;
    scene.setDepth(run.depth, true);
    $("drop-result").hidden = true;
    $("guess").value = "";
    renderPrompt();
    renderStats();
    renderHistory();
    if (run.complete) finish();
    else {
      $("guess").focus({ preventScroll: true });
      status("The less obvious the answer, the deeper the drop.");
    }
    save();
  }
  function renderPrompt() {
    if (!run) return;
    const t = R.topic(run.topicId);
    $("round-number").textContent =
      (run.mode === "daily" ? "EXPEDITION " : "DIVE ") +
      String(run.count + 1).padStart(2, "0");
    $("topic-label").textContent = t.label;
    $("prompt").textContent = t.prompt;
    const card = $("playfield").querySelector(".prompt-card");
    card.style.animation = "none";
    void card.offsetWidth;
    card.style.animation = "";
    $("daily-progress").hidden = run.mode !== "daily";
    $("daily-progress").textContent =
      run.count + 1 + " OF 12 · SAME SEQUENCE, ONE DAILY BEST";
    $("skip").querySelector("span").textContent =
      "Change prompt · " + run.skips;
    $("skip").disabled = busy || run.skips <= 0;
    $("hint").disabled = busy;
  }
  function renderStats() {
    $("wallet").textContent = profile.coins.toLocaleString();
    $("shop-wallet").textContent = profile.coins.toLocaleString();
    $("answer-count").textContent = String(run?.count || 0).padStart(2, "0");
    $("earned").textContent = (run?.coins || 0).toLocaleString();
    $("journal-title").innerText = playing
      ? "The way\ndown."
      : "Every answer\nleaves a mark.";
    $("journal-subtitle").textContent = playing
      ? run?.mode === "daily"
        ? "Twelve discoveries. One expedition."
        : "A trail of discoveries. How far can one more take you?"
      : "Your discoveries, from the obvious to the wonderfully obscure.";
  }
  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function renderHistory() {
    const root = $("history");
    root.replaceChildren();
    if (!run?.history.length) {
      if (playing) {
        const d = el("div", "history-placeholder");
        d.append(
          el("small", "", "A CLEAN PAGE"),
          el(
            "p",
            "",
            "Your first discovery goes here. Try a real name that fits the prompt.",
          ),
        );
        root.append(d);
      } else {
        for (const e of [
          { name: "Minecraft", rarity: 10 },
          { name: "Noita", rarity: 75 },
          { name: "Dujanah", rarity: 95 },
        ]) {
          const row = el("div", "sample-row");
          row.style.setProperty("--rarity", R.tier(e.rarity).color);
          row.append(
            el("span", "", "FROM THE COLLECTION"),
            el("b", "", e.name),
            el("i", "", R.tier(e.rarity).name),
          );
          root.append(row);
        }
      }
      return;
    }
    for (const h of run.history.slice(0, 18)) {
      const row = el("article", "history-row");
      row.style.setProperty("--rarity", R.tier(h.rarity).color);
      const top = el("div"),
        bottom = el("p");
      top.append(
        el("b", "", h.name),
        el("span", "history-distance", "↓ " + h.drop.toLocaleString() + " m"),
      );
      bottom.append(
        el("span", "", R.tier(h.rarity).name),
        el("span", "row-topic", R.topic(h.topic).label),
      );
      row.append(top, bottom);
      root.append(row);
    }
    root.scrollTop = 0;
  }
  function finish() {
    $("playfield").hidden = true;
    $("daily-finish").hidden = false;
    $("pause-run").hidden = true;
    $("finish-depth").textContent = run.depth.toLocaleString() + " m";
    $("finish-copy").textContent =
      run.count +
      " answers · " +
      run.coins +
      " coins earned. Daily best: " +
      (profile.daily[run.date] || run.depth).toLocaleString() +
      " m.";
  }
  async function submit(raw) {
    if (!playing || !run || run.complete || busy) return { ok: false };
    const answer = String(raw ?? $("guess").value).trim();
    if (!answer || answer.length > 90) {
      status("Enter a name between 1 and 90 characters.", "error");
      return { ok: false };
    }
    const myJob = ++job,
      myRun = run.id;
    setBusy(true);
    status("Checking your answer…");
    let judged = R.libraryJudge(answer, run.topicId);
    try {
      if (
        !judged.accepted &&
        connection.ready &&
        profile.settings.judge === "auto"
      ) {
        const requestController = new AbortController();
        controller = requestController;
        const timeout = setTimeout(() => requestController.abort(), 14000);
        try {
          const res = await fetch("/api/judge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answer, topic: run.topicId }),
            signal: requestController.signal,
          });
          const data = await res.json();
          if (!res.ok)
            throw new Error(
              data.error || "The connected judge is unavailable.",
            );
          judged = data;
        } finally {
          clearTimeout(timeout);
        }
      } else
        await new Promise((resolve) =>
          setTimeout(resolve, profile.settings.reduced ? 0 : 140),
        );
      if (job !== myJob || run?.id !== myRun) return { ok: false, stale: true };
      const result = R.accept(profile, run, judged);
      if (!result.ok) {
        status(result.reason, "error");
        A.play("error");
        return result;
      }
      save();
      scene.setDepth(run.depth);
      scene.burst(result);
      if (!result.sensitive) A.play("drop", result.rarity);
      else A.play("tap");
      clearTimeout(resultTimer);
      clearTimeout(resultHide);
      const card = $("drop-result");
      card.hidden = false;
      card.classList.remove("fading");
      card.style.setProperty("--result-color", R.tier(result.rarity).color);
      card.style.animation = "none";
      void card.offsetWidth;
      card.style.animation = "";
      $("result-tier").textContent = result.tier;
      $("result-name").textContent = result.name;
      $("result-drop").textContent = "↓ " + result.drop.toLocaleString() + " m";
      $("result-coins").textContent = "◈ +" + result.coins;
      $("result-score").textContent =
        result.rarity +
        "/100 rarity estimate · " +
        (result.source === "connected" ? "Connected judge" : "Collection");
      resultTimer = setTimeout(() => {
        card.classList.add("fading");
        resultHide = setTimeout(() => (card.hidden = true), 500);
      }, 3600);
      $("guess").value = "";
      status(
        (judged.corrected
          ? "Matched " + result.name + ". "
          : result.newFind
            ? "New discovery. "
            : "") +
          "+" +
          result.coins +
          " coins. " +
          (run.complete
            ? "Daily expedition complete."
            : "Next stop: " + R.topic(run.topicId).label.toLowerCase() + "."),
        "success",
      );
      renderPrompt();
      renderStats();
      renderHistory();
      if (run.complete) finish();
      return result;
    } catch (error) {
      if (job === myJob) {
        status(
          error.name === "AbortError"
            ? "The connected judge took too long. Try again; nothing was spent."
            : error.message,
          "error",
        );
      }
      return { ok: false };
    } finally {
      if (job === myJob) {
        controller = null;
        setBusy(false);
        if (!document.querySelector("dialog[open]") && !run?.complete)
          $("guess").focus({ preventScroll: true });
      }
    }
  }
  function skip() {
    if (busy || !playing || !run || !R.skip(run)) return;
    save();
    $("guess").value = "";
    $("drop-result").hidden = true;
    renderPrompt();
    status("A different rabbit hole.");
    $("guess").focus({ preventScroll: true });
    A.play("tap");
  }
  function openDialog(id) {
    if ($("shop").open && id !== "shop") $("shop").close();
    if (id === "shop") renderShop();
    if (id === "pause")
      $("pause-depth").textContent =
        (run?.depth || 0).toLocaleString() + " meters down · saved";
    $(id).showModal();
    scene.paused = true;
    if (run) save();
  }
  function closeDialog(id) {
    $(id).close();
    scene.paused = false;
    if (playing && !run?.complete) $("guess").focus({ preventScroll: true });
  }
  function renderShop() {
    document
      .querySelectorAll("[data-tab]")
      .forEach((b) =>
        b.setAttribute("aria-selected", String(b.dataset.tab === shopTab)),
      );
    $("shop-grid").setAttribute("aria-labelledby", "tab-" + shopTab);
    const grid = $("shop-grid");
    grid.replaceChildren();
    for (const item of R.catalogs[shopTab]) {
      const owned = profile.owned[shopTab].includes(item.id),
        equipped = profile.equipped[shopTab] === item.id,
        card = el("article", "shop-item" + (equipped ? " equipped" : "")),
        can = el("canvas"),
        body = el("div"),
        button = el("button", owned ? "" : "buy");
      can.width = 320;
      can.height = 160;
      can.setAttribute("aria-label", item.name + " preview");
      root.DeepScenery.preview(can, shopTab, item.id);
      body.append(el("h3", "", item.name), el("p", "", item.sub));
      button.append(
        el("b", "", equipped ? "Equipped" : owned ? "Equip" : "Unlock"),
        el("span", "", owned ? (equipped ? "✓" : "↗") : "◈ " + item.cost),
      );
      button.disabled = equipped || (!owned && profile.coins < item.cost);
      button.setAttribute(
        "aria-label",
        (equipped ? "Equipped: " : owned ? "Equip " : "Unlock ") +
          item.name +
          (owned ? "" : " for " + item.cost + " coins"),
      );
      button.onclick = () => {
        const result = R.buy(profile, shopTab, item.id);
        if (!result.ok) {
          $("shop-status").textContent = result.reason;
          return;
        }
        applyPreferences();
        save();
        renderStats();
        renderShop();
        $("shop-status").textContent = item.name + " equipped.";
        A.play(owned ? "tap" : "purchase");
      };
      body.append(button);
      card.append(can, body);
      grid.append(card);
    }
    $("shop-wallet").textContent = profile.coins.toLocaleString();
  }
  $("guess-form").addEventListener("submit", (e) => {
    e.preventDefault();
    submit();
  });
  $("skip").onclick = skip;
  $("hint").onclick = () => {
    if (!run) return;
    const t = R.topic(run.topicId),
      items =
        run.topicId === "anything"
          ? R.entries
          : R.topics.find((q) => q.id === t.id).entries,
      e =
        items.find(
          (e) => e.rarity < 60 && !run.seen.includes(R.norm(e.name)),
        ) || items[0];
    status("For example: " + e.name + ". Less familiar answers go farther.");
    $("guess").focus({ preventScroll: true });
  };
  $("start").onclick = () => start();
  $("daily").onclick = () => start("daily");
  $("resume").onclick = () => start(run?.mode, true);
  $("home").onclick = menu;
  $("finish-endless").onclick = () => start();
  $("finish-home").onclick = menu;
  $("pause-home").onclick = () => {
    closeDialog("pause");
    menu();
  };
  $("unpause").onclick = () => closeDialog("pause");
  $("pause-run").onclick = () => openDialog("pause");
  $("open-shop").onclick = () => openDialog("shop");
  $("open-settings").onclick = () => openDialog("settings");
  $("judge-badge").onclick = () => openDialog("settings");
  $("open-help").onclick = () => openDialog("help");
  for (const b of document.querySelectorAll("[data-close]"))
    b.onclick = () => closeDialog(b.dataset.close);
  for (const d of document.querySelectorAll("dialog")) {
    d.addEventListener("close", () => {
      scene.paused = false;
      if (playing && !run?.complete) $("guess").focus({ preventScroll: true });
    });
    d.addEventListener("click", (e) => {
      if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          closeDialog(d.id);
      }
    });
  }
  for (const b of document.querySelectorAll("[data-tab]"))
    b.onclick = () => {
      shopTab = b.dataset.tab;
      renderShop();
    };
  $("sound").onchange = () => {
    profile.settings.sound = $("sound").checked;
    applyPreferences();
    save();
    if (profile.settings.sound) A.play("tap");
  };
  $("reduced").onchange = () => {
    profile.settings.reduced = $("reduced").checked;
    applyPreferences();
    scene.setDepth(run?.depth || 0, true);
    save();
  };
  $("connected").onchange = () => {
    profile.settings.judge = $("connected").checked ? "auto" : "library";
    applyPreferences();
    save();
  };
  window.addEventListener("keydown", (e) => {
    if (
      e.key === "Escape" &&
      !document.querySelector("dialog[open]") &&
      playing &&
      !run?.complete
    ) {
      e.preventDefault();
      openDialog("pause");
    } else if (
      e.key === "Enter" &&
      e.ctrlKey &&
      playing &&
      !document.querySelector("dialog[open]")
    ) {
      e.preventDefault();
      skip();
    }
  });
  window.addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) save();
  });
  applyPreferences();
  scene.setDepth(run?.depth || 0, true);
  menu();
  probe();
  let previous = performance.now(),
    lastDepth = -1,
    lastMap = "";
  function frame(now) {
    const dt = Math.min((now - previous) / 1000, 0.06);
    previous = now;
    scene.paused = document.hidden || !!document.querySelector("dialog[open]");
    scene.render(dt);
    const n = Math.round(scene.depth);
    if (n !== lastDepth || scene.map !== lastMap) {
      lastMap = scene.map;
      $("animated-depth").textContent = n.toLocaleString();
      lastDepth = n;
      const layer = Math.floor(n / 1000),
        names = {
          quarry: [
            "TOPSOIL",
            "OLD FOUNDATIONS",
            "THE DEEP WORKS",
            "BURIED SIGNALS",
          ],
          abyss: [
            "THE SHELF",
            "LOWER CURRENT",
            "THE BLACK LIBRARY",
            "TRENCH FLOOR",
          ],
          orbit: [
            "LOW ORBIT",
            "DEBRIS FIELD",
            "THE QUIET BETWEEN",
            "BEYOND SIGNAL",
          ],
          grove: [
            "ROOT BED",
            "SPORE CANOPY",
            "THE GREEN DARK",
            "ANCIENT HEART",
          ],
          caldera: [
            "COOLED CRUST",
            "THE VENT",
            "MAGMA CHAMBER",
            "FURNACE CORE",
          ],
        }[scene.map];
      $("layer-name").textContent =
        "STRATUM " +
        String(layer + 1).padStart(2, "0") +
        " / " +
        names[Math.min(3, layer)];
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  root.DeepApp = {
    start,
    submit,
    menu,
    getState: () => ({
      profile: JSON.parse(JSON.stringify(profile)),
      run: run ? JSON.parse(JSON.stringify(run)) : null,
      playing,
      busy,
      connection: { ...connection },
    }),
  };
})(globalThis);
