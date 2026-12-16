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
  class DungeonStory {
    constructor(game, id, onFinish) {
      this.game = game;
      this.id = id;
      this.chapter = CHAPTERS[id] || CHAPTERS.awakening;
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
        c.fillStyle = "#18232b";
        c.fillRect(0, 0, 560, 360);
        c.fillStyle = this.id === "ending" ? "#524331" : "#372a30";
        c.fillRect(0, 198, 560, 162);
        for (let i = 0; i < 6; i++) {
          const x = i * 104 - 25;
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
        heroX = 160 + walk * 82,
        heroY = 220 + Math.sin(t * 2) * 2;
      view.shadow(heroX, heroY, 8);
      view.sprite(
        view.anim("knight_m", t < 5 ? "run" : "idle", t),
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
        view.sprite(view.anim("elf_m", "idle", t), heroX + 24, heroY + 20, {
          scale: 1.5,
        });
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
  DungeonStory.chapters = CHAPTERS;
  root.DungeonStory = DungeonStory;
  if (typeof module !== "undefined") module.exports = DungeonStory;
})(globalThis);
