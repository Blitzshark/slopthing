import { CX, CY, W, H, clamp } from "./public/boss-shared.js";

// Later stages change the task's rules, not just target counts or health.
export const STAGE_TRIALS = {
  ember: [
    {
      mode: "carry",
      title: "QUENCH THE FURNACE",
      item: "COOLANT",
      target: "FURNACE",
      visual: "vial",
      goalVisual: "vent",
      instruction: "F: take coolant, then deliver it to each furnace.",
    },
    {
      mode: "hit",
      title: "BREAK THE BELLOWS",
      target: "BELLOWS",
      visual: "bellows",
      window: true,
      instruction: "Shoot the bellows while their shutters are open.",
    },
  ],
  frost: [
    {
      mode: "channel",
      title: "THAW THE ARCHIVE",
      target: "BRAZIER",
      visual: "brazier",
      instruction: "Hold F at each brazier to thaw the trapped memories.",
    },
    {
      mode: "collect",
      title: "CATCH THE MEMORIES",
      target: "MEMORY",
      visual: "mirror",
      moving: true,
      instruction: "Touch the drifting memories before they circle away.",
    },
  ],
  storm: [
    {
      mode: "sequence",
      title: "REWIRE THE STATION",
      target: "SWITCH",
      visual: "fuse",
      instruction: "F: flip the lit switches in their marked order.",
    },
    {
      mode: "escort",
      title: "GROUND THE LIVE CORE",
      target: "CHECKPOINT",
      visual: "core",
      instruction:
        "Stay beside the core and hold F to guide it through the grounding stations.",
    },
  ],
  eclipse: [
    {
      mode: "hunt",
      title: "RECOVER THE WARDEN SIGILS",
      item: "SIGIL",
      target: "WARDEN",
      visual: "sigil",
      instruction:
        "Enter both portals. Defeat each warden, collect its sigil and return it.",
    },
    {
      mode: "channel",
      title: "STABILIZE THE ANCHORS",
      target: "ANCHOR",
      visual: "rift",
      moving: true,
      instruction:
        "Follow each drifting anchor and hold F nearby to stabilize it.",
    },
    {
      mode: "sequence",
      title: "SEAL THE LAST CROSSING",
      target: "RUNE",
      visual: "rift",
      instruction:
        "F: seal the revealed runes in order before the crossing reopens.",
    },
  ],
  thorn: [
    {
      mode: "hit",
      title: "DESTROY THE BROOD PODS",
      target: "BROOD POD",
      visual: "pod",
      instruction:
        "Destroy the brood pods. Each broken pod releases a sporeling.",
    },
    {
      mode: "channel",
      title: "CLEANSE THE ROOT BEDS",
      target: "ROOT BED",
      visual: "soil",
      defend: true,
      instruction:
        "Hold F inside each root bed. Progress fades while the bed is abandoned.",
    },
  ],
  iron: [
    {
      mode: "carry",
      title: "DISABLE THE POWER FEEDS",
      item: "BATTERY",
      target: "BREAKER",
      visual: "battery",
      goalVisual: "fuse",
      instruction:
        "F: carry a battery to each breaker to overload the armor feeds.",
    },
    {
      mode: "sequence",
      title: "VENT THE REACTOR",
      target: "CRANK",
      visual: "wheel",
      instruction: "F: turn the lit pressure cranks in order.",
    },
  ],
  tide: [
    {
      mode: "escort",
      title: "RAISE THE DIVING BELL",
      target: "MOORING",
      visual: "bell",
      instruction:
        "Stay beside the diving bell and hold F to tow it through the marked moorings.",
    },
    {
      mode: "hit",
      title: "REMOVE THE PARASITES",
      target: "PARASITE",
      visual: "parasite",
      attached: true,
      instruction: "Shoot the parasites clinging to the moving leviathan.",
    },
  ],
  sand: [
    {
      mode: "sequence",
      title: "RESTORE THE RUNE ORDER",
      target: "RUNE",
      visual: "rune",
      instruction: "F: step through the lit runes in their revealed order.",
    },
    {
      mode: "channel",
      title: "TURN BACK THE HOURGLASSES",
      target: "HOURGLASS",
      visual: "hourglass",
      window: true,
      instruction: "Hold F at a gold hourglass while time flows forward.",
    },
    {
      mode: "collect",
      title: "RECOVER THE LOST SECONDS",
      target: "SECOND",
      visual: "clock",
      moving: true,
      instruction:
        "Touch the moving clock fragments to recover the stolen seconds.",
    },
  ],
};

