(function (root) {
  "use strict";
  const upgrades = {
    saw: {
      name: "Saw Launcher",
      cost: 650,
      note: "Sends a rolling saw down the road every 30 combat seconds.",
    },
    armor: {
      name: "Reinforced Walls",
      cost: 450,
      note: "+20 maximum base health and 20% less leak damage.",
    },
    medbay: {
      name: "Repair Crew",
      cost: 600,
      note: "Restores 5 extra base health after each cleared wave.",
    },
    salvage: {
      name: "Salvage Contract",
      cost: 700,
      note: "Earn 12% more cash from defeated enemies.",
    },
    frostline: {
      name: "Cold Perimeter",
      cost: 750,
      note: "Slows enemies in the final three road tiles. Bosses resist the slow.",
    },
    reserve: {
      name: "Reserve Plating",
      cost: 500,
      note: "Adds 35 maximum base health and restores 20 health.",
    },
  };
  const offered = [
    "saw",
    "mortar",
    "arcrail",
    "flamegate",
    "medbay",
    "salvage",
  ];
  Object.assign(upgrades, {
    mortar: {
      name: "Siege Mortar",
      cost: 800,
      note: "Base fires an arcing shell at the lead ground enemy every 18s. 280 area damage; ground targets only.",
    },
    arcrail: {
      name: "Rail Battery",
      cost: 950,
      note: "Piercing rail shot from the base every 13s. 210 damage in a straight line, up to 9 tiles; hits aircraft.",
    },
    flamegate: {
      name: "Flame Gate",
      cost: 700,
      note: "When enemies approach the last 6 road tiles, ignites a patch for 3 seconds. 95 damage every 0.3s; 22s recharge.",
    },
  });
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
  function draft(towers, seed, owner, _wave, roll = 0) {
    const random = rng(
        seed ^
          Math.imul(owner + 1, 73519) ^
          19391 ^
          Math.imul(roll + 1, 114067),
      ),
      pool = towers,
      selected = [];
    const pick = (choices) => {
      const list = choices.filter((d) => !selected.includes(d.id));
      if (list.length)
        selected.push(list[Math.floor(random() * list.length)].id);
    };
    pick(pool.filter((d) => !d.passive && d.damage > 0 && d.price <= 500));
    pick(pool.filter((d) => d.air && !d.passive && d.price <= 1600));
    pick(pool.filter((d) => !d.passive && d.price <= 1500));
    while (selected.length < 5) {
      const old = selected.length;
      pick(pool);
      if (selected.length === old) break;
    }
    return selected;
  }
  function install(Game, api) {
    const originalBuy = Game.prototype.buyBaseUpgrade,
      originalCost = Game.prototype.baseUpgradeCost;
    Object.assign(Game.prototype, {
      initializeDraft() {
        if (this._draftInitialized) return;
        this._draftInitialized = true;
        this.draftRolls = [0, 0];
        for (const p of this.players)
          p.loadout = draft(api.TOWERS, this.seed, p.id, this.wave, 0);
        this.refreshBaseOffers();
      },
      rerollDraft(id) {
        if (!this.randomized || !this.players[id])
          return {
            ok: false,
            reason: "Random drafts are available in new expeditions.",
          };
        if (this.phase !== "build" || this.wave !== 0)
          return { ok: false, reason: "Redraw only before wave one." };
        if (this.draftRolls[id])
          return {
            ok: false,
            reason: "Your free redraw is used for this game.",
          };
        this.draftRolls[id] = 1;
        this.players[id].loadout = draft(
          api.TOWERS,
          this.seed,
          id,
          this.wave,
          1,
        );
        return { ok: true };
      },
      refreshBaseOffers(force = false) {
        if (this.baseOffers.length && !force) return;
        const random = rng(
            this.seed ^ 64187 ^ Math.imul(Math.floor(this.wave / 5), 73519),
          ),
          choices = offered.filter((k) => !this.baseUpgrades[k]);
        this.baseOffers = [];
        while (choices.length && this.baseOffers.length < 2) {
          const at = Math.floor(random() * choices.length);
          this.baseOffers.push(choices.splice(at, 1)[0]);
        }
      },
      baseOfferKind(slot) {
        return this.randomized ? this.baseOffers[slot === "saw" ? 0 : 1] : slot;
      },
      baseUpgradeCost(slot) {
        return this.randomized
          ? upgrades[this.baseOfferKind(slot)]?.cost || 0
          : originalCost.call(this, slot);
      },
      buyBaseUpgrade(id, slot) {
        if (!this.randomized) return originalBuy.call(this, id, slot);
        const kind = this.baseOfferKind(slot),
          d = upgrades[kind];
        if (
          !d ||
          !this.players[id] ||
          !["build", "playing"].includes(this.phase)
        )
          return { ok: false, reason: "No base upgrade in that slot." };
        if (this.baseUpgrades[kind])
          return { ok: false, reason: "Already installed." };
        if (!this.spend(id, d.cost))
          return {
            ok: false,
            reason: "Need $" + Math.ceil(d.cost - this.balance(id)) + " more.",
          };
        this.baseUpgrades[kind] = true;
        if (["mortar", "arcrail", "flamegate"].includes(kind)) {
          if (!this.baseBattery)
            this.baseBattery = {
              mortar: 0,
              arcrail: 0,
              flamegate: 0,
              mortarOwner: 0,
              arcrailOwner: 0,
              flamegateOwner: 0,
            };
          this.baseBattery[kind + "Owner"] = id;
          this.baseBattery[kind] = this.elapsed + 2;
        }
        if (kind === "armor") {
          this.baseMax += 20;
          this.baseHp += 20;
        }
        if (kind === "reserve") {
          this.baseMax += 35;
          this.baseHp = Math.min(this.baseMax, this.baseHp + 20);
        }
        if (kind === "saw") {
          this.baseUpgrades.sawOwner = id;
          this.baseUpgrades.nextSawAt = this.elapsed + 30;
        }
        this.emit("baseupgrade", { kind, owner: id });
        return { ok: true };
      },
    });
  }
  const api = { upgrades, offered, draft, rng, install };
  root.GridExpedition = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(globalThis);
