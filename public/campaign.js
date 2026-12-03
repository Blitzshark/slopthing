(function (root) {
  "use strict";
  const missions = [
    {
      id: "dead-air",
      title: "Dead Air",
      place: "Station Seven",
      map: 0,
      waves: 5,
      offset: 0,
      cash: 650,
      reward: 180,
      relays: 0,
      goal: "Hold Station Seven through five waves.",
      focus: "runner",
      intro: [
        [
          "MARA · DISPATCH",
          "Station Seven just answered a distress call. It was demolished eight years ago.",
        ],
        [
          "IVO · ENGINEER",
          "That call sign belonged to my father. Let me patch into the old line.",
        ],
        [
          "MARA · DISPATCH",
          "First, keep the station standing. Something followed the signal home.",
        ],
      ],
      radio: [
        "The machines are following the buried telephone cable. They know exactly where we are.",
      ],
      outro: [
        [
          "IVO · ENGINEER",
          "There is a voice under the carrier tone. Not a recording. He said my name.",
        ],
        [
          "MARA · DISPATCH",
          "The transmission comes from the quarry. We leave at first light.",
        ],
      ],
    },
    {
      id: "quarry-ledger",
      title: "The Quarry Ledger",
      place: "Gallows Quarry",
      map: 1,
      waves: 6,
      offset: 2,
      cash: 850,
      reward: 250,
      relays: 2,
      reveal: 2,
      repair: 5,
      goal: "Recover both sealed records and survive six waves.",
      focus: "armored",
      intro: [
        [
          "MARA · DISPATCH",
          "The company listed this quarry as empty. Those fresh tracks say otherwise.",
        ],
        [
          "IVO · ENGINEER",
          "Two records lockers survived the closure. Stand on their markers to force the seals.",
        ],
        [
          "MARA · DISPATCH",
          "Open them while the towers hold the road. We need names, not another company statement.",
        ],
      ],
      radio: [
        "Records lockers located. Leave one builder repairing while the other manages the defense.",
      ],
      outro: [
        [
          "IVO · ENGINEER",
          "A hundred and twelve workers. Every one declared missing on the same day.",
        ],
        [
          "MARA · DISPATCH",
          "And the power bill never stopped. Something below the quarry is still running.",
        ],
      ],
    },
    {
      id: "night-convoy",
      title: "The Night Convoy",
      place: "Pine Service Road",
      map: 0,
      waves: 6,
      offset: 4,
      cash: 1100,
      reward: 320,
      relays: 0,
      convoy: true,
      convoyAt: 2,
      goal: "Escort the evidence truck to the road entrance. Survive six waves.",
      focus: "runner",
      intro: [
        [
          "MARA · DISPATCH",
          "Someone cut the valley road behind us. The ledger has to reach the outside.",
        ],
        [
          "IVO · ENGINEER",
          "I loaded it onto a maintenance truck. It will drive out against the incoming machines.",
        ],
        [
          "MARA · DISPATCH",
          "Clear its route. If that truck goes down, the evidence goes with it.",
        ],
      ],
      radio: [
        "Evidence truck departing the base. Its armor will not hold against a crowd.",
      ],
      outro: [
        [
          "MARA · DISPATCH",
          "Truck is clear. A newspaper in the capital has the names.",
        ],
        [
          "UNKNOWN · OPEN CHANNEL",
          "Do not shut down the relay. We are still inside.",
        ],
      ],
    },
    {
      id: "white-noise",
      title: "White Noise",
      place: "Frost Relay",
      map: 2,
      waves: 7,
      offset: 6,
      cash: 1450,
      reward: 400,
      relays: 3,
      reveal: 2,
      repair: 6,
      goal: "Retune three signal relays and survive seven waves.",
      focus: "stalker",
      intro: [
        [
          "IVO · ENGINEER",
          "The mountain relay is scrambling the voices. We have to retune all three dishes.",
        ],
        [
          "MARA · DISPATCH",
          "The snow is covering their approach. Bring hidden detection.",
        ],
        [
          "IVO · ENGINEER",
          "If we can separate the signals, we can find out who is speaking.",
        ],
      ],
      radio: [
        "The relays are exposed. Follow the numbered gold markers and stand on each one to retune it.",
      ],
      outro: [
        [
          "IVO · ENGINEER",
          "These are not voices trapped in a machine. They are radio operators. Still alive.",
        ],
        [
          "MARA · DISPATCH",
          "The company has been using them to guide its weapons. We need a way into the control works.",
        ],
      ],
    },
    {
      id: "sealed-gate",
      title: "The Sealed Gate",
      place: "Quarry Control Works",
      map: 1,
      waves: 7,
      offset: 8,
      cash: 1900,
      reward: 480,
      relays: 2,
      reveal: 3,
      repair: 7,
      shielded: true,
      goal: "Cut both shield feeds, then defeat the Gatekeeper.",
      focus: "shield",
      boss: "The Gatekeeper",
      intro: [
        [
          "MARA · DISPATCH",
          "One siege engine is guarding the control entrance. Its shield draws from two feeder boxes.",
        ],
        [
          "IVO · ENGINEER",
          "Keep it busy. I can cut a feeder if a builder can stay on the marker long enough.",
        ],
        [
          "MARA · DISPATCH",
          "Do not waste the entire defense on that shield. Kill the feeds first.",
        ],
      ],
      radio: [
        "Shield feeds located. Repair markers are now active. The Gatekeeper cannot be damaged until both are cut.",
      ],
      outro: [
        [
          "IVO · ENGINEER",
          "The Gatekeeper was taking orders from one room. My father is in there.",
        ],
        [
          "MARA · DISPATCH",
          "Then we get him out before they burn the building.",
        ],
      ],
    },
    {
      id: "last-ambulance",
      title: "The Last Ambulance",
      place: "North Pass",
      map: 2,
      waves: 8,
      offset: 10,
      cash: 2400,
      reward: 560,
      relays: 0,
      convoy: true,
      convoyAt: 3,
      goal: "Protect the rescued operators in their transport. Survive eight waves.",
      focus: "air",
      intro: [
        [
          "IVO · ENGINEER",
          "We found thirty survivors. The rest were transferred to the central exchange.",
        ],
        [
          "MARA · DISPATCH",
          "Get the injured into the transport. Aircraft are coming over the pass.",
        ],
        [
          "IVO · ENGINEER",
          "My father refused to leave. He says someone has to keep the exchange awake.",
        ],
      ],
      radio: [
        "Medical transport departing. Keep ground enemies away from it and watch the aircraft.",
      ],
      outro: [
        [
          "MARA · DISPATCH",
          "The transport made it. The operators say the exchange has one final order queued.",
        ],
        [
          "IVO · ENGINEER",
          "A strike on every settlement in the valley. That is why he stayed.",
        ],
      ],
    },
    {
      id: "borrowed-voice",
      title: "A Borrowed Voice",
      place: "Exchange Perimeter",
      map: 0,
      waves: 8,
      offset: 12,
      cash: 2900,
      reward: 650,
      relays: 3,
      reveal: 3,
      repair: 7,
      goal: "Sever three command links and survive eight waves.",
      focus: "sapper",
      intro: [
        [
          "FATHER · RADIO",
          "Ivo, listen carefully. They can use my voice. Do not trust an order because it sounds like me.",
        ],
        [
          "MARA · DISPATCH",
          "Three command links connect the exchange to its army. We can cut them from outside.",
        ],
        ["IVO · ENGINEER", "Then the only voice left will be his."],
      ],
      radio: [
        "Command links exposed. Enemy sappers are moving in; spread out your defenses.",
      ],
      outro: [
        [
          "FATHER · RADIO",
          "That was me. You did it. The launch order is isolated.",
        ],
        [
          "MARA · DISPATCH",
          "One engine still has a physical connection. We finish this at the exchange.",
        ],
      ],
    },
    {
      id: "last-signal",
      title: "The Last Signal",
      place: "Central Exchange",
      map: 1,
      waves: 9,
      offset: 14,
      cash: 3800,
      reward: 900,
      relays: 3,
      reveal: 4,
      repair: 8,
      shielded: true,
      goal: "Disconnect all three launch feeds and destroy the Exchange Engine.",
      focus: "aegis",
      boss: "The Exchange Engine",
      intro: [
        [
          "MARA · DISPATCH",
          "This is the last road into the exchange. Once we start, every machine left in the valley will come here.",
        ],
        [
          "IVO · ENGINEER",
          "Three launch feeds. One engine. When we cut the feeds, it loses its shield.",
        ],
        [
          "FATHER · RADIO",
          "Keep your receivers on. This time, I am coming home.",
        ],
      ],
      radio: [
        "Launch feeds identified. Cut all three to expose the Exchange Engine.",
      ],
      outro: [
        [
          "MARA · DISPATCH",
          "All launch signals are dead. The valley is clear.",
        ],
        ["IVO · ENGINEER", "Dad?"],
        [
          "FATHER · RADIO",
          "I can see the station lights. Leave one on for me.",
        ],
        [
          "MARA · DISPATCH",
          "Station Seven, open channel. Everyone accounted for.",
        ],
      ],
    },
  ];
  const byId = Object.fromEntries(
    missions.map((m, i) => [m.id, { ...m, index: i }]),
  );
  function progress(raw) {
    const completed = {};
    for (const m of missions) {
      const value = raw?.completed?.[m.id];
      if (["bronze", "silver", "gold"].includes(value)) completed[m.id] = value;
    }
    return { completed };
  }
  function unlocked(state, index) {
    return index === 0 || !!state.completed[missions[index - 1]?.id];
  }
  function complete(raw, id, hpRatio) {
    const state = progress(raw),
      m = byId[id];
    if (!m || !unlocked(state, m.index))
      return { state, first: false, reward: 0 };
    const medal =
        hpRatio >= 0.85 ? "gold" : hpRatio >= 0.5 ? "silver" : "bronze",
      rank = ["bronze", "silver", "gold"];
    const first = !state.completed[id];
    if (first || rank.indexOf(medal) > rank.indexOf(state.completed[id]))
      state.completed[id] = medal;
    return { state, first, reward: first ? m.reward : 0 };
  }
  function options(id, seed) {
    const m = byId[id];
    if (!m) return null;
    return {
      mode: "campaign",
      campaignMission: id,
      map: m.map,
      procedural: true,
      layoutId: (seed >>> 0) % 120,
      seed: seed >>> 0,
    };
  }
  function plan(id, wave, count, seed, make) {
    const m = byId[id];
    if (!m || wave > m.waves) return [];
    const units = make(wave + m.offset, count, seed, "defense").filter(
      (k) => k !== "boss",
    );
    for (let i = 0; i < Math.min(2 + Math.floor(wave / 2), 5); i++)
      units.splice(Math.min(units.length, 2 + i * 4), 0, m.focus);
    const result = units.slice(0, 47);
    if (wave === m.waves) result.push("boss");
    return result;
  }
  function install(Game, api) {
    const { CELL: C, dist, position, wavePlan, water, highGround } = api,
      original = {
        canStart: Game.prototype.canStart,
        startWave: Game.prototype.startWave,
        spawn: Game.prototype.spawn,
        finishWave: Game.prototype.finishWave,
        step: Game.prototype.step,
        placement: Game.prototype.placement,
        hit: Game.prototype.hit,
      };
    Object.assign(Game.prototype, {
      initCampaign(id) {
        const m = byId[id];
        if (!m) return;
        this.campaign = {
          id,
          relays: [],
          convoy: null,
          announced: false,
          failure: "",
        };
        this.cash = this.count * m.cash;
        for (const p of this.players) p.cash = m.cash;
        const path = this.arena.paths[0],
          used = new Set();
        for (let i = 0; i < m.relays; i++) {
          const at = position(this.arena, 0, path.total * (0.28 + i * 0.22)),
            sites = [];
          for (let r = 1; r < this.arena.rows - 1; r++)
            for (let c = 1; c < this.arena.cols - 1; c++) {
              const key = c + "," + r,
                p = { x: (c + 0.5) * C, y: (r + 0.5) * C };
              if (
                this.arena.roads.has(key) ||
                used.has(key) ||
                water(this.arena, c, r) ||
                highGround(this.arena, c, r)
              )
                continue;
              sites.push({
                c,
                r,
                ...p,
                score: dist(p, at) + dist(p, this.players[0]) * 0.03,
              });
            }
          const site = sites.sort((a, b) => a.score - b.score)[0];
          if (site) {
            used.add(site.c + "," + site.r);
            this.campaign.relays.push({ ...site, progress: 0, done: false });
          }
        }
        if (m.convoy) {
          const p = position(this.arena, 0, path.total);
          this.campaign.convoy = {
            progress: path.total,
            x: p.x,
            y: p.y,
            angle: p.angle + Math.PI,
            hp: 150,
            maxHp: 150,
            done: false,
            contactAt: 0,
          };
        }
      },
      campaignDefinition() {
        return byId[this.campaign?.id] || null;
      },
      waveLimit() {
        return this.campaignDefinition()?.waves || api.MODES[this.mode].waves;
      },
      campaignReady() {
        return (
          !!this.campaign &&
          this.campaign.relays.every((q) => q.done) &&
          (!this.campaign.convoy || this.campaign.convoy.done)
        );
      },
      campaignStatus() {
        const m = this.campaignDefinition();
        if (!m) return "";
        const c = this.campaign,
          done = c.relays.filter((q) => q.done).length;
        if (c.failure) return c.failure;
        if (c.relays.length && this.wave < (m.reveal || 2))
          return (
            "Hold until wave " +
            (m.reveal || 2) +
            " to locate the " +
            (m.shielded ? "shield feeds" : "objectives") +
            "."
          );
        const parts = [];
        if (c.relays.length)
          parts.push(
            done +
              "/" +
              c.relays.length +
              " " +
              (m.shielded
                ? "feeds disconnected"
                : m.id === "quarry-ledger"
                  ? "records secured"
                  : "relays secured") +
              (done < c.relays.length
                ? " · Stand on gold markers to work."
                : ""),
          );
        if (c.convoy)
          parts.push(
            c.convoy.done
              ? "Transport clear."
              : this.wave < (m.convoyAt || 2)
                ? "Transport leaves on wave " + (m.convoyAt || 2) + "."
                : "Transport armor " +
                  Math.ceil(c.convoy.hp) +
                  "/" +
                  c.convoy.maxHp,
          );
        parts.push(
          "Hold " + Math.min(this.wave, m.waves) + "/" + m.waves + " waves.",
        );
        return parts.join(" · ");
      },
      campaignStep(dt) {
        const m = this.campaignDefinition(),
          c = this.campaign;
        if (!m || ["over", "won"].includes(this.phase)) return;
        if (this.wave >= (m.reveal || 2) && c.relays.length) {
          if (!c.announced) {
            c.announced = true;
            this.emit("campaign-radio", { text: m.radio[0] });
          }
          for (const q of c.relays) {
            if (q.done) continue;
            const workers = this.players.filter(
              (p) => p.c === q.c && p.r === q.r,
            ).length;
            if (workers) {
              q.progress = Math.min(
                m.repair || 6,
                q.progress + dt * Math.min(1.5, workers),
              );
              if (q.progress >= (m.repair || 6) - 1e-8) {
                q.done = true;
                this.emit("campaign-radio", {
                  text:
                    "Objective secured · " +
                    c.relays.filter((q) => q.done).length +
                    "/" +
                    c.relays.length,
                });
              }
            }
          }
        }
        const v = c.convoy;
        if (v && !v.done && this.wave >= (m.convoyAt || 2)) {
          if (!c.announced) {
            c.announced = true;
            this.emit("campaign-radio", { text: m.radio[0] });
          }
          v.progress = Math.max(0, v.progress - dt * 38);
          const p = position(this.arena, 0, v.progress);
          v.x = p.x;
          v.y = p.y;
          v.angle = p.angle + Math.PI;
          if (v.contactAt <= this.time) {
            const near = this.enemies.filter(
              (e) => !e.dead && !e.air && dist(e, v) < C * 0.9,
            );
            if (near.length) {
              v.hp = Math.max(
                0,
                v.hp -
                  near.reduce(
                    (n, e) => n + (e.kind === "boss" ? 18 : e.miniboss ? 8 : 3),
                    0,
                  ),
              );
              v.contactAt = this.time + 1;
            }
          }
          if (v.hp <= 0) {
            c.failure = "The transport was destroyed.";
            this.phase = "over";
            this.emit("over");
            return;
          }
          if (v.progress === 0) {
            v.done = true;
            this.emit("campaign-radio", {
              text: "Transport clear. Finish the remaining waves.",
            });
          }
        }
        if (m.shielded && c.relays.every((q) => q.done))
          for (const e of this.enemies)
            if (e.campaignShield) {
              e.campaignShield = false;
              e.shield = e.maxShield = 0;
              this.emit("campaign-radio", {
                text: "Shield feeds cut. The engine is exposed.",
              });
            }
        if (
          this.wave >= m.waves &&
          this.phase === "build" &&
          !this.enemies.some((e) => !e.dead) &&
          !this.queue.length &&
          this.campaignReady()
        )
          this.phase = "won";
      },
    });
    Game.prototype.canStart = function () {
      return (
        !(this.campaign && this.wave >= this.waveLimit()) &&
        original.canStart.call(this)
      );
    };
    Game.prototype.startWave = function () {
      const m = this.campaignDefinition();
      if (m && this.wave >= m.waves) return false;
      const started = original.startWave.call(this);
      if (!started || !m) return started;
      this.queue = plan(m.id, this.wave, this.count, this.seed, wavePlan);
      this.waveTotal = this.queue.length;
      return true;
    };
    Game.prototype.spawn = function (...args) {
      const m = this.campaignDefinition(),
        wave = this.wave;
      let e;
      if (m) this.wave += m.offset;
      try {
        e = original.spawn.apply(this, args);
      } finally {
        this.wave = wave;
      }
      if (e && m && e.kind === "boss") {
        e.name =
          m.boss ||
          [
            "Signal Breaker",
            "Quarry Foreman",
            "Roadblock",
            "Frost Warden",
            "Gatekeeper",
            "Pass Sentinel",
            "Command Carrier",
            "Exchange Engine",
          ][m.index];
        if (m.shielded && !this.campaign.relays.every((q) => q.done)) {
          e.campaignShield = true;
          e.shield = e.maxShield = e.maxHp * 0.4;
        }
      }
      return e;
    };
    Game.prototype.hit = function (e, ...args) {
      if (e?.campaignShield && !this.campaign?.relays.every((q) => q.done)) {
        e.hitAt = this.time;
        return;
      }
      return original.hit.call(this, e, ...args);
    };
    Game.prototype.finishWave = function () {
      original.finishWave.call(this);
      if (this.campaign && this.phase === "won" && !this.campaignReady())
        this.phase = "build";
    };
    Game.prototype.step = function (dt = api.DT) {
      original.step.call(this, dt);
      if (this.campaign) this.campaignStep(Math.max(0, Math.min(0.05, dt)));
    };
    Game.prototype.placement = function (
      id,
      c = this.players[id]?.c,
      r = this.players[id]?.r,
    ) {
      const p = this.players[id];
      if (p && this.campaign?.relays.some((q) => q.c === c && q.r === r))
        return {
          ok: false,
          reason:
            "Signal relay · stand here to work once objectives are active.",
        };
      return original.placement.call(this, id, c, r);
    };
  }
  function validState(c) {
    return (
      c === null ||
      c === undefined ||
      !!(
        c &&
        byId[c.id] &&
        Array.isArray(c.relays) &&
        c.relays.length === byId[c.id].relays &&
        c.relays.every(
          (q) =>
            q &&
            ["c", "r", "x", "y", "progress"].every((k) =>
              Number.isFinite(q[k]),
            ) &&
            q.progress >= 0 &&
            q.progress <= (byId[c.id].repair || 6) &&
            typeof q.done === "boolean",
        ) &&
        Boolean(c.convoy) === Boolean(byId[c.id].convoy) &&
        (!c.convoy ||
          (["progress", "x", "y", "angle", "hp", "maxHp", "contactAt"].every(
            (k) => Number.isFinite(c.convoy[k]),
          ) &&
            c.convoy.hp >= 0 &&
            typeof c.convoy.done === "boolean"))
      )
    );
  }
  function draw(g, game) {
    const m = byId[game.campaign?.id];
    if (!m) return;
    const C = 48,
      time = game.time;
    if (game.wave >= (m.reveal || 2))
      for (const [i, q] of game.campaign.relays.entries()) {
        g.save();
        g.translate(q.x, q.y);
        const pulse = 1 + Math.sin(time * 3) * 0.08;
        g.strokeStyle = q.done ? "#8ed8ae" : "#f3ca7e";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, 20 * pulse, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "#163339";
        g.fillRect(-13, -17, 26, 29);
        g.fillStyle = q.done ? "#8bd4a4" : "#dbb36e";
        g.fillRect(-10, -14, 20, 4);
        g.fillStyle = "#cdd9c4";
        g.fillRect(-6, -5, 12, 2);
        g.fillRect(-6, 0, 8, 2);
        g.strokeStyle = "#b2c4af";
        g.beginPath();
        g.moveTo(0, -17);
        g.lineTo(0, -32);
        g.stroke();
        g.fillStyle = q.done ? "#9de0b2" : "#ffdf9b";
        g.font = "bold 12px monospace";
        g.textAlign = "center";
        g.fillText(q.done ? "✓" : String(i + 1), 0, -38);
        if (!q.done) {
          g.fillStyle = "#2a4748";
          g.fillRect(-21, 23, 42, 5);
          g.fillStyle = "#efc77f";
          g.fillRect(-21, 23, (42 * q.progress) / (m.repair || 6), 5);
        }
        g.restore();
      }
    const v = game.campaign.convoy;
    if (v && !v.done) {
      g.save();
      g.translate(v.x, v.y);
      root.GridHardware.vehicle(g, "apc", v.angle, v.angle, time, 0);
      g.fillStyle = "#213e46";
      g.fillRect(-26, 24, 52, 5);
      g.fillStyle = v.hp > 50 ? "#cbdba5" : "#f69b84";
      g.fillRect(-26, 24, (52 * v.hp) / v.maxHp, 5);
      g.font = "bold 9px monospace";
      g.textAlign = "center";
      g.fillStyle = "#fff0c8";
      g.fillText("TRANSPORT", 0, -28);
      g.restore();
    }
  }
  const api = {
    missions,
    byId,
    progress,
    unlocked,
    complete,
    options,
    plan,
    install,
    validState,
    draw,
  };
  root.GridCampaign = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