export class StageTrial {
  constructor(encounter) {
    this.e = encounter;
    this.spec = STAGE_TRIALS[encounter.id]?.[encounter.phase - 2];
    this.mode = this.spec.mode;
  }
  setup(a) {
    const e = this.e,
      s = this.spec;
    e.variant = `${e.id}-${e.phase}`;
    e.title = s.title;
    e.instruction = s.instruction;
    e.carrierLabel = s.item || null;
    e.required =
      this.mode === "hunt" ? 2 : 3 + (e.challenge === "Extreme" ? 1 : 0);
    const avoidSupply = ["carry", "escort"].includes(this.mode);
    const points = e
      .positions(a, e.required + (avoidSupply ? 2 : 0))
      .filter((p) => !avoidSupply || Math.hypot(p.x - CX, p.y - CY - 440) > 220)
      .slice(0, e.required);
    if (avoidSupply) e.required = points.length;
    const object = (kind, p, extra = {}) =>
      e.object(kind, p.x, p.y, {
        label: s.target,
        visual: s.visual,
        workRequired: 3.5 * e.workScale,
        ...extra,
      });
    if (this.mode === "carry") {
      object(
        "trial-cache",
        { x: CX, y: CY + 440 },
        { label: s.item, infinite: true },
      );
      points.forEach((p, i) =>
        object("trial-deposit", p, { order: i, visual: s.goalVisual }),
      );
    } else if (this.mode === "hunt") {
      e.object("portal", CX - 500, CY + 300, { to: 1 });
      e.object("portal", CX + 500, CY + 300, { to: 2 });
      for (const realm of [1, 2]) {
        e.object("portal", 470, CY, { realm, to: 0 });
        const id = `warden-${a.serial++}-${realm}`,
          p = { x: 1600, y: 900 + realm * 160 };
        a.adds.push({
          id,
          ...p,
          realm,
          type: "rift-hound",
          hp: 240,
          maxHp: 240,
          attack: 1,
        });
        object("trial-cache", p, {
          realm,
          guardId: id,
          ready: false,
          label: "SIGIL",
        });
      }
    } else if (this.mode === "escort") {
      object(
        "trial-escort",
        { x: CX, y: CY + 420 },
        {
          label: s.visual === "bell" ? "DIVING BELL" : "LIVE CORE",
          visual: s.visual,
        },
      );
      points.forEach((p, i) =>
        object("trial-checkpoint", p, { order: i, visual: "relay" }),
      );
    } else {
      points.forEach((p, i) =>
        object(
          this.mode === "hit"
            ? "trial-hit"
            : this.mode === "collect"
              ? "trial-collect"
              : this.mode === "sequence"
                ? "trial-switch"
                : "trial-channel",
          p,
          {
            order: i,
            homeX: p.x,
            homeY: p.y,
            hp: this.mode === "hit" ? Math.round(180 * e.workScale) : 1,
            maxHp: this.mode === "hit" ? Math.round(180 * e.workScale) : 1,
          },
        ),
      );
    }
    a.boss.shielded = true;
    this.updateObjects(a);
  }
  updateObjects(a) {
    const e = this.e,
      s = this.spec,
      elapsed = a.time - e.started;
    e.windowOpen = !s.window || elapsed % 6 < 3;
    for (const o of e.objects) {
      o.active =
        !o.done &&
        ((this.mode !== "sequence" && o.kind !== "trial-checkpoint") ||
          o.order === e.order) &&
        e.windowOpen;
      if (s.moving && o.kind !== "portal") {
        o.x = o.homeX + Math.cos(elapsed * 0.45 + o.order * 2) * 110;
        o.y = o.homeY + Math.sin(elapsed * 0.45 + o.order * 2) * 80;
      }
      if (s.attached && !o.done) {
        const angle = (o.order * Math.PI * 2) / e.required;
        o.x = clamp(a.boss.x + Math.cos(angle) * 145, 210, W - 210);
        o.y = clamp(a.boss.y + Math.sin(angle) * 135, 240, H - 210);
      }
      if (o.guardId && !o.done) {
        const guard = a.adds.find((g) => g.id === o.guardId && g.hp > 0);
        o.ready = !guard;
        o.active = !guard;
        if (guard) {
          o.x = guard.x;
          o.y = guard.y;
        }
      }
    }
  }
  hit(a, o, n) {
    if (this.mode !== "hit" || !o.active || o.done) return;
    o.hp = Math.max(0, o.hp - n);
    if (o.hp) return;
    this.e.complete(a, o);
    if (this.e.id === "thorn" && a.adds.length < 6)
      a.adds.push({
        id: "pod-" + a.serial++,
        x: o.x,
        y: o.y,
        realm: 0,
        type: "sporeling",
        hp: 85,
        maxHp: 85,
        attack: 1.5,
      });
    if (this.e.count >= this.e.required) this.e.expose(a);
  }
  goal(a, p) {
    const e = this.e,
      realm = p.realm || 0;
    if (this.mode === "hunt") {
      if (realm) {
        if (p.carried)
          return e.objects.find(
            (o) => o.kind === "portal" && o.realm === realm,
          );
        const cache = e.objects.find(
          (o) => o.kind === "trial-cache" && o.realm === realm && !o.done,
        );
        const guard =
          cache && a.adds.find((g) => g.id === cache.guardId && g.hp > 0);
        return guard
          ? { ...guard, kind: "trial-guard" }
          : cache ||
              e.objects.find((o) => o.kind === "portal" && o.realm === realm);
      }
      const cache = e.objects.find((o) => o.kind === "trial-cache" && !o.done);
      return cache
        ? e.objects.find(
            (o) => o.kind === "portal" && o.to === cache.realm && o.realm === 0,
          )
        : null;
    }
    if (this.mode === "carry")
      return p.carried
        ? e.objects.find((o) => o.kind === "trial-deposit" && !o.done)
        : e.objects.find((o) => o.kind === "trial-cache");
    if (this.mode === "escort")
      return e.objects.find((o) => o.kind === "trial-escort");
    return e.objects.find(
      (o) => !o.done && (this.mode !== "sequence" || o.order === e.order),
    );
  }
  step(a, dt) {
    const e = this.e,
      s = this.spec;
    this.updateObjects(a);
    const alive = [...a.players.values()].filter((p) => !p.down && !p.dead);
    if (this.mode === "escort") {
      const orb = e.objects.find((o) => o.kind === "trial-escort"),
        goal = e.objects.find(
          (o) => o.kind === "trial-checkpoint" && o.order === e.order,
        );
      if (
        goal &&
        alive.some(
          (p) =>
            !p.realm &&
            (p.bot || p.input.revive) &&
            Math.hypot(p.x - orb.x, p.y - orb.y) < 180,
        )
      ) {
        const dx = goal.x - orb.x,
          dy = goal.y - orb.y,
          d = Math.hypot(dx, dy) || 1,
          step = Math.min(d, 150 * dt);
        orb.x += (dx / d) * step;
        orb.y += (dy / d) * step;
        if (d < 45) {
          e.complete(a, goal);
          e.order++;
        }
      }
    }
    const worked = new Set();
    for (const p of alive)
      for (const o of e.objects) {
        if (
          o.done ||
          o.realm !== (p.realm || 0) ||
          Math.hypot(p.x - o.x, p.y - o.y) > 85
        )
          continue;
        const interact = !p.fireAction && (p.bot || p.input.revive);
        if (o.kind === "portal" && interact && (p.portalAt || 0) < a.time) {
          const oldRealm = p.realm || 0;
          p.portalAt = a.time + 1.5;
          if (o.to === 0) {
            e.count += p.carried || 0;
            p.carried = 0;
            p.realm = 0;
            p.x = CX + (oldRealm === 1 ? -500 : 500);
            p.y = CY + 300;
          } else {
            p.realm = o.to;
            p.x = 470;
            p.y = CY;
          }
          p.inv = 0.8;
          break;
        }
        if (
          o.kind === "trial-cache" &&
          interact &&
          !p.carried &&
          (!o.guardId || o.ready)
        ) {
          p.carried = 1;
          if (!o.infinite) o.done = true;
        }
        if (o.kind === "trial-deposit" && interact && p.carried) {
          p.carried = 0;
          e.complete(a, o);
        }
        if (o.kind === "trial-collect") e.complete(a, o);
        if (o.kind === "trial-switch" && interact && o.active) {
          e.complete(a, o);
          e.order++;
          this.updateObjects(a);
        }
        if (
          o.kind === "trial-channel" &&
          interact &&
          o.active &&
          !worked.has(o.id)
        ) {
          worked.add(o.id);
          o.progress += dt;
          if (o.progress >= o.workRequired) e.complete(a, o);
        }
      }
    if (s.defend)
      for (const o of e.objects)
        if (!o.done && !worked.has(o.id))
          o.progress = Math.max(0, o.progress - dt * 0.45);
    if (e.count >= e.required) e.expose(a);
  }
  drop(a, p) {
    if (this.mode === "hunt" && p.carried)
      this.e.object("trial-cache", p.x, p.y, {
        realm: p.realm || 0,
        ready: true,
        label: "SIGIL",
        visual: "sigil",
      });
    p.carried = 0;
  }
}
