(function (root) {
  "use strict";
  const missions = [
    {
      id: 0,
      name: "The Evacuation",
      place: "Pine Ridge",
      waves: 8,
      layout: 3,
      map: 0,
      boss: 1,
      bossName: "Convoy Breaker",
      color: "#b7d59a",
      objective:
        "Hold the evacuation road for 8 waves. Stop the Convoy Breaker.",
      opening:
        "The relay went silent. The machines kept marching. Get the last convoy through.",
      midpoint:
        "The convoy carries a relay core. Whatever is calling the machines wants it back.",
      ending:
        "The convoy is safe. A pulse from the core points beneath the old greenhouse.",
    },
    {
      id: 1,
      name: "Below the Roots",
      place: "The Underbloom",
      waves: 10,
      layout: 123,
      map: 1,
      boss: 3,
      bossName: "Rootbound Custodian",
      color: "#b7a1dc",
      objective:
        "Defend the recovery team for 10 waves. Recover the buried relay.",
      opening:
        "The signal runs through the roots. Recover the relay before the road is swallowed.",
      midpoint:
        "The roots have wrapped around a defense engine. It is feeding on the signal.",
      ending:
        "The relay is awake. The next transmission comes from a station above the clouds.",
    },
    {
      id: 2,
      name: "A Bridge Above",
      place: "Skyward Isles",
      waves: 12,
      layout: 147,
      map: 0,
      boss: 2,
      bossName: "Stormbound Ark",
      color: "#a5d8eb",
      objective:
        "Hold the sky bridge for 12 waves. Bring down the Stormbound Ark.",
      opening:
        "The station holds the shutdown key. Keep the bridge open for the recovery convoy.",
      midpoint:
        "The Ark is cutting the supports. The only way out is through its escort.",
      ending:
        "Key recovered. Below the clouds, the foundry has begun its final ignition.",
    },
    {
      id: 3,
      name: "The Last Signal",
      place: "Cinder Caldera",
      waves: 15,
      layout: 171,
      map: 2,
      boss: 7,
      bossName: "The Furnace Monarch",
      color: "#f1ae7d",
      objective:
        "Survive 15 waves. Destroy the Monarch and shut down the command furnace.",
      opening:
        "Every machine is answering the furnace. Deliver the key and end the signal.",
      midpoint:
        "The Monarch has opened the furnace. Hold the line while the key uploads.",
      ending:
        "The furnace falls silent. Across the valley, the machines stop. The road belongs to us again.",
    },
  ];
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function create(id = 0) {
    id = Number.isInteger(id) ? clamp(id, 0, 3) : 0;
    return {
      revision: 1,
      mission: id,
      midpoint: false,
      completed: false,
      scene: { beat: "intro", time: 0, total: 12 },
    };
  }
  function options(id, seed) {
    const m = missions[clamp(id | 0, 0, 3)];
    return {
      mode: "campaign",
      campaignMission: m.id,
      map: m.map,
      layoutId: m.layout,
      procedural: true,
      randomized: true,
      seed,
    };
  }
  function validSave(d) {
    if (d.mode !== "campaign")
      return d.campaign === undefined || d.campaign === null;
    const c = d.campaign;
    return (
      !!c &&
      c.revision === 1 &&
      Number.isInteger(c.mission) &&
      !!missions[c.mission] &&
      typeof c.midpoint === "boolean" &&
      typeof c.completed === "boolean" &&
      (!c.scene ||
        (["intro", "midpoint", "outro"].includes(c.scene.beat) &&
          Number.isFinite(c.scene.time) &&
          c.scene.time >= 0 &&
          c.scene.time <= 12 &&
          c.scene.total === 12 &&
          (c.scene.beat !== "outro" || c.completed))) &&
      Number.isInteger(d.wave) &&
      d.wave >= 0 &&
      d.wave <= missions[c.mission].waves &&
      (!c.completed || d.phase === "won")
    );
  }
  function progress(old, mission) {
    const cleared = Array.from(
      new Set(
        (Array.isArray(old) ? old : []).filter(
          (i) => Number.isInteger(i) && i >= 0 && i < 4,
        ),
      ),
    );
    if (
      Number.isInteger(mission) &&
      missions[mission] &&
      !cleared.includes(mission)
    )
      cleared.push(mission);
    return cleared.sort((a, b) => a - b);
  }
  function install(Game, api) {
    const endless = Game.prototype.continueEndless,
      canStart = Game.prototype.canStart,
      step = Game.prototype.step,
      start = Game.prototype.startWave,
      finish = Game.prototype.finishWave,
      limit = Game.prototype.waveLimit,
      spawn = Game.prototype.spawn;
    Object.assign(Game.prototype, {
      campaignMission() {
        return this.campaign ? missions[this.campaign.mission] : null;
      },
      advanceStory(dt) {
        const s = this.campaign?.scene;
        if (!s || !Number.isFinite(dt) || dt <= 0) return false;
        s.time = Math.min(s.total, s.time + Math.min(dt, 0.1));
        if (s.time >= s.total) {
          this.campaign.scene = null;
          this.resetFrameClock();
          this.emit("storyend", { beat: s.beat });
          return true;
        }
        return false;
      },
      skipStory() {
        const s = this.campaign?.scene;
        if (!s || s.time < 1) return false;
        this.campaign.scene = null;
        this.resetFrameClock();
        this.emit("storyend", { beat: s.beat });
        return true;
      },
      canStart() {
        return !this.campaign?.scene && canStart.call(this);
      },
      waveLimit() {
        return this.campaign
          ? missions[this.campaign.mission].waves
          : limit.call(this);
      },
      step(dt) {
        if (this.campaign?.scene) return;
        return step.call(this, dt);
      },
      campaignWavePlan(wave) {
        const m = this.campaignMission(),
          q = api
            .wavePlan(wave + m.id * 3, this.count, this.seed, "defense")
            .filter((k) => k !== "boss");
        if (m.id === 1 && wave >= 4) q.splice(3, 0, "brood");
        if (m.id === 2 && wave >= 6) q.splice(4, 0, "air");
        if (wave === Math.floor(m.waves / 2) || wave === m.waves)
          q.push("boss");
        return q;
      },
      continueEndless() {
        if (this.campaign) return false;
        return endless.call(this);
      },
      startWave() {
        if (this.campaign?.scene) return false;
        const ok = start.call(this);
        if (!ok || !this.campaign) return ok;
        this.queue = this.campaignWavePlan(this.wave);
        this.waveTotal = this.queue.length;
        return ok;
      },
      spawn(kind, lane = 0, at = 0, reward = true) {
        const e = spawn.call(this, kind, lane, at, reward);
        if (!e || !this.campaign) return e;
        const m = this.campaignMission(),
          scale = 1 + m.id * 0.28;
        e.hp *= scale;
        e.maxHp *= scale;
        e.shield *= scale;
        e.maxShield *= scale;
        if (kind === "boss") {
          e.bossType = m.boss;
          e.name = m.bossName;
          e.hp *= this.wave === m.waves ? 1.3 : 0.8;
          e.maxHp = e.hp;
        }
        return e;
      },
      finishWave() {
        finish.call(this);
        const c = this.campaign;
        if (!c) return;
        if (this.phase === "won" && !c.completed) {
          c.completed = true;
          c.scene = { beat: "outro", time: 0, total: 12 };
          this.emit("missionclear", { mission: c.mission });
        } else if (
          !c.midpoint &&
          this.wave >= Math.floor(this.campaignMission().waves / 2)
        ) {
          c.midpoint = true;
          c.scene = { beat: "midpoint", time: 0, total: 12 };
        }
      },
    });
  }
  const api = { missions, create, options, validSave, progress, install };
  root.GridCampaign = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
