import {
  npcPosition,
  canStand,
  terrainHeight,
  STALLS,
  SEATS,
  PLAY_SPOTS,
  DEFAULT_APPEARANCE,
} from "./public/shared.js";
const NAMES = [
  "Mara",
  "Bram",
  "Juniper",
  "Otto",
  "Tessa",
  "Finn",
  "Wren",
  "Nell",
  "Arlo",
  "Cora",
  "Hazel",
  "Ivo",
  "Luca",
  "Mabel",
  "Nico",
  "Olive",
  "Poppy",
  "Quinn",
  "Rory",
  "Sage",
  "Theo",
  "Una",
];
export function villageLife(physics) {
  const npcs = new Map(
    NAMES.map((name, i) => {
      const p =
        i < STALLS.length
          ? { x: STALLS[i].x, z: STALLS[i].z - 1.7, yaw: Math.PI }
          : npcPosition(i, Date.now() / 1000);
      return [
        "npc-" + i,
        {
          id: "npc-" + i,
          username: name,
          name,
          index: i,
          ...p,
          y: 0,
          vx: 0,
          vz: 0,
          hp: 100,
          state: "wander",
          until: 0,
          target: null,
          npc: true,
          appearance: {
            ...DEFAULT_APPEARANCE,
            shirt: ["#a3765f", "#7c8f69", "#798e9a", "#c2a76b", "#9e879e"][
              i % 5
            ],
            skin: ["#d1a47b", "#a57151", "#e1bc97", "#755342"][i % 4],
            hair: ["#42372c", "#a78551", "#a8a496"][i % 3],
          },
          input: {},
        },
      ];
    }),
  );
  const stock = new Map(STALLS.map((s) => [s.id, 8]));
  let restockAt = Date.now() + 120000;
  function near(p, list, r) {
    return list
      .filter((n) => Math.hypot(n.x - p.x, n.z - p.z) < r)
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
      )[0];
  }
  function context(p) {
    if (p.vehicle) return { kind: "car", name: "Exit vehicle" };
    if (p.sitting) return { kind: "stand", name: "Stand up" };
    const car = [...physics.cars.values()].find(
      (c) =>
        !c.driver &&
        Math.abs(c.speed) < 4 &&
        Math.hypot(c.body.position.x - p.x, c.body.position.z - p.z) < 3,
    );
    if (car) return { kind: "enter-car", name: "Enter vehicle" };
    const stall = near(p, STALLS, 3.4);
    if (stall)
      return {
        kind: "vendor",
        id: stall.id,
        name: "Browse " + stall.goods,
        goods: stall.goods,
        price: stall.price,
        stock: stock.get(stall.id),
        owner: NAMES[stall.owner],
      };
    const seat = near(p, SEATS, 1.35);
    if (seat) return { kind: "seat", id: seat.id, name: "Sit down" };
    const spot = near(p, PLAY_SPOTS, 2.2);
    if (spot) return { kind: spot.kind, id: spot.id, name: spot.name };
    const npc = near(
      p,
      [...npcs.values()].filter((n) => !n.ragdoll),
      3,
    );
    if (npc)
      return {
        kind: "npc",
        id: npc.id,
        name: "Talk to " + npc.name,
        text: dialogue(npc),
      };
    return null;
  }
  function dialogue(npc) {
    if (npc.state === "angry") return "Hey! Leave my neighbors alone!";
    if (npc.state === "flee")
      return "Nope. Absolutely not. I am taking a very long lunch break.";
    const lines = [
      "Fresh food at the market. Please pay before you snack.",
      "That spring pad in the sandbox? Occupational hazard.",
      "Someone tried to drive a sofa through the gate yesterday.",
      "Press E near a chair. Much better than standing all day.",
      "The boss arena is west of the village. I am staying here.",
      "You can wave at people instead of punching them. Just saying.",
      "Try the village bell. We have all lost our hearing anyway.",
      "Jump first, then ragdoll. Trust me. Or do not.",
    ];
    return lines[npc.index % lines.length];
  }
  function punch(p, now) {
    if (p.party || p.vehicle || p.ragdoll)
      throw Error("Punch while free and on foot.");
    if (now - (p.punchAt || 0) < 550) return null;
    p.punchAt = now;
    p.emote = "point";
    p.emoteUntil = now + 400;
    const npc = near(
      p,
      [...npcs.values()].filter((n) => !n.ragdoll),
      3,
    );
    if (!npc) return null;
    npc.hp -= 20;
    npc.talkUntil = 0;
    npc.target = p.id;
    npc.until = now + 14000;
    npc.state = npc.index % 3 === 0 ? "angry" : "flee";
    if (npc.hp <= 0) {
      physics.ragdoll(
        npc,
        { x: -Math.sin(p.yaw) * 8, y: 5, z: -Math.cos(p.yaw) * 8 },
        now,
      );
      npc.hp = 100;
      npc.state = "flee";
    }
    return { npc: npc.name, text: dialogue(npc) };
  }
  function trade(p, id, steal, accounts, account, now) {
    const stall = STALLS.find((s) => s.id === id);
    if (!stall || Math.hypot(p.x - stall.x, p.z - stall.z) > 3.5)
      throw Error("Walk up to the food stall first.");
    if (p.party || p.vehicle || p.ragdoll) throw Error("Shop while on foot.");
    if (now - (p.tradeAt || 0) < 900) throw Error("One at a time.");
    if (!stock.get(id)) throw Error("Sold out. Come back in a moment.");
    if (!steal) {
      if (!account) throw Error("Sign in to spend coins, or browse for now.");
      accounts.spend(account.id, stall.price);
    }
    stock.set(id, stock.get(id) - 1);
    p.tradeAt = now;
    p.snacks = (p.snacks || 0) + 1;
    p.hp = Math.min(100, (p.hp || 100) + 10);
    if (steal) {
      p.wantedUntil = now + 25000;
      for (const npc of npcs.values())
        if (Math.hypot(npc.x - p.x, npc.z - p.z) < 28) {
          npc.target = p.id;
          npc.until = now + 20000;
          npc.state = npc.index % 3 === 0 ? "angry" : "flee";
        }
    }
    return {
      text: steal
        ? `You stole ${stall.goods}. The villagers noticed!`
        : `Enjoy your ${stall.goods}.`,
      snacks: p.snacks,
    };
  }
  function interact(p, physics, now) {
    const c = context(p);
    if (!c) {
      physics.enter(p);
      return { kind: "car", name: "Enter vehicle" };
    }
    if (c.kind === "enter-car") {
      physics.enter(p);
      return c;
    }
    if (c.kind === "npc") {
      const n = npcs.get(c.id);
      n.talkUntil = now + 8000;
      n.vx = 0;
      n.vz = 0;
    }
    if (c.kind === "car") {
      physics.exit(p);
      return c;
    }
    if (c.kind === "stand") {
      p.sitting = null;
      p.emote = null;
      return c;
    }
    if (c.kind === "seat") {
      const seat = SEATS.find((s) => s.id === c.id);
      Object.assign(p, {
        x: seat.x,
        z: seat.z,
        y: 0.25,
        vx: 0,
        vz: 0,
        sitting: seat.id,
        yaw: seat.yaw,
        emote: "sit",
        emoteUntil: now + 86400000,
      });
    }
    if (c.kind === "wish") {
      p.emote = "cheer";
      p.emoteUntil = now + 4500;
      c.text = [
        "The fountain grants you one extremely damp wish.",
        "You wish for more wishes. The fountain looks disappointed.",
        "A fish judges your life choices.",
      ][Math.floor(now / 1000) % 3];
    }
    if (c.kind === "bell") {
      p.emote = "cheer";
      p.emoteUntil = now + 2000;
      c.text = "DING! The entire village politely regrets this.";
    }
    if (c.kind === "dance") {
      p.emote = "dance";
      p.emoteUntil = now + 10000;
      c.text = "Dance-off. No skill required.";
    }
    if (c.kind === "spring") {
      p.vy = 15;
      p.y = (p.y || 0) + 0.1;
      c.text = "Boing!";
    }
    return c;
  }
  function tick(players, now, dt) {
    if (now > restockAt) {
      for (const s of STALLS) stock.set(s.id, 8);
      restockAt = now + 120000;
    }
    for (const n of npcs.values()) {
      if (n.ragdoll) continue;
      if (now < (n.talkUntil || 0)) {
        n.vx = 0;
        n.vz = 0;
        continue;
      }
      const oldX = n.x,
        oldZ = n.z,
        target = players.get(n.target);
      if (now < n.until && target) {
        const dx = target.x - n.x,
          dz = target.z - n.z,
          d = Math.hypot(dx, dz) || 1,
          sign = n.state === "flee" ? -1 : 1,
          speed = n.state === "flee" ? 5.5 : 4.2;
        const x = n.x + (dx / d) * speed * sign * dt,
          z = n.z + (dz / d) * speed * sign * dt;
        if (canStand(x, n.z)) n.x = x;
        if (canStand(n.x, z)) n.z = z;
        if (
          n.state === "angry" &&
          d < 2.3 &&
          now - (n.hitAt || 0) > 1200 &&
          !target.party &&
          !target.vehicle &&
          !target.ragdoll
        ) {
          n.hitAt = now;
          target.hp = Math.max(0, (target.hp || 100) - 10);
          target.vx += (dx / d) * 4;
          target.vz += (dz / d) * 4;
          if (target.hp <= 0) {
            physics.ragdoll(
              target,
              { x: (dx / d) * 9, y: 5, z: (dz / d) * 9 },
              now,
            );
            target.hp = 100;
          }
        }
      } else {
        n.state = "wander";
        const desired =
            n.index < STALLS.length
              ? { x: STALLS[n.index].x, z: STALLS[n.index].z - 1.7 }
              : npcPosition(n.index, now / 1000),
          dx = desired.x - n.x,
          dz = desired.z - n.z,
          d = Math.hypot(dx, dz) || 1;
        const x = n.x + (dx / d) * Math.min(d, 2.2 * dt),
          z = n.z + (dz / d) * Math.min(d, 2.2 * dt);
        if (canStand(x, n.z)) n.x = x;
        if (canStand(n.x, z)) n.z = z;
      }
      n.vx = (n.x - oldX) / Math.max(dt, 0.001);
      n.vz = (n.z - oldZ) / Math.max(dt, 0.001);
      n.y = terrainHeight(n.x, n.z);
      if (Math.hypot(n.vx, n.vz) > 0.1) n.yaw = Math.atan2(-n.vx, -n.vz);
    }
  }
  return {
    npcs,
    context,
    interact,
    punch,
    trade,
    tick,
    snapshot: () =>
      [...npcs.values()].map((n) => ({
        id: n.id,
        index: n.index,
        name: n.name,
        x: n.x,
        y: n.y,
        z: n.z,
        yaw: n.yaw,
        state: n.state,
        ragdoll: !!n.ragdoll,
        hp: n.hp,
        appearance: n.appearance,
        vx: n.vx,
        vz: n.vz,
      })),
  };
}
