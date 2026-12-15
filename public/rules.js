(function (root) {
  "use strict";
  const lex =
    typeof module !== "undefined" && module.exports
      ? require("./lexicon.js")
      : root.DeepLexicon;
  const maps = [
    {
      id: "quarry",
      name: "The First Well",
      sub: "Sandstone · lamps · drifting dust",
      cost: 0,
      color: "#ddb17b",
    },
    {
      id: "abyss",
      name: "Sunken Archive",
      sub: "Deep ocean · jellyfish · ancient columns",
      cost: 360,
      color: "#72ded0",
    },
    {
      id: "orbit",
      name: "Orbital Debris",
      sub: "Starfields · satellites · distant worlds",
      cost: 680,
      color: "#baadff",
    },
    {
      id: "grove",
      name: "Underbloom",
      sub: "Luminous roots · spores · hidden eyes",
      cost: 900,
      color: "#a1df9b",
    },
    {
      id: "caldera",
      name: "The Furnace",
      sub: "Molten rock · cooled glass · ash",
      cost: 1250,
      color: "#ff906b",
    },
  ];
  const icons = [
    {
      id: "pod",
      name: "Survey Pod",
      sub: "Built for going down.",
      cost: 0,
      color: "#e6be87",
    },
    {
      id: "ball",
      name: "Eight Ball",
      sub: "The outlook is unclear.",
      cost: 90,
      color: "#e6e5dd",
    },
    {
      id: "jelly",
      name: "Moon Jelly",
      sub: "No thoughts. Only descent.",
      cost: 180,
      color: "#e6b9ef",
    },
    {
      id: "plane",
      name: "Paper Glider",
      sub: "A questionable flight plan.",
      cost: 240,
      color: "#e6ddba",
    },
    {
      id: "satellite",
      name: "Lost Satellite",
      sub: "Orbit was just a suggestion.",
      cost: 390,
      color: "#96bfeb",
    },
    {
      id: "moth",
      name: "Lantern Moth",
      sub: "Follow the lights.",
      cost: 550,
      color: "#d3e7a0",
    },
    {
      id: "eye",
      name: "The Observer",
      sub: "It saw that answer coming.",
      cost: 850,
      color: "#ae9de7",
    },
  ];
  const themes = [
    {
      id: "carbon",
      name: "Carbon",
      sub: "Warm graphite & amber.",
      cost: 0,
      color: "#dfad71",
    },
    {
      id: "midnight",
      name: "Midnight",
      sub: "Cool indigo & lilac.",
      cost: 140,
      color: "#bab1fa",
    },
    {
      id: "paper",
      name: "Field Journal",
      sub: "Parchment & deep green.",
      cost: 200,
      color: "#35574c",
    },
    {
      id: "terminal",
      name: "Phosphor",
      sub: "Ink black & soft green.",
      cost: 290,
      color: "#b6da9c",
    },
  ];
  const tiers = [
    { name: "FAMILIAR", min: 0, color: "#a8b8b6" },
    { name: "UNCOMMON", min: 35, color: "#92d7ab" },
    { name: "RARE", min: 60, color: "#8bc8f5" },
    { name: "OBSCURE", min: 78, color: "#c3a0ec" },
    { name: "DEEP CUT", min: 90, color: "#edc17c" },
  ];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function norm(s) {
    return String(s || "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/\+/g, " plus ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");
  }
  function hash(s) {
    let h = 2166136261;
    for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return h >>> 0;
  }
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x += 0x6d2b79f5;
      let t = x;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const topicMap = Object.fromEntries(lex.topics.map((t) => [t.id, t]));
  function topic(id) {
    return id === "anything"
      ? {
          id,
          label: "ANYTHING GOES",
          prompt: "Name anything real, historical, or from fiction.",
          sensitive: false,
        }
      : Object.hasOwn(topicMap, id)
        ? topicMap[id]
        : null;
  }
  function chooseTopic(seed, count, last = []) {
    const random = rng(seed ^ Math.imul(count + 1, 7919)),
      pool = ["anything", ...lex.topics.map((t) => t.id)].filter(
        (id) => !last.slice(-4).includes(id),
      );
    return pool[Math.floor(random() * pool.length)];
  }
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 0; i < a.length; i++) {
      const next = [i + 1];
      for (let j = 0; j < b.length; j++)
        next[j + 1] = Math.min(
          next[j] + 1,
          row[j + 1] + 1,
          row[j] + (a[i] !== b[j]),
        );
      row = next;
    }
    return row[b.length];
  }
  function libraryJudge(answer, topicId) {
    const clean = norm(answer),
      t = topic(topicId);
    if (!t || !clean || clean.length > 90)
      return {
        accepted: false,
        reason: "Enter a name between 1 and 90 characters.",
      };
    const all = lex.entries,
      local = topicId === "anything" ? all : topicMap[topicId].entries;
    const exact = local.find((e) => e.aliases.some((a) => norm(a) === clean));
    if (exact)
      return {
        accepted: true,
        canonical: exact.name,
        rarity: exact.rarity,
        topic: exact.topic,
        source: "library",
        note: "Recognition estimate from the built-in collection.",
      };
    const wrong = all.find((e) => e.aliases.some((a) => norm(a) === clean));
    if (wrong)
      return {
        accepted: false,
        reason:
          "That fits " +
          topic(wrong.topic).label.toLowerCase() +
          ". This prompt asks for " +
          t.label.toLowerCase() +
          ".",
      };
    if (clean.length >= 6) {
      let best = null,
        score = 3,
        ties = 0;
      for (const e of local) {
        const d = Math.min(...e.aliases.map((a) => distance(clean, norm(a))));
        if (d < score) {
          best = e;
          score = d;
          ties = 1;
        } else if (d === score) ties++;
      }
      if (best && score <= (clean.length >= 10 ? 2 : 1) && ties === 1)
        return {
          accepted: true,
          canonical: best.name,
          rarity: best.rarity,
          topic: best.topic,
          source: "library",
          corrected: true,
          note: "Matched the closest name in the collection.",
        };
    }
    return {
      accepted: false,
      reason:
        "Not in the built-in collection. Try another answer, or use connected judging for new names.",
      unknown: true,
    };
  }
  function tier(r) {
    return [...tiers].reverse().find((t) => r >= t.min) || tiers[0];
  }
  function drop(r) {
    r = clamp(r, 0, 96);
    return Math.round((18 + Math.pow(r / 96, 2.6) * 1120) / 5) * 5;
  }
  function blankProfile() {
    return {
      version: 1,
      coins: 80,
      best: 0,
      total: 0,
      collection: [],
      owned: { maps: ["quarry"], icons: ["pod"], themes: ["carbon"] },
      equipped: { maps: "quarry", icons: "pod", themes: "carbon" },
      settings: { sound: true, reduced: false, judge: "auto" },
      daily: {},
    };
  }
  const catalogs = { maps, icons, themes };
  function sanitizeProfile(raw) {
    const p = blankProfile();
    if (!raw || raw.version !== 1) return p;
    for (const k of ["coins", "best", "total"])
      if (Number.isFinite(raw[k])) p[k] = clamp(Math.floor(raw[k]), 0, 1e9);
    p.collection = Array.isArray(raw.collection)
      ? [
          ...new Set(
            raw.collection.filter(
              (s) => typeof s === "string" && s.length <= 100,
            ),
          ),
        ].slice(-2000)
      : [];
    for (const k of Object.keys(catalogs)) {
      const valid = catalogs[k].map((d) => d.id);
      p.owned[k] = [
        ...new Set([
          valid[0],
          ...(Array.isArray(raw.owned?.[k]) ? raw.owned[k] : []).filter((id) =>
            valid.includes(id),
          ),
        ]),
      ];
      if (p.owned[k].includes(raw.equipped?.[k]))
        p.equipped[k] = raw.equipped[k];
    }
    if (raw.settings && typeof raw.settings === "object") {
      for (const k of ["sound", "reduced"])
        if (typeof raw.settings[k] === "boolean")
          p.settings[k] = raw.settings[k];
      if (["auto", "library"].includes(raw.settings.judge))
        p.settings.judge = raw.settings.judge;
    }
    if (raw.daily && typeof raw.daily === "object")
      for (const [k, v] of Object.entries(raw.daily).slice(-90))
        if (/^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(v))
          p.daily[k] = clamp(Math.floor(v), 0, 1e8);
    return p;
  }
  function createRun(
    seed,
    mode = "endless",
    date = new Date().toISOString().slice(0, 10),
  ) {
    const daily = mode === "daily";
    seed = daily ? hash("deepcut-daily-" + date) : seed >>> 0;
    const id = chooseTopic(seed, 0);
    return {
      version: 1,
      id: seed + "-" + Date.now(),
      seed,
      mode: daily ? "daily" : "endless",
      date,
      depth: 0,
      count: 0,
      coins: 0,
      streak: 0,
      bestRarity: 0,
      skips: 3,
      roll: 0,
      topicId: id,
      topics: [id],
      seen: [],
      history: [],
      complete: false,
    };
  }
  function restoreRun(raw) {
    if (
      !raw ||
      raw.version !== 1 ||
      !topic(raw.topicId) ||
      !["endless", "daily"].includes(raw.mode) ||
      !Number.isInteger(raw.seed) ||
      raw.seed < 0 ||
      raw.seed > 4294967295 ||
      typeof raw.id !== "string" ||
      raw.id.length > 80 ||
      typeof raw.date !== "string" ||
      !/^\d{4}-\d\d-\d\d$/.test(raw.date) ||
      typeof raw.complete !== "boolean"
    )
      return null;
    for (const k of [
      "depth",
      "count",
      "coins",
      "streak",
      "bestRarity",
      "skips",
      "roll",
    ])
      if (!Number.isInteger(raw[k]) || raw[k] < 0 || raw[k] > 1e8) return null;
    if (
      raw.skips > 3 ||
      raw.bestRarity > 96 ||
      (raw.mode === "daily" && raw.count > 12) ||
      !Array.isArray(raw.topics) ||
      raw.topics.length > 8 ||
      !raw.topics.every((id) => !!topic(id)) ||
      !Array.isArray(raw.seen) ||
      raw.seen.length > 2000 ||
      !raw.seen.every((s) => typeof s === "string" && s.length <= 100) ||
      !Array.isArray(raw.history) ||
      raw.history.length > 60
    )
      return null;
    if (
      !raw.history.every(
        (h) =>
          h &&
          typeof h.name === "string" &&
          h.name.length <= 90 &&
          Number.isFinite(h.rarity) &&
          h.rarity >= 0 &&
          h.rarity <= 96 &&
          Number.isInteger(h.depth) &&
          h.depth >= 0 &&
          Number.isInteger(h.drop) &&
          h.drop > 0 &&
          Number.isInteger(h.coins) &&
          h.coins >= 0 &&
          topic(h.topic) &&
          ["library", "connected"].includes(h.source),
      )
    )
      return null;
    return JSON.parse(JSON.stringify(raw));
  }
  function accept(profile, run, result) {
    if (run.complete)
      return { ok: false, reason: "This daily dive is complete." };
    if (
      !result?.accepted ||
      typeof result.canonical !== "string" ||
      result.canonical.trim().length < 1 ||
      result.canonical.length > 90 ||
      !Number.isFinite(result.rarity) ||
      result.rarity < 0 ||
      result.rarity > 96
    )
      return {
        ok: false,
        reason: result?.reason || "That answer could not be checked.",
      };
    const key = norm(result.canonical);
    if (run.seen.includes(key))
      return {
        ok: false,
        reason: "Already used on this dive. Find a different answer.",
      };
    const r = Math.round(result.rarity),
      meters = drop(r),
      newFind = !profile.collection.includes(key),
      coins = Math.round(
        (4 + r * 0.28 + (r >= 90 ? 12 : 0)) * (newFind ? 1 : 0.6),
      );
    run.seen.push(key);
    if (run.seen.length > 2000) run.seen.shift();
    run.streak = r >= 60 ? run.streak + 1 : 0;
    run.depth = Math.min(1e8, run.depth + meters);
    run.count++;
    run.coins += coins;
    run.bestRarity = Math.max(r, run.bestRarity);
    run.bestRarity = Math.min(96, run.bestRarity);
    const h = {
      name: result.canonical.trim(),
      rarity: r,
      depth: run.depth,
      drop: meters,
      coins,
      topic:
        run.topicId === "anything" && topic(result.topic)
          ? result.topic
          : run.topicId,
      source: result.source === "connected" ? "connected" : "library",
    };
    run.history.unshift(h);
    run.history = run.history.slice(0, 60);
    profile.coins += coins;
    profile.total++;
    profile.best = Math.max(profile.best, run.depth);
    if (newFind) {
      profile.collection.push(key);
      profile.collection = profile.collection.slice(-2000);
    }
    if (run.count % 4 === 0) run.skips = Math.min(3, run.skips + 1);
    if (run.mode === "daily" && run.count >= 12) {
      run.complete = true;
      profile.daily[run.date] = Math.max(
        profile.daily[run.date] || 0,
        run.depth,
      );
    } else nextTopic(run);
    return {
      ok: true,
      ...h,
      newFind,
      tier: tier(r).name,
      sensitive: topic(h.topic).sensitive,
    };
  }
  function nextTopic(run) {
    run.roll++;
    run.topicId = chooseTopic(run.seed, run.roll, run.topics);
    run.topics.push(run.topicId);
    run.topics = run.topics.slice(-8);
  }
  function skip(run) {
    if (run.complete || run.skips <= 0) return false;
    run.skips--;
    run.streak = 0;
    nextTopic(run);
    return true;
  }
  function buy(profile, type, id) {
    const item = Object.hasOwn(catalogs, type)
      ? catalogs[type].find((d) => d.id === id)
      : null;
    if (!item) return { ok: false, reason: "Item not found." };
    if (!profile.owned[type].includes(id)) {
      if (profile.coins < item.cost)
        return {
          ok: false,
          reason: "Need " + (item.cost - profile.coins) + " more coins.",
        };
      profile.coins -= item.cost;
      profile.owned[type].push(id);
    }
    profile.equipped[type] = id;
    return { ok: true };
  }
  const api = {
    ...lex,
    maps,
    icons,
    themes,
    catalogs,
    tiers,
    topic,
    norm,
    hash,
    rng,
    chooseTopic,
    libraryJudge,
    tier,
    drop,
    blankProfile,
    sanitizeProfile,
    createRun,
    restoreRun,
    accept,
    skip,
    buy,
  };
  root.DeepRules = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
