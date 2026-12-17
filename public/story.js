(function (root) {
  "use strict";
  const CHAPTERS = {
    awakening: {
      title: "The last ember",
      scene: "village",
      lines: [
        [
          "Mara",
          "The city burned without a flame. By dawn, every hearth was cold.",
        ],
        [
          "The Wayfarer",
          "There is still light beneath the old keep. I saw it in the well.",
        ],
        [
          "Mara",
          "The lower gate is closing. A scout is trapped beside the supply cart. We have time for one choice.",
        ],
      ],
      choices: [
        {
          id: "rescue",
          title: "Bring the scout with us",
          description:
            "Recover 12 maximum health and a little movement speed. The scout’s story continues.",
        },
        {
          id: "focus",
          title: "Secure the Heartfire first",
          description:
            "Gain 15% attack damage. Leave the scout and carry the oath alone.",
        },
      ],
    },
    bargain: {
      title: "What the roots remember",
      scene: "forest",
      lines: [
        [
          "The Lantern Keeper",
          "The first guardian was only a lock. The garden below is alive.",
        ],
        [
          "Mara",
          "A silver chest lies among the roots. Beside it, the buried altar is still breathing.",
        ],
        [
          "The Wayfarer",
          "Supplies for the road… or a bargain with whatever waits below.",
        ],
      ],
      choices: [
        {
          id: "supplies",
          title: "Take the lantern keeper’s supplies",
          description: "Each adventurer gains a healing potion and 25 gold.",
        },
        {
          id: "cursed",
          title: "Wake the buried altar",
          description:
            "Enemies gain 15% health and 10% damage. Equipment is more likely to be rare.",
        },
      ],
    },
    archive: {
      title: "A name in the glass",
      scene: "archive",
      lines: [
        [
          "The Archivist",
          "Every light that vanished is kept here. Every life has its reflection.",
        ],
        ["The Wayfarer", "Then you have kept enough. Open the way."],
        [
          "The Archivist",
          "Take the Heartfire, and the reflections will break. Decide what your journey was worth.",
        ],
      ],
      choices: [
        {
          id: "continue",
          title: "Enter the final archive",
          description:
            "The last guardian awaits. Your earlier choices remain with you.",
        },
      ],
    },
    ending: {
      title: "The long way home",
      scene: "village",
      lines: [
        ["Mara", "For the first time in years, smoke rose from the chimneys."],
        [
          "The Wayfarer",
          "We brought the Heartfire home. But we did not return unchanged.",
        ],
        [
          "Mara",
          "Some stories end at the gate. Ours begins with what we chose to carry.",
        ],
      ],
      choices: [
        {
          id: "continue",
          title: "Return to the campfire",
          description: "Keep your earned embers and begin another expedition.",
        },
      ],
    },
  };
  const VARIANTS = {
    awakening: [
      [
        "The city burned without a flame. By dawn, every hearth was cold.",
        "There is still light beneath the old keep. I saw it in the well.",
        "The lower gate is closing. A scout is trapped beside the supply cart. We have time for one choice.",
      ],
      [
        "At midnight the buried bell rang. By morning, not a single lantern would light.",
        "I followed the sound to the keep. Something below it is calling us.",
        "Our scout reached the gate first. The falling stones caught the cart. Help them, or reach the Heartfire before the way closes.",
      ],
      [
        "The river carried a thousand pale sparks out of the city. We watched our fires follow them.",
        "The current ends beneath these walls. That is where we start.",
        "The scout is pinned beside our supplies. The gate will not hold much longer. Whom do we bring through it?",
      ],
      [
        "The last watch never came home. Only their lantern returned, still warm.",
        "Then someone below is keeping the flame alive.",
        "The scout knows the road, but the ruined cart has trapped them. The Heartfire will not wait forever.",
      ],
      [
        "Yesterday the smoke turned white. Today there is no smoke at all.",
        "One ember survived in the keep. I will find out why.",
        "A scout is stranded at the gate with the supply cart. Save them, or take the opening before it shuts.",
      ],
    ],
    bargain: [
      [
        "The first guardian was only a lock. The garden below is alive.",
        "A silver chest lies among the roots. Beside it, the buried altar is still breathing.",
        "Supplies for the road… or a bargain with whatever waits below.",
      ],
      [
        "Those roots have grown through the old barracks. They remember every footstep.",
        "I left a chest beneath the arch. The altar beside it has started whispering.",
        "Take what we need, or answer it. We cannot pretend it has not heard us.",
      ],
      [
        "The water here runs upward. Even the moss is reaching for the light we carry.",
        "There are supplies in the chest. The roots offer something else, at a price.",
        "A safer road or richer relics. Which debt are we willing to pay?",
      ],
      [
        "Someone tended this garden after the city fell. Look at the paths between the roots.",
        "The chest is real. So is the thing sleeping beneath that altar.",
        "We could leave it sleeping. Or ask it what the city forgot.",
      ],
      [
        "The stones are warm. The garden has been feeding on the first guardian’s flame.",
        "Take my supplies, if you will. Touch the altar, and the garden will demand more.",
        "We choose the terms before the roots choose for us.",
      ],
    ],
    archive: [
      [
        "Every light that vanished is kept here. Every life has its reflection.",
        "Then you have kept enough. Open the way.",
        "Take the Heartfire, and the reflections will break. Decide what your journey was worth.",
      ],
      [
        "You have brought new footsteps into a room that records them all.",
        "Then record this: we are taking the flame home.",
        "The glass remembers even what you leave behind. Let us see what survives you.",
      ],
      [
        "The city sent its light here willingly, once. Have you forgotten the bargain?",
        "The city is freezing. An old promise does not warm an empty house.",
        "Break the seal, then. Learn what a promise costs when it is finally kept.",
      ],
      [
        "I have guarded the last warm thing in this kingdom for longer than you can name.",
        "Guarding a flame is not the same as letting it burn.",
        "Very well. Show me what you would protect with it.",
      ],
      [
        "I know the shape of every shadow you have crossed. Yours is not yet complete.",
        "You can watch it leave when we return to the surface.",
        "The Heartfire will answer one final question. Stand before it, and ask.",
      ],
    ],
    ending: [
      [
        "For the first time in years, smoke rose from the chimneys.",
        "We brought the Heartfire home. But we did not return unchanged.",
        "Some stories end at the gate. Ours begins with what we chose to carry.",
      ],
      [
        "The buried bell rang once more. This time, the city answered.",
        "No one slept that night. There was too much light to waste.",
        "The watch opened the gates at dawn, and kept them open.",
      ],
      [
        "The river ran dark again. Every spark had found a hearth.",
        "We followed the current home with the dawn behind us.",
        "The city remembered how a warm window looks from the road.",
      ],
      [
        "A lantern waited on the bridge. Beneath it, the watch was gathering.",
        "We had names to tell them, and a flame to share.",
        "For once, the bells called people home.",
      ],
      [
        "White smoke rose above the roofs. Then the bread ovens lit, one by one.",
        "Nothing grand. Just warm hands, bright windows, and another morning.",
        "The first day of a new city looked much like an ordinary day.",
      ],
    ],
  };
  const TITLES = {
    awakening: [
      "The last ember",
      "A bell beneath the ashes",
      "The river of missing lights",
      "The last watch",
      "Smoke without flame",
    ],
    bargain: [
      "What the roots remember",
      "A whisper in the barracks",
      "The upward river",
      "The forgotten gardener",
      "Terms of the garden",
    ],
    archive: [
      "A name in the glass",
      "The room of footsteps",
      "The old bargain",
      "The keeper’s question",
      "The unfinished shadow",
    ],
    ending: [
      "The long way home",
      "The answering bells",
      "A hearth for every spark",
      "The watch at dawn",
      "An ordinary morning",
    ],
  };
  class DungeonStory {
    constructor(game, id, onFinish) {
      this.game = game;
      this.id = id;
      const base = CHAPTERS[id] || CHAPTERS.awakening;
      game.story ??= { choices: {}, seen: [] };
      this.variant = Number.isInteger(game.story.variant)
        ? Math.abs(game.story.variant) % 5
        : (Math.imul((game.seed || 1) >>> 0, 2654435761) >>> 0) % 5;
      game.story.variant = this.variant;
      const lines = (VARIANTS[id] || VARIANTS.awakening)[this.variant];
      this.chapter = {
        ...base,
        title: (TITLES[id] || TITLES.awakening)[this.variant],
        lines: base.lines.map((line, i) => [line[0], lines[i]]),
      };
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
        this.id === "archive" &&
        idx === 1 &&
        this.game.story?.choices.oath === "rescue"
      )
        text = "The scout is still with us. No one else stays in this place.";
      if (this.id === "ending" && idx === 2) {
        text =
          this.game.story?.choices.oath === "rescue"
            ? "The scout returned to the bridge each evening, keeping a lantern lit for those still below."
            : "An empty seat remained beside the fire. The oath was kept; its cost was remembered.";
        if (this.game.story?.choices.bargain === "cursed")
          text += " Deep beneath the city, something began to stir.";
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
        s = Math.min(w / 560, (h * 0.6) / 300),
        ox = (w - 560 * s) / 2,
        oy = 12,
        t = this.time;
      view.time += 0.016;
      c.fillStyle = "#091019";
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);
      const scene = this.chapter.scene;
      if (scene === "village") {
        c.fillStyle = ["#18232b", "#19242b", "#172d32", "#23232f", "#27262d"][
          this.variant
        ];
        c.fillRect(0, 0, 560, 360);
        c.fillStyle = this.id === "ending" ? "#524331" : "#372a30";
        c.fillRect(0, 198, 560, 162);
        for (let i = 0; i < 6; i++) {
          const x = i * 104 - 25 + ((this.variant % 3) - 1) * 6;
          c.fillStyle = "#28343b";
          c.fillRect(x, 110 + (i % 2) * 18, 77, 109);
          c.fillStyle = "#101921";
          c.beginPath();
          c.moveTo(x - 9, 120 + (i % 2) * 18);
          c.lineTo(x + 38, 70 + (i % 2) * 18);
          c.lineTo(x + 86, 120 + (i % 2) * 18);
          c.fill();
          c.fillStyle = this.id === "ending" ? "#c5a56c" : "#66564b";
          c.fillRect(x + 18, 151, 13, 17);
          c.fillRect(x + 48, 151, 13, 17);
          c.fillStyle = "#101921";
          c.fillRect(x + 32, 181, 17, 38);
        }
        c.fillStyle = "#9d76513b";
        for (let i = 0; i < 25; i++)
          c.fillRect((i * 67) % 560, 220 + ((i * 23) % 120), 12, 2);
      } else {
        for (let y = 0; y < 360; y += 16)
          for (let x = 0; x < 560; x += 16)
            view.sprite(
              scene === "forest" ? "floor_2" : "floor_1",
              x + 8,
              y + 8,
              { bottom: false, alpha: 0.65 },
            );
        c.fillStyle = scene === "forest" ? "#26463399" : "#302b5299";
        c.fillRect(0, 0, 560, 360);
        for (let i = 0; i < 9; i++) {
          const x = 20 + i * 66;
          view.sprite("column", x, 100, { scale: 2 });
          view.sprite("column", x, 290, { scale: 2 });
          if (scene === "forest") {
            c.strokeStyle = "#52724c";
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(x - 13, 0);
            c.bezierCurveTo(x + 25, 60, x - 30, 140, x + 10, 190);
            c.stroke();
          } else {
            c.fillStyle = "#c0afff66";
            c.fillRect(x - 2, 45 + Math.sin(t + i) * 4, 4, 24);
          }
        }
      }
      const walk = Math.min(1, t / 5),
        heroX = 145 + this.variant * 4 + walk * 82,
        heroY = 220 + Math.sin(t * 2) * 2;
      view.shadow(heroX, heroY, 8);
      view.sprite(
        view.anim(
          { knight: "knight_m", arcanist: "wizzard_m", rogue: "elf_m" }[
            this.game.players?.[0]?.classId
          ] || "knight_m",
          t < 5 ? "run" : "idle",
          t,
        ),
        heroX,
        heroY,
        { scale: 1.5 },
      );
      view.shadow(heroX - 28, heroY + 24, 7);
      view.sprite(
        view.anim("wizzard_m", t < 5 ? "run" : "idle", t),
        heroX - 28,
        heroY + 24,
        { scale: 1.5 },
      );
      if (this.game.players?.length > 1)
        view.sprite(
          view.anim(
            { knight: "knight_m", arcanist: "wizzard_m", rogue: "elf_m" }[
              this.game.players[1].classId
            ] || "elf_m",
            t < 5 ? "run" : "idle",
            t,
          ),
          heroX + 24,
          heroY + 20,
          {
            scale: 1.5,
          },
        );
      if (scene === "village") {
        view.sprite("crate", 344, 224, { scale: 1.5 });
        view.sprite(
          view.anim("elf_f", "idle", t),
          this.id === "ending" && this.game.story?.choices.oath === "rescue"
            ? 312
            : 367,
          220,
          { scale: 1.5, flip: true },
        );
      }
      if (scene === "forest")
        view.sprite("chest_full_open_anim_f0", 360, 216, { scale: 1.8 });
      if (scene === "archive")
        view.sprite(view.anim("necromancer", "idle", t), 385, 199, {
          scale: 2,
        });
      const centerX = scene === "archive" ? 378 : 300,
        centerY = scene === "archive" ? 180 : 212,
        glow = c.createRadialGradient(
          centerX,
          centerY,
          1,
          centerX,
          centerY,
          85,
        );
      glow.addColorStop(0, scene === "archive" ? "#ac98df66" : "#e6ad6c55");
      glow.addColorStop(1, "#00000000");
      c.fillStyle = glow;
      c.fillRect(centerX - 85, centerY - 85, 170, 170);
      if (scene !== "archive") {
        for (let i = 0; i < 8; i++) {
          const fx = centerX + Math.sin(i * 4 + t * 3) * 6,
            fy = centerY - ((t * 12 + i * 4) % 20);
          c.fillStyle = i % 2 ? "#e6a65f" : "#f6d58d";
          c.fillRect(fx, fy, 3, 5);
        }
      }
      c.fillStyle = "#d8b778";
      for (let i = 0; i < 30; i++) {
        c.globalAlpha = 0.2 + (i % 3) * 0.15;
        c.fillRect(
          (i * 43 + t * (i % 2 ? 3 : -2) + 560) % 560,
          (((i * 37 - t * 8) % 330) + 330) % 330,
          1,
          1,
        );
      }
      c.globalAlpha = 1;
      c.fillStyle = "#0b1119";
      c.fillRect(0, 0, 560, 30);
      c.fillRect(0, 305, 560, 55);
      c.fillStyle = "#cfb586";
      c.font = "10px monospace";
      c.textAlign = "center";
      c.fillText(this.title.toUpperCase(), 280, 19);
      c.restore();
    }
  }
  DungeonStory.variantCount = 5;
  DungeonStory.chapters = CHAPTERS;
  root.DungeonStory = DungeonStory;
  if (typeof module !== "undefined") module.exports = DungeonStory;
})(globalThis);
