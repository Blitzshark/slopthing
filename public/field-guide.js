(function (root) {
  "use strict";
  function create({ onOpen, onClose, context }) {
    const $ = (id) => document.getElementById(id),
      core = root.GridDefense,
      keys = Object.keys(core.ENEMIES);
    let index = 0,
      wasFocus = null,
      frame = 0;
    function draw(now) {
      if ($("enemy-guide").hidden) return;
      const key = keys[index],
        d = core.ENEMIES[key],
        canvas = $("enemy-portrait"),
        g = canvas.getContext("2d"),
        time = now / 1000,
        theme = context()?.arena.theme || "grass";
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.save();
      g.translate(canvas.width / 2, canvas.height / 2 + 8);
      g.scale(2.5, 2.5);
      const e = {
        kind: key,
        progress: time * 25,
        air: !!d.air || key === "air",
        reformed: key === "husk" && Math.floor(time / 3) % 2 === 1,
        afterburned: key === "afterburner",
        armor: d.armor,
        phase: 1,
        bossType: 1,
        scrapStacks: 3,
        look: core.enemyLook(1, 1, index, key, theme),
      };
      g.fillStyle = "#102d3755";
      g.beginPath();
      g.ellipse(0, 12, 25, 9, 0, 0, Math.PI * 2);
      g.fill();
      root.GridEnemyArt.body(g, e, d, -Math.PI / 6, -Math.PI / 6, time, false);
      root.GridReworkArt.dressing(g, e, -Math.PI / 6, time, false);
      g.restore();
      frame = requestAnimationFrame(draw);
    }
    function render() {
      const key = keys[index],
        d = core.ENEMIES[key],
        info = root.GridEnemyRoster.info[key];
      $("enemy-guide-name").textContent = d.name;
      $("enemy-guide-count").textContent = index + 1 + " / " + keys.length;
      $("enemy-guide-role").textContent =
        info[1].toUpperCase() + " · FIRST SEEN WAVE " + info[0];
      $("enemy-guide-description").textContent = info[2];
      $("enemy-guide-counter").textContent = info[3];
      $("enemy-guide-stats").textContent =
        "BASE HIT " +
        d.leak +
        " · ARMOR " +
        Math.round(d.armor * 100) +
        "% · " +
        (d.hidden ? "HIDDEN" : "VISIBLE");
      $("enemy-guide-list")
        .querySelectorAll("button")
        .forEach((b, i) => {
          b.classList.toggle("selected", i === index);
          b.setAttribute("aria-current", i === index ? "true" : "false");
          if (i === index) b.scrollIntoView({ block: "nearest" });
        });
    }
    function close() {
      if ($("enemy-guide").hidden) return;
      $("enemy-guide").hidden = true;
      cancelAnimationFrame(frame);
      onClose();
      if (wasFocus?.isConnected) wasFocus.focus();
    }
    function open() {
      if (!$("enemy-guide").hidden) {
        close();
        return;
      }
      wasFocus = document.activeElement;
      onOpen();
      $("enemy-guide").hidden = false;
      render();
      $("enemy-guide-close").focus();
      frame = requestAnimationFrame(draw);
    }
    keys.forEach((key, i) => {
      const b = document.createElement("button");
      b.textContent = core.ENEMIES[key].name;
      b.onclick = () => {
        index = i;
        render();
      };
      $("enemy-guide-list").append(b);
    });
    $("enemy-guide-close").onclick = close;
    $("enemy-guide-prev").onclick = () => {
      index = (index + keys.length - 1) % keys.length;
      render();
    };
    $("enemy-guide-next").onclick = () => {
      index = (index + 1) % keys.length;
      render();
    };
    for (const id of [
      "enemy-guide-menu",
      "enemy-guide-pause",
      "enemy-guide-settings",
    ])
      $(id).onclick = open;
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const visible = !$("enemy-guide").hidden;
        if (!visible) {
          if (
            e.code !== "KeyH" ||
            document.activeElement?.matches("input,select,textarea") ||
            !$("armory").hidden
          )
            return;
          e.preventDefault();
          e.stopImmediatePropagation();
          if (!e.repeat) open();
          return;
        }
        if (
          [
            "Escape",
            "KeyH",
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
            "KeyW",
            "KeyA",
            "KeyS",
            "KeyD",
            "Home",
            "End",
          ].includes(e.code)
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (e.repeat) return;
          if (e.code === "Escape" || e.code === "KeyH") {
            close();
            return;
          }
          if (e.code === "Home") index = 0;
          else if (e.code === "End") index = keys.length - 1;
          else
            index =
              (index +
                keys.length +
                (["ArrowLeft", "ArrowUp", "KeyW", "KeyA"].includes(e.code)
                  ? -1
                  : 1)) %
              keys.length;
          render();
        }
        if (e.code === "Tab") {
          const nodes = [...$("enemy-guide").querySelectorAll("button")],
            at = nodes.indexOf(document.activeElement),
            next = (at + (e.shiftKey ? -1 : 1) + nodes.length) % nodes.length;
          e.preventDefault();
          e.stopImmediatePropagation();
          nodes[next].focus();
        }
      },
      true,
    );
    return {
      open,
      close,
      get visible() {
        return !$("enemy-guide").hidden;
      },
    };
  }
  root.GridFieldGuide = { create };
})(globalThis);
