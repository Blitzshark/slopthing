(function (root) {
  "use strict";
  // Story wording lives in dialogue.js; this file only stages and plays scenes.
  const Dialogue =
    root.DungeonDialogue ||
    (typeof module !== "undefined" ? require("./dialogue.js") : null);
  if (!Dialogue) throw new Error("Load dialogue.js before story.js");
  const CHAPTERS = Dialogue.chapters,
    VARIANTS = Dialogue.variants,
    TITLES = Dialogue.titles,
    CLASS_ART = {
      knight: "knight_m",
      arcanist: "wizzard_m",
      mage: "wizzard_m",
      necromancer: "necromancer",
      rogue: "elf_m",
    };

  // Facades use the same native 16px stonework as the dungeon. The roof courses,
  // timber joints, shutters and lanterns are laid out on that pixel grid.
  function tile(view, id, x, y, alpha = 1) {
    view.sprite(id, x + 8, y + 8, { bottom: false, alpha });
  }
  function windowPixels(c, x, y, warm) {
    c.fillStyle = "#24252b";
    c.fillRect(x - 1, y - 1, 12, 16);
    c.fillStyle = "#796151";
    c.fillRect(x, y, 10, 14);
    c.fillStyle = warm ? "#e1ad64" : "#4e626b";
    c.fillRect(x + 2, y + 2, 6, 9);
    c.fillStyle = warm ? "#f4d492" : "#7c8c8e";
    c.fillRect(x + 2, y + 2, 2, 4);
    c.fillStyle = "#493a37";
    c.fillRect(x + 4, y + 1, 1, 11);
    c.fillRect(x + 1, y + 6, 8, 1);
    c.fillStyle = "#a58869";
    c.fillRect(x - 1, y + 13, 12, 2);
  }
  function lantern(c, x, y, t, lit = true) {
    c.fillStyle = "#26262a";
    c.fillRect(x, y, 1, 7);
    c.fillRect(x, y, 5, 1);
    c.fillRect(x + 2, y + 3, 5, 8);
    c.fillStyle = lit
      ? Math.floor(t * 6) % 3
        ? "#e6b36d"
        : "#f4d394"
      : "#575b57";
    c.fillRect(x + 3, y + 5, 3, 4);
    c.fillStyle = "#967653";
    c.fillRect(x + 2, y + 4, 5, 1);
    c.fillRect(x + 2, y + 10, 5, 1);
  }
  function house(view, x, base, columns, rows, roof, banner, warm, t) {
    const c = view.c,
      width = columns * 16,
      top = base - rows * 16;
    c.fillStyle = "#0e161c";
    c.fillRect(x - 2, top - 1, width + 4, rows * 16 + 3);
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < columns; col++)
        tile(
          view,
          col === 0
            ? "wall_left"
            : col === columns - 1
              ? "wall_right"
              : "wall_mid",
          x + col * 16,
          top + row * 16,
        );
    // Oak frame and pale stone foundations break the repeated brick courses.
    c.fillStyle = "#3d3030";
    for (const dx of [1, width - 4]) c.fillRect(x + dx, top, 3, rows * 16);
    c.fillRect(x, top + 27, width, 3);
    c.fillStyle = "#81664f";
    c.fillRect(x + 2, top + 28, width - 4, 1);
    for (let dx = 0; dx < width; dx += 16) {
      c.fillStyle = (dx / 16) % 2 ? "#756653" : "#635b51";
      c.fillRect(x + dx, base - 3, 15, 3);
    }
    // Eight overlapping shingle courses make a stepped pitched silhouette.
    const palette =
      roof === "slate"
        ? ["#242d38", "#3b4651", "#59616a", "#303947"]
        : ["#352d35", "#57424a", "#79585b", "#44333c"];
    for (let row = 0; row < 8; row++) {
      const inset = (7 - row) * 4,
        left = x - 5 + inset,
        yy = top - 32 + row * 4,
        span = width + 10 - inset * 2;
      c.fillStyle = palette[0];
      c.fillRect(left - 1, yy, span + 2, 5);
      c.fillStyle = palette[1];
      c.fillRect(left, yy, span, 3);
      for (let xx = left + (row % 2) * 4; xx < left + span - 2; xx += 8) {
        c.fillStyle = palette[2];
        c.fillRect(xx, yy + 1, Math.min(6, left + span - xx), 1);
        c.fillStyle = palette[3];
        c.fillRect(xx + 1, yy + 3, Math.min(6, left + span - xx - 1), 1);
      }
    }
    c.fillStyle = "#1c222b";
    c.fillRect(x - 6, top, width + 12, 3);
    c.fillStyle = "#8a6b54";
    c.fillRect(x - 5, top, width + 10, 1);
    // Brick chimney, double door, windows and one hanging guild banner.
    for (let yy = top - 37; yy < top - 19; yy += 4) {
      c.fillStyle = "#4e4040";
      c.fillRect(x + 12, yy, 9, 4);
      c.fillStyle = "#887160";
      c.fillRect(x + 12, yy, yy % 8 ? 5 : 8, 1);
    }
    c.fillStyle = "#b09a7a";
    c.fillRect(x + 10, top - 38, 13, 3);
    view.sprite("doors_leaf_closed", x + width / 2, base - 16, {
      bottom: false,
    });
    windowPixels(c, x + 9, top + 7, warm);
    windowPixels(c, x + width - 20, top + 7, warm);
    tile(view, "wall_banner_" + banner, x + width - 17, base - 27);
    lantern(c, x + width / 2 + 17, base - 28, t, warm);
    if (warm)
      for (let i = 0; i < 4; i++) {
        const rise = Math.floor((t * 5 + i * 6) % 26);
        c.fillStyle = ["#7b7a7840", "#92908a35", "#b1a99a20"][i % 3];
        c.fillRect(
          x + 14 + Math.floor(Math.sin(i + t * 0.5) * 3),
          top - 41 - rise,
          4 + (i % 2) * 2,
          3,
        );
      }
  }
  function village(view, ending, variant, t) {
    const c = view.c;
    c.fillStyle = ["#18252f", "#192532", "#172b32", "#222733", "#242b34"][
      variant
    ];
    c.fillRect(0, 0, 352, 176);
    // Distant keep: crenellated pixel masonry instead of vector roof shapes.
    for (let x = 0; x < 352; x += 16) {
      tile(view, "wall_mid", x, 65, 0.25);
      tile(view, "wall_mid", x, 81, 0.25);
      if ((x / 16) % 3 !== 1) tile(view, "wall_top_mid", x, 49, 0.35);
    }
    for (let y = 112; y < 176; y += 16)
      for (let x = 0; x < 352; x += 16)
        tile(view, ((x + y) / 16) % 5 ? "floor_1" : "floor_2", x, y, 0.75);
    c.fillStyle = "#86746324";
    for (let i = 0; i < 70; i++)
      c.fillRect((i * 47) % 352, 127 + ((i * 13) % 48), 3 + (i % 4), 1);
    house(view, -12, 125, 5, 3, "slate", "blue", ending, t);
    house(view, 96, 119, 6, 4, "plum", "red", ending || variant === 3, t);
    house(view, 240, 130, 6, 3, "slate", "green", ending, t);
    // Pavement lip, an old cart and stacked supplies anchor the street.
    for (let x = 0; x < 352; x += 8) {
      c.fillStyle = x % 24 ? "#66564c" : "#80705d";
      c.fillRect(x, 132, 7, 2);
    }
    view.sprite("crate", 282, 143);
    view.sprite("crate", 296, 151);
    c.fillStyle = "#3c2c2b";
    c.fillRect(273, 150, 28, 3);
    c.fillStyle = "#9a7755";
    c.fillRect(275, 148, 24, 2);
    for (const xx of [278, 296]) {
      c.fillStyle = "#25252b";
      c.fillRect(xx - 3, 150, 6, 6);
      c.fillStyle = "#80644c";
      c.fillRect(xx - 1, 151, 2, 4);
    }
  }
  function hall(view, forest, t) {
    const c = view.c;
    for (let y = 0; y < 176; y += 16)
      for (let x = 0; x < 352; x += 16)
        tile(view, forest ? "floor_2" : "floor_1", x, y, 0.75);
    c.fillStyle = forest ? "#193a2c80" : "#25203e70";
    c.fillRect(0, 0, 352, 176);
    for (let x = 0; x < 352; x += 16) {
      tile(view, "wall_mid", x, 36);
      tile(view, "wall_mid", x, 52);
      tile(view, "wall_top_mid", x, 20);
    }
    for (const x of [24, 88, 264, 328]) {
      view.sprite("column", x, 119);
      if (forest) {
        c.fillStyle = "#364b36";
        for (let y = 28; y < 104; y += 3) {
          const bend = Math.floor(Math.sin(y * 0.06 + x) * 6);
          c.fillRect(x + bend, y, 3, 4);
          if (y % 12 === 1) {
            c.fillStyle = "#60704b";
            c.fillRect(x + bend + 2, y, 5, 2);
            c.fillStyle = "#364b36";
          }
        }
      } else {
        lantern(c, x - 3, 52, t, true);
        tile(view, "wall_banner_blue", x - 8, 62);
      }
    }
    for (let x = 280; x < 328; x += 16) tile(view, "wall_top_mid", x, 130);
    if (forest) {
      view.sprite("chest_full_open_anim_f0", 262, 142);
      view.sprite("flask_big_red", 276, 136);
    } else {
      view.sprite("column", 296, 132, { scale: 0.5 });
      c.fillStyle = "#b5d4d5";
      c.fillRect(294, 104 + Math.floor(Math.sin(t * 2)), 4, 7);
      c.fillStyle = "#edf1d1";
      c.fillRect(295, 103 + Math.floor(Math.sin(t * 2)), 2, 4);
    }
  }
  class DungeonStory {
    constructor(game, id, onFinish) {
      this.game = game;
      this.id = id;
      const base = CHAPTERS[id] || CHAPTERS.awakening;
      game.story ??= { choices: {}, seen: [] };
      this.variant = Number.isInteger(game.story.variant)
        ? Math.abs(game.story.variant) % Dialogue.variantCount
        : (Math.imul((game.seed || 1) >>> 0, 2654435761) >>> 0) %
          Dialogue.variantCount;
      game.story.variant = this.variant;
      const lines = (VARIANTS[id] || VARIANTS.awakening)[this.variant];
      this.chapter = {
        ...base,
        title: (TITLES[id] || TITLES.awakening)[this.variant],
        lines: base.lines.map((line, i) => [line[0], lines[i]]),
      };
      const campaigns = root.DungeonCampaigns || (typeof module !== "undefined" ? require("./campaigns.js") : null);
      const authored = campaigns?.sceneFor(game.campaignId, id);
      if (authored) this.chapter = { ...this.chapter, ...authored };
      this.authoredCampaign = !!authored;
      this.time = 0;
      this.ready = false;
      this.finished = false;
      this.onFinish = onFinish;
      this.choices = this.chapter.choices;
      this.title = this.chapter.title;
      this.duration = 12;
      this.line = { speaker: "", text: "" };
    }
    step(dt) {
      if (this.finished) return;
      this.time += Math.max(0, Math.min(dt, 0.1));
      this.ready = this.time >= this.duration;
      const idx = Math.min(2, Math.floor(this.time / 4)),
        line = this.chapter.lines[idx];
      let text = line[1];
      if (
        !this.authoredCampaign && this.id === "archive" &&
        idx === 1 &&
        this.game.story?.choices.oath === "rescue"
      )
        text = Dialogue.branches.archiveRescue;
      if (!this.authoredCampaign && this.id === "ending" && idx === 2) {
        text =
          this.game.story?.choices.oath === "rescue"
            ? Dialogue.branches.endingRescue
            : Dialogue.branches.endingFocus;
        if (this.game.story?.choices.bargain === "cursed")
          text += Dialogue.branches.endingCursed;
      }
      const local = this.time % 4;
      this.line = {
        speaker: line[0],
        text: this.ready ? text : text.slice(0, Math.floor(local * 37)),
        full: text,
      };
    }
    reveal() {
      this.time = this.duration;
      this.step(0);
    }
    choose(index) {
      if (!this.ready || this.finished) return false;
      const choice = this.choices[index];
      if (!choice) return false;
      if (choice.id !== "continue" && !this.game.chooseStory(choice.id))
        return false;
      this.finished = true;
      if (this.game.markStorySeen) this.game.markStorySeen(this.id);
      else {
        this.game.story ??= { choices: {}, seen: [] };
        this.game.story.seen.push(this.id);
      }
      this.onFinish?.(choice);
      return true;
    }
    draw(view) {
      view.resize();
      const c = view.c,
        w = view.canvas.width,
        h = view.canvas.height,
        // Keep the complete stage above the dialogue. Every architectural detail
        // is a native pixel; nearest-neighbour scaling fits smaller displays.
        s = Math.min(w / 352, (h * 0.56) / 176),
        ox = Math.round((w - 352 * s) / 2),
        oy = 4,
        t = this.time;
      view.time += 0.016;
      c.imageSmoothingEnabled = false;
      c.fillStyle = "#0b1119";
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);
      const scene = this.chapter.scene;
      if (scene === "village")
        village(view, this.id === "ending", this.variant, t);
      else hall(view, scene === "forest", t);

      // Stage every actual adventurer, including the third party member. Their
      // individual arrival times and animation phases keep the walk unison-free.
      const party = this.game.players?.length
        ? this.game.players
        : [this.game.p || { classId: "knight" }];
      for (const [index, player] of party.entries()) {
        const arrive = 4.1 + index * 0.28,
          progress = Math.max(0, Math.min(1, (t - index * 0.2) / arrive)),
          eased = progress * progress * (3 - 2 * progress),
          x = Math.round(72 - index * 15 + eased * 91),
          y = 146 + (index % 2) * 11 - Math.floor(index / 2) * 2,
          moving = progress < 1;
        view.shadow(x, y, 6);
        if (view.drawHero) view.drawHero(player, x, y, { prefix: CLASS_ART[player.classId] || "knight_m", anim: moving ? "run" : "idle" });
        else view.sprite(
          view.anim(
            CLASS_ART[player.classId] || "knight_m",
            moving ? "run" : "idle",
            t + index * 0.19,
          ),
          x,
          y,
        );
      }
      const npcX = 227 + (t < 3.5 ? Math.round((1 - t / 3.5) * 13) : 0);
      if (scene === "village") {
        view.shadow(npcX, 145, 6);
        view.sprite(
          view.anim("elf_f", t < 3.5 ? "run" : "idle", t + 0.6),
          npcX,
          145,
          { flip: true },
        );
        const scoutSaved = this.game.story?.choices.oath === "rescue";
        if (this.id !== "ending" || scoutSaved) {
          view.shadow(269, 151, 5);
          view.sprite(view.anim("knight_f", "idle", t + 0.8), 269, 151, {
            flip: true,
          });
        }
      } else if (scene === "forest") {
        view.shadow(228, 139, 6);
        view.sprite(view.anim("doc", "idle", t + 0.4), 228, 139, {
          flip: true,
        });
      } else {
        view.shadow(244, 139, 7);
        view.sprite(view.anim("necromancer", "idle", t), 244, 139, {
          flip: true,
        });
      }
      // A small pixel campfire links the street, garden and archive visually.
      if (scene !== "archive") {
        c.fillStyle = "#e9a35a10";
        c.fillRect(190, 134, 22, 17);
        c.fillStyle = "#e9a35a13";
        c.fillRect(194, 138, 14, 12);
        c.fillStyle = "#574337";
        c.fillRect(195, 149, 13, 3);
        c.fillRect(198, 147, 4, 7);
        const frame = Math.floor(t * 7) % 4;
        c.fillStyle = "#c77343";
        c.fillRect(198, 141 - (frame % 2), 7, 9);
        c.fillStyle = "#f1b86a";
        c.fillRect(200, 138 + (frame % 3), 3, 11);
        c.fillStyle = "#f5d79a";
        c.fillRect(201, 144, 2, 5);
        for (let i = 0; i < 4; i++) {
          c.fillStyle = "#efbb7290";
          c.fillRect(
            200 + ((i * 3 + Math.floor(t * 2)) % 9),
            139 - Math.floor((t * 8 + i * 4) % 17),
            1,
            1,
          );
        }
      }
      c.fillStyle = "#09101999";
      c.fillRect(0, 0, 352, 16);
      c.fillStyle = "#d0b783";
      c.font = "7px monospace";
      c.textAlign = "center";
      c.fillText(this.title.toUpperCase(), 176, 11);
      c.restore();
    }
  }
  DungeonStory.variantCount = Dialogue.variantCount;
  DungeonStory.chapters = CHAPTERS;
  root.DungeonStory = DungeonStory;
  if (typeof module !== "undefined") module.exports = DungeonStory;
})(globalThis);
