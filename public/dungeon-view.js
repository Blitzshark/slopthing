(function (root) {
  "use strict";
  const T = 16,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  class View {
    constructor(canvas, image) {
      this.canvas = canvas;
      this.c = canvas.getContext("2d", { alpha: false });
      this.image = image;
      this.sprites = root.EmberArt.sprites;
      this.camera = { x: 0, y: 0 };
      this.time = 0;
      this.particles = [];
      this.ghosts = [];
      this.playerGhosts = [[], [], []];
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
      { flip = false, alpha = 1, scale = 1, bottom = true, rotation = 0 } = {},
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
      c.drawImage(
        this.image,
        sx,
        sy,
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
      return (
        {
          knight: "knight_m",
          mage: "wizzard_m",
          arcanist: "wizzard_m",
          rogue: "elf_m",
        }[(game.players?.[index] || game.p).classId] || "knight_m"
      );
    }
    enemyArt(e) {
      const k = (e.kind || "").toLowerCase();
      if (e.boss) {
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
    event(e, game) {
      if (this.splitViews)
        for (const view of this.splitViews) view.event(e, game);
      const color = e.color || this.color(game);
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
          x: this.camera.x + i * half,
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
              x: (p.x * T - v.camera.x) * v.scale + (i * this.w) / 2,
              y: (p.y * T - v.camera.y) * v.scale,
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
        x: (p.x * T - this.camera.x) * this.scale,
        y: (p.y * T - this.camera.y) * this.scale,
      }));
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
      let tx =
          room.w * T < cw
            ? (room.w * T - cw) / 2
            : clamp(p.x * T - cw / 2, 0, room.w * T - cw),
        ty =
          room.h * T < ch
            ? (room.h * T - ch) / 2
            : clamp(p.y * T - ch / 2, 0, room.h * T - ch);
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
        const f = 1 - Math.exp(-dt * 12);
        this.camera.x += (tx - this.camera.x) * f;
        this.camera.y += (ty - this.camera.y) * f;
      }
      const ox = Math.round(this.camera.x),
        oy = Math.round(this.camera.y);
      c.save();
      c.translate(-ox, -oy);
      const x0 = Math.max(0, Math.floor(ox / T) - 1),
        y0 = Math.max(0, Math.floor(oy / T) - 2),
        x1 = Math.min(room.w, Math.ceil((ox + cw) / T) + 1),
        y1 = Math.min(room.h, Math.ceil((oy + ch) / T) + 2);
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
      for (const h of game.hazards || []) this.hazard(h, game);
      this.puzzle(room, game);
      const actors = [];
      for (const f of room.fixtures || [])
        actors.push({ y: f.y, draw: () => this.fixture(f, game) });
      for (const d of game.drops || [])
        actors.push({ y: d.y, draw: () => this.drop(d, game) });
      for (const e of game.enemies || [])
        if (e.hp > 0) actors.push({ y: e.y, draw: () => this.enemy(e, game) });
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
          color = /poison|thorn|spore/.test(kind)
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
        if (kind === "knife" || kind === "arrow") {
          c.strokeStyle = "#9cbca444";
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
        this.sprite(this.anim(this.hero(game, index)), x, y, {
          rotation: Math.PI / 2,
          alpha: 0.5,
        });
        c.fillStyle = "#d4b87e";
        c.font = "8px monospace";
        c.textAlign = "center";
        c.fillText("P" + (index + 1) + " · DOWN", x, y - 24);
        c.fillRect(x - 1, y - 18, 2, 8);
        c.fillRect(x - 4, y - 15, 8, 2);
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
          this.sprite(this.anim(this.hero(game, index), "run"), g.x, g.y, {
            alpha: (0.2 - g.age) * 2,
            flip: g.flip,
          });
      }
      this.playerGhosts[index] = ghosts.filter((g) => g.age < 0.2);
      const inv = p.iframes || p.invuln || p.invincible || 0;
      this.sprite(
        this.anim(this.hero(game, index), moving ? "run" : "idle"),
        x,
        y,
        {
          flip,
          alpha: inv > 0 && Math.floor(this.time * 15) % 2 ? 0.5 : 1,
        },
      );
      const data = root.DungeonData,
        weapons = data.weapons || {},
        weapon =
          weapons[p.weaponId] || weapons[p.equipped?.weapon?.baseId] || {},
        sid = weapon.sprite || "weapon_knight_sword";
      if (this.sprites[sid]) {
        const swing =
            p.attackTime > 0
              ? Math.sin((1 - Math.min(1, p.attackTime / 0.18)) * Math.PI)
              : 0,
          reach =
            p.chargeTime > 0
              ? 3
              : p.chargeDash > 0
                ? 15
                : 8 + (weapon.type === "ranged" ? -2 : 4) * swing,
          handX = x + Math.cos(angle) * reach,
          handY = y - 9 + Math.sin(angle) * reach;
        this.sprite(sid, handX, handY, {
          bottom: false,
          scale: 0.65,
          rotation:
            angle +
            Math.PI / 2 +
            (p.chargeTime > 0
              ? -0.25
              : weapon.type !== "ranged"
                ? swing * 0.5
                : 0),
          alpha: 0.95,
        });
      }
    }
    enemy(e, game) {
      const c = this.c,
        x = e.x * T,
        y = e.y * T,
        prefix = this.enemyArt(e),
        boss = !!e.boss,
        scale = boss
          ? prefix === "necromancer"
            ? 1.7
            : 1.35
          : e.miniboss
            ? 1.12
            : 1;
      this.shadow(x, y, boss ? 14 : 7);
      const flip =
        e.facing !== undefined ? Math.cos(e.facing) < 0 : game.p.x < e.x;
      c.save();
      if (boss && e.phase > 1)
        c.filter = "brightness(" + (1.1 + e.phase * 0.09) + ") saturate(1.25)";
      this.sprite(
        this.anim(prefix, e.anim || (e.moving ? "run" : "idle")),
        x,
        y,
        { flip, scale: scale * (boss ? 1 + (e.phase - 1) * 0.065 : 1) },
      );
      c.restore();
      if (boss && e.phase > 1) this.bossAura(e, prefix, x, y);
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
        c.fillText("!", x, y - 33);
      }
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
        this.sprite("column", x, y);
        c.fillStyle = "#d6be8b";
        c.font = "7px monospace";
        c.textAlign = "center";
        c.fillText("INSCRIPTION", x, y - 22);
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
      c.fillStyle = warning ? "#d1984b35" : "#c35e4e35";
      c.strokeStyle = warning ? "#e6bc77" : "#ca7368";
      c.lineWidth = 1;
      if (h.w && h.h) {
        c.fillRect(x - (h.w * T) / 2, y - (h.h * T) / 2, h.w * T, h.h * T);
        c.strokeRect(x - (h.w * T) / 2, y - (h.h * T) / 2, h.w * T, h.h * T);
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
        kind = e.kind || "";
      c.save();
      const progress = 1 - ttl / (e.maxTtl || 0.5);
      c.globalAlpha = clamp(ttl * 5, 0, 1);
      c.strokeStyle = e.color || this.color(game);
      c.fillStyle = e.color || this.color(game);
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
        c.strokeStyle = "#fff1c8";
        c.lineWidth = 3;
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
        c.fillStyle = (e.color || this.color(game)) + "22";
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
      if (p.kind === "runes" || p.kind === "order" || p.kind === "rune") {
        const clue = Array.isArray(p.sequence)
          ? p.sequence.join("  ·  ")
          : p.clue || "";
        c.font = "8px monospace";
        c.textAlign = "center";
        c.fillStyle = "#c6b68f";
        c.fillText(clue, (room.w * T) / 2, 46);
      }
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
          (((clientX - r.left) / r.width) * this.canvas.width + this.camera.x) /
          T,
        y:
          (((clientY - r.top) / r.height) * this.canvas.height +
            this.camera.y) /
          T,
      };
    }
    portrait(canvas, prefix) {
      const c = canvas.getContext("2d");
      c.imageSmoothingEnabled = false;
      c.clearRect(0, 0, canvas.width, canvas.height);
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
