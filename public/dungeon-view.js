(function (root) {
  "use strict";
  const T = 16,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ENCOUNTER_ART = {
    iron_leviathan: "masked_orc", hollow_choir: "necromancer", drowned_regent: "big_zombie",
    ash_duelist: "skelet", mire_caller: "orc_shaman", glass_harrier: "chort",
  }, ENCOUNTER_PALETTES = {
    iron_leviathan: { dark: "#29333b", middle: "#78828b", light: "#d3d2bb", accent: "#e5a46d", tint: "#53677538" },
    hollow_choir: { dark: "#363652", middle: "#9291c7", light: "#e4e4ed", accent: "#a8dbe6", tint: "#837fc342" },
    drowned_regent: { dark: "#233e40", middle: "#698b80", light: "#c2d6af", accent: "#81d3c5", tint: "#458f9a35" },
    ash_duelist: { dark: "#43313a", middle: "#a56555", light: "#e2c2a0", accent: "#f0a06b", tint: "#ac69512a" },
    mire_caller: { dark: "#283b2d", middle: "#72945d", light: "#c7ce94", accent: "#b5a367", tint: "#647b4d28" },
    glass_harrier: { dark: "#30435b", middle: "#7eabc2", light: "#d5f0e8", accent: "#d1a6dd", tint: "#77b4cd38" },
  };
  class View {
    constructor(canvas, image) {
      this.canvas = canvas;
      this.c = canvas.getContext("2d", { alpha: false });
      this.image = image;
      this.sprites = root.EmberArt.sprites;
      this.camera = { x: 0, y: 0 };
      this.cameraZoom = 1;
      this.tintCache = new Map();
      this.fallenCache = new Map();
      this.heroCastTimes = new WeakMap();
      this.packImages = {};
      this.packEffects = [];
      for (const [id, entry] of Object.entries(root.EmberMedia?.sheets || {})) {
        if (typeof root.Image !== "function") continue;
        const image = new root.Image(); image.src = entry.data; this.packImages[id] = image;
      }
      this.time = 0;
      this.particles = [];
      this.ghosts = [];
      this.playerGhosts = [[], [], []];
      this.weaponPoses = [];
      this.splitBlend = 0;
      this.splitTarget = false;
      this.splitViews = null;
      this.lastRoom = null;
      this.lastHp = 0;
      this.flash = 0;
      this.reduced = false;
      this.resize();
    }
    resize() {
      const w = this.viewportWidth ?? innerWidth,
        h = this.viewportHeight ?? innerHeight,
        scale = this.viewportScale ?? (w >= 1800 && h >= 1000 ? 3 : 2);
      if (this.w === w && this.h === h) return;
      this.w = w;
      this.h = h;
      this.scale = scale;
      this.canvas.width = Math.ceil(w / scale);
      this.canvas.height = Math.ceil(h / scale);
      this.c.imageSmoothingEnabled = false;
    }
    frame(id) {
      if (this.sprites[id]) return this.sprites[id];
      const weapon = {
        sword: "weapon_knight_sword",
        longsword: "weapon_lavish_sword",
        spear: "weapon_spear",
        greatsword: "weapon_anime_sword",
        ice_sword: "weapon_duel_sword",
        dagger: "weapon_knife",
        poison_dagger: "weapon_machete",
        fire_staff: "weapon_red_magic_staff",
        ice_staff: "weapon_green_magic_staff",
        lightning_staff: "weapon_green_magic_staff",
        bow: "weapon_bow",
        scepter: "weapon_red_magic_staff",
        skull_staff: "weapon_green_magic_staff",
        scythe: "weapon_saw_sword",
      }[id];
      if (weapon) return this.sprites[weapon];
      const armor = {
        armor_mail: "knight_m_idle_anim_f0",
        armor_plate: "knight_m_idle_anim_f0",
        armor_leather: "elf_m_idle_anim_f0",
        armor_robe: "wizzard_m_idle_anim_f0",
      };
      if (armor[id]) {
        const f = this.sprites[armor[id]];
        return [f[0] + 2, f[1] + 13, 12, 12];
      }
      return this.sprites[
        {
          heart: "ui_heart_full",
          coin: "coin_anim_f0",
          fang: "weapon_knife",
          feather: "weapon_arrow",
        }[id]
      ];
    }
    sprite(
      id,
      x,
      y,
      { flip = false, alpha = 1, scale = 1, bottom = true, rotation = 0, tint = null } = {},
    ) {
      let s = this.frame(id);
      if (!s) return false;
      const c = this.c,
        [sx, sy, w, h] = s;
      c.save();
      c.globalAlpha = alpha;
      c.translate(Math.round(x), Math.round(y));
      if (rotation) c.rotate(rotation);
      if (flip) c.scale(-1, 1);
      let source = this.image, sourceX = sx, sourceY = sy;
      if (tint && typeof document !== "undefined") {
        const key = s.join(":") + tint;
        let layer = this.tintCache.get(key);
        if (!layer) {
          layer = document.createElement("canvas");
          layer.width = w; layer.height = h;
          const ink = layer.getContext("2d");
          ink.drawImage(this.image, sx, sy, w, h, 0, 0, w, h);
          ink.globalCompositeOperation = "source-atop";
          ink.fillStyle = tint;
          ink.fillRect(0, 0, w, h);
          if (this.tintCache.size >= 96) this.tintCache.delete(this.tintCache.keys().next().value);
          this.tintCache.set(key, layer);
        }
        source = layer; sourceX = 0; sourceY = 0;
      }
      c.drawImage(
        source,
        sourceX,
        sourceY,
        w,
        h,
        Math.round((-w * scale) / 2),
        Math.round(bottom ? -h * scale + 5 : (-h * scale) / 2),
        w * scale,
        h * scale,
      );
      c.restore();
      return true;
    }
    anim(prefix, action = "idle", time = this.time) {
      let n = Math.floor(time * 7) % 4;
      for (const id of [
        prefix + "_" + action + "_anim_f" + n,
        prefix + "_" + action + "_anim_f0",
        prefix + "_idle_anim_f" + n,
        prefix + "_idle_anim_f0",
        prefix + "_anim_f" + n,
        prefix + "_anim_f0",
        prefix,
      ])
        if (this.sprites[id]) return id;
      return "floor_1";
    }
    color(game) {
      return ["#e3a25c", "#81ba8d", "#a79fd8"][game.floorIndex] || "#e3a25c";
    }
    hero(game, index = 0) {
      return this.heroArt(game.players?.[index] || game.p);
    }
    heroArt(actor) {
      return (
        {
          knight: "knight_m",
          mage: "wizzard_m",
          arcanist: "wizzard_m",
          rogue: "elf_m",
          necromancer: "necromancer",
        }[actor?.classId] || "knight_m"
      );
    }
    drawHero(actor, x, y, {
      flip = false, alpha = 1, anim = "idle", prefix,
      scale = 1, rotation = 0, time = this.time,
    } = {}) {
      actor ||= {};
      const c = this.c, dwarf = actor.raceId === "dwarf",
        art = prefix || this.heroArt(actor),
        width = scale * (dwarf ? 1.08 : 1), height = scale * (dwarf ? .8 : 1);
      if (!this.heroLayer && typeof document !== "undefined") {
        this.heroLayer = document.createElement("canvas");
        this.heroLayer.width = 32; this.heroLayer.height = 40;
      }
      const layer = this.heroLayer;
      if (layer) {
        const ink = layer.getContext("2d");
        ink.clearRect(0, 0, 32, 40);
        ink.imageSmoothingEnabled = false;
        ink.save(); ink.translate(16, 30);
        try {
          this.c = ink;
          this.heroFigure(actor, art, anim, time);
        } finally {
          this.c = c;
          ink.restore();
        }
      }
      c.save();
      // Keep the feet planted when changing a race's proportions.
      c.translate(Math.round(x), Math.round(y) + 5);
      if (rotation) c.rotate(rotation);
      if (flip) c.scale(-1, 1);
      if (layer) {
        // Scale the finished native pixels, including cloth and mask, together.
        c.globalAlpha = alpha;
        c.imageSmoothingEnabled = false;
        c.drawImage(layer, -16 * width, -35 * height, 32 * width, 40 * height);
      } else {
        c.scale(width, height); c.translate(0, -5);
        this.heroFigure(actor, art, anim, time, alpha);
      }
      c.restore();
      return true;
    }
    heroFigure(actor, art, anim, time, alpha = 1) {
      const necro = actor.classId === "necromancer";
      if (necro && this.frame("kenney_necro")) {
        this.compactNecromancer(actor, anim, time, alpha);
        return;
      }
      this.sprite(this.anim(art, anim, time), 0, 0, {
        alpha, tint: necro ? "#102b21" : null,
      });
      if (necro) this.necromancerRobe(actor, 0, 0, false, alpha);
      this.armor(actor, 0, 0, false, alpha);
      if (necro) this.necromancerMask(0, 0, false, alpha);
      if (actor.raceId === "elf") this.elfEars(actor, alpha);
    }
    compactNecromancer(actor, anim, time, alpha) {
      if (!this.necroTexture && typeof document !== "undefined") {
        const texture = document.createElement("canvas"); texture.width = texture.height = 16;
        const ink = texture.getContext("2d"), [sx, sy, w, h] = this.frame("kenney_necro");
        ink.drawImage(this.image, sx, sy, w, h, 0, 0, 16, 16);
        const pixels = ink.getImageData(0, 0, 16, 16);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
          const i = (y * 16 + x) * 4, r = pixels.data[i];
          if (!pixels.data[i + 3]) continue;
          const skull = y >= 3 && y <= 10 && x >= 4 && x <= 12;
          const color = r === 63 ? [10, 23, 17] : skull ? (r === 139 ? [143, 157, 132] : [218, 216, 188]) : r === 139 ? [29, 55, 39] : [48, 82, 54];
          pixels.data[i] = color[0]; pixels.data[i + 1] = color[1]; pixels.data[i + 2] = color[2];
        }
        ink.putImageData(pixels, 0, 0); this.necroTexture = texture;
      }
      const c = this.c,
        weapon = root.DungeonData?.weapons?.[actor.weaponId],
        casting = anim === "cast" || actor.chargeTime > 0 || (this.heroCastTimes.get(actor) || 0) > time
          || (actor.attackTime > 0 && (!weapon || weapon.type === "ranged")),
        attacking = !casting && (anim === "attack" || actor.attackTime > 0),
        running = !casting && !attacking && (anim === "run" || actor.moving),
        // These are runtime poses of Kenney's static tile, not a source animation.
        walk = Math.floor(time * 10) % 4,
        breath = Math.floor(time * 2) % 2,
        cast = Math.floor(time * 12) % 4,
        pose = casting ? [
          { headX: -1, headY: 0, left: -2, right: -3, hem: 0 },
          { headX: 0, headY: -1, left: -3, right: -4, hem: 1 },
          { headX: 1, headY: -1, left: -2, right: -3, hem: 0 },
          { headX: 0, headY: 0, left: -1, right: -2, hem: -1 },
        ][cast] : attacking ? { headX: 1, headY: 0, left: 1, right: -2, hem: -1 }
          : running ? [
            { headX: 0, headY: 0, left: -1, right: 1, hem: -1, footL: 1, footR: -1 },
            { headX: -1, headY: -1, left: 0, right: 0, hem: 0, footL: 0, footR: 0 },
            { headX: 0, headY: 0, left: 1, right: -1, hem: 1, footL: -1, footR: 1 },
            { headX: 1, headY: -1, left: 0, right: 0, hem: 0, footL: 0, footR: 0 },
          ][walk] : { headX: 0, headY: 0, left: breath ? -1 : 0, right: 0, hem: breath },
        headX = pose.headX, headY = pose.headY;
      c.save(); c.globalAlpha = alpha;
      if (this.necroTexture) {
        // Separate source regions articulate sleeves, jaw, hood and split hem.
        const region = (sx, sy, w, h, dx, dy) => c.drawImage(this.necroTexture, sx, sy, w, h, dx, dy, w, h);
        c.fillStyle = "#101a15";
        c.fillRect(-4, 3 + (pose.footL || 0), 3, 2);
        c.fillRect(2, 3 + (pose.footR || 0), 3, 2);
        region(4, 11, 4, 5, -4, pose.hem < 0 ? 1 : 0);
        region(8, 11, 4, 5, 0, pose.hem > 0 ? 1 : 0);
        region(0, 8, 4, 8, -8, -3 + pose.left);
        region(12, 8, 4, 8, 4, -3 + pose.right);
        region(0, 0, 16, 8, -8 + headX, -11 + headY);
        region(4, 8, 8, 3, -4 + headX, -3 + headY);
        c.fillStyle = "#78916a";
        c.fillRect(-6, 2 + pose.left, 2, 1);
        c.fillRect(4, 2 + pose.right, 2, 1);
        c.fillStyle = "#3c6041";
        c.fillRect(pose.hem < 0 ? -3 : 2, 1, 1, 3);
      } else this.sprite("kenney_necro", 0, 0, { alpha });
      // Compact antlers complement the imported skull without stretching its body.
      c.fillStyle = "#d8d4b7";
      for (const side of [-1, 1]) {
        c.fillRect((side < 0 ? -4 : 3) + headX, -11 + headY, 1, 3);
        c.fillRect((side < 0 ? -5 : 4) + headX, -12 + headY, 1, 2);
        c.fillRect((side < 0 ? -6 : 5) + headX, -11 + headY, 1, 1);
      }
      c.save(); c.translate(0, 4); c.scale(.72, .4); this.armor(actor, 0, 0, false); c.restore();
      if (actor.raceId === "elf") {
        c.fillStyle = "#bca074";
        c.fillRect(-8 + headX, -6 + headY, 2, 1);
        c.fillRect(6 + headX, -6 + headY, 2, 1);
      }
      if (casting) {
        // Casting light stays at the raised hands and leaves the skull readable.
        c.fillStyle = cast % 2 ? "#c3efaa" : "#72b987";
        c.fillRect(-7, pose.left - 1, 1, 2);
        c.fillRect(6, pose.right - 2, 1, 2);
      }
      c.restore();
    }
    drawFallenHero(actor, x, y, { scale = 1, prefix } = {}) {
      actor ||= {};
      const c = this.c, art = prefix || this.heroArt(actor),
        item = (actor.inventory || []).find((item) => item.id === actor.equipped?.armor),
        armor = item?.baseId || actor.equipped?.armor?.baseId || "",
        key = [art, actor.classId, actor.raceId, armor].join(":"),
        dwarf = actor.raceId === "dwarf",
        width = scale * (dwarf ? 1.08 : 1), height = scale * (dwarf ? .8 : 1);
      let body = this.fallenCache.get(key);
      if (!body && typeof document !== "undefined") {
        const layer = document.createElement("canvas"); layer.width = 32; layer.height = 40;
        const ink = layer.getContext("2d"); ink.imageSmoothingEnabled = false;
        ink.save(); ink.translate(16, 30);
        try {
          this.c = ink;
          this.heroFigure({ ...actor, moving: false, attackTime: 0 }, art, "idle", 0);
        } finally { this.c = c; ink.restore(); }
        const pixels = ink.getImageData(0, 0, 32, 40);
        let left = 32, right = 0, top = 40, bottom = 0;
        for (let yy = 0; yy < 40; yy++) for (let xx = 0; xx < 32; xx++) {
          const i = (yy * 32 + xx) * 4;
          if (!pixels.data[i + 3]) continue;
          const gray = Math.round(28 + (pixels.data[i] * .299 + pixels.data[i + 1] * .587 + pixels.data[i + 2] * .114) * .66);
          pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = gray;
          left = Math.min(left, xx); right = Math.max(right, xx);
          top = Math.min(top, yy); bottom = Math.max(bottom, yy);
        }
        ink.putImageData(pixels, 0, 0);
        if (left <= right && top <= bottom) {
          body = { layer, left, top, w: right - left + 1, h: bottom - top + 1 };
          if (this.fallenCache.size >= 32) this.fallenCache.delete(this.fallenCache.keys().next().value);
          this.fallenCache.set(key, body);
        }
      }
      c.save();
      this.shadow(x, y + 1, body ? Math.max(8, body.h * height * .58) : 13 * scale);
      if (body) {
        c.translate(Math.round(x), Math.round(y) - 1);
        c.scale(1, .72); c.rotate(Math.PI / 2);
        c.imageSmoothingEnabled = false;
        c.drawImage(body.layer, body.left, body.top, body.w, body.h,
          -body.w * width / 2, -body.h * height / 2, body.w * width, body.h * height);
      } else {
        c.filter = "grayscale(1)";
        this.drawHero({ ...actor, moving: false, attackTime: 0 }, x, y, { prefix, scale, time: 0, rotation: Math.PI / 2 });
      }
      c.restore();
      return true;
    }
    elfEars(actor, alpha = 1) {
      const c = this.c,
        y = actor.classId === "necromancer" ? -16
          : /mage|arcanist/.test(actor.classId || "") ? -4 : -7;
      c.save(); c.globalAlpha = alpha;
      c.fillStyle = "#694c39";
      c.fillRect(-11, y - 3, 2, 1); c.fillRect(-10, y - 2, 4, 1);
      c.fillRect(-9, y - 1, 4, 2); c.fillRect(-7, y + 1, 2, 1);
      c.fillRect(10, y - 3, 2, 1); c.fillRect(7, y - 2, 4, 1);
      c.fillRect(6, y - 1, 4, 2); c.fillRect(6, y + 1, 2, 1);
      c.fillStyle = "#d6a779";
      c.fillRect(-9, y - 2, 2, 1); c.fillRect(-8, y - 1, 3, 1);
      c.fillRect(8, y - 2, 2, 1); c.fillRect(6, y - 1, 3, 2);
      c.fillStyle = "#f0c99b";
      c.fillRect(-8, y - 1, 2, 1); c.fillRect(7, y - 1, 2, 1);
      c.restore();
    }
    enemyArt(e) {
      const k = (e.kind || "").toLowerCase();
      const encounterArt = ENCOUNTER_ART[k];
      if (encounterArt) return encounterArt;
      if (e.boss) {
        if (/frost|glacial|ice|winter/.test(k)) return "big_zombie";
        if (/void|abyss|shadow/.test(k)) return "necromancer";
        if (/briar|moss|ogre|root|bloom/.test(k)) return "big_zombie";
        if (/prism|archiv|crystal/.test(k)) return "necromancer";
        return "big_demon";
      }
      if (e.miniboss) {
        if (/mage|caster|prism|sentinel/.test(k)) return "necromancer";
        if (/bone|skelet|knight/.test(k)) return "chort";
        return "ogre";
      }
      if (k === "ironbound") return "masked_orc";
      if (k === "thorn_shaman") return "orc_shaman";
      if (/slime|mushroom|swamp/.test(k)) return "swampy";
      if (/skel|archer|bone/.test(k)) return "skelet";
      if (/imp|bat/.test(k)) return "imp";
      if (/mage|caster|wisp|cult/.test(k)) return "necromancer";
      if (/guardian/.test(k)) return "chort";
      if (/shade/.test(k)) return "masked_orc";
      if (/orc/.test(k)) return "orc_shaman";
      if (/zomb/.test(k)) return "zombie";
      if (/demon/.test(k)) return "chort";
      return "goblin";
    }
    shadow(x, y, size = 7) {
      const c = this.c;
      c.fillStyle = "#05080b88";
      c.beginPath();
      c.ellipse(
        Math.round(x),
        Math.round(y) + 2,
        size,
        size * 0.35,
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    retroSkull(x, y) {
      if (!this.projectileSkull && typeof document !== "undefined") {
        const sprite = this.frame("skull");
        if (sprite) {
          const layer = document.createElement("canvas"); layer.width = layer.height = 10;
          const ink = layer.getContext("2d");
          ink.drawImage(this.image, sprite[0] + 4, sprite[1] + 6, 8, 8, 1, 1, 8, 8);
          const pixels = ink.getImageData(0, 0, 10, 10), original = new Uint8ClampedArray(pixels.data);
          for (let yy = 0; yy < 10; yy++) for (let xx = 0; xx < 10; xx++) {
            const i = (yy * 10 + xx) * 4;
            if (original[i + 3]) {
              const shade = original[i] > 200 ? [239, 232, 202] : original[i] > 100 ? [181, 176, 143] : [17, 31, 23];
              pixels.data[i] = shade[0]; pixels.data[i + 1] = shade[1]; pixels.data[i + 2] = shade[2];
            } else if ([[xx - 1, yy], [xx + 1, yy], [xx, yy - 1], [xx, yy + 1]]
              .some(([nx, ny]) => nx >= 0 && nx < 10 && ny >= 0 && ny < 10 && original[(ny * 10 + nx) * 4 + 3])) {
              pixels.data[i] = 17; pixels.data[i + 1] = 31; pixels.data[i + 2] = 23; pixels.data[i + 3] = 255;
            }
          }
          ink.putImageData(pixels, 0, 0); this.projectileSkull = layer;
        }
      }
      if (this.projectileSkull) {
        this.c.imageSmoothingEnabled = false;
        this.c.drawImage(this.projectileSkull, Math.round(x) - 10, Math.round(y) - 10, 20, 20);
      } else this.sprite("skull", x, y - 3, { bottom: false, scale: 2 });
    }
    sheet(id, x, y, { age = this.time, scale = 1, scaleX = scale, scaleY = scale, rotation = 0, alpha = 1, loop = true, flip = false, bottom = false } = {}) {
      const image = this.packImages[id], entry = root.EmberMedia?.sheets?.[id];
      if (!entry || !image?.complete || !image.naturalWidth) return false;
      const n = Math.max(0, Math.floor(age * entry.fps)), frame = loop ? n % entry.frames : Math.min(entry.frames - 1, n);
      const sx = frame % entry.columns * entry.frameWidth, sy = Math.floor(frame / entry.columns) * entry.frameHeight, c = this.c;
      c.save(); c.globalAlpha = alpha; c.translate(Math.round(x), Math.round(y));
      if (rotation) c.rotate(rotation); if (flip) c.scale(-1, 1); c.imageSmoothingEnabled = false;
      c.drawImage(image, sx, sy, entry.frameWidth, entry.frameHeight, -entry.frameWidth * scaleX / 2, bottom ? -entry.frameHeight * scaleY + 5 : -entry.frameHeight * scaleY / 2, entry.frameWidth * scaleX, entry.frameHeight * scaleY);
      c.restore(); return true;
    }
    abilityMedia(e, game) {
      const actor = game.players?.[e.playerIndex ?? 0] || game.p;
      if (!actor) return;
      const sourceKind = e.ability || game.ability?.(actor.playerIndex)?.kind;
      const kind = { dawn: "radiant_circle", impale: "piercing_thrust", venom_cloud: "poison_cloud" }[sourceKind] || sourceKind;
      const sheet = { rush: "fx_tide", radiant_circle: "fx_holy", piercing_thrust: "fx_slash", frost_nova: "fx_ice", knife_fan: "fx_slash", poison_cloud: "fx_poison", homing_prism: "fx_fire", glacier: "fx_tide", thunder: "fx_lightning", volley: "fx_tide", sanctuary: "fx_holy", bramble: "fx_poison", army_undead: "fx_curse", defensive_rally: "fx_holy", arcane_ward: "fx_curse", pickpocket: "fx_impact", soul_harvest: "fx_curse" }[kind] || "fx_impact";
      this.packEffects.push({ sheet, kind, sourceKind, born: this.time, life: kind === "poison_cloud" ? 3.2 : kind === "homing_prism" ? 3 : kind === "army_undead" ? 1.5 : 1.05, x: actor.x * T, y: actor.y * T - 8, angle: actor.facing, owner: actor.playerIndex, room: game.room.id + ':' + game.floorIndex + ':' + (game.hallway?.depth || 0) });
      this.packEffects = this.packEffects.slice(-48);
    }
    drawAbilityMedia(game) {
      this.packEffects = this.packEffects.filter(f => this.time - f.born < f.life && f.room === game.room.id + ':' + game.floorIndex + ':' + (game.hallway?.depth || 0));
      for (const f of this.packEffects) {
        const age = this.time - f.born, actor = game.players[f.owner], a = f.angle, ring = ["radiant_circle", "sanctuary", "frost_nova", "army_undead", "defensive_rally", "soul_harvest"].includes(f.kind);
        let x = f.x, y = f.y;
        const live = game.abilities?.find(o => o.ownerIndex === f.owner && o.kind === f.sourceKind);
        if (live) { x = live.x * T; y = live.y * T; }
        else if (["rush", "knife_fan", "piercing_thrust", "volley", "glacier", "bramble", "arcane_ward"].includes(f.kind) && actor) { x = actor.x * T; y = actor.y * T - 8; }
        const fade = Math.min(1, (f.life - age) * 3);
        if (f.kind === "rush") {
          if (age < .5) this.sheet("fx_tide", x - Math.cos(a) * 12, y - Math.sin(a) * 12, { age, scaleX: 2.6, scaleY: .9, rotation: a, alpha: fade * .75 });
          else { this.sheet("fx_slash", x + Math.cos(a) * 28, y + Math.sin(a) * 28, { age: age - .5, scaleX: 3.4, scaleY: 1.8, rotation: a, alpha: fade }); }
        } else if (ring) {
          const radius = f.kind === "army_undead" ? 34 : f.kind === "frost_nova" ? 42 : 32;
          for (let i = 0; i < 6; i++) {
            const angle = i * Math.PI / 3;
            this.sheet(f.sheet, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * .8, { age: age + i * .05, scale: 1.6, alpha: fade * .75 });
          }
          this.sheet(f.sheet, x, y, { age, scale: 2, alpha: fade });
        } else if (["piercing_thrust", "glacier", "volley", "bramble", "knife_fan"].includes(f.kind)) {
          const count = f.kind === "piercing_thrust" ? 1 : f.kind === "knife_fan" ? 5 : 3;
          for (let i = 0; i < count; i++) {
            const angle = a + (i - (count - 1) / 2) * .2, reach = 18 + age * (f.kind === "piercing_thrust" ? 55 : 38);
            this.sheet(f.sheet, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, { age, scaleX: f.kind === "piercing_thrust" ? 3 : 1.5, scaleY: .9, rotation: angle, alpha: fade * .75, loop: false });
          }
        } else if (f.kind === "thunder") {
          for (const target of game.enemies.filter(e => e.hp > 0 && Math.hypot(e.x * T - x, e.y * T - y) < 150).slice(0, 4)) this.sheet(f.sheet, target.x * T, target.y * T - 12, { age, scaleX: 1.8, scaleY: 3, alpha: fade });
        } else {
          this.sheet(f.sheet, x, y, { age, scale: f.kind === "poison_cloud" ? 3.8 : 2.5, alpha: fade * .8 });
        }
      }
    }
    event(e, game) {
      if (this.splitViews)
        for (const view of this.splitViews) view.event(e, game);
      const color = e.color || this.color(game);
      if (e.type === "skill" || e.type === "raceability") this.abilityMedia(e, game);
      if (e.type === "skill" || e.type === "raceability") {
        const caster = game.players?.[e.playerIndex || 0] || game.p;
        if (caster?.classId === "necromancer") this.heroCastTimes.set(caster, this.time + .6);
      }
      if (
        [
          "hit",
          "kill",
          "death",
          "attack",
          "loot",
          "item",
          "puzzle",
          "skill",
        ].includes(e.type)
      ) {
        const actor = game.players?.[e.playerIndex || 0] || game.p;
        const x = (e.x ?? actor.x) * T,
          y = (e.y ?? actor.y) * T,
          n = e.type === "kill" ? 14 : 8;
        for (let i = 0; i < n; i++)
          this.particles.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 80,
            vy: (Math.random() - 0.5) * 75,
            age: 0,
            life: 0.25 + Math.random() * 0.35,
            color: e.type === "heal" ? "#85cf9b" : color,
          });
      }
      if ((e.type === "hurt" || e.type === "damage") && !this.reduced)
        this.flash = 0.15;
      this.particles = this.particles.slice(-170);
    }
    draw(game, dt, options = {}) {
      this.resize();
      const indices = (game?.players || [])
        .map((p, i) => (p.controller === "human" ? i : -1))
        .filter((i) => i >= 0);
      if (!options.menu && indices.length === 2 && game?.room) {
        const a = game.players[indices[0]],
          b = game.players[indices[1]],
          distance = Math.hypot(
            ((a.x - b.x) * T) / this.canvas.width,
            ((a.y - b.y) * T) / this.canvas.height,
          );
        if (distance > 0.82) this.splitTarget = true;
        else if (distance < 0.57) this.splitTarget = false;
      } else this.splitTarget = false;
      if (!options.paused)
        this.splitBlend +=
          (Number(this.splitTarget) - this.splitBlend) *
          (1 - Math.exp(-dt * 5));
      this.drawWorld(game, dt, options);
      if (this.splitBlend < 0.004 || indices.length !== 2 || !game?.room)
        return;
      if (!this.splitViews)
        this.splitViews = [0, 1].map(
          () => new View(document.createElement("canvas"), this.image),
        );
      const half = this.canvas.width / 2;
      this.splitViews.forEach((v, i) => {
        v.viewportWidth = this.w / 2;
        v.viewportHeight = this.h;
        v.viewportScale = this.scale;
        v.reduced = this.reduced;
        v.cameraBlend = {
          x: this.camera.x + i * half / this.cameraZoom,
          y: this.camera.y,
          amount: this.splitBlend,
        };
        v.drawWorld(game, dt, { ...options, focusIndex: indices[i] });
        this.c.drawImage(
          v.canvas,
          Math.round(i * half),
          0,
          Math.ceil(half),
          this.canvas.height,
        );
      });
      this.c.save();
      this.c.globalAlpha = this.splitBlend;
      this.c.fillStyle = "#c9b68b";
      this.c.fillRect(Math.round(half) - 1, 0, 2, this.canvas.height);
      this.c.fillStyle = "#0b1822";
      this.c.fillRect(half - 2, 0, 4, 15);
      this.c.restore();
    }
    screenPositions(game) {
      const entities = [
        ...(game.players || []),
        ...(game.enemies || []).filter((e) => e.hp > 0),
      ];
      if (this.splitBlend > 0.004 && this.splitViews) {
        return this.splitViews.flatMap((v, i) =>
          entities
            .map((p) => ({
              x: (p.x * T - v.camera.x) * v.scale * v.cameraZoom + (i * this.w) / 2,
              y: (p.y * T - v.camera.y) * v.scale * v.cameraZoom,
            }))
            .filter(
              (p) =>
                p.x >= (i * this.w) / 2 &&
                p.x < ((i + 1) * this.w) / 2 &&
                p.y >= 0 &&
                p.y < this.h,
            ),
        );
      }
      return entities.map((p) => ({
        x: (p.x * T - this.camera.x) * this.scale * this.cameraZoom,
        y: (p.y * T - this.camera.y) * this.scale * this.cameraZoom,
      }));
    }
    cinematicState(game) {
      const scene = game.cinematic;
      if (!scene || this.reduced) return null;
      const duration = scene.maxTtl || scene.duration || 3,
        remaining = scene.ttl ?? Math.max(0, duration - (scene.time || scene.t || 0)),
        progress = clamp(1 - remaining / duration, 0, 1),
        amount = Math.min(1, progress * 5, remaining * 2.5),
        boss = game.enemies?.find((e) => e.boss && e.hp > 0);
      if (remaining <= 0) return null;
      return {
        ...scene, progress, amount,
        x: scene.targetX ?? scene.x ?? boss?.x ?? game.p.x,
        y: scene.targetY ?? scene.y ?? boss?.y ?? game.p.y,
        zoom: clamp(scene.zoom || 1.12, 1, 1.22),
      };
    }
    drawWorld(
      game,
      dt,
      {
        menu = false,
        paused = false,
        aimX = 0,
        aimY = 0,
        focusIndex = null,
      } = {},
    ) {
      this.resize();
      this.frameDelta = paused ? 0 : dt;
      if (!paused) this.time += dt;
      const c = this.c,
        cw = this.canvas.width,
        ch = this.canvas.height;
      c.fillStyle = "#10151b";
      c.fillRect(0, 0, cw, ch);
      if (!game) return;
      if (menu) this.packEffects = [];
      const room = game.room,
        living = (game.players || [game.p]).filter((p, i) =>
          focusIndex !== null
            ? i === focusIndex
            : p.hp > 0 &&
              (!game.players?.some((a) => a.controller === "human") ||
                p.controller === "human"),
        ),
        p = living.length
          ? {
              x: living.reduce((v, p) => v + p.x, 0) / living.length,
              y: living.reduce((v, p) => v + p.y, 0) / living.length,
            }
          : game.p;
      if (!room) return;
      const cinematic = menu ? null : this.cinematicState(game),
        cameraDt = paused ? 0 : dt,
        wantedZoom = cinematic ? 1 + (cinematic.zoom - 1) * cinematic.amount : 1;
      this.cameraZoom += (wantedZoom - this.cameraZoom) * (1 - Math.exp(-cameraDt * 6));
      const worldWidth = cw / this.cameraZoom,
        worldHeight = ch / this.cameraZoom,
        focus = cinematic ? {
          x: p.x + (cinematic.x - p.x) * cinematic.amount * 0.72,
          y: p.y + (cinematic.y - p.y) * cinematic.amount * 0.72,
        } : p;
      let tx =
          room.w * T < worldWidth
            ? (room.w * T - worldWidth) / 2
            : clamp(focus.x * T - worldWidth / 2, 0, room.w * T - worldWidth),
        ty =
          room.h * T < worldHeight
            ? (room.h * T - worldHeight) / 2
            : clamp(focus.y * T - worldHeight / 2, 0, room.h * T - worldHeight);
      if (this.cameraBlend) {
        tx =
          this.cameraBlend.x +
          (tx - this.cameraBlend.x) * this.cameraBlend.amount;
        ty =
          this.cameraBlend.y +
          (ty - this.cameraBlend.y) * this.cameraBlend.amount;
      }
      if (this.lastRoom !== room.id) {
        this.camera.x = tx;
        this.camera.y = ty;
        this.lastRoom = room.id;
      } else {
        const f = 1 - Math.exp(-cameraDt * (cinematic ? 5 : 12));
        this.camera.x += (tx - this.camera.x) * f;
        this.camera.y += (ty - this.camera.y) * f;
      }
      const ox = Math.round(this.camera.x),
        oy = Math.round(this.camera.y);
      c.save();
      c.scale(this.cameraZoom, this.cameraZoom);
      c.translate(-ox, -oy);
      const x0 = Math.max(0, Math.floor(ox / T) - 1),
        y0 = Math.max(0, Math.floor(oy / T) - 2),
        x1 = Math.min(room.w, Math.ceil((ox + worldWidth) / T) + 1),
        y1 = Math.min(room.h, Math.ceil((oy + worldHeight) / T) + 2);
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const tile = room.tiles[y]?.[x];
          if (tile === 1) {
            c.fillStyle = "#161c24";
            c.fillRect(x * T, y * T, T, T);
            const front = room.tiles[y + 1]?.[x] === 0;
            this.sprite(
              front ? "wall_mid" : "wall_top_mid",
              x * T + 8,
              y * T + 11,
              { bottom: false },
            );
            if (!front) {
              c.fillStyle = "#0a101744";
              c.fillRect(x * T, y * T, T, T);
            }
            if (game.floorIndex) {
              c.fillStyle = game.floorIndex === 1 ? "#315b3c24" : "#655c8a22";
              c.fillRect(x * T, y * T, T, T);
            }
            if ((x * 13 + y * 7) % 11 === 0) {
              c.fillStyle = game.floorIndex === 1 ? "#73825266" : game.floorIndex === 2 ? "#a5b9c54d" : "#bf95633d";
              c.fillRect(x * T + 3, y * T + 7, 3, 1);
              c.fillRect(x * T + 5, y * T + 8, 1, 3);
            }
            if (room.tiles[y - 1]?.[x] === 0) {
              c.fillStyle = "#070b0e99";
              c.fillRect(x * T, y * T - 2, T, 4);
            }
          } else {
            let hash =
              Math.imul(x + 187, 374761393) ^ Math.imul(y + 31, 668265263);
            hash = ((hash ^ (hash >>> 13)) >>> 0) % 100;
            const variant = hash < 76 ? 1 : hash < 90 ? 2 : 3 + (hash % 6);
            this.sprite("floor_" + variant, x * T + 8, y * T + 8, {
              bottom: false,
            });
            if (game.floorIndex) {
              c.fillStyle = game.floorIndex === 1 ? "#294d3930" : "#43385a26";
              c.fillRect(x * T, y * T, T, T);
            }
          }
        }
      // Stone scatter and torch brackets use the pack's own environmental pieces.
      for (let y = 2; y < room.h - 2; y += 6)
        for (let x = 3; x < room.w - 2; x += 8) {
          if (room.tiles[y]?.[x] !== 0) continue;
          const hash = x * 31 + y * 17;
          if (hash % 3 === 0)
            this.sprite("skull", x * T, y * T, { alpha: 0.18 });
        }
      for (const exit of room.exits || []) {
        const x = exit.x * T,
          y = exit.y * T,
          locked =
            !!exit.locked ||
            !!exit.combatLocked ||
            (room.locked && !room.cleared);
        c.fillStyle = locked ? "#b15e4133" : this.color(game) + "30";
        c.fillRect(x - 10, y - 12, 20, 24);
        c.strokeStyle = locked ? "#b15e41" : this.color(game);
        c.lineWidth = 1;
        c.strokeRect(x - 9, y - 11, 18, 22);
        if (locked) this.sprite("doors_leaf_closed", x, y + 4, { scale: 0.65 });
        else {
          c.fillStyle = this.color(game);
          const pulse = 0.6 + Math.sin(this.time * 3) * 0.2;
          c.globalAlpha = pulse;
          c.fillRect(x - 3, y - 2, 6, 3);
          c.globalAlpha = 1;
        }
      }
      this.environment(room, game);
      this.terrain(room, game);
      this.fractures(room, game);
      for (const h of game.hazards || []) this.hazard(h, game);
      this.puzzle(room, game);
      const actors = [];
      for (const f of room.fixtures || [])
        actors.push({ y: f.y, draw: () => this.fixture(f, game) });
      for (const d of game.drops || [])
        actors.push({ y: d.y, draw: () => this.drop(d, game) });
      for (const e of game.enemies || [])
        if (e.hp > 0) actors.push({ y: e.y, draw: () => this.enemy(e, game) });
      for (const e of (game.deaths || []).slice(-8))
        actors.push({ y: e.y, draw: () => this.death(e, game) });
      for (const e of (game.summons || []).slice(-60))
        if (e.hp === undefined || e.hp > 0 || e.deathTime > 0) actors.push({ y: e.y, draw: () => this.summon(e, game) });
      (game.players || [game.p]).forEach((p, i) =>
        actors.push({
          y: p.y,
          draw: () =>
            this.player(
              game,
              i ? p.x + Math.cos(p.facing) : aimX,
              i ? p.y + Math.sin(p.facing) : aimY,
              i,
            ),
        }),
      );
      actors.sort((a, b) => a.y - b.y);
      for (const a of actors) a.draw();
      for (const b of game.projectiles || []) {
        const x = b.x * T,
          y = b.y * T,
          vx = b.vx || 0,
          vy = b.vy || 0,
          angle = Math.atan2(vy, vx),
          kind = (b.kind || "").toLowerCase(),
          owner = game.players?.[b.ownerIndex ?? b.playerIndex ?? 0],
          bloody = b.owner === "player" && owner?.classId === "necromancer",
          color = bloody ? "#b34252" : /poison|thorn|spore/.test(kind)
            ? "#a8cd80"
            : /frost|ice/.test(kind)
              ? "#a4d9dc"
              : /crystal|prism|lightning/.test(kind)
                ? "#bea8dd"
                : /fire|ember/.test(kind)
                  ? "#edac71"
                  : b.owner === "player"
                    ? "#e4ca8b"
                    : "#d58176";
        if (/skull/.test(kind)) {
          c.save();
          // Hard pixel afterimages and dotted trails sit behind the readable face.
          for (let i = 3; i > 0; i--) {
            const distance = 7 + i * 5,
              xx = Math.round(x - Math.cos(angle) * distance),
              yy = Math.round(y - Math.sin(angle) * distance);
            if (i > 1) this.sprite("skull", xx, yy, { bottom: false, scale: .7,
              alpha: .1 + (3 - i) * .09, tint: "#6b947c" });
            c.globalAlpha = .9 - i * .16;
            c.fillStyle = i % 2 && bloody ? "#9f364c" : "#70af87";
            const side = i % 2 ? -1 : 1;
            c.fillRect(xx + Math.round(Math.sin(angle) * side * 4), yy - Math.round(Math.cos(angle) * side * 4), 2, 2);
          }
          c.globalAlpha = 1;
          this.retroSkull(x, y);
          c.restore();
          continue;
        }
        if (kind === "knife" || kind === "arrow") {
          c.strokeStyle = bloody ? "#a73d5088" : "#9cbca444";
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(x - Math.cos(angle) * 12, y - Math.sin(angle) * 12);
          c.lineTo(x, y);
          c.stroke();
          this.sprite(
            kind === "knife" ? "weapon_knife" : "weapon_arrow",
            x,
            y,
            { bottom: false, rotation: angle + Math.PI / 2, scale: 1 },
          );
          continue;
        }
        c.strokeStyle = color + "88";
        c.lineWidth = kind.includes("beam") ? 3 : 2;
        c.beginPath();
        c.moveTo(x - Math.cos(angle) * 7, y - Math.sin(angle) * 7);
        c.lineTo(x, y);
        c.stroke();
        c.fillStyle = color;
        if (/crystal|frost|ice/.test(kind)) {
          c.beginPath();
          c.moveTo(x, y - 4);
          c.lineTo(x + 3, y);
          c.lineTo(x, y + 4);
          c.lineTo(x - 3, y);
          c.closePath();
          c.fill();
        } else {
          c.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
          c.fillStyle = /fire|ember/.test(kind) ? "#f9d29c" : "#e2e9cb";
          c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
        }

        if (kind.includes("arrow")) {
          c.save();
          c.translate(x, y);
          c.rotate(angle);
          c.fillRect(-6, -1, 9, 2);
          c.restore();
        }
      }
      for (const p of game.pickups || []) {
        const x = p.x * T,
          y = p.y * T - Math.sin((p.progress || 0) * Math.PI) * 10,
          s = 0.65 + (1 - (p.progress || 0)) * 0.35;
        this.sprite(p.sprite, x, y, {
          scale: s,
          bottom: false,
          rotation: p.kind === "item" ? (p.progress || 0) * Math.PI * 0.4 : 0,
          alpha: 1 - (p.progress || 0) * 0.4,
        });
        const c = this.c;
        c.fillStyle = "#f1d592";
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + this.time * 4;
          c.fillRect(x + Math.cos(a) * 8, y + Math.sin(a) * 6, 1, 1);
        }
      }
      for (const e of game.effects || []) this.effect(e, game);
      this.drawAbilityMedia(game);
      for (const e of this.particles) {
        if (!paused) {
          e.age += dt;
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.vx *= 0.97;
          e.vy += dt * 35;
        }
        c.globalAlpha = Math.max(0, 1 - e.age / e.life);
        c.fillStyle = e.color;
        c.fillRect(Math.round(e.x), Math.round(e.y), 2, 2);
      }
      c.globalAlpha = 1;
      this.particles = this.particles.filter((e) => e.age < e.life);
      // Pools of warm light keep the floor readable while giving each vault a distinct mood.
      const lights = [];
      for (let y = 3; y < room.h - 2; y += 6)
        for (const x of [0, room.w - 1]) {
          if (room.tiles[y]?.[x] !== 1) continue;
          const xx = x * T + 8,
            yy = y * T + 9;
          this.sprite("wall_side_mid_left", xx, yy, { alpha: 0.6 });
          const flick = 0.8 + Math.sin(this.time * 8 + x + y) * 0.12;
          c.fillStyle = game.floorIndex === 2 ? "#a2a5e8" : "#efb365";
          c.fillRect(xx - 1, yy - 6, 3, 5);
          lights.push([xx, yy, 62 * flick]);
        }
      c.globalCompositeOperation = "screen";
      for (const [x, y, r] of lights) {
        const g = c.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(
          0,
          game.floorIndex === 1
            ? "#80b68735"
            : game.floorIndex === 2
              ? "#a59ada38"
              : "#eda75e38",
        );
        g.addColorStop(1, "#00000000");
        c.fillStyle = g;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      c.globalCompositeOperation = "source-over";
      c.restore();
      const vignette = c.createRadialGradient(
        cw / 2,
        ch / 2,
        ch * 0.25,
        cw / 2,
        ch / 2,
        cw * 0.7,
      );
      vignette.addColorStop(0, "#090e1300");
      vignette.addColorStop(1, "#090e1370");
      c.fillStyle = vignette;
      c.fillRect(0, 0, cw, ch);
      if (this.flash > 0) {
        this.flash -= dt;
        c.fillStyle = "#b65a5225";
        c.fillRect(0, 0, cw, ch);
      }
      if (cinematic) this.cinematicOverlay(cinematic, cw, ch);
    }
    cinematicOverlay(scene, w, h) {
      const c = this.c, amount = scene.amount,
        bar = Math.round(Math.min(18, h * 0.055) * amount);
      c.save();
      c.fillStyle = "#070b10";
      c.fillRect(0, 0, w, bar);
      c.fillRect(0, h - bar, w, bar);
      const title = scene.title || scene.name;
      if (title && amount > 0.2) {
        c.globalAlpha = amount * 0.9;
        c.font = "8px monospace";
        c.textAlign = "center";
        c.fillStyle = "#e5d7b7";
        c.fillText(title, w / 2, h - Math.max(5, bar / 2 - 3));
      }
      c.restore();
    }
    environment(room, game) {
      const c = this.c,
        w = room.w * T,
        h = room.h * T,
        theme = game.floorIndex;
      c.save();
      if (room.type === "boss") {
        const x = w / 2,
          y = h / 2,
          r = 110;
        c.strokeStyle = ["#b7844a36", "#83a16d40", "#9d99c744"][theme];
        c.lineWidth = 2;
        for (const rr of [r, r - 8]) {
          c.beginPath();
          c.ellipse(x, y, rr, rr * 0.72, 0, 0, Math.PI * 2);
          c.stroke();
        }
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2,
            xx = x + Math.cos(a) * (r - 4),
            yy = y + Math.sin(a) * (r - 4) * 0.72;
          c.fillStyle = ["#c2965944", "#82b27855", "#aaa3d455"][theme];
          c.fillRect(xx - 2, yy - 2, 4, 4);
        }
      }
      const raid = game.enemies?.find((e) => e.raid && e.hp > 0) || game.deaths?.find((e) => e.raid),
        raidId = raid?.raidId || room.raidId;
      if (raidId) this.raidEnvironment(room, game, raidId);
      if (
        room.type === "entrance" ||
        room.type === "merchant" ||
        room.type === "treasure"
      ) {
        c.strokeStyle = ["#b1936540", "#9aaf7140", "#aba4cf40"][theme];
        c.lineWidth = 1;
        const rw = room.type === "entrance" ? 80 : 130,
          yy = room.type === "entrance" ? 12 * T : 11 * T;
        c.strokeRect(w / 2 - rw / 2 - 3, yy - 34, rw + 6, 56);
        c.strokeRect(w / 2 - rw / 2, yy - 31, rw, 50);
        if (room.type === "merchant") {
          for (const xx of [w / 2 - 48, w / 2 + 48]) {
            this.sprite("crate", xx, yy + 14);
            this.sprite("flask_big_red", xx, yy + 4);
          }
        }
      }
      for (let x = 4; x < room.w - 3; x += 7) {
        if (room.tiles[1]?.[x] === 0) {
          this.sprite(
            ["wall_banner_red", "wall_banner_green", "wall_banner_blue"][theme],
            x * T + 8,
            39,
            { alpha: 0.85 },
          );
        }
      }
      if (theme === 1) {
        for (let y = 2; y < room.h - 2; y++)
          for (const x of [1, 2, room.w - 3, room.w - 2]) {
            if (room.tiles[y]?.[x] !== 0) continue;
            const hash = (x * 29 + y * 47) % 11;
            if (hash < 5) {
              c.fillStyle = hash % 2 ? "#67744d65" : "#465e484c";
              c.fillRect(x * T + ((hash * 3) % 13), y * T + 5, 5, 3);
              c.fillRect(x * T + ((hash * 7) % 14), y * T + 9, 3, 2);
            }
          }
        for (const x of [1, room.w - 2]) {
          c.strokeStyle = "#61744870";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x * T + 8, 24);
          for (let y = 24; y < h - 25; y += 8)
            c.lineTo(x * T + 8 + Math.sin(y * 0.12) * 5, y);
          c.stroke();
        }
      } else if (theme === 2) {
        for (const x of [3, room.w - 4])
          for (let y = 4; y < room.h - 2; y += 6) {
            if (room.tiles[y]?.[x] !== 0) continue;
            const xx = x * T + 8,
              yy = y * T;
            c.fillStyle = "#9fbcd34a";
            c.beginPath();
            c.moveTo(xx, yy - 16);
            c.lineTo(xx + 5, yy - 5);
            c.lineTo(xx + 2, yy + 3);
            c.lineTo(xx - 5, yy - 5);
            c.closePath();
            c.fill();
            c.strokeStyle = "#b7d7e76b";
            c.stroke();
            c.fillStyle = "#d8e8ef";
            c.fillRect(xx, yy - 12, 1, 7);
          }
      }
      c.restore();
    }
    raidEnvironment(room, game, id) {
      const c = this.c, w = room.w * T, h = room.h * T,
        theme = root.DungeonData.raids?.[id]?.theme,
        moss = theme === "moss" || /rot|bloom|drowned/.test(id),
        crystal = theme === "crystal" || /prism|archiv|choir/.test(id),
        accent = moss ? "#7b9a68" : crystal ? "#aaa5d6" : "#d08a55";
      c.save(); c.globalAlpha = .5; c.strokeStyle = accent;
      // Side structures frame the arena without obscuring its playable floor.
      for (const side of [-1, 1]) {
        const x = side < 0 ? 38 : w - 38;
        for (let i = 0; i < 4; i++) {
          const y = 65 + i * (h - 130) / 3;
          if (moss) {
            c.lineWidth = 3; c.strokeStyle = "#4e6846";
            c.beginPath(); c.moveTo(x, y + 20); c.lineTo(x + side * 12, y - 5);
            c.lineTo(x - side * 4, y - 31); c.moveTo(x + side * 10, y - 3);
            c.lineTo(x - side * 18, y - 16); c.stroke();
            c.fillStyle = "#8eaa70"; c.fillRect(x - side * 19 - 3, y - 17, 7, 3);
            this.sprite("skull", x + side * 4, y + 8, { scale: .65, alpha: .6 });
          } else if (crystal) {
            c.fillStyle = "#566785";
            c.beginPath(); c.moveTo(x, y - 28); c.lineTo(x + 9, y - 5);
            c.lineTo(x + 2, y + 12); c.lineTo(x - 9, y - 3); c.closePath(); c.fill();
            c.strokeStyle = "#a9bed7"; c.lineWidth = 1; c.stroke();
            c.beginPath(); c.moveTo(x, y - 25); c.lineTo(x + 1, y + 7); c.stroke();
          } else {
            this.sprite("column", x, y + 8, { scale: 1.6, alpha: .8 });
            c.fillStyle = "#bb7549";
            c.fillRect(x - 6, y - 31, 12, 2); c.fillRect(x - 3, y - 29, 6, 4);
            c.strokeStyle = "#b5764c"; c.lineWidth = 1;
            c.beginPath(); c.moveTo(x - 7, y + 12); c.lineTo(x - 16, y + 21);
            c.lineTo(x - 9, y + 29); c.stroke();
          }
        }
      }
      c.globalAlpha = .24; c.strokeStyle = accent; c.lineWidth = 2;
      c.beginPath(); c.ellipse(w / 2, h / 2, w * .3, h * .32, 0, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6, x = w / 2 + Math.cos(a) * w * .3,
          y = h / 2 + Math.sin(a) * h * .32;
        c.fillStyle = accent; c.fillRect(x - 2, y - 2, 4, 4);
      }
      c.restore();
    }
    terrain(room, game) {
      const c = this.c,
        suppressed = (room.advantageCooldown || 0) > 0;
      for (const feature of room.terrain || []) {
        const x = feature.x * T,
          y = feature.y * T,
          r = (feature.radius || 1.5) * T;
        c.save();
        c.globalAlpha = suppressed ? 0.25 : 0.8;
        if (feature.kind === "lavaVent") {
          c.fillStyle = "#21181a";
          c.beginPath();
          c.ellipse(x, y, r, r * 0.55, 0, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = suppressed ? "#65716b" : "#d28751";
          c.lineWidth = 1;
          for (let i = 0; i < 4; i++) {
            const xx = x - r * 0.6 + i * r * 0.4;
            c.beginPath();
            c.moveTo(xx, y - r * 0.25);
            c.lineTo(xx + 4, y);
            c.lineTo(xx - 1, y + r * 0.25);
            c.stroke();
          }
          if (!suppressed) {
            c.fillStyle = "#e8ac67";
            for (let i = 0; i < 5; i++) {
              const t = (this.time * 0.7 + i * 0.21) % 1;
              c.globalAlpha = (1 - t) * 0.55;
              c.fillRect(x + Math.sin(i * 6) * r * 0.6, y - t * 18, 1, 2);
            }
          }
        } else if (feature.kind === "sporeBed") {
          c.fillStyle = "#47603d48";
          c.beginPath();
          c.ellipse(x, y, r, r * 0.6, 0, 0, Math.PI * 2);
          c.fill();
          for (let i = 0; i < 7; i++) {
            const xx = x + Math.sin(i * 13) * r * 0.7,
              yy = y + Math.cos(i * 7) * r * 0.35;
            c.fillStyle = "#9ca980";
            c.fillRect(xx, yy - 2, 2, 5);
            c.fillStyle = suppressed
              ? "#768777"
              : i % 2
                ? "#cfaaa1"
                : "#b1bc80";
            c.fillRect(xx - 2, yy - 4, 6, 3);
          }
          if (!suppressed)
            for (let i = 0; i < 7; i++) {
              const t = (this.time * 0.3 + i * 0.17) % 1;
              c.globalAlpha = (1 - t) * 0.5;
              c.fillStyle = "#afcb87";
              c.fillRect(x + Math.sin(i * 3 + t) * r, y - t * 16, 1, 1);
            }
        } else if (feature.kind === "prismNode") {
          for (const dx of [-8, 8])
            for (const dy of [-8, 8])
              this.sprite("wall_top_mid", x + dx, y + dy, { bottom: false });

          this.sprite("column", x, y, { scale: 0.8 });
          c.fillStyle = suppressed ? "#667b87" : "#9fbcdd";
          c.beginPath();
          c.moveTo(x, y - 27);
          c.lineTo(x + 7, y - 17);
          c.lineTo(x, y - 7);
          c.lineTo(x - 7, y - 17);
          c.closePath();
          c.fill();
          c.strokeStyle = "#d0e3ef";
          c.stroke();
          c.fillStyle = "#e8f4f4";
          c.fillRect(x - 1, y - 23, 2, 8);
          c.strokeStyle = "#90c5d336";
          c.beginPath();
          c.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      }
    }
    fractures(room, game) {
      const c = this.c,
        zones = room.fractures || room.fractureZones || [];
      for (const f of zones.slice(-18)) {
        const x = f.x * T, y = f.y * T,
          r = (f.radius || f.r || 1.5) * T,
          active = f.active !== false && !(room.advantageCooldown > 0),
          color = game.floorIndex === 1 ? "#81945d" : game.floorIndex === 2 ? "#a9a5db" : "#d58b58";
        c.save();
        c.globalAlpha = active ? 0.8 : 0.35;
        c.fillStyle = "#10171b88";
        c.beginPath();
        c.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = color; c.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + .2;
          c.beginPath(); c.moveTo(x, y);
          c.lineTo(x + Math.cos(a + .2) * r * .5, y + Math.sin(a + .2) * r * .22);
          c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .45); c.stroke();
        }
        if (active) {
          c.globalAlpha = .25 + Math.sin(this.time * 3 + x) * .1;
          c.strokeStyle = color; c.beginPath();
          c.ellipse(x, y, r + 2, r * .45 + 1, 0, 0, Math.PI * 2); c.stroke();
        }
        c.restore();
      }
    }
    armor(p, x, y, flip, alpha = 1) {
      const item = (p.inventory || []).find((item) => item.id === p.equipped?.armor),
        id = item?.baseId || p.equipped?.armor?.baseId;
      if (!id) return;
      const c = this.c,
        robe = /robe|vestment/.test(id),
        leather = /leather/.test(id),
        plate = /plate/.test(id),
        necroRobe = robe && p.classId === "necromancer",
        dark = leather ? "#624f42" : necroRobe ? "#101d17" : robe ? "#514d72" : plate ? "#566574" : "#7c8d90",
        light = leather ? "#ae8b65" : necroRobe ? "#506c4e" : robe ? "#b5a5d1" : plate ? "#a5b8c1" : "#c0c4b3";
      c.save(); c.globalAlpha = alpha * .9;
      c.translate(Math.round(x), Math.round(y));
      if (flip) c.scale(-1, 1);
      // Small shoulder, chest and hem pixels leave the imported silhouette readable.
      c.fillStyle = dark;
      c.fillRect(-4, -12, 8, robe ? 9 : 6);
      c.fillRect(-6, -13, 3, 3); c.fillRect(3, -13, 3, 3);
      c.fillStyle = light;
      c.fillRect(-4, -12, 2, 1); c.fillRect(3, -12, 2, 1);
      c.fillRect(0, -11, 1, 4);
      if (robe) { c.fillRect(-3, -5, 1, 2); c.fillRect(2, -5, 1, 2); }
      else if (!leather) {
        for (const xx of [-2, 1]) for (const yy of [-10, -7]) c.fillRect(xx, yy, 1, 1);
        c.fillRect(-3, -7, 6, 1);
      }
      c.restore();
    }
    necromancerRobe(p, x, y, flip, alpha = 1) {
      const c = this.c, walk = p.moving ? Math.floor(this.time * 8) % 2 : 0;
      c.save(); c.globalAlpha = alpha; c.translate(Math.round(x), Math.round(y));
      if (flip) c.scale(-1, 1);
      c.fillStyle = "#080f0d";
      c.fillRect(-7, -14, 14, 18); c.fillRect(-8, -12, 2, 7); c.fillRect(6, -12, 2, 7);
      c.fillRect(-6, -21, 12, 11); c.fillRect(-4, -22, 8, 2);
      c.fillStyle = "#173629";
      c.fillRect(-5, -13, 4, 16); c.fillRect(2, -11, 3, 14);
      c.fillRect(-5, -20, 2, 8); c.fillRect(3, -20, 2, 8);
      c.fillStyle = "#244a35";
      c.fillRect(-4, -12, 1, 13); c.fillRect(3, -9, 1, 11);
      c.fillStyle = "#0d211a";
      c.fillRect(-6, -3 + walk, 3, 7 - walk); c.fillRect(3, -3 - walk, 3, 7 + walk);
      c.fillStyle = "#566849"; c.fillRect(-3, -6, 6, 1);
      c.restore();
    }
    necromancerMask(x, y, flip, alpha = 1) {
      const c = this.c;
      c.save(); c.globalAlpha = alpha; c.translate(Math.round(x), Math.round(y));
      if (flip) c.scale(-1, 1);
      // Stepped, branching antlers and a long nasal bone read as a deer skull.
      c.fillStyle = "#92957b";
      for (const side of [-1, 1]) {
        const bone = (xx, yy, w, h) => c.fillRect(side < 0 ? -xx - w : xx, yy, w, h);
        bone(4, -23, 2, 5); bone(5, -25, 2, 3); bone(6, -27, 2, 3);
        bone(7, -28, 1, 2); bone(7, -24, 3, 1); bone(9, -26, 1, 3);
        bone(4, -26, 2, 1); bone(4, -28, 1, 3);
      }
      c.fillStyle = "#d9d3b3";
      for (const side of [-1, 1]) {
        c.fillRect(side < 0 ? -6 : 5, -24, 1, 5);
        c.fillRect(side < 0 ? -7 : 6, -26, 1, 3);
        c.fillRect(side < 0 ? -10 : 8, -24, 2, 1);
        c.fillRect(side < 0 ? -5 : 4, -27, 1, 2);
      }
      c.fillStyle = "#8a9077";
      c.fillRect(-5, -20, 10, 5); c.fillRect(-4, -15, 8, 3); c.fillRect(-3, -12, 6, 2);
      c.fillStyle = "#ddd8b9";
      c.fillRect(-4, -20, 8, 5); c.fillRect(-3, -15, 6, 2);
      c.fillRect(-2, -13, 4, 3); c.fillRect(-1, -10, 2, 1);
      c.fillStyle = "#f1e8cc";
      c.fillRect(-2, -20, 3, 2); c.fillRect(-1, -16, 2, 4);
      c.fillStyle = "#101c17";
      c.fillRect(-3, -18, 2, 3); c.fillRect(1, -18, 2, 3);
      c.fillRect(-1, -12, 2, 1);
      c.fillStyle = "#628c62";
      c.fillRect(-2, -17, 1, 1); c.fillRect(2, -17, 1, 1);
      c.restore();
    }
    player(game, ax, ay, index = 0) {
      const p = game.players?.[index] || game.p,
        c = this.c,
        x = p.x * T,
        y = p.y * T,
        moving = p.moving || Math.hypot(p.vx || 0, p.vy || 0) > 0.1,
        angle =
          p.chargeTime > 0 || p.chargeDash > 0
            ? p.chargeAngle
            : Math.atan2(ay - p.y, ax - p.x),
        flip = Math.cos(angle) < 0;
      this.shadow(x, y);
      if (p.hp <= 0) {
        this.drawFallenHero(p, x, y);
        const progress = clamp((p.reviveProgress || 0) / 3, 0, 1),
          reviving = p.beingRevived || progress > 0,
          ringY = y;
        c.save();
        c.lineWidth = 3;
        c.strokeStyle = "#17221f";
        c.beginPath(); c.arc(x, ringY, 22, 0, Math.PI * 2); c.stroke();
        c.lineWidth = 2;
        c.strokeStyle = "#727b77";
        c.beginPath(); c.arc(x, ringY, 22, 0, Math.PI * 2); c.stroke();
        if (progress > 0) {
          c.lineWidth = 3;
          c.strokeStyle = progress > 0.75 ? "#edce8b" : "#9cdd99";
          c.beginPath(); c.arc(x, ringY, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress); c.stroke();
        }
        c.fillStyle = reviving ? "#bce5a9" : "#d4b87e";
        c.font = "8px monospace";
        c.textAlign = "center";
        c.fillText("P" + (index + 1) + (reviving ? " · REVIVING" : " · DOWN"), x, y - 34);
        c.font = "7px monospace";
        c.fillText(reviving ? Math.ceil(Math.max(0, 3 - (p.reviveProgress || 0))) + "s" : "Stand nearby · 3s", x, y + 27);
        c.fillRect(x + 15, ringY + 10, 2, 8);
        c.fillRect(x + 12, ringY + 13, 8, 2);
        c.restore();
        return;
      }
      if (game.players?.length > 1) {
        c.fillStyle = index ? "#b4b5ee" : "#edce8b";
        c.font = "7px monospace";
        c.textAlign = "center";
        c.fillText("P" + (index + 1), x, y - 31);
      }
      let ghosts = this.playerGhosts[index] || [];
      if ((p.dodgeTime > 0 || p.chargeDash > 0) && this.frameDelta > 0) {
        ghosts.push({ x, y, age: 0, flip });
        ghosts = ghosts.slice(-5);
      }
      for (const g of ghosts) {
        g.age += this.frameDelta || 0;
        if (g.age < 0.2)
          this.drawHero(p, g.x, g.y, {
            anim: "run",
            alpha: (0.2 - g.age) * 2,
            flip: g.flip,
          });
      }
      this.playerGhosts[index] = ghosts.filter((g) => g.age < 0.2);
      const inv = p.iframes || p.invuln || p.invincible || 0;
      const heroAlpha = inv > 0 && Math.floor(this.time * 15) % 2 ? 0.5 : 1;
      this.drawHero(p, x, y, {
        anim: p.classId === "necromancer" && p.attackTime > 0 ? "attack" : moving ? "run" : "idle", flip, alpha: heroAlpha,
      });
      const data = root.DungeonData,
        weapons = data.weapons || {},
        weapon =
          weapons[p.weaponId] || weapons[p.equipped?.weapon?.baseId] || {},
        sid = weapon.sprite || "weapon_knight_sword";
      this.weapon(p, weapon, sid, x, y + (p.raceId === "dwarf" ? 3 : 0), angle);
    }
    weapon(p, weapon, sid, x, y, angle) {
      if (!this.frame(sid)) return;
      const c = this.c, ranged = weapon.type === "ranged",
        dagger = /dagger|fang/.test(p.weaponId),
        heavy = /greatsword|gravestone/.test(p.weaponId),
        thrust = weapon.type === "thrust",
        attacking = p.attackTime > 0,
        progress = attacking ? clamp(1 - p.attackTime / .18, 0, 1) : 0,
        sweep = progress * progress * (3 - 2 * progress),
        swing = Math.sin(progress * Math.PI),
        windup = p.chargeTime > 0, charging = p.chargeDash > 0,
        desiredAngle = angle + (windup ? -.7 : !ranged && !thrust && attacking ? -1.15 + sweep * 2.3 : 0),
        desiredReach = windup ? 6 : charging ? 18 : thrust ? 8 + swing * 15 : 8 + swing * (ranged ? -2 : 5),
        pose = this.weaponPoses[p.playerIndex || 0] ||= { angle: desiredAngle, reach: desiredReach },
        blend = 1 - Math.exp(-(this.frameDelta || 0) * (windup ? 13 : 36));
      pose.angle += Math.atan2(Math.sin(desiredAngle - pose.angle), Math.cos(desiredAngle - pose.angle)) * blend;
      pose.reach += (desiredReach - pose.reach) * blend;
      const a = pose.angle, reach = pose.reach,
        handX = x + Math.cos(a) * reach,
        handY = y - 9 + Math.sin(a) * reach,
        scale = windup || charging ? 1 : heavy ? .95 : dagger ? .9 : .7,
        bloody = p.classId === "necromancer",
        color = bloody ? "#a73349" : weapon.color || "#e4d5ac";
      if (attacking && !ranged && !windup && !this.reduced) {
        c.save(); c.lineCap = "round";
        const radius = dagger ? 17 : heavy ? 31 : thrust ? 30 : 25;
        for (let i = 3; i > 0; i--) {
          c.globalAlpha = (1 - progress) * (.23 - i * .04);
          c.strokeStyle = color; c.lineWidth = i === 1 ? 3 : 2;
          c.beginPath();
          if (thrust) {
            c.moveTo(x + Math.cos(a) * 9, y - 9 + Math.sin(a) * 9);
            c.lineTo(x + Math.cos(a) * radius * (.5 + progress * .5), y - 9 + Math.sin(a) * radius * (.5 + progress * .5));
          } else c.arc(x, y - 9, radius - i, a - .12 - i * .23, a + .12);
          c.stroke();
        }
        c.restore();
      }
      this.sprite(sid, handX, handY, { bottom: false, scale,
        rotation: a + Math.PI / 2, alpha: .98 });
      if (ranged) {
        const tipX = handX + Math.cos(a) * 8, tipY = handY + Math.sin(a) * 8;
        c.save(); c.globalAlpha = attacking ? .95 : .65;
        c.fillStyle = color; c.fillRect(Math.round(tipX) - 1, Math.round(tipY) - 1, 3, 3);
        c.restore();
        if (weapon.id === "skull_staff") {
          this.sprite("skull", tipX, tipY, { bottom: false, scale: .45, tint: "#c9e8bda0" });
          c.fillStyle = "#87ce9b";
          for (let i = 0; i < 3; i++) {
            const orbit = this.time * 2 + i * Math.PI * 2 / 3;
            c.fillRect(Math.round(tipX + Math.cos(orbit) * 5), Math.round(tipY + Math.sin(orbit) * 4), 1, 1);
          }
        }
      }
      if (bloody && attacking) {
        c.save(); c.fillStyle = "#ad354c"; c.globalAlpha = 1 - progress;
        for (let i = 0; i < 5; i++) {
          const t = i / 5, trailAngle = a - t * .8, length = 14 + t * 9;
          c.fillRect(Math.round(x + Math.cos(trailAngle) * length), Math.round(y - 9 + Math.sin(trailAngle) * length + progress * 5), 2, 2);
        }
        c.restore();
      }
    }
    enemy(e, game) {
      const c = this.c,
        x = e.x * T,
        y = e.y * T,
        prefix = this.enemyArt(e),
        boss = !!e.boss,
        raidScale = e.raid ? root.DungeonData.raids?.[e.raidId]?.scale || 2 : 1,
        scale = boss
          ? prefix === "necromancer"
            ? 1.7 * raidScale
            : 1.35 * raidScale
          : e.miniboss
            ? 1.12
            : 1;
      this.shadow(x, y, boss ? 14 * raidScale : 7);
      const flip =
        e.facing !== undefined ? Math.cos(e.facing) < 0 : game.p.x < e.x;
      c.save();
      if (boss && e.phase > 1)
        c.filter = "brightness(" + (1.1 + e.phase * 0.09) + ") saturate(1.25)";
      const encounter = this.encounterPalette(e),
        bodyTint = encounter?.tint || null;
      const imported = !boss && !e.miniboss ? { skeleton: "enemy_skeleton", goblin: "enemy_orc", wisp: "enemy_wisp" }[e.kind] : null;
      if (imported && e.hitTime > 0) c.filter = "sepia(1) saturate(12) hue-rotate(310deg)";
      if (!imported || !this.sheet(imported, x, y, { age: e.moving || e.kind === "wisp" ? this.time : 0, scale: 1.05, flip, bottom: true })) this.sprite(
        this.anim(prefix, e.anim || (e.moving ? "run" : "idle")),
        x,
        y,
        { flip, scale: scale * (boss ? 1 + ((e.phase || 1) - 1) * 0.065 : 1),
          tint: e.hitTime > 0 ? "#e94343a8" : bodyTint },
      );
      c.restore();
      if (encounter) this.encounterAttachments(e, x, y, scale);
      else {
        if (boss) this.bossAttachments(e, prefix, x, y, scale);
        if (boss && e.phase > 1) this.bossAura(e, prefix, x, y);
      }
      if ((e.hp < e.maxHp && !boss) || e.miniboss) {
        const width = e.miniboss ? 30 : 20;
        c.fillStyle = "#111a20";
        c.fillRect(x - width / 2, y - (boss ? 56 : 30), width, 3);
        c.fillStyle = e.miniboss ? "#cbab73" : "#c67870";
        c.fillRect(
          x - width / 2,
          y - (boss ? 56 : 30),
          (width * e.hp) / e.maxHp,
          2,
        );
      }
      if (e.warning || e.windup > 0 || e.attack) {
        c.fillStyle = "#ecd18d";
        c.font = "bold 9px monospace";
        c.textAlign = "center";
        c.fillText("!", x, y - (e.raid ? 88 : 33));
      }
    }
    encounterPalette(e) {
      return ENCOUNTER_PALETTES[e.raidId || e.kind];
    }
    encounterAttachments(e, x, y, scale) {
      const c = this.c, kind = e.raidId || e.kind, palette = this.encounterPalette(e),
        phase = e.phase || 1;
      if (!palette) return;
      c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(scale, scale);
      c.imageSmoothingEnabled = false;
      if (kind === "iron_leviathan") {
        // Steel shoulder shells, barred visor and a vented furnace breastplate.
        for (const side of [-1, 1]) {
          const xx = side < 0 ? -11 : 5;
          c.fillStyle = palette.dark; c.fillRect(xx, -14, 6, 10);
          c.fillStyle = palette.middle; c.fillRect(xx + 1, -13, 4, 3);
          c.fillRect(side < 0 ? -12 : 10, -11, 2, 6);
          c.fillStyle = palette.light; c.fillRect(xx + 1, -13, 3, 1);
          c.fillStyle = palette.accent; c.fillRect(xx + 2, -8, 1, 2);
          c.fillStyle = palette.middle; c.fillRect(side < 0 ? -7 : 5, -22, 2, 7);
          c.fillStyle = palette.light; c.fillRect(side < 0 ? -6 : 5, -22, 1, 4);
        }
        c.fillStyle = palette.dark; c.fillRect(-5, -18, 10, 5);
        c.fillStyle = palette.middle; c.fillRect(-5, -18, 10, 1);
        c.fillStyle = "#e5b479"; c.fillRect(-4, -16, 3, 1); c.fillRect(1, -16, 3, 1);
        c.fillStyle = palette.dark; c.fillRect(-5, -10, 10, 10);
        c.fillStyle = e.exposedTime > 0 ? "#f4d494" : palette.middle;
        c.fillRect(-4, -9, 8, 7);
        c.fillStyle = e.exposedTime > 0 ? "#bd6d4d" : palette.dark;
        for (let xx = -3; xx < 4; xx += 2) c.fillRect(xx, -8, 1, 5);
        if (e.shellTime > 0) {
          c.fillStyle = palette.light; c.fillRect(-6, -11, 12, 1);
          c.fillRect(-7, -10, 1, 8); c.fillRect(6, -10, 1, 8);
        }
        if (e.exposedTime > 0 || phase > 1) {
          for (let i = 0; i < 5; i++) {
            const t = (this.time * .9 + i * .19) % 1;
            c.fillStyle = i % 2 ? "#747c83" : "#c5a185";
            c.fillRect((i % 2 ? -9 : 8) + Math.round(Math.sin(t * 6)), -16 - Math.floor(t * 8), 1, 2);
          }
        }
      } else if (kind === "hollow_choir") {
        c.fillStyle = palette.dark; c.fillRect(-5, -4, 10, 7);
        c.fillStyle = palette.middle;
        c.fillRect(-4, -3, 2, 7); c.fillRect(2, -3, 2, 7);
        c.fillStyle = palette.light; c.fillRect(-5, -19, 10, 1);
        for (const xx of [-5, -1, 3]) c.fillRect(xx, -22, 2, 4);
        c.fillStyle = palette.accent; c.fillRect(-1, -12, 2, 4);
        // Three separate bone masks orbit above their own crystal pendants.
        for (let i = 0; i < 3; i++) {
          const angle = this.time * .65 + i * Math.PI * 2 / 3,
            xx = Math.round(Math.cos(angle) * 14), yy = -14 + Math.round(Math.sin(angle) * 5);
          c.fillStyle = palette.dark; c.fillRect(xx - 3, yy - 4, 6, 6);
          c.fillStyle = palette.light; c.fillRect(xx - 2, yy - 3, 4, 4);
          c.fillRect(xx - 1, yy + 1, 2, 1);
          c.fillStyle = palette.dark; c.fillRect(xx - 1, yy - 2, 1, 1); c.fillRect(xx + 1, yy - 2, 1, 1);
          c.fillStyle = i % 2 ? palette.middle : palette.accent;
          c.fillRect(xx - 1, yy + 4, 2, 4); c.fillRect(xx - 2, yy + 5, 4, 2);
        }
      } else if (kind === "drowned_regent") {
        c.fillStyle = palette.dark; c.fillRect(-10, -30, 20, 3);
        c.fillStyle = palette.middle; c.fillRect(-9, -30, 18, 2);
        c.fillStyle = palette.light;
        for (const xx of [-9, -5, -1, 3, 7]) {
          c.fillRect(xx, -34 - (xx === -1 ? 2 : 0), 2, 5);
          c.fillStyle = palette.accent; c.fillRect(xx, -34 - (xx === -1 ? 2 : 0), 1, 1);
          c.fillStyle = palette.light;
        }
        for (const side of [-1, 1]) {
          const xx = side < 0 ? -16 : 10;
          c.fillStyle = palette.dark; c.fillRect(xx, -20, 6, 9);
          c.fillStyle = palette.middle; c.fillRect(xx + 1, -19, 4, 2);
          c.fillRect(xx + 2, -16, 2, 7);
          c.fillStyle = palette.light; c.fillRect(xx + 2, -19, 2, 1);
          c.fillStyle = "#486d58";
          for (let i = 0; i < 3; i++) c.fillRect(xx + i * 2 - 1, -10 + i + Math.floor(this.time * 2 + i) % 2, 1, 5);
        }
        c.fillStyle = palette.dark; c.fillRect(-9, -9, 18, 3);
        c.fillStyle = palette.light; c.fillRect(-6, -9, 3, 2); c.fillRect(3, -9, 3, 2);
        c.fillStyle = palette.accent; c.fillRect(-2, -10, 4, 4);
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 + this.time * .3,
            xx = Math.round(Math.cos(a) * 20), yy = 2 + Math.round(Math.sin(a) * 5);
          c.fillStyle = i % 2 ? palette.middle : palette.accent;
          c.fillRect(xx, yy, 3, 1);
        }
      } else if (kind === "ash_duelist") {
        c.fillStyle = palette.dark; c.fillRect(-7, -6, 3, 9); c.fillRect(4, -6, 3, 8);
        c.fillStyle = palette.middle; c.fillRect(-7, -6, 3, 2); c.fillRect(4, -6, 3, 2);
        c.fillStyle = palette.accent; c.fillRect(-5, -11, 3, 1); c.fillRect(2, -11, 3, 1);
        this.sprite("weapon_knight_sword", 10, -6, { bottom: false, scale: .65, rotation: .3 + (e.attackTime > 0 ? -.7 : 0) });
        c.fillStyle = palette.light; c.fillRect(9, -6, 2, 2);
        c.fillStyle = palette.accent; c.fillRect(11, -15, 1, 5);
        for (let i = 0; i < 4; i++) {
          const t = (this.time * 1.3 + i * .24) % 1;
          c.fillRect((i % 2 ? 6 : -7), 2 - Math.floor(t * 7), 1, 1);
        }
      } else if (kind === "mire_caller") {
        c.fillStyle = palette.dark; c.fillRect(-7, -17, 14, 3);
        c.fillStyle = palette.middle; c.fillRect(-6, -18, 12, 2);
        for (const xx of [-6, -2, 3]) {
          c.fillStyle = palette.light; c.fillRect(xx, -21, 3, 3);
          c.fillStyle = palette.accent; c.fillRect(xx + 1, -20, 1, 1);
        }
        c.fillStyle = palette.dark; c.fillRect(-7, -9, 3, 8);
        c.fillStyle = palette.middle; c.fillRect(-8, -8, 5, 3);
        c.fillStyle = palette.light; c.fillRect(-7, -8, 2, 1);
        c.fillStyle = "#594d37"; c.fillRect(8, -14, 2, 17);
        c.fillStyle = palette.dark; c.fillRect(6, -18, 6, 6);
        c.fillStyle = palette.middle; c.fillRect(7, -19, 4, 5);
        c.fillStyle = palette.light; c.fillRect(8, -18, 2, 2);
        c.fillStyle = palette.accent;
        for (let i = 0; i < 3; i++) c.fillRect(7 + i * 2, -21 - Math.floor((this.time + i * .3) % 1 * 4), 1, 1);
      } else if (kind === "glass_harrier") {
        for (const side of [-1, 1]) {
          c.fillStyle = palette.dark;
          c.fillRect(side < 0 ? -13 : 8, -16, 5, 3);
          c.fillRect(side < 0 ? -16 : 11, -13, 5, 4);
          c.fillRect(side < 0 ? -12 : 9, -9, 3, 4);
          c.fillStyle = palette.middle;
          c.fillRect(side < 0 ? -12 : 9, -15, 3, 3);
          c.fillRect(side < 0 ? -15 : 12, -12, 3, 2);
          c.fillStyle = palette.light; c.fillRect(side < 0 ? -12 : 9, -15, 1, 3);
          c.fillStyle = palette.accent; c.fillRect(side < 0 ? -10 : 9, -8, 1, 2);
        }
        c.fillStyle = palette.dark; c.fillRect(-5, -13, 10, 3);
        c.fillStyle = palette.light; c.fillRect(-4, -12, 8, 1);
        c.fillStyle = palette.accent; c.fillRect(-1, -13, 2, 3);
        c.fillStyle = palette.middle; c.fillRect(-2, -7, 4, 4);
        c.fillStyle = palette.light; c.fillRect(-1, -7, 1, 3);
      }
      c.restore();
    }
    bossAttachments(e, prefix, x, y, scale) {
      const c = this.c, raid = !!e.raid,
        s = raid ? scale / 1.35 : .75,
        phase = e.phase || 1;
      c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(s, s);
      if (prefix === "big_demon") {
        // Broken furnace armor, a coal heart and a jagged crown.
        for (const side of [-1, 1]) {
          c.fillStyle = "#32333c";
          c.fillRect(side < 0 ? -19 : 10, -27, 9, 7);
          c.fillStyle = "#a96f48";
          c.fillRect(side < 0 ? -18 : 12, -27, 6, 2);
          c.fillStyle = "#dd9d60";
          c.fillRect(side * 13 - 1, -32, 2, 5);
        }
        c.fillStyle = "#643e36"; c.fillRect(-5, -22, 10, 9);
        c.fillStyle = phase > 1 ? "#ffda89" : "#e79a58";
        c.fillRect(-2, -20, 4, 5);
        c.fillStyle = "#d1a35e";
        c.fillRect(-8, -37, 16, 2);
        for (const xx of [-7, -1, 5]) c.fillRect(xx, -41, 2, 5);
      } else if (prefix === "big_zombie") {
        c.strokeStyle = "#5d704b"; c.lineWidth = 2;
        for (const side of [-1, 1]) {
          c.beginPath(); c.moveTo(side * 9, -21);
          c.lineTo(side * 19, -29); c.lineTo(side * 23, -40);
          c.moveTo(side * 18, -29); c.lineTo(side * 29, -31);
          c.moveTo(side * 22, -37); c.lineTo(side * 15, -41); c.stroke();
          c.fillStyle = "#a0b66a";
          c.fillRect(side * 25 - 2, -33, 5, 3);
          c.fillStyle = "#bf8d8d";
          c.fillRect(side * 14 - 2, -27, 5, 3);
        }
        c.fillStyle = "#526849"; c.fillRect(-10, -34, 20, 3);
        c.fillStyle = "#c2b27c";
        for (const xx of [-8, -1, 6]) c.fillRect(xx, -37 - Math.abs(xx) * .2, 3, 5);
        if (raid) { this.sprite("skull", -14, -13, { scale: .45 }); this.sprite("skull", 13, -17, { scale: .45 }); }
      } else {
        c.strokeStyle = "#7b779f"; c.lineWidth = 1;
        c.beginPath(); c.ellipse(0, -27, 24, 11, 0, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < (raid ? 7 : 3); i++) {
          const a = i * Math.PI / (raid ? 6 : 2), xx = Math.cos(a) * 22, yy = -27 - Math.sin(a) * 15;
          c.fillStyle = i % 2 ? "#a7bdd6" : "#aaa0cf";
          c.beginPath(); c.moveTo(xx, yy - 6); c.lineTo(xx + 3, yy);
          c.lineTo(xx, yy + 5); c.lineTo(xx - 3, yy); c.closePath(); c.fill();
          c.fillStyle = "#e2e2ee"; c.fillRect(xx, yy - 4, 1, 4);
        }
        c.fillStyle = "#ccc3e3"; c.fillRect(-2, -20, 4, 4);
      }
      c.restore();
    }
    summon(e, game) {
      const c = this.c, x = e.x * T, y = e.y * T,
        prefix = /ghoul/.test(e.kind) ? "tiny_zombie" : "skelet",
        dead = e.hp <= 0, fade = dead ? clamp(e.deathTime / .7, 0, 1) : e.persistent && e.ttl <= 4 ? .45 + Math.max(0, e.ttl) / 4 * .55 : 1;
      this.shadow(x, y, 6);
      if (!this.sheet(e.kind === "ghoul" ? "enemy_orc" : "enemy_skeleton", x, y, { age: e.moving ? this.time : 0, scale: .9, flip: Math.cos(e.facing || 0) < 0, alpha: fade, bottom: true, rotation: dead ? (1 - fade) * 1.4 : 0 })) this.sprite(this.anim(prefix, e.moving ? "run" : "idle"), x, y, {
        flip: Math.cos(e.facing || 0) < 0, scale: .9, tint: "#70b48c38",
        alpha: fade, rotation: dead ? (1 - fade) * 1.4 : 0,
      });
      c.save(); c.globalAlpha = fade;
      if (dead) {
        c.fillStyle = e.kind === "ghoul" ? "#77a982" : "#bac9a8";
        for (let i = 0; i < 7; i++) {
          const a = i * 2.399, r = (1 - fade) * 17;
          c.fillRect(x + Math.cos(a) * r, y - (1 - fade) * 12 + Math.sin(a) * r * .4, e.kind === "ghoul" ? 2 : 3, 1);
        }
        c.restore(); return;
      }
      c.strokeStyle = "#6ab68988"; c.lineWidth = 1;
      c.beginPath(); c.ellipse(x, y + 2, 6, 2, 0, 0, Math.PI * 2); c.stroke();
      c.fillStyle = "#86cea0"; c.fillRect(x - 3, y - 15, 1, 1); c.fillRect(x + 1, y - 15, 1, 1);
      if (e.kind === "bone_archer") this.sprite("weapon_bow", x + 6, y - 7, { bottom: false, scale: .45 });
      if (e.attackTime > 0) {
        c.strokeStyle = "#9a4d5a99"; c.beginPath(); c.arc(x, y - 7, 12, (e.facing || 0) - .8, (e.facing || 0) + .8); c.stroke();
      }
      c.restore();
    }
    death(e, game) {
      const c = this.c, x = e.x * T, y = e.y * T,
        progress = clamp(1 - e.ttl / (e.maxTtl || 2.4), 0, 1),
        fade = clamp((1 - progress) * 2, 0, 1),
        miniboss = root.DungeonData.enemies?.[e.kind]?.style === "miniboss",
        prefix = this.enemyArt({ ...e, miniboss }),
        raidScale = e.raid ? root.DungeonData.raids?.[e.raidId]?.scale || 2 : 1,
        scale = (prefix === "necromancer" ? 1.7 : 1.35) * raidScale,
        radius = (e.raid ? 65 : 35) * progress;
      if (this.encounterPalette(e)) {
        this.encounterDeath(e, prefix, x, y, e.raid ? scale : 1.12, progress, fade);
        return;
      }
      c.save(); c.globalAlpha = fade;
      this.shadow(x, y, 16 * raidScale * (1 - progress * .5));
      if (!e.boss && !e.raid) {
        this.sprite(this.anim(prefix), x, y + progress * 5, { scale: miniboss ? 1.12 : 1, alpha: fade, rotation: progress * .8 });
        c.fillStyle = e.color || this.color(game);
        for (let i = 0; i < 10; i++) {
          const a = i * 2.399;
          c.fillRect(x + Math.cos(a) * radius * .6, y - progress * 10 + Math.sin(a) * radius * .3, 2, 2);
        }
      } else if (prefix === "big_demon") {
        this.sprite(this.anim(prefix), x, y + progress * 12, {
          scale: scale * (1 - progress * .25), alpha: fade,
          tint: "#55434288", rotation: Math.sin(progress * 17) * .025,
        });
        c.strokeStyle = "#df9e5d"; c.lineWidth = 1;
        c.beginPath(); c.ellipse(x, y, 10 + radius, 3 + radius * .32, 0, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 22; i++) {
          const a = i * 2.399, r = (8 + (i % 6) * 4) * progress;
          c.fillStyle = i % 3 ? "#df9b5e" : "#e9c083";
          c.fillRect(x + Math.cos(a) * r * raidScale, y - progress * (20 + i * 2) + Math.sin(a) * r * .4, 2, 3);
        }
      } else if (prefix === "big_zombie") {
        this.sprite(this.anim(prefix), x, y + progress * 9, {
          scale: scale * (1 - progress * .5), alpha: fade, tint: "#58654988",
          rotation: progress * .3,
        });
        c.strokeStyle = "#778c59"; c.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          const a = i * 2.399, r = (10 + radius) * (1 - progress * .3);
          c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * r, y - 10 * (1 - progress), x + Math.cos(a) * r, y + Math.sin(a) * r * .35); c.stroke();
          c.fillStyle = i % 2 ? "#a2b77e" : "#b78889";
          c.fillRect(x + Math.cos(a) * (radius + 8), y - progress * 25 + Math.sin(a) * (radius + 8) * .4, 3, 2);
        }
      } else {
        this.sprite(this.anim(prefix), x, y - progress * 14, { scale, alpha: fade * (1 - progress), tint: "#d1cee8aa" });
        c.strokeStyle = "#a8acd1";
        c.beginPath(); c.ellipse(x, y, 12 + radius, (12 + radius) * .35, 0, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 18; i++) {
          const a = i * 2.399, spread = (8 + radius) * (i % 3 + 1) / 3,
            xx = x + Math.cos(a) * spread, yy = y - 20 - progress * 26 + Math.sin(a) * spread * .6;
          c.fillStyle = i % 2 ? "#b5a7d4" : "#b3d4de";
          c.save(); c.translate(xx, yy); c.rotate(a + progress * 2);
          c.fillRect(-1, -4 * (1 - progress * .5), 2, 7 * (1 - progress * .5)); c.restore();
        }
      }
      c.restore();
    }
    encounterDeath(e, prefix, x, y, scale, progress, fade) {
      const c = this.c, kind = e.raidId || e.kind, palette = this.encounterPalette(e),
        raid = !!e.raid, spread = (raid ? 54 : 28) * progress,
        shard = (xx, yy, w, h, color) => {
          c.fillStyle = palette.dark; c.fillRect(Math.round(xx) - 1, Math.round(yy) - 1, w + 2, h + 2);
          c.fillStyle = color; c.fillRect(Math.round(xx), Math.round(yy), w, h);
        };
      c.save(); c.globalAlpha = fade;
      this.shadow(x, y, raid ? 25 : 11);
      this.sprite(this.anim(prefix, "idle", 0), x, y + progress * (kind === "hollow_choir" ? -16 : 8), {
        scale: scale * (1 - progress * .3), alpha: fade * (1 - progress * .6),
        tint: palette.dark + "90", rotation: /ash|mire/.test(kind) ? progress * 1.2 : 0,
      });
      if (kind === "iron_leviathan") {
        // Heavy broken shell pieces fall while the exposed core sheds embers.
        for (let i = 0; i < 12; i++) {
          const a = i * 2.399, xx = x + Math.cos(a) * spread,
            yy = y - 20 * (1 - progress) + Math.sin(a) * spread * .4 + progress * progress * 16;
          shard(xx, yy, 4 + i % 3, 3, i % 2 ? palette.middle : palette.light);
        }
        for (let i = 0; i < 16; i++) {
          const a = i * 2.399;
          c.fillStyle = i % 3 ? palette.accent : "#f6d28e";
          c.fillRect(Math.round(x + Math.cos(a) * spread * .6), Math.round(y - 12 - progress * (20 + i)), 2, 2);
        }
      } else if (kind === "hollow_choir") {
        for (let i = 0; i < 3; i++) {
          const a = i * Math.PI * 2 / 3 + progress,
            xx = x + Math.cos(a) * (10 + spread), yy = y - 23 - progress * 28 + Math.sin(a) * spread * .4;
          shard(xx - 4, yy - 5, 8, 8, palette.light);
          c.fillStyle = palette.dark; c.fillRect(Math.round(xx) - 2, Math.round(yy) - 2, 2, 2);
          c.fillRect(Math.round(xx) + 2, Math.round(yy) - 2, 2, 2);
          c.fillRect(Math.round(xx) - 1, Math.round(yy) + 2, 2, 1);
        }
        for (let i = 0; i < 16; i++) {
          const a = i * 2.399, xx = x + Math.cos(a) * spread,
            yy = y - 15 - progress * (20 + i) + Math.sin(a) * spread * .4;
          shard(xx, yy, 2, i % 2 ? 4 : 2, i % 2 ? palette.middle : palette.accent);
        }
      } else if (kind === "drowned_regent") {
        for (let ring = 0; ring < 3; ring++) {
          const r = 5 + spread * (1 - ring * .23);
          for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8;
            c.fillStyle = ring % 2 ? palette.middle : palette.accent;
            c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * .35) + ring * 2, 3, 1);
          }
        }
        for (let i = 0; i < 10; i++) {
          const a = i * 2.399;
          shard(x + Math.cos(a) * spread * .8, y - Math.sin(progress * Math.PI) * 23 + Math.sin(a) * spread * .3, 2, 3, i % 2 ? palette.light : palette.middle);
        }
      } else if (kind === "ash_duelist") {
        this.sprite("weapon_knight_sword", x + progress * 15, y - 10 + progress * 15, {
          bottom: false, scale: .85, rotation: Math.PI / 2 * progress, alpha: fade,
        });
        for (let i = 0; i < 14; i++) {
          const a = i * 2.399;
          c.fillStyle = i % 3 ? palette.accent : palette.light;
          c.fillRect(Math.round(x + Math.cos(a) * spread), Math.round(y - progress * (7 + i) + Math.sin(a) * spread * .3), i % 3 ? 1 : 2, 2);
        }
      } else if (kind === "mire_caller") {
        for (let i = 0; i < 12; i++) {
          const a = i * 2.399, xx = x + Math.cos(a) * spread,
            yy = y - Math.sin(progress * Math.PI) * 16 + Math.sin(a) * spread * .4;
          shard(xx, yy, i % 3 ? 2 : 4, i % 3 ? 2 : 3, i % 2 ? palette.middle : palette.light);
        }
        c.fillStyle = palette.accent;
        for (let i = 0; i < 9; i++) {
          const a = i * 2.399;
          c.fillRect(Math.round(x + Math.cos(a) * spread * .7), Math.round(y - progress * (15 + i * 2)), 1, 2);
        }
      } else if (kind === "glass_harrier") {
        for (let i = 0; i < 14; i++) {
          const a = i * Math.PI * 2 / 14, xx = x + Math.cos(a) * spread,
            yy = y - 10 + Math.sin(a) * spread * .65;
          shard(xx, yy, i % 2 ? 2 : 4, i % 2 ? 5 : 2, i % 3 ? palette.light : palette.accent);
        }
        c.fillStyle = palette.light;
        const flash = Math.max(0, 1 - progress * 4);
        c.globalAlpha = flash;
        c.fillRect(x - 1, y - 24, 2, 28); c.fillRect(x - 15, y - 11, 30, 2);
      }
      c.restore();
    }
    bossAura(e, prefix, x, y) {
      const c = this.c,
        n = e.phase === 3 ? 12 : 7;
      c.save();
      if (prefix === "big_demon") {
        for (let i = 0; i < n; i++) {
          const side = i % 2 ? 1 : -1,
            t = (this.time * (0.9 + (i % 3) * 0.1) + i * 0.17) % 1;
          c.globalAlpha = (1 - t) * 0.9;
          c.fillStyle = i % 3 ? "#f0ae67" : "#e57752";
          c.fillRect(
            Math.round(x + side * (11 + Math.sin(i * 7) * 4)),
            Math.round(y - 7 - t * 36),
            2,
            4,
          );
        }
        c.globalAlpha = 0.6;
        c.strokeStyle = "#d67a5855";
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(x + side * 8, y + 3);
          c.lineTo(x + side * 18, y + 7);
          c.lineTo(x + side * 25, y + 3);
          c.stroke();
        }
      } else if (prefix === "big_zombie") {
        c.strokeStyle = "#8fb47b";
        c.lineWidth = 1;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + this.time * 0.2,
            xx = x + Math.cos(a) * 20,
            yy = y + Math.sin(a) * 7;
          c.globalAlpha = 0.7;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(xx, yy - 12, xx, yy - 4);
          c.stroke();
          c.fillStyle = i % 2 ? "#b7c795" : "#93ac7d";
          c.fillRect(Math.round(xx) - 1, Math.round(yy) - 7, 3, 3);
        }
      } else {
        const count = e.phase === 3 ? 6 : 3;
        for (let i = 0; i < count; i++) {
          const a = this.time * 0.9 + (i / count) * Math.PI * 2,
            xx = x + Math.cos(a) * 21,
            yy = y - 21 + Math.sin(a) * 11;
          c.globalAlpha = 0.85;
          c.fillStyle = i % 2 ? "#b8cfe3" : "#baa7e7";
          c.beginPath();
          c.moveTo(xx, yy - 5);
          c.lineTo(xx + 3, yy);
          c.lineTo(xx, yy + 5);
          c.lineTo(xx - 3, yy);
          c.closePath();
          c.fill();
          c.strokeStyle = "#e2e5f1";
          c.lineWidth = 1;
          c.stroke();
        }
      }
      c.restore();
    }
    fixture(f, game) {
      const x = f.x * T,
        y = f.y * T,
        kind = f.kind,
        c = this.c;
      if (kind === "hallwayGate") {
        const cells = f.cells || [];
        if (cells.length) {
          const left = cells[0] * T, right = (cells[cells.length - 1] + 1) * T;
          c.fillStyle = "#353e40"; c.fillRect(left - 3, y - 22, 5, 28); c.fillRect(right - 2, y - 22, 5, 28);
          c.fillStyle = "#85918a"; c.fillRect(left - 2, y - 22, right - left + 4, 3);
          if (f.locked) {
            c.fillStyle = "#263034";
            for (let xx = left + 4; xx < right; xx += 8) { c.fillRect(xx, y - 19, 3, 23); c.fillStyle = "#7c8983"; c.fillRect(xx, y - 19, 1, 21); c.fillStyle = "#263034"; }
            c.fillStyle = "#64726f"; c.fillRect(left, y - 9, right - left, 3);
          }
        }
        return;
      }
      if (kind === "hallwayEvent") {
        this.shadow(x, y, 8);
        if (f.runeIndex !== undefined) {
          this.sprite("column", x, y, { scale: .75, alpha: f.used ? .55 : 1 });
          c.fillStyle = f.lit ? "#b6d58f" : "#e0c087"; c.font = "8px monospace"; c.textAlign = "center";
          c.fillText(["☀", "≈", "♧"][f.runeIndex] || "◆", x, y - 12);
        } else {
          this.sprite(f.sprite || "chest_full_open_anim_f0", x, y, { scale: 1, alpha: f.used ? .5 : 1 });
          if (!f.used && game.players.some(p => p.hp > 0 && Math.hypot(p.x - f.x, p.y - f.y) < 2.4)) {
            c.fillStyle = "#e7ce9a"; c.font = "7px monospace"; c.textAlign = "center"; c.fillText("E", x, y - 25);
          }
        }
        return;
      }
      if (kind === "decoration") {
        this.sprite(
          { bones: "skull", pot: "flask_big_blue", rubble: "skull" }[
            f.sprite
          ] || "skull",
          x,
          y,
          { alpha: 0.5, scale: 0.7 },
        );
        return;
      }
      if (kind === "campfire") {
        this.shadow(x, y, 12);
        c.fillStyle = "#302b28";
        c.beginPath();
        c.ellipse(x, y + 1, 14, 7, 0, 0, Math.PI * 2);
        c.fill();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          c.fillStyle = i % 2 ? "#77756a" : "#9b9180";
          c.fillRect(
            Math.round(x + Math.cos(a) * 12) - 2,
            Math.round(y + Math.sin(a) * 5) - 2,
            5,
            4,
          );
        }
        c.strokeStyle = "#6c4433";
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(x - 8, y + 2);
        c.lineTo(x + 7, y - 2);
        c.moveTo(x - 7, y - 3);
        c.lineTo(x + 8, y + 3);
        c.stroke();
        for (let i = 0; i < 7; i++) {
          const t = (this.time * (1.4 + i * 0.1) + i * 0.17) % 1,
            xx = x + Math.sin(i * 8 + t * 4) * (5 - t * 3),
            yy = y - 3 - t * 18;
          c.globalAlpha = 0.95 - t * 0.3;
          c.fillStyle = i % 3 ? "#e6a054" : "#f5d186";
          c.fillRect(Math.round(xx) - 2, Math.round(yy), 4, 8 * (1 - t) + 2);
        }
        c.globalAlpha = 1;
        const glow = c.createRadialGradient(x, y - 6, 2, x, y - 6, 35);
        glow.addColorStop(0, "#e9a45730");
        glow.addColorStop(1, "#00000000");
        c.fillStyle = glow;
        c.fillRect(x - 35, y - 41, 70, 70);
        return;
      }
      if (kind === "arenaWard") {
        const active = (game.room.advantageCooldown || 0) > 0,
          ready = (f.recharge ?? f.cooldown ?? 0) <= 0;
        this.shadow(x, y, 8);
        this.sprite("column", x, y, { scale: 1.1 });
        c.fillStyle = active ? "#82cfba" : ready ? "#e5cc88" : "#647477";
        c.fillRect(x - 3, y - 26, 6, 6);
        c.fillStyle = active ? "#e0ffe6" : "#faf1c3";
        c.fillRect(x - 1, y - 25, 2, 3);
        if (ready && !active) {
          c.strokeStyle = "#e2c482";
          const rr = 10 + Math.sin(this.time * 3) * 2;
          c.beginPath();
          c.ellipse(x, y + 1, rr, 4, 0, 0, Math.PI * 2);
          c.stroke();
        }
        c.font = "6px monospace";
        c.fillStyle = active ? "#a8dac4" : "#c9c4ae";
        c.textAlign = "center";
        c.fillText(
          active
            ? "SUPPRESSED"
            : ready
              ? "WARD"
              : Math.ceil(f.recharge ?? f.cooldown) + "s",
          x,
          y - 34,
        );
        return;
      }
      if (kind === "inscription") {
        this.sprite("crate", x, y, { scale: .7 });
        c.fillStyle = "#ab8b5e"; c.fillRect(x - 8, y - 23, 17, 20);
        c.fillStyle = "#e1cfa5"; c.fillRect(x - 7, y - 24, 14, 18);
        c.fillStyle = "#ad8c60"; c.fillRect(x + 3, y - 24, 4, 4);
        c.fillStyle = "#776346"; c.fillRect(x - 4, y - 18, 7, 1); c.fillRect(x - 4, y - 14, 8, 1); c.fillRect(x - 4, y - 10, 5, 1);
        return;
      }
      let id = {
        chest: f.opened
          ? "chest_empty_open_anim_f2"
          : "chest_full_open_anim_f0",
        stairs: "floor_stairs",
        merchant: "wizzard_f_idle_anim_f0",
        shrine: "wall_fountain_mid_blue_anim_f0",
        crate: "crate",
        reset: "lever_left",
        rune: "column",
        mirror: "wall_fountain_mid_blue_anim_f0",
        emitter: "flask_big_blue",
        receiver: "column",
        plate: "floor_2",
      }[kind];
      if (kind === "rune") {
        c.fillStyle = f.lit ? "#b9d897" : "#665d56";
        c.fillRect(x - 6, y - 10, 12, 14);
        c.strokeStyle = f.lit ? "#d6e7b6" : "#d6b67f";
        c.strokeRect(x - 5, y - 9, 10, 12);
        c.fillStyle = f.lit ? "#dceabc" : "#e6c991";
        c.font = "9px monospace";
        c.textAlign = "center";
        c.fillText(
          { Sun: "☀", Wave: "≈", Leaf: "♧" }[f.symbol] || f.label || "◆",
          x,
          y + 1,
        );
        return;
      }
      if (kind === "mirror") {
        c.fillStyle = "#38515e";
        c.fillRect(x - 7, y - 12, 14, 15);
        c.strokeStyle = "#bbdfe4";
        c.lineWidth = 2;
        c.beginPath();
        if (f.orientation === 0) {
          c.moveTo(x - 5, y + 1);
          c.lineTo(x + 5, y - 10);
        } else {
          c.moveTo(x - 5, y - 10);
          c.lineTo(x + 5, y + 1);
        }
        c.stroke();
        return;
      }
      if (kind === "plate") {
        c.strokeStyle = f.active ? "#b8d794" : "#927959";
        c.strokeRect(x - 7, y - 6, 14, 10);
        c.fillStyle = f.active ? "#8bbb7840" : "#1f2b3030";
        c.fillRect(x - 6, y - 5, 12, 8);
        return;
      }
      this.shadow(x, y, kind === "merchant" ? 7 : 5);
      if (
        !this.sprite(id, x, y, {
          scale: kind === "merchant" ? 1 : kind === "chest" ? 1.5 : 0.9,
        })
      ) {
        c.fillStyle = "#9b8565";
        c.fillRect(x - 5, y - 8, 10, 9);
      }
      if (kind === "stairs") {
        c.strokeStyle = "#b0c8c2";
        c.strokeRect(x - 8, y - 8, 16, 16);
      }
      if (kind === "merchant") {
        c.fillStyle = "#e4c77f";
        c.font = "8px monospace";
        c.textAlign = "center";
        c.fillText("SHOP", x, y - 31);
      }
    }
    drop(d) {
      let id =
        d.kind === "gold" || d.kind === "coin"
          ? "coin_anim_f" + (Math.floor(this.time * 6) % 4)
          : d.kind === "potion"
            ? "flask_red"
            : "flask_big_blue";
      if (d.item)
        id =
          d.item.sprite ||
          root.DungeonData.weapons?.[d.item.baseId]?.sprite ||
          "flask_big_blue";
      if (!this.frame(id))
        id = d.item?.kind === "armor" ? "flask_big_blue" : "flask_big_yellow";
      this.sprite(id, d.x * T, d.y * T + Math.sin(this.time * 3) * 1.5, {
        scale: 0.7,
      });
    }
    hazard(h, game) {
      const c = this.c,
        x = h.x * T,
        y = h.y * T,
        r = (h.radius || h.r || 1) * T,
        warning = h.warning !== false && h.kind !== "pool";
      c.save();
      c.globalAlpha = warning ? 0.48 : 0.7;
      const themed = /root|spore/.test(h.kind) ? "#9ab975" : /beam|crystal/.test(h.kind) ? "#b1aedf" : "#e4a06a";
      c.fillStyle = (warning ? "#d1984b" : themed) + "35";
      c.strokeStyle = warning ? "#e6bc77" : themed;
      c.lineWidth = 1;
      if (h.w && h.h) {
        c.fillRect(x - (h.w * T) / 2, y - (h.h * T) / 2, h.w * T, h.h * T);
        c.strokeRect(x - (h.w * T) / 2, y - (h.h * T) / 2, h.w * T, h.h * T);
        if (h.raidLane) {
          const horizontal = h.w > h.h, length = (horizontal ? h.w : h.h) * T,
            width = (horizontal ? h.h : h.w) * T;
          c.save(); c.translate(x, y); if (!horizontal) c.rotate(Math.PI / 2);
          for (let xx = -length / 2 + 9; xx < length / 2; xx += 18) {
            c.beginPath(); c.moveTo(xx - 3, -width * .2); c.lineTo(xx + 2, 0);
            c.lineTo(xx - 3, width * .2); c.stroke();
          }
          c.restore();
        }
      } else {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    }
    effectAnchor(e, game) {
      const actor = Number.isInteger(e.followPlayer)
        ? game.players?.[e.followPlayer]
        : null;
      return { x: (actor?.x ?? e.x) * T, y: (actor?.y ?? e.y) * T };
    }
    effect(e, game) {
      const anchor = this.effectAnchor(e, game);
      const c = this.c,
        x = anchor.x,
        y = anchor.y,
        r = (e.radius || 1) * T,
        ttl = e.ttl ?? 0.3,
        kind = e.kind || "",
        owner = game.players?.[e.ownerIndex ?? e.followPlayer ?? e.playerIndex ?? 0],
        bloody = owner?.classId === "necromancer" && /slash|melee|thrust|trail|charge|skull|soul|nova/.test(kind),
        effectColor = bloody ? "#a73349" : e.color || this.color(game);
      c.save();
      const progress = clamp(1 - ttl / (e.maxTtl || 0.5), 0, 1);
      c.globalAlpha = clamp(ttl * 5, 0, 1);
      c.strokeStyle = effectColor;
      c.fillStyle = effectColor;
      c.lineWidth = kind.includes("slash") ? 3 : 2;
      if (kind === "prism-orb") {
        const a = e.angle || this.time * 4.5,
          rr = 12,
          cx = x,
          cy = y - 12;
        c.save();
        c.translate(cx, cy);
        c.rotate(a);
        const g = c.createRadialGradient(0, 0, 2, 0, 0, 28);
        g.addColorStop(0, "#ffdb9944");
        g.addColorStop(1, "#00000000");
        c.fillStyle = g;
        c.fillRect(-28, -28, 56, 56);
        c.fillStyle = "#d7905966";
        c.beginPath();
        c.moveTo(0, -rr);
        c.lineTo(rr * 0.8, 0);
        c.lineTo(0, rr);
        c.lineTo(-rr * 0.8, 0);
        c.closePath();
        c.fill();
        c.strokeStyle = "#ffe3ad";
        c.lineWidth = 2;
        c.stroke();
        c.beginPath();
        c.moveTo(0, -rr);
        c.lineTo(0, rr);
        c.moveTo(-rr * 0.8, 0);
        c.lineTo(rr * 0.8, 0);
        c.stroke();
        c.fillStyle = "#fff3cf";
        c.fillRect(-2, -2, 4, 4);
        c.restore();
        for (let i = 0; i < 5; i++) {
          const phase = this.time * 2 + (i / 5) * Math.PI * 2;
          c.fillStyle = i % 2 ? "#f7d38d" : "#e5a86b";
          c.fillRect(cx + Math.cos(phase) * 18, cy + Math.sin(phase) * 8, 2, 2);
        }
      } else if (kind === "poison-cloud") {
        c.fillStyle = "#8db66e";
        for (let i = 0; i < 15; i++) {
          const a = i * 2.399 + this.time * 0.5,
            rr = r * Math.sqrt(i / 15);
          c.globalAlpha = 0.12;
          c.beginPath();
          c.arc(
            x + Math.cos(a) * rr,
            y + Math.sin(a) * rr * 0.5,
            6 + Math.sin(this.time + i) * 2,
            0,
            Math.PI * 2,
          );
          c.fill();
        }
      } else if (kind === "levelup") {
        const rr = 10 + progress * 28;
        c.strokeStyle = "#f1d397";
        c.lineWidth = 2;
        c.globalAlpha = (1 - progress) * 0.9;
        c.beginPath();
        c.ellipse(x, y + 2, rr, rr * 0.35, 0, 0, Math.PI * 2);
        c.stroke();
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * Math.PI * 2 + progress * 0.7,
            spread = 8 + progress * 20,
            xx = x + Math.cos(a) * spread,
            yy = y - 8 - progress * 35 + Math.sin(a) * spread * 0.25;
          c.fillStyle = i % 3 ? "#e7c180" : "#f9ecc5";
          c.fillRect(
            Math.round(xx),
            Math.round(yy),
            i % 4 === 0 ? 3 : 1,
            i % 4 === 0 ? 5 : 2,
          );
        }
        c.globalAlpha = Math.sin(Math.min(1, progress) * Math.PI);
        c.strokeStyle = "#fff0b4";
        c.lineWidth = 1;
        const yy = y - 38 - progress * 12;
        c.beginPath();
        c.moveTo(x - 7, yy + 5);
        c.lineTo(x - 7, yy - 2);
        c.lineTo(x - 3, yy + 1);
        c.lineTo(x, yy - 7);
        c.lineTo(x + 3, yy + 1);
        c.lineTo(x + 7, yy - 2);
        c.lineTo(x + 7, yy + 5);
        c.closePath();
        c.stroke();
      } else if (kind === "heal") {
        c.strokeStyle = "#7ed19b";
        c.fillStyle = "#99e9b0";
        const ring = 10 + Math.sin(progress * Math.PI) * 4;
        c.globalAlpha = Math.min(1, ttl * 5) * 0.7;
        c.beginPath();
        c.ellipse(x, y + 1, ring, ring * 0.35, 0, 0, Math.PI * 2);
        c.stroke();
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + progress * 1.8,
            yy = y - 4 - ((progress * 25 + i * 5) % 24),
            xx = x + Math.cos(a) * (7 + (i % 3));
          c.globalAlpha = Math.min(1, ttl * 4) * (0.45 + (i % 3) * 0.2);
          c.fillRect(Math.round(xx), Math.round(yy), 2, 2);
        }
        c.globalAlpha = Math.min(1, ttl * 5);
        const cy = Math.round(y - 22 - progress * 5);
        c.fillRect(x - 1, cy - 3, 3, 9);
        c.fillRect(x - 4, cy, 9, 3);
      } else if (kind === "charge-windup") {
        const a = e.angle || game.players?.[e.followPlayer]?.chargeAngle || 0;
        c.translate(x, y - 10);
        c.rotate(a);
        c.strokeStyle = "#ead5a0";
        c.lineWidth = 1;
        const rr = 18 * (1 - progress) + 6;
        for (let i = 0; i < 8; i++) {
          const phase = (i / 8) * Math.PI * 2 + this.time * 5;
          c.fillStyle = i % 2 ? "#f4dfab" : "#b4c9c5";
          c.fillRect(
            Math.round(11 + Math.cos(phase) * rr),
            Math.round(Math.sin(phase) * rr * 0.5),
            2,
            2,
          );
        }
        c.fillStyle = "#e2c78035";
        c.beginPath();
        c.moveTo(8, 0);
        c.lineTo(36, -4 * (1 - progress));
        c.lineTo(36, 4 * (1 - progress));
        c.closePath();
        c.fill();
        c.strokeRect(4, -2, 16 + progress * 12, 4);
      } else if (kind === "charge-thrust") {
        c.translate(x, y - 8);
        c.rotate(e.angle || 0);
        c.fillStyle = "#e7cb8460";
        c.beginPath();
        c.moveTo(0, -9 * (1 - progress));
        c.lineTo(r + 12, 0);
        c.lineTo(0, 9 * (1 - progress));
        c.closePath();
        c.fill();
        c.fillStyle = bloody ? "#ad405b99" : "#b8cbd5b0";
        c.beginPath(); c.moveTo(5, -5); c.lineTo(r + 14, 0);
        c.lineTo(5, 5); c.closePath(); c.fill();
        c.strokeStyle = bloody ? "#e2a1a5" : "#fff1c8";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(4, 0);
        c.lineTo(r + 14, 0);
        c.stroke();
        c.lineWidth = 1;
        c.strokeStyle = "#b8d9df";
        for (const sign of [-1, 1]) {
          c.beginPath();
          c.moveTo(-8, sign * 9);
          c.quadraticCurveTo(r * 0.5, sign * 18, r * 0.8, sign * 3);
          c.stroke();
        }
      } else if (kind === "charge-trail") {
        c.translate(x, y);
        c.rotate(e.angle || 0);
        c.strokeStyle = "#e6d5a5";
        c.lineWidth = 1;
        for (const offset of [-7, -3, 3, 7]) {
          c.beginPath();
          c.moveTo(-14 - progress * 8, offset);
          c.lineTo(8, offset * 0.4);
          c.stroke();
        }
      } else if (kind === "damage") {
        c.font = (e.critical ? "bold 11px" : "9px") + " monospace";
        c.textAlign = "center";
        c.fillStyle = "#11151a";
        c.fillText(
          e.text,
          Math.round(x) + 1,
          Math.round(y - progress * 15) + 1,
        );
        c.fillStyle = e.color || "#f1deb5";
        c.fillText(e.text, Math.round(x), Math.round(y - progress * 15));
      } else if (kind === "lightning") {
        c.beginPath();
        c.moveTo(x, y - 8);
        for (let i = 1; i < 6; i++) {
          const t = i / 6;
          c.lineTo(
            x + (e.x2 * T - x) * t + Math.sin(i * 19) * 3,
            y + (e.y2 * T - y) * t - 8 + Math.cos(i * 13) * 3,
          );
        }
        c.lineTo(e.x2 * T, e.y2 * T - 8);
        c.stroke();
      } else if (kind === "telegraph") {
        c.translate(x, y);
        c.rotate(e.angle || 0);
        c.fillStyle = "#ce8a4535";
        c.fillRect(0, -8, r, 16);
        c.strokeStyle = "#eac58b";
        c.strokeRect(0, -8, r, 16);
        for (let i = 12; i < r; i += 14) {
          c.beginPath();
          c.moveTo(i - 3, -3);
          c.lineTo(i + 2, 0);
          c.lineTo(i - 3, 3);
          c.stroke();
        }
      } else if (kind === "thrust") {
        const a = e.angle || 0;
        c.translate(x, y - 5);
        c.rotate(a);
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(8, 0);
        c.lineTo(r * (0.65 + progress * 0.35), 0);
        c.stroke();
        c.lineWidth = 1;
        c.strokeStyle = "#fff4ce";
        c.stroke();
      } else if (kind.includes("slash") || kind.includes("melee")) {
        const a = e.angle || 0;
        c.fillStyle = effectColor + "22";
        c.beginPath();
        c.moveTo(x, y - 8);
        c.arc(x, y - 8, r, a - 0.8, a + 0.8);
        c.closePath();
        c.fill();
        c.beginPath();
        c.arc(x, y - 8, r, a - 0.8, a + 0.8);
        c.stroke();
        c.lineWidth = 1;
        c.strokeStyle = "#fff2c9";
        c.beginPath();
        c.arc(x, y - 8, r - 3, a - 0.7, a + 0.7);
        c.stroke();
      } else if (kind === "nova" || kind === "guard" || kind === "levelup") {
        const rr = r * (0.35 + progress * 0.65);
        c.beginPath();
        c.ellipse(x, y, rr, rr * 0.6, 0, 0, Math.PI * 2);
        c.stroke();
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2 + progress,
            px = x + Math.cos(a) * rr,
            py = y + Math.sin(a) * rr * 0.6;
          c.fillRect(Math.round(px), Math.round(py) - progress * 12, 2, 3);
        }
      } else {
        const n = kind === "poof" ? 12 : 7;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2,
            rr = r * progress;
          c.fillRect(
            Math.round(x + Math.cos(a) * rr),
            Math.round(y + Math.sin(a) * rr * 0.6 - progress * 5),
            kind === "dust" ? 2 : 3,
            2,
          );
        }
      }
      c.restore();
    }
    puzzle(room, game) {
      const p = room.puzzle;
      if (!p) return;
      const c = this.c;
      if (p.beams || p.beam)
        for (const b of p.beams || p.beam) {
          c.strokeStyle = "#a9dce4";
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(b.x1 * T, b.y1 * T);
          c.lineTo(b.x2 * T, b.y2 * T);
          c.stroke();
        }
    }
    toWorld(clientX, clientY) {
      const r = this.canvas.getBoundingClientRect();
      return {
        x:
          (((clientX - r.left) / r.width) * this.canvas.width / this.cameraZoom + this.camera.x) /
          T,
        y:
          (((clientY - r.top) / r.height) * this.canvas.height / this.cameraZoom +
            this.camera.y) /
          T,
      };
    }
    portrait(canvas, prefix, actor) {
      const c = canvas.getContext("2d");
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, canvas.width, canvas.height);
      if (actor) {
        // A shared framing scale keeps the dwarf's shorter stature visible.
        const scale = Math.min(canvas.width / 26, canvas.height / 36) * .9,
          previousContext = this.c;
        c.save();
        try {
          this.c = c;
          this.drawHero(actor, canvas.width / 2, canvas.height / 2 + 10 * scale, {
            prefix, scale,
          });
        } finally {
          this.c = previousContext;
          c.restore();
        }
        return;
      }
      const id = this.anim(prefix),
        s = this.sprites[id];
      if (!s) return;
      const [x, y, w, h] = s,
        scale = Math.min(canvas.width / w, canvas.height / h) * 0.8;
      c.drawImage(
        this.image,
        x,
        y,
        w,
        h,
        (canvas.width - w * scale) / 2,
        (canvas.height - h * scale) / 2,
        w * scale,
        h * scale,
      );
    }
  }
  root.DungeonView = View;
})(globalThis);
